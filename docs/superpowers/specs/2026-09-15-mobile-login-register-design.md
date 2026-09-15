# 移动端登录 / 注册（Android）设计

> 日期：2026-09-15 ｜ 范围：`lieshou-core-web`（共享认证层）+ `lieshou-app-mobile`（Android 端页面）
> 形态选定：注册 UI 用**独立路由**（非登录页内嵌 tab）；共享层**收口**（store action + 共享发码 hook）

## 1. 背景与现状

- `mobile/app/login.tsx`（587 行）已有：密码登录、短信验证码登录、忘记密码（验证码重置）、记住密码、租户码（取 `edition.tenantCode ?? 'default'`）。
- `open/core-web/src/features/auth/` 已有：
  - `auth.api.ts`：`login / refreshTokens / fetchCurrentUser / switchTenant / sendCode / loginWithCode / register / activate / resetPassword`
  - `auth.store.ts`：`login / refresh / fetchMe / logout / setSession / switchTenant`（zustand + persist，storage 由各端注入）
- `app/_layout.tsx` 已接 `setAccessTokenProvider`、启动 `refresh()`、退出 `logout()`。
- **缺**：注册页；store 的 `register` / `loginWithCode` action；`login.tsx` 里三处是**裸 `request()` 直调**（`/api/auth/send-code`、`/login/code`、`/reset-password`），与 store 两套写法。

## 2. 目标 / 非目标

**目标**
1. Android 端可完成「**手机号 + 验证码**」自助注册（注册即自动登录）。
2. 登录 / 注册 / 重置三处的发码与提交统一走共享层（`auth.api` + `auth.store` + 共享发码 hook），不再有裸 `request()`。
3. 真机（OPPO · Expo Go）可端到端验收。

**非目标**（本次不做）
- 多租户选择器（`/tenant-options`）、首登激活（`/activate`）、邀请码注册（`inviteCode`）、可信身份 OAuth 通道。
- web 端（admin-web / mobile-web）UI 改动；共享层只做**新增**，不改既有行为。
- 客户包形态的注册表单（`packages/<client>/src/pages/RegisterForm.native.tsx`）——记录为后续演进方向。

## 3. 契约（后端已有，本次不改后端）

| 接口 | 请求 | 响应 |
|---|---|---|
| `POST /api/auth/send-code` | `{ channel: 'SMS'\|'EMAIL', target, purpose: 'LOGIN'\|'REGISTER'\|'RESET_PASSWORD' }` | 204 |
| `POST /api/auth/register` | `{ tenantCode?, username, displayName, password, channel, target, code?, inviteCode? }` | `TokenResponse`（注册即登录） |
| `POST /api/auth/login/code` | `{ tenantCode?, channel, target, code }` | `TokenResponse` |
| `POST /api/auth/reset-password` | `{ tenantCode?, channel, target, code, newPassword }` | 204 |

- 服务端 `auth.register.allow-open-register` **默认 false** → 注册**必须带 code**（否则 `REGISTER_CODE_REQUIRED`）。
- demo 环境验证码由 `DevCodeSender` **打日志**（logger `DEV-CODE`；user-services 若未配阿里云短信同理）→ 验收时从后端日志取码。
- ⚠️ **demo 租户错配（已实测）**：模板仓 `src/config/editions/extra.ts`（prepare 生成）里 `TENANT_CODE = 'template'`，而 demo 库只有一个租户 `default`（`POST /api/auth/tenant-options` 实测）→ app 直连会 `TENANT_NOT_FOUND`（此前真机登录报错的真因）。故本设计增加 `EXPO_PUBLIC_TENANT_CODE` 覆盖（对齐 `EXPO_PUBLIC_API_BASE` 既有口径），demo 以 `EXPO_PUBLIC_TENANT_CODE=default` 运行；长期正解是让交付/模板的客户名与真实租户码一致（另提）。
- 版别开关（与 web 同一口径）：
  - `edition.login.registerPath` 非空 ⇒ 登录页展示「注册账号」入口（native 固定跳 `/register`）
  - `edition.tenantCode`（缺省 `default`）⇒ 注册/登录的租户

## 4. 架构与数据流

```
register.tsx (表单)
  ├─ useSendCode({channel:'SMS', purpose:'REGISTER'}).send(phone)
  │     └─ auth.api.sendCode()  → POST /api/auth/send-code
  └─ useAuthStore.register({username: phone, displayName, password, channel:'SMS', target: phone, code, tenantCode})
        └─ auth.api.register()  → POST /api/auth/register → TokenResponse
              └─ store 内部：落 session（accessToken/refreshToken/user/availableTenants）
                 + fetchMe()（补真实 roles，失败仅告警不阻断）
        ⇒ router.replace('/(main)')
```

登录页收口后同样：`useAuthStore.login()`（密码）/ `useAuthStore.loginWithCode()`（验证码）/ `useAuthStore.resetPassword()`（重置），发码统一走 `useSendCode`。

## 5. 文件级改动

| 文件 | 改动 |
|---|---|
| `open/core-web/src/features/auth/auth.store.ts` | 新增 action `register(req)`、`loginWithCode(tenantCode?, channel, target, code)`（**只加涉及会话状态的**；`auth.api` 已被 `core-web/src/index.ts` public 导出，`sendCode`/`resetPassword` 这类纯函数直接用，不需要过 store）；内部与 `login` 共用同一套 `set(...) + fetchMe().catch()`（抽私有 `applyToken(token)`，行为不变） |
| `open/core-web/src/features/auth/useSendCode.ts`（新） | 发码 + 60s 倒计时 + 冷却；处理 `SEND_TOO_FREQUENT`（读到 429/错误码时用本地冷却） |
| `mobile/app/register.tsx`（新） | 注册页（见 §6） |
| `mobile/app/login.tsx` | ①「注册账号」入口（`edition.login.registerPath` 非空才渲染）②三处裸 `request()` 换共享层（`sendCode`/`resetPassword` 用 `auth.api`，`/login/code` 用 store 的 `loginWithCode`）③发码逻辑换 `useSendCode` |
| `mobile/src/config/editions/generic.ts` | generic 默认版别开 `login.registerPath='/register'`（客户可覆盖为关） |
| `mobile/src/config/editions/index.ts` | `getEdition()` 支持 `EXPO_PUBLIC_TENANT_CODE` 覆盖（demo 租户 ≠ 模板占位客户名时用） |
| `mobile/src/navigation/home.ts`（新） | `homeHref()` 从 `login.tsx` 抽出（登录/注册共用，避免复制） |

接口签名（实现按此写）：

```ts
// auth.store.ts
export interface RegisterInput {
  username: string; displayName: string; password: string;
  channel: CodeChannel; target: string; code?: string;
  tenantCode?: string; inviteCode?: string;
}
interface AuthState {
  // ...既有
  register: (req: RegisterInput) => Promise<void>;
  loginWithCode: (channel: CodeChannel, target: string, code: string, tenantCode?: string) => Promise<void>;
}

// useSendCode.ts
export function useSendCode(opts: { channel: CodeChannel; purpose: CodePurpose }): {
  send: (target: string) => Promise<void>;
  seconds: number;        // 剩余冷却秒数，0 = 可发
  sending: boolean;
  error: string | null;   // 文案化错误
};
```

## 6. UI 规格（`app/register.tsx`）

字段（均必填，除注明）：

| 字段 | 规则 | 备注 |
|---|---|---|
| 手机号 | `^1\d{10}$` | 同时作为 `username`（不展示该字段；后端契约要求 username，且 `username` 在租户内唯一 → 手机号占用会报 `USERNAME_TAKEN`/`PHONE_TAKEN`） |
| 验证码 | 6 位数字 | 右侧「获取验证码 / 60s 后重发」，走 `useSendCode` |
| 昵称 | 1–20 字符 | → `displayName` |
| 密码 | **≥8 位且含字母 + 数字** | 与后端 `WEAK_PASSWORD`（“密码至少 8 位且包含字母和数字”）同口径，前端先拦；带显隐切换（与登录页一致） |
| 协议 | 必须勾选 | 未勾选则提交按钮 disabled |

- 提交中：按钮 loading + 全字段 disabled（防重复提交）。
- 成功：`router.replace(homeHref())`（复用 `login.tsx` 现有 `homeHref()`，不要写死路由）；`/register` 在已登录态访问 → 重定向 `homeHref()`。
- 因为 app 侧把手机号当 `username`（§6 首行），**手机号占用会在两个码上落地**：`USERNAME_TAKEN` 与 `PHONE_TAKEN` → 统一文案“该手机号已注册，可直接登录”。
- 视觉沿用登录页既有 token/样式（`useTheme`、`PRIMARY_COLOR`、`LogoGrid` 品牌图），不新造设计语言。
- 底部：「已有账号？去登录」→ `/login`。

**错误码 → 文案**（取自 `framework-service/UserService` 与 `AuthService` 实际抛出的 `errorCode`）
> ⚠️ **真码只在 `message` 里**：注册/登录的上游业务错误会被包成 `{"error":"INVALID_CREDENTIALS","message":"<真码>"}`
> （`framework-auth AuthService` 用 `new BadCredentialsException(e.errorCode(), e)`，`auth-services AuthController` 统一成 INVALID_CREDENTIALS）。
> 因此解析必须与 admin-web `src/utils/loginErrorMessage.ts` 同款：**先从 `message` 抓大写码 token，再退 `e.code`**；只读 `e.code` 的映射等于全是死代码。

| 错误码 | 文案 |
|---|---|
| `REGISTER_CODE_REQUIRED` | 请先获取验证码 |
| `CODE_NOT_FOUND` / `CODE_MISMATCH` | 验证码错误或已过期 |
| `CODE_EXPIRED` | 验证码已过期，请重新获取 |
| `INVALID_CODE` | 验证码错误或已过期（**旧文档残留码，后端实际不返回**，保留兼容） |
| `SEND_TOO_FREQUENT` | 发送过于频繁，请稍后再试 |
| `USERNAME_TAKEN` / `PHONE_TAKEN` | 该手机号已注册，可直接登录 |
| `WEAK_PASSWORD` | 密码至少 8 位且包含字母和数字 |
| `TENANT_NOT_FOUND` | 租户不存在（配置问题，提示联系管理员） |
| 其它 | 透传后端 `message`；网络类错误提示「网络异常，请重试」 |

## 7. 测试与验收

- 单测：
  - `core-web`：`auth.store.register` 走 mock ApiPort → 落 session + 调 `fetchMe`；`useSendCode` 倒计时与冷却（fake timers）。
  - `mobile`：表单校验纯函数（手机号/密码/协议）与错误码文案映射。
- 真机验收（OPPO · Expo Go，网关 `http://127.0.0.1:9000`，经 adb reverse）：
  1. `/login` → 「注册账号」→ 填手机号 + 昵称 + 密码 → 获取验证码
  2. 从后端 `DEV-CODE` 日志取 6 位码 → 填码 → 提交
  3. 自动登录 → 落到 `homeHref()`（门户/工作台）；`/login` 再访问应被重定向
  4. 退出登录 → 用「手机号 + 密码」登录成功；验证码登录、忘记密码仍可用（回归）
  5. 反例：错误验证码、已注册手机号（`PHONE_TAKEN`）、弱密码（`WEAK_PASSWORD`）、未勾协议、60s 内重复发码 → 文案正确

## 8. 交付路径

1. `lieshou-core-web` MR：store action + `useSendCode`（新增，向后兼容）
2. `lieshou-app-mobile` MR：注册页 + 登录页收口 + edition 默认开关 + **`open/core-web` pin bump**
3. 交付/模板仓：`mobile` pin bump（另提）

## 9. 风险与未决

- **无真短信**：demo 验收依赖后端日志取码；生产环境需配 `AliyunSmsSender`。
- `edition.login.registerPath` 语义本是 web 路由，native 仅当**开关**用（已知偏差，若需要更清晰可后续加 `registerEnabled`）。
- 客户包自定义注册表单（形态 C）未纳入；若客户要不同字段，再演进为组件注入。
- 手机号规则按国内 `^1\d{10}$` 写死；若需国际号，改为可配置正则。
- 后端建号的弱密码口径是 **≥8 位 + 字母数字**（`framework-service/UserService`），与 `ActivateRequest` 的 `@Size(min=6)` 不一致；本设计跟随建号口径（≥8），若后端后续放宽再同步前端。
