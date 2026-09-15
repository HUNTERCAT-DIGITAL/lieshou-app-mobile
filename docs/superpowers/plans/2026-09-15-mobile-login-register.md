# 移动端登录 / 注册（Android）实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Android 端可在 Expo/RN 内完成「手机号 + 验证码」自助注册（注册即登录），并把登录/注册/重置三处的发码与提交统一收口到 `@lieshoucloud/core-web` 共享认证层。

**Architecture:** 共享层（`core-web`）新增两个**会话相关**的 store action（`register` / `loginWithCode`）与一个发码 hook（`useSendCode`）；纯函数（`sendCode` / `resetPassword`）已被 `core-web/src/index.ts` 公开导出，直接用。native 侧新增 `app/register.tsx` 独立路由，登录页改调共享层并加「注册账号」入口（由 `edition.login.registerPath` 门控）。

**Tech Stack:** Expo SDK 57 + React 19 + expo-router；zustand（persist）；vitest（core-web，jsdom）+ jest-expo（mobile）；后端为 Spring 微服务（gateway 9000）。

**Spec:** `docs/superpowers/specs/2026-09-15-mobile-login-register-design.md`

---

## 执行进度（subagent-driven · 每任务：实现 → spec 审查 → 质量审查）

**已完成（全部两阶段审查通过、提交在本地分支、未 push）**

| Task | 提交 | 分支/仓 | 修复轮 |
|---|---|---|---|
| 1 store `register`/`loginWithCode` | `a1664e3` → `4bab76b` → `7174747` | `open/core-web` `feat/mobile-auth-actions` | 补 `await fetchMe` 语义 + 测试锁语义 |
| 2 `useSendCode` | `8a69f22` → `445126e` | 同上 | 锁「归零停表」+ 同 tick ceiling 注释 |
| 3 `EXPO_PUBLIC_TENANT_CODE` | `802ecd0` → `c110936` | `mobile` `feat/mobile-login-register` | 补「extra.ts 层」层级断言（原断言提交态恒真） |
| 4 校验/错误文案纯函数 | `3e1e766` → `ee1ef7d` | 同上 | **错误码改从 `message` 抓真码**（`e.code` 恒为 `INVALID_CREDENTIALS`；`INVALID_CODE` 不存在） |
| 5 抽 `homeHref()` | `b90f9fe` → `c7f8f19` → `eaf7799` | 同上 | 断言改模块 mock 造确定性场景（提交态判别力） |
| 6 注册页 `app/register.tsx` | `a42bc71` → `295df60` → `8150fc7`（+`5b057ae` 回填计划） | 同上 | 发码错误 stale closure + 键盘避让 + 图标色/input 高度对齐 |

**未完成**：Task 7（登录页收口 + 登录侧错误码）· Task 8（generic 开关）· Task 9（真机验收）· Task 10（两个 MR + pin bump）

**续跑须知（实测踩过的坑）**

1. 测试命令**必须**带 `NODE_ENV=test`：本机 shell 是 `NODE_ENV=production` → React 走 production bundle（`React.act is not a function`）且 `babel-preset-expo` 会把 `EXPO_PUBLIC_*` **静态内联成字面量**（测试里改 `process.env` 无效）。core-web 用 `pnpm test -- <path>`，mobile 用 `pnpm jest <path>`。
2. 工作区 `src/config/editions/extra.ts` 是 prepare 生成的**旧槽位版本**（缺 `PROFILE_HOME`/`INDUSTRY_INIT`）→ 全量 `tsc` 会报这 2 条**既有**错；在交付/模板仓跑 `node deploy/prepare.mjs` 可重生成。
3. `mobile` 仓记录的 `open/core-web` pin（`4653cea`）**不含本次改动** → 干净检出编译不过（`useSendCode` 解析不到）。Task 10 必须 bump pin。
4. 真机联调环境（当时可用）：win 上常驻 adb server + `adb reverse 8082/9000`；本机 `ssh -R 127.0.0.1:8082/9000` 隧道（win 侧 `iwr` 200）；Metro `npx expo start --port 8082`；后端日志在 `~/tmp/dev-logs/{user,auth,gateway}.log`，验证码取 `grep -a 'LSCP-CODE' ~/tmp/dev-logs/user.log | tail -1`；demo 租户 `default`（`POST /api/auth/tenant-options` 实测）。

**Task 6 复审遗留（全为可选，未做）**：M1 `field` 高度 52→50（与登录页 2px 差）；M2 `error` 用 `STATUS_COLORS.error`、按钮字/loading 用 `theme.colors.onPrimary`（客户浅色主色时更稳）；M5 `app/_layout.tsx` 登记 `register` 路由 + 更新过期头注释；M3/M4/M6 建议不动。

---

## 文件结构（先锁边界）

| 文件 | 责任 |
|---|---|
| `open/core-web/src/features/auth/auth.store.ts`（改） | +`register` / +`loginWithCode`；抽私有 `applyToken(token)`（落会话 + `fetchMe` 不阻断）供 login/register/loginWithCode/setSession 复用 |
| `open/core-web/src/features/auth/auth.store.test.ts`（改） | 扩展 api mock 工厂 + 新增两个 describe |
| `open/core-web/src/features/auth/useSendCode.ts`（新） | 发码 + 60s 冷却 + 错误文案；零 UI |
| `open/core-web/src/features/auth/useSendCode.test.ts`（新） | 冷却/重入/失败的 hook 单测（fake timers） |
| `mobile/src/auth/validation.ts`（新） | 注册表单纯校验 + 认证错误码→中文文案（可测、无 RN 依赖） |
| `mobile/src/auth/__tests__/validation.test.ts`（新） | 上述纯函数单测（jest-expo） |
| `mobile/src/navigation/home.ts`（新） | `homeHref()`（从 `login.tsx` 抽出，登录/注册共用） |
| `mobile/src/navigation/__tests__/home.test.ts`（新） | `homeHref()` 单测 |
| `mobile/app/register.tsx`（新） | 注册页（字段/校验/倒计时/协议/提交） |
| `mobile/app/login.tsx`（改） | 三处裸 `request()` → 共享层；加注册入口；`homeHref` 改为 import；重置密码强度对齐 ≥8 |
| `mobile/src/config/editions/generic.ts`（改） | 开 `login.registerPath='/register'` |
| `mobile/src/config/editions/index.ts`（改） | 支持 `EXPO_PUBLIC_TENANT_CODE` 覆盖（demo 用；对齐 `EXPO_PUBLIC_API_BASE` 既有口径） |

**不做**：客户包自定义注册表单、多租户选择器、首登激活、OAuth、web 端 UI 改动。

---

## Task 0: 前置事实核查（只读，不改代码）

**Files:** 无

- [ ] **Step 1: 确认 demo 后端在跑、租户是哪个**

```bash
curl -s -m 10 -X POST http://127.0.0.1:9000/api/auth/tenant-options \
  -H 'Content-Type: application/json' -d '{"username":"admin"}'
```
Expected: `[{"tenantCode":"default","tenantName":"默认租户",...}]`（2026-09-15 实测如此）

- [ ] **Step 2: 确认验证码走日志旁路（demo 无真短信）**

```bash
grep -a 'LSCP-CODE\|阿里云短信未配置' ~/tmp/dev-logs/user.log | tail -2
```
Expected: 至少能查到 `阿里云短信未配置（…）→ DevCodeSender`；发码后会出现 `[LSCP-CODE] channel=SMS target=… code=… purpose=REGISTER`

- [ ] **Step 3: 记录当前 app 的租户码（已知错配，Task 3 处理）**

```bash
grep -n 'TENANT_CODE' ~/dev/lieshou-delivery-template/mobile/src/config/editions/extra.ts
```
Expected: `export const TENANT_CODE: string | undefined = 'template';` → 与 demo 租户 `default` **不一致**（这是此前真机登录报"账号或手机号不存在"的真因）

---

## Task 1: 共享层 store —— `register` + `loginWithCode`

**Files:**
- Modify: `open/core-web/src/features/auth/auth.store.ts`
- Test: `open/core-web/src/features/auth/auth.store.test.ts`

- [ ] **Step 0: 开 core-web 分支（提交落在子模块自己的仓）**

```bash
cd ~/dev/lieshou-delivery-template/mobile/open/core-web
git fetch -q origin && git checkout -b feat/mobile-auth-actions origin/main
git rev-parse --abbrev-ref HEAD   # 期望：feat/mobile-auth-actions
```

- [ ] **Step 1: 写失败测试（扩展 mock 工厂 + 两个 describe）**

在 `auth.store.test.ts` 的 `vi.mock('./auth.api', ...)` 工厂里补两行（**必做**，否则新 action 拿到 `undefined`）：

```ts
vi.mock('./auth.api', () => ({
  login: vi.fn(),
  refreshTokens: vi.fn(),
  fetchCurrentUser: vi.fn(),
  switchTenant: vi.fn(),
  register: vi.fn(),
  loginWithCode: vi.fn(),
}));
```

import 处补：

```ts
import {
  fetchCurrentUser,
  login as loginApi,
  refreshTokens as refreshTokensApi,
  switchTenant as switchTenantApi,
  register as registerApi,
  loginWithCode as loginWithCodeApi,
} from './auth.api';
```

文件末尾追加：

```ts
describe('register', () => {
  it('注册成功即登录：落会话 + 同步 fetchMe 拿真实 roles', async () => {
    vi.mocked(registerApi).mockResolvedValue(token);
    vi.mocked(fetchCurrentUser).mockResolvedValue(realUser);

    await useAuthStore.getState().register({
      username: '13800000000',
      displayName: '小猎',
      password: 'abcd1234',
      channel: 'SMS',
      target: '13800000000',
      code: '123456',
    });

    expect(registerApi).toHaveBeenCalledWith({
      username: '13800000000',
      displayName: '小猎',
      password: 'abcd1234',
      channel: 'SMS',
      target: '13800000000',
      code: '123456',
    });
    const s = useAuthStore.getState();
    expect(s.isAuthenticated).toBe(true);
    expect(s.accessToken).toBe('at-1');
    expect(s.user?.roles).toEqual(['ADMIN', 'approval:approve']);
    expect(fetchCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('fetchMe 失败不阻断注册：仍为已登录，user 保留占位角色', async () => {
    vi.mocked(registerApi).mockResolvedValue(token);
    vi.mocked(fetchCurrentUser).mockRejectedValue(new Error('me 500'));

    await expect(
      useAuthStore.getState().register({
        username: '13800000000',
        displayName: '小猎',
        password: 'abcd1234',
        channel: 'SMS',
        target: '13800000000',
        code: '123456',
      }),
    ).resolves.toBeUndefined();

    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.roles).toEqual(['USER']);
  });
});

describe('loginWithCode', () => {
  it('验证码登录：透传 tenantCode/channel/target/code，落会话', async () => {
    vi.mocked(loginWithCodeApi).mockResolvedValue(token);
    vi.mocked(fetchCurrentUser).mockResolvedValue(realUser);

    await useAuthStore.getState().loginWithCode('SMS', '13800000000', '123456', 'default');

    expect(loginWithCodeApi).toHaveBeenCalledWith('default', 'SMS', '13800000000', '123456');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('未传 tenantCode 时按 undefined 透传（由后端取默认租户）', async () => {
    vi.mocked(loginWithCodeApi).mockResolvedValue(token);
    vi.mocked(fetchCurrentUser).mockResolvedValue(realUser);

    await useAuthStore.getState().loginWithCode('SMS', '13800000000', '123456');

    expect(loginWithCodeApi).toHaveBeenCalledWith(undefined, 'SMS', '13800000000', '123456');
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
cd open/core-web && pnpm test -- src/features/auth/auth.store.test.ts
```
Expected: FAIL —— `useAuthStore.getState().register is not a function`

- [ ] **Step 3: 实现（把 creator 体改成先声明 applyToken 再返回状态）**

`auth.store.ts`：import 补两个 api 与类型：

```ts
import {
  fetchCurrentUser,
  login as loginApi,
  refreshTokens,
  register as registerApi,
  loginWithCode as loginWithCodeApi,
  switchTenant as switchTenantApi,
  type CodeChannel,
} from './auth.api';
```

`AuthState` 里加：

```ts
export interface RegisterInput {
  username: string;
  displayName: string;
  password: string;
  channel: CodeChannel;
  target: string;
  code?: string;
  tenantCode?: string;
  inviteCode?: string;
}

interface AuthState extends Session {
  // ...既有
  register: (req: RegisterInput) => Promise<void>;
  loginWithCode: (
    channel: CodeChannel,
    target: string,
    code: string,
    tenantCode?: string,
  ) => Promise<void>;
}
```

creator 改为（**搬法**：五个初始值 + `refresh`/`fetchMe`/`logout`/`switchTenant` 四个 action **逐字保留原实现**搬进 `return {}`；只有 `login`、`setSession` 改为调 `applyToken`；新增 `register`、`loginWithCode`）：

```ts
    (set, get) => {
      /** 落会话 + 异步刷新真实 roles（返回 promise：调用方按需 await；失败仅告警，不阻断） */
      const applyToken = async (token: TokenResponse, label: string): Promise<void> => {
        // ⚠️ 不要用 `return get().fetchMe().catch(...)`：fetchMe 返回 Promise<CurrentUser>，
        //    .catch() 会推成 Promise<void | CurrentUser>，与声明的 Promise<void> 不兼容（实测 TS2322）。
        //    async + try/catch 语义等价：失败吸收、await 后不 reject。
        set({
          accessToken: token.accessToken,
          refreshToken: token.refreshToken,
          user: toUser(token),
          isAuthenticated: true,
          availableTenants: token.availableTenants ?? [],
        });
        try {
          await get().fetchMe();
        } catch (e) {
          console.warn(`[core-web] fetchMe after ${label} failed:`, e);
        }
      };

      return {
        accessToken: null,
        refreshToken: null,
        user: null,
        isAuthenticated: false,
        availableTenants: [],

        // ⚠️ 登录即导航的三个 action 必须 await applyToken：改动前 login 就是 `await get().fetchMe()`，
        //    丢掉 await 会让调用方在 roles 仍是占位 ['USER'] 时导航（桌面端菜单按 roles 裁剪且 memo 不重算 → 菜单消失）。
        login: async (username, password, tenantCode) => {
          await applyToken(await loginApi({ username, password, tenantCode }), 'login');
        },

        register: async (req) => {
          await applyToken(await registerApi(req), 'register');
        },

        loginWithCode: async (channel, target, code, tenantCode) => {
          await applyToken(await loginWithCodeApi(tenantCode, channel, target, code), 'loginWithCode');
        },

        // refresh / fetchMe / logout / switchTenant：逐字保留原实现，不在此重复粘贴
        // setSession 刻意**不** await（与改动前一致；勿"顺手改一致"）
        setSession: (token) => void applyToken(token, 'setSession'),
      };
    },
```

- [ ] **Step 4: 跑测试确认通过**

```bash
cd open/core-web && pnpm test -- src/features/auth/auth.store.test.ts && pnpm typecheck
```
Expected: 全部 PASS（既有 9 个 + 新增 4 个 + 3 个 deferred-mock 等待语义用例 + setSession 非等待用例），`tsc --noEmit` 无错。

**必补的等待语义用例**（现有 mock 同 microtask resolve，抓不到 await 被丢掉的回归）：

```ts
it('await login() 返回时真实 roles 已落盘（fetchMe 慢于一次微任务）', async () => {
  vi.mocked(loginApi).mockResolvedValue(token);
  vi.mocked(fetchCurrentUser).mockImplementation(
    () => new Promise((r) => setTimeout(() => r(realUser), 10)),
  );
  await useAuthStore.getState().login('alice', 'pw');
  expect(useAuthStore.getState().user?.roles).toEqual(['ADMIN', 'approval:approve']);
});
```
（`register` / `loginWithCode` 各写一份同形状的；另加一条"setSession 不等待"的对称断言）

- [ ] **Step 5: 提交**

```bash
cd open/core-web
git add src/features/auth/auth.store.ts src/features/auth/auth.store.test.ts
git commit -m "feat(auth): store 新增 register / loginWithCode（注册即登录 / 验证码登录收口）"
```

---

## Task 2: 共享层 `useSendCode`（发码 + 60s 冷却）

**Files:**
- Create: `open/core-web/src/features/auth/useSendCode.ts`
- Test: `open/core-web/src/features/auth/useSendCode.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
/** useSendCode：发码 → 60s 冷却 → 逐秒递减；冷却中重入被忽略；失败给文案且不冷却 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./auth.api', () => ({ sendCode: vi.fn() }));

import { sendCode as sendCodeApi } from './auth.api';
import { SEND_CODE_COOLDOWN_SECONDS, useSendCode } from './useSendCode';

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('useSendCode', () => {
  it('发码成功 → 进入 60s 冷却并逐秒递减到 0', async () => {
    vi.mocked(sendCodeApi).mockResolvedValue(undefined);
    const { result } = renderHook(() => useSendCode({ channel: 'SMS', purpose: 'REGISTER' }));

    await act(async () => {
      await result.current.send('13800000000');
    });

    expect(sendCodeApi).toHaveBeenCalledWith('SMS', '13800000000', 'REGISTER');
    expect(result.current.seconds).toBe(SEND_CODE_COOLDOWN_SECONDS);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.seconds).toBe(SEND_CODE_COOLDOWN_SECONDS - 1);

    act(() => {
      // 累计 60s：实现是 t=60s 才归零（序列 60,59,…,1,0），写成 (60-2) 只走 59s 会必红
      vi.advanceTimersByTime((SEND_CODE_COOLDOWN_SECONDS - 1) * 1000);
    });
    expect(result.current.seconds).toBe(0);
  });

  it('冷却中重复 send → 不重复调接口', async () => {
    vi.mocked(sendCodeApi).mockResolvedValue(undefined);
    const { result } = renderHook(() => useSendCode({ channel: 'SMS', purpose: 'LOGIN' }));

    await act(async () => {
      await result.current.send('13800000000');
    });
    await act(async () => {
      await result.current.send('13800000000');
    });

    expect(sendCodeApi).toHaveBeenCalledTimes(1);
  });

  it('发码失败 → error 为后端文案，且不进入冷却', async () => {
    vi.mocked(sendCodeApi).mockRejectedValue(new Error('发送过于频繁，请稍后再试'));
    const { result } = renderHook(() => useSendCode({ channel: 'SMS', purpose: 'REGISTER' }));

    await act(async () => {
      await result.current.send('13800000000');
    });

    expect(result.current.error).toBe('发送过于频繁，请稍后再试');
    expect(result.current.seconds).toBe(0);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
cd open/core-web && NODE_ENV=test pnpm test -- src/features/auth/useSendCode.test.ts
```
Expected: FAIL —— 找不到模块 `./useSendCode`

- [ ] **Step 3: 实现（并把 hook 加进 core-web 公开出口）**

`open/core-web/src/features/auth/useSendCode.ts` 新建：

```ts
/** 发验证码（SMS/EMAIL）+ 本地冷却倒计时 · 平台无关（web 与 native 共用） */
import { useCallback, useEffect, useRef, useState } from 'react';

import { sendCode as sendCodeApi, type CodeChannel, type CodePurpose } from './auth.api';

export const SEND_CODE_COOLDOWN_SECONDS = 60;

export interface UseSendCodeResult {
  send: (target: string) => Promise<void>;
  /** 剩余冷却秒数，0 = 可发 */
  seconds: number;
  sending: boolean;
  error: string | null;
}

export function useSendCode(opts: { channel: CodeChannel; purpose: CodePurpose }): UseSendCodeResult {
  const { channel, purpose } = opts;
  const [seconds, setSeconds] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = useCallback(() => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => stopTimer, [stopTimer]);

  const send = useCallback(
    async (target: string) => {
      if (sending || seconds > 0) return;
      setSending(true);
      setError(null);
      try {
        await sendCodeApi(channel, target, purpose);
        setSeconds(SEND_CODE_COOLDOWN_SECONDS);
        stopTimer();
        timer.current = setInterval(() => {
          setSeconds((s) => {
            if (s <= 1) {
              stopTimer();
              return 0;
            }
            return s - 1;
          });
        }, 1000);
      } catch (e) {
        setError(e instanceof Error ? e.message : '验证码发送失败');
      } finally {
        setSending(false);
      }
    },
    [channel, purpose, seconds, sending, stopTimer],
  );

  return { send, seconds, sending, error };
}
```

- [ ] **Step 4: 把 `useSendCode` 加进 public 出口（否则 `@lieshoucloud/core-web` 导不到）**

`open/core-web/src/index.ts` 在既有 auth 三行之后补一行：

```ts
export * from './features/auth/useSendCode';
```

- [ ] **Step 5: 跑测试确认通过**

```bash
cd open/core-web && NODE_ENV=test pnpm test -- src/features/auth/useSendCode.test.ts && pnpm typecheck
```
Expected: 3 个用例 PASS

- [ ] **Step 6: 提交**

```bash
cd open/core-web
git add src/features/auth/useSendCode.ts src/features/auth/useSendCode.test.ts src/index.ts
git commit -m "feat(auth): useSendCode（发码 + 60s 冷却，web/native 共用）+ public 导出"
```

---

## Task 3: demo 租户码可覆盖（`EXPO_PUBLIC_TENANT_CODE`）

**Files:**
- Modify: `mobile/src/config/editions/index.ts`
- Test: `mobile/src/config/__tests__/editions.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
/** 版别装配：租户码优先取 EXPO_PUBLIC_TENANT_CODE（demo/CI 覆盖），其次 extra.ts，最后 generic */
import { getEdition } from '../editions';

const ORIG = process.env.EXPO_PUBLIC_TENANT_CODE;
afterEach(() => {
  process.env.EXPO_PUBLIC_TENANT_CODE = ORIG;
});

describe('getEdition.tenantCode', () => {
  it('EXPO_PUBLIC_TENANT_CODE 非空 → 覆盖 extra.ts / generic', () => {
    process.env.EXPO_PUBLIC_TENANT_CODE = 'default';
    expect(getEdition().tenantCode).toBe('default');
  });

  it('未设时回落既有链路（extra.ts → generic）', () => {
    delete process.env.EXPO_PUBLIC_TENANT_CODE;
    expect(typeof getEdition().tenantCode).toBe('string');
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
cd mobile && pnpm jest src/config/__tests__/editions.test.ts
```
Expected: FAIL —— 第 1 个用例拿到 `'template'`（extra.ts 现值），断言 `'default'` 失败

- [ ] **Step 3: 实现**

`src/config/editions/index.ts` 的 `getEdition()` 里把 tenantCode 一行改为：

```ts
    tenantCode:
      (process.env.EXPO_PUBLIC_TENANT_CODE as string | undefined)?.trim() ||
      TENANT_CODE ||
      genericEdition.tenantCode,
```

- [ ] **Step 4: 跑测试确认通过**

```bash
cd mobile && pnpm jest src/config/__tests__/editions.test.ts
```
Expected: 2 个用例 PASS

- [ ] **Step 5: 提交**

```bash
cd mobile
git add src/config/editions/index.ts src/config/__tests__/editions.test.ts
git commit -m "feat(editions): 支持 EXPO_PUBLIC_TENANT_CODE 覆盖（demo 环境租户 ≠ 模板占位客户名）"
```

---

## Task 4: 注册表单校验 + 错误文案（纯函数）

**Files:**
- Create: `mobile/src/auth/validation.ts`
- Test: `mobile/src/auth/__tests__/validation.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { describeAuthError, isStrongPassword, validateRegisterForm } from '../validation';

const ok = {
  phone: '13800000000',
  code: '123456',
  nickname: '小猎',
  password: 'abcd1234',
  agreed: true,
};

describe('isStrongPassword（与后端 UserService 口径一致：≥8 位 + 字母 + 数字）', () => {
  it('8 位含字母数字 → true', () => expect(isStrongPassword('abcd1234')).toBe(true));
  it('7 位 → false', () => expect(isStrongPassword('abcd123')).toBe(false));
  it('8 位纯数字 → false', () => expect(isStrongPassword('12345678')).toBe(false));
  it('8 位纯字母 → false', () => expect(isStrongPassword('abcdefgh')).toBe(false));
});

describe('validateRegisterForm', () => {
  it('全部合规 → null', () => expect(validateRegisterForm(ok)).toBeNull());
  it('手机号非法 → 提示', () =>
    expect(validateRegisterForm({ ...ok, phone: '1380000' })).toBe('请输入正确的手机号'));
  it('验证码非 6 位 → 提示', () =>
    expect(validateRegisterForm({ ...ok, code: '12' })).toBe('请输入 6 位验证码'));
  it('昵称为空 → 提示', () => expect(validateRegisterForm({ ...ok, nickname: '   ' })).toBe('请输入昵称'));
  it('昵称超 20 字 → 提示', () =>
    expect(validateRegisterForm({ ...ok, nickname: 'x'.repeat(21) })).toBe('昵称最多 20 个字符'));
  it('弱密码 → 提示', () =>
    expect(validateRegisterForm({ ...ok, password: '12345678' })).toBe('密码至少 8 位且包含字母和数字'));
  it('未勾协议 → 提示', () =>
    expect(validateRegisterForm({ ...ok, agreed: false })).toBe('请先阅读并同意用户协议'));
});

describe('describeAuthError（真码藏在 message 或 e.code）', () => {
  it('message 是裸码（注册链路实际形态）：USERNAME_TAKEN → 引导去登录', () => {
    const e = Object.assign(new Error('USERNAME_TAKEN'), { code: 'INVALID_CREDENTIALS' });
    expect(describeAuthError(e)).toBe('该手机号已注册，可直接登录');
  });
  it('PHONE_TAKEN 同样映射（不能只测 USERNAME_TAKEN）', () => {
    const e = Object.assign(new Error('PHONE_TAKEN'), { code: 'INVALID_CREDENTIALS' });
    expect(describeAuthError(e)).toBe('该手机号已注册，可直接登录');
  });
  it('WEAK_PASSWORD → 密码口径文案', () => {
    const e = Object.assign(new Error('WEAK_PASSWORD'), { code: 'INVALID_CREDENTIALS' });
    expect(describeAuthError(e)).toBe('密码至少 8 位且包含字母和数字');
  });
  it('「上游业务错误：<码>」形态也能抓出码', () => {
    const e = Object.assign(new Error('上游业务错误：SEND_TOO_FREQUENT'), { code: 'SERVICE_UNAVAILABLE' });
    expect(describeAuthError(e)).toBe('发送过于频繁，请稍后再试');
  });
  it('CODE_MISMATCH / CODE_EXPIRED 走验证码文案', () => {
    expect(describeAuthError(new Error('CODE_MISMATCH'))).toBe('验证码错误或已过期');
    expect(describeAuthError(new Error('CODE_EXPIRED'))).toBe('验证码已过期，请重新获取');
  });
  it('message 无码时退到 e.code（如 REGISTER_CODE_REQUIRED 直接作为 error 返回）', () => {
    const e = Object.assign(new Error('发送失败'), { code: 'REGISTER_CODE_REQUIRED' });
    expect(describeAuthError(e)).toBe('请先获取验证码');
  });
  it('未知错误 → 透传 message', () => expect(describeAuthError(new Error('boom'))).toBe('boom'));
  it('非 Error → 兜底文案', () => expect(describeAuthError(null)).toBe('操作失败，请重试'));
});

describe('validateRegisterForm 的校验顺序（多违规时给出第一条）', () => {
  it('手机号 + 验证码 + 密码都违规 → 报手机号', () => {
    expect(validateRegisterForm({ ...ok, phone: '1', code: '1', password: '1' })).toBe('请输入正确的手机号');
  });
  it('手机号合规但验证码 + 密码违规 → 报验证码', () => {
    expect(validateRegisterForm({ ...ok, code: '1', password: '1' })).toBe('请输入 6 位验证码');
  });
  it('昵称与密码都违规 → 先报昵称（昵称校验在密码之前）', () => {
    expect(validateRegisterForm({ ...ok, nickname: '', password: '1' })).toBe('请输入昵称');
  });
  it('只有协议未勾 → 报协议（顺序最后）', () => {
    expect(validateRegisterForm({ ...ok, agreed: false })).toBe('请先阅读并同意用户协议');
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
cd mobile && pnpm jest src/auth/__tests__/validation.test.ts
```
Expected: FAIL —— 找不到模块 `../validation`

- [ ] **Step 3: 实现**

```ts
/** 注册表单纯校验 + 认证错误码文案（无 RN 依赖，便于单测） */

export const PHONE_RE = /^1\d{10}$/;
export const CODE_RE = /^\d{6}$/;
export const NICKNAME_MAX = 20;

export interface RegisterFormValues {
  phone: string;
  code: string;
  nickname: string;
  password: string;
  agreed: boolean;
}

/** 与后端 framework-service/UserService 一致：≥8 位且含字母与数字（WEAK_PASSWORD） */
export function isStrongPassword(password: string): boolean {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

/** 返回第一条错误文案；null = 通过 */
export function validateRegisterForm(v: RegisterFormValues): string | null {
  if (!PHONE_RE.test(v.phone.trim())) return '请输入正确的手机号';
  if (!CODE_RE.test(v.code.trim())) return '请输入 6 位验证码';
  const nickname = v.nickname.trim();
  if (!nickname) return '请输入昵称';
  if (nickname.length > NICKNAME_MAX) return `昵称最多 ${NICKNAME_MAX} 个字符`;
  if (!isStrongPassword(v.password)) return '密码至少 8 位且包含字母和数字';
  if (!v.agreed) return '请先阅读并同意用户协议';
  return null;
}

/** 后端错误 → 用户可读文案。
 *  ⚠️ 关键事实（实测 + 源码核对）：注册/登录链路上游业务错误会被包成
 *  `{"error":"INVALID_CREDENTIALS","message":"<真码>"}`（framework-auth AuthService 用
 *  `new BadCredentialsException(e.errorCode(), e)`，auth-services AuthController 再统一成
 *  INVALID_CREDENTIALS）→ **真码只出现在 `message` 里**，`e.code` 恒为包装码。
 *  故与 admin-web 的 `src/utils/loginErrorMessage.ts` 同款：先从 message 抓大写码 token，再退 e.code。 */
const AUTH_CODE_MESSAGES: Record<string, string> = {
  // 注册/建号（framework-service/UserService）
  USERNAME_TAKEN: '该手机号已注册，可直接登录',
  PHONE_TAKEN: '该手机号已注册，可直接登录',
  WEAK_PASSWORD: '密码至少 8 位且包含字母和数字',
  TENANT_NOT_FOUND: '租户不存在，请联系管理员',
  REGISTER_CODE_REQUIRED: '请先获取验证码',
  // 验证码（framework-service/VerificationService：真码是 CODE_*，文档注解里的 INVALID_CODE 是残留）
  CODE_NOT_FOUND: '验证码错误或已过期',
  CODE_MISMATCH: '验证码错误或已过期',
  CODE_EXPIRED: '验证码已过期，请重新获取',
  INVALID_CODE: '验证码错误或已过期',
  // 限频
  SEND_TOO_FREQUENT: '发送过于频繁，请稍后再试',
  RATE_LIMITED: '操作过于频繁，请稍后再试',
};

/** 真码可能藏在 message（裸码或「上游业务错误：<码>」），命中映射表优先，其次 e.code */
function resolveAuthCode(e: unknown): string {
  const message = e instanceof Error ? e.message : '';
  const tokens = message ? message.match(/\b[A-Z][A-Z0-9_]{3,}\b/g) : null;
  const known = tokens?.find((code) => code in AUTH_CODE_MESSAGES);
  return known ?? (e as { code?: string } | null | undefined)?.code ?? '';
}

export function describeAuthError(e: unknown): string {
  const mapped = AUTH_CODE_MESSAGES[resolveAuthCode(e)];
  if (mapped) return mapped;
  return e instanceof Error && e.message ? e.message : '操作失败，请重试';
}
```

- [ ] **Step 4: 跑测试确认通过**

```bash
cd mobile && pnpm jest src/auth/__tests__/validation.test.ts
```
Expected: 全部用例 PASS（isStrongPassword 4 + validateRegisterForm 7 + describeAuthError 8 + 顺序 4 = 23）

- [ ] **Step 5: 提交**

```bash
cd mobile
git add src/auth/validation.ts src/auth/__tests__/validation.test.ts
git commit -m "feat(auth): 注册表单校验与错误码文案纯函数（含与后端一致的密码强度口径）"
```

---

## Task 5: 抽出 `homeHref()` 供登录/注册共用

**Files:**
- Create: `mobile/src/navigation/home.ts`
- Test: `mobile/src/navigation/__tests__/home.test.ts`
- Modify: `mobile/app/login.tsx`（删掉本地定义，改 import）

- [ ] **Step 1: 写失败测试**

```ts
import { homeHref } from '../home';

describe('homeHref', () => {
  it('返回 Href（客户业务 tab 首个或主框架 /(main)）', () => {
    const href = homeHref();
    expect(typeof href === 'string' || typeof href === 'object').toBe(true);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
cd mobile && pnpm jest src/navigation/__tests__/home.test.ts
```
Expected: FAIL —— 找不到模块 `../home`

- [ ] **Step 3: 实现**

```ts
/** 登录/注册后的落点：客户业务 tab 首个，否则主框架 */
import type { Href } from 'expo-router';

import { EXTRA_TABS } from '../config/editions/extra';

export function homeHref(): Href {
  return (EXTRA_TABS[0]?.href as Href) ?? '/(main)';
}
```

同时把 `app/login.tsx` 里本地那份删掉（含它上方的注释），改为顶部 import：

```ts
import { homeHref } from '../src/navigation/home';
```

- [ ] **Step 4: 跑测试 + 类型检查确认通过**

```bash
cd mobile && pnpm jest src/navigation/__tests__/home.test.ts && pnpm typecheck
```
Expected: PASS；typecheck 里登录页相关错误 0 条（`__CLIENT__`/`PROFILE_HOME` 等**既有**模板占位报错除外）

- [ ] **Step 5: 提交**

```bash
cd mobile
git add src/navigation/home.ts src/navigation/__tests__/home.test.ts app/login.tsx
git commit -m "refactor(navigation): 抽出 homeHref()（登录/注册共用，登录页去重）"
```

---

## Task 6: 注册页 `app/register.tsx`

**Files:**
- Create: `mobile/app/register.tsx`

- [ ] **Step 1: 实现注册页（无独立单测：校验逻辑已在 Task 4 覆盖，页面由真机验收）**

```tsx
/**
 * 注册页（手机号 + 验证码 · 注册即登录）.
 * username 静默取手机号（后端契约要求 username 且在租户内唯一）；租户取 edition.tenantCode。
 */
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore, useSendCode } from '@lieshoucloud/core-web';
import { useTheme } from '@lieshoucloud/ui-native/rn';

import { describeAuthError, validateRegisterForm } from '../src/auth/validation';
import { getEdition } from '../src/config/editions';
import { homeHref } from '../src/navigation/home';

export default function RegisterPage() {
  const router = useRouter();
  const theme = useTheme();
  const edition = getEdition();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const register = useAuthStore((s) => s.register);
  const [tenantCode] = useState(edition.tenantCode ?? 'default');
  const code = useSendCode({ channel: 'SMS', purpose: 'REGISTER' });

  const [phone, setPhone] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // 键盘高度（Android 15+ edge-to-edge 下窗口不再 resize，需手动让出；对齐 app/login.tsx）
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (isAuthenticated) router.replace(homeHref());
  }, [router, isAuthenticated]);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e) => setKeyboardHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvt, () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // 发码错误同步（hook 内部 setError → 下一次 render 才可见，不能在 await 之后直读 code.error）
  useEffect(() => {
    if (code.error) setError(code.error);
  }, [code.error]);

  async function handleSendCode(): Promise<void> {
    if (!/^1\d{10}$/.test(phone.trim())) {
      setError('请输入正确的手机号');
      return;
    }
    setError('');
    await code.send(phone.trim());
  }

  async function handleRegister(): Promise<void> {
    const invalid = validateRegisterForm({ phone, code: smsCode, nickname, password, agreed });
    if (invalid) {
      setError(invalid);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await register({
        username: phone.trim(),
        displayName: nickname.trim(),
        password,
        channel: 'SMS',
        target: phone.trim(),
        code: smsCode.trim(),
        tenantCode: tenantCode.trim() || undefined,
      });
      router.replace(homeHref());
    } catch (e) {
      // 网络/超时类错误由 transport 保证已是中文（contract-api 抛 ApiError('NETWORK_ERROR'|'TIMEOUT')，
      // message 形如「网络请求失败，请检查网络后重试（…）」）→ describeAuthError 的默认分支透传即可，无需额外分支。
      setError(describeAuthError(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.safe, { backgroundColor: theme.colors.primary }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.brand}>
        <Image source={require('../assets/logo-grid.png')} style={styles.brandIcon} resizeMode="contain" />
        <Text style={styles.brandTitle}>{edition.brandName}</Text>
        <Text style={styles.brandSlogan}>注册账号</Text>
      </View>

      <ScrollView
        style={[styles.formArea, { backgroundColor: theme.colors.surface }]}
        contentContainerStyle={[styles.formContent, { paddingBottom: keyboardHeight + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.field}>
          <MaterialCommunityIcons name="cellphone" size={20} color={theme.colors.primary} />
          <TextInput
            style={[styles.input, { color: theme.colors.onSurface }]}
            placeholder="手机号"
            placeholderTextColor={theme.colors.outline}
            keyboardType="phone-pad"
            maxLength={11}
            value={phone}
            onChangeText={setPhone}
            editable={!submitting}
          />
        </View>

        <View style={styles.field}>
          <MaterialCommunityIcons name="shield-key-outline" size={20} color={theme.colors.primary} />
          <TextInput
            style={[styles.input, { color: theme.colors.onSurface }]}
            placeholder="6 位验证码"
            placeholderTextColor={theme.colors.outline}
            keyboardType="number-pad"
            maxLength={6}
            value={smsCode}
            onChangeText={setSmsCode}
            editable={!submitting}
          />
          <Pressable onPress={() => void handleSendCode()} disabled={code.seconds > 0 || code.sending || submitting} hitSlop={8}>
            <Text style={{ color: code.seconds > 0 ? theme.colors.outline : theme.colors.primary, fontWeight: '600' }}>
              {code.seconds > 0 ? `${code.seconds}s 后重发` : code.sending ? '发送中…' : '获取验证码'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.field}>
          <MaterialCommunityIcons name="account-outline" size={20} color={theme.colors.primary} />
          <TextInput
            style={[styles.input, { color: theme.colors.onSurface }]}
            placeholder="昵称（如：小猎）"
            placeholderTextColor={theme.colors.outline}
            maxLength={20}
            value={nickname}
            onChangeText={setNickname}
            editable={!submitting}
          />
        </View>

        <View style={styles.field}>
          <MaterialCommunityIcons name="lock-outline" size={20} color={theme.colors.primary} />
          <TextInput
            style={[styles.input, { color: theme.colors.onSurface }]}
            placeholder="密码（至少 8 位，含字母和数字）"
            placeholderTextColor={theme.colors.outline}
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
            editable={!submitting}
          />
          <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
            <MaterialCommunityIcons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={theme.colors.outline}
            />
          </Pressable>
        </View>

        <Pressable style={styles.agreeRow} onPress={() => setAgreed((v) => !v)} disabled={submitting}>
          <MaterialCommunityIcons
            name={agreed ? 'checkbox-marked' : 'checkbox-blank-outline'}
            size={20}
            color={agreed ? theme.colors.primary : theme.colors.outline}
          />
          <Text style={[styles.agreeText, { color: theme.colors.outline }]}>我已阅读并同意《用户协议》与《隐私政策》</Text>
        </Pressable>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.colors.primary },
            (submitting || !agreed) && styles.buttonDisabled,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => void handleRegister()}
          disabled={submitting || !agreed}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>注 册</Text>
          )}
        </Pressable>

        <Pressable style={styles.link} onPress={() => router.replace('/login')} hitSlop={8}>
          <Text style={[styles.linkText, { color: theme.colors.primary }]}>已有账号？去登录</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  brand: { alignItems: 'center', paddingTop: 56, paddingBottom: 36, paddingHorizontal: 24 },
  brandIcon: { width: 64, height: 64, borderRadius: 20, marginBottom: 14 },
  brandTitle: { fontSize: 24, fontWeight: '700', color: '#fff' },
  brandSlogan: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 8 },
  formArea: { flex: 1, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  formContent: { padding: 24, paddingTop: 28 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f5f6f8',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 14,
  },
  input: { flex: 1, fontSize: 15 },
  agreeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  agreeText: { fontSize: 12, flex: 1 },
  error: { color: '#d4380d', fontSize: 13, marginBottom: 12 },
  button: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  buttonDisabled: { opacity: 0.5 },
  buttonPressed: { opacity: 0.85 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 4 },
  link: { alignItems: 'center', paddingVertical: 16 },
  linkText: { fontSize: 13, fontWeight: '600' },
});
```

- [ ] **Step 2: 类型检查 + lint**

```bash
cd mobile && pnpm typecheck && pnpm lint
```
Expected: 注册页相关错误 0 条；lint 无新增（既有 `__CLIENT__`/`PROFILE_HOME` 模板占位报错除外）

- [ ] **Step 3: 提交**

```bash
cd mobile
git add app/register.tsx
git commit -m "feat(mobile): 注册页（手机号 + 验证码 · 注册即登录）"
```

---

## Task 7: 登录页收口 + 注册入口

**Files:**
- Modify: `mobile/app/login.tsx`

- [ ] **Step 0: 补登录侧错误码（否则登录页把英文码直出给用户）**

`src/auth/validation.ts` 的 `AUTH_CODE_MESSAGES` 追加（admin-web `loginErrorMessage.ts` 同款），并让真码优先于包装码：

```ts
  // 登录侧（framework-auth）：注意 INVALID_CREDENTIALS/BAD_CREDENTIALS 是**包装码**，
  // 复合 message（如 "INVALID_CREDENTIALS: USERNAME_TAKEN"）里若被先命中会盖掉真码 → 见 resolveAuthCode
  INVALID_CREDENTIALS: '账号或密码错误',
  BAD_CREDENTIALS: '账号或密码错误',
  USER_NOT_FOUND: '账号不存在',
  ACCOUNT_DISABLED: '账号已停用，请联系管理员',
  ACCOUNT_LOCKED: '账号已锁定，请联系管理员',
```

```ts
/** 包装码：只在没有更具体的真码时才采用 */
const WRAPPER_CODES = new Set(['INVALID_CREDENTIALS', 'BAD_CREDENTIALS', 'SERVICE_UNAVAILABLE']);

function resolveAuthCode(e: unknown): string {
  const message = e instanceof Error ? e.message : '';
  const tokens = message ? message.match(/\b[A-Z][A-Z0-9_]{3,}\b/g) : null;
  const known = tokens?.filter((code) => code in AUTH_CODE_MESSAGES) ?? [];
  const specific = known.find((code) => !WRAPPER_CODES.has(code));
  return specific ?? known[0] ?? (e as { code?: string } | null | undefined)?.code ?? '';
}
```

配套用例（`src/auth/__tests__/validation.test.ts`）：

```ts
  it('账号密码错 → 中文文案（不再直出 INVALID_CREDENTIALS）', () => {
    expect(describeAuthError(Object.assign(new Error('INVALID_CREDENTIALS'), { code: 'INVALID_CREDENTIALS' }))).toBe(
      '账号或密码错误',
    );
  });
  it('复合 message 里真码优先于包装码（不被 INVALID_CREDENTIALS 截胡）', () => {
    expect(describeAuthError(new Error('INVALID_CREDENTIALS: USERNAME_TAKEN'))).toBe('该手机号已注册，可直接登录');
  });
```

顺带修 Task 4 复核提的两处 nit（都在 `src/auth/`）：
1. `AUTH_CODE_MESSAGES` 上方加 `// ponytail: 键必须是业务专属码，勿加 CODE/TOKEN/TIMEOUT 这类通用英文大写词——中文 message 里出现该词会误映射`;
2. 把用例名 `只有协议未勾 → 报协议（顺序最后）` 改成 `只有协议未勾 → 报协议`（原名夸大了保证：它证不了"在最后"，只证"多违规时不掩盖协议错误"），或补一条 `expect(validateRegisterForm({ ...ok, phone: '1', agreed: false })).toBe('请输入正确的手机号')`。

- [ ] **Step 1: 三处裸 `request()` 换成共享层**

import 段：删 `import { request } from '@lieshoucloud/contract-api';` 与 `import type { TokenResponse } from '@lieshoucloud/contract-types/business/auth';`，改为：

```ts
import { resetPassword, sendCode, useAuthStore } from '@lieshoucloud/core-web';
```

并从 store 取新 action（`setSession` 不再需要）：

```ts
  const login = useAuthStore((s) => s.login);
  const loginWithCode = useAuthStore((s) => s.loginWithCode);
```

`handleSendCode` 里的 `await request({...})` 改为：

```ts
      await sendCode('SMS', target.trim(), purpose);
```

`handleCodeLogin` 整体改为：

```ts
  /** 验证码登录 */
  async function handleCodeLogin(): Promise<void> {
    if (!/^1\d{10}$/.test(phone.trim())) {
      setError('请输入正确的手机号');
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setError('请输入 6 位验证码');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await loginWithCode('SMS', phone.trim(), code.trim(), tenantCode.trim() || undefined);
      router.replace(homeHref());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }
```

`handleResetPassword` 里：强度校验与重置调用改为

```ts
    if (resetPassword.length < 8 || resetPassword !== resetConfirm) {
      setError('新密码至少 8 位，且两次输入一致');
      return;
    }
```
```ts
      await resetPassword(tenantCode.trim() || undefined, 'SMS', resetPhone.trim(), resetCode.trim(), resetPassword);
```

- [ ] **Step 2: 加「注册账号」入口（edition 门控）**

在「返回门户」那个 `Pressable` 上方插入：

```tsx
        {/* 注册入口（客户版别开 login.registerPath 才显示） */}
        {!resetMode && edition.login?.registerPath ? (
          <Pressable
            style={({ pressed }) => [styles.link, pressed && styles.buttonPressed]}
            onPress={() => router.replace('/register')}
            hitSlop={8}
          >
            <Text style={[styles.linkText, { color: theme.colors.primary }]}>还没有账号？注册</Text>
          </Pressable>
        ) : null}
```

`styles` 里补（若已有同名则复用）：

```ts
  link: { alignItems: 'center', paddingVertical: 14 },
  linkText: { fontSize: 13, fontWeight: '600' },
```

- [ ] **Step 3: 类型检查 + lint + 既有测试**

```bash
cd mobile && pnpm typecheck && pnpm lint && pnpm jest
```
Expected: 无因本次改动新增的错误；`request`/`TokenResponse`/`setSession` 均已不再引用（无 unused 警告）

- [ ] **Step 4: 提交**

```bash
cd mobile
git add app/login.tsx
git commit -m "refactor(mobile): 登录页收口到共享认证层（发码/验证码登录/重置）+ 注册入口"
```

---

## Task 8: generic 版别开启注册入口

**Files:**
- Modify: `mobile/src/config/editions/generic.ts`

- [ ] **Step 1: 改配置**

```ts
  login: { required: true, mode: 'password', registerPath: '/register' },
```

- [ ] **Step 2: 跑既有冒烟测试**

```bash
cd mobile && pnpm jest src/config
```
Expected: PASS（冒烟只锁结构，不断言具体值）

- [ ] **Step 3: 提交**

```bash
cd mobile
git add src/config/editions/generic.ts
git commit -m "feat(editions): generic 版别开启注册入口（login.registerPath，客户可覆盖为关）"
```

---

## Task 9: 真机验收（OPPO · Expo Go）

**Files:** 无（验证）

- [ ] **Step 1: 起 Metro（带 demo 租户码）+ adb 通道**

```bash
cd ~/dev/lieshou-delivery-template/mobile
EXPO_PUBLIC_TENANT_CODE=default ANDROID_HOME=$HOME/Android/Sdk JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 \
  setsid nohup npx expo start --port 8082 --clear > ~/tmp/tpl-metro-auth.log 2>&1 < /dev/null &
sleep 40 && curl -s -o /dev/null -w 'metro=%{http_code}\n' http://127.0.0.1:8082/status
```
Expected: `metro=200`；且 `curl -s -H 'expo-platform: android' http://127.0.0.1:8082/ | grep -o '"tenantCode":"[^"]*"'` 无 `template`

```bash
ADB='"C:\Users\weilai\AppData\Local\Android\Sdk\platform-tools\adb.exe"'
ssh honor-win "$ADB reverse tcp:8082 tcp:8082 & $ADB reverse tcp:9000 tcp:9000 & $ADB reverse --list"
ssh honor-win "$ADB shell am force-stop host.exp.exponent & timeout /t 4 >nul & $ADB shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:8082"
```
Expected: reverse 列表含 8082/9000；Metro 日志出现新的 `Android Bundled`

- [ ] **Step 2: 走注册流程**

在手机上：`/login` → 「还没有账号？注册」→ 填 手机号 `13800000001` / 昵称 / 密码 `abcd1234` → 点「获取验证码」→ 勾协议 → 提交前先从日志取码：

```bash
grep -a 'LSCP-CODE' ~/tmp/dev-logs/user.log | tail -1
```
Expected: `[LSCP-CODE] channel=SMS target=13800000001 code=XXXXXX purpose=REGISTER`

- [ ] **Step 3: 断言注册成功**

```bash
ssh honor-win "$ADB shell dumpsys activity activities | findstr /I topResumedActivity"
ssh honor-win "$ADB shell uiautomator dump /sdcard/u.xml >nul & $ADB pull /sdcard/u.xml C:\Users\weilai\u.xml >nul"
ssh honor-win 'powershell -NoProfile -c "Get-Content C:\Users\weilai\u.xml -Raw"' | grep -oE 'text="[^"]{1,30}"' | head -8
```
Expected: 落到门户/工作台（出现「进入应用」或工作台标题），**不是** login 页；日志无 `REGiSTER_FAILED`/`USERNAME_TAKEN`

- [ ] **Step 4: 反例 + 回归**

| 场景 | 操作 | 期望 |
|---|---|---|
| 弱密码 | 密码 `12345678` | 前端拦：`密码至少 8 位且包含字母和数字` |
| 未勾协议 | 不勾协议直接点注册 | 按钮置灰不可提交 |
| 重复手机号 | 用 Step 2 的号再注册 | `该手机号已注册，可直接登录` |
| 错误验证码 | 码填 `000000` | `验证码错误或已过期` |
| 60s 重发 | 连续点「获取验证码」 | 第二次点击无效（显示倒计时） |
| 回归-密码登录 | 退出 → 手机号 + `abcd1234` | 登录成功进门户 |
| 回归-验证码登录 | 退出 → 验证码 tab → 发码取日志 → 登录 | 登录成功 |
| 回归-忘记密码 | 退出 → 忘记密码 → 新密码 `abcd1234` | 提示重置成功，可用新密码登录 |

- [ ] **Step 5: 记录验收结果到 spec**

把 Step 3/4 的实测输出追加到 `docs/superpowers/specs/2026-09-15-mobile-login-register-design.md` 末尾「验收记录」，然后：

```bash
cd mobile && git add docs/superpowers/specs/2026-09-15-mobile-login-register-design.md
git commit -m "docs(spec): 补移动端登录/注册真机验收记录"
```

---

## Task 10: 交付（两个 MR，按依赖顺序）

**Files:** 无（分支/仓库操作）

- [ ] **Step 1: 推 `lieshou-core-web` 分支并开 MR**

```bash
cd ~/dev/lieshou-delivery-template/mobile/open/core-web
GIT_SSH_COMMAND='ssh -i ~/.ssh/id_ed25519_gitlab -o IdentitiesOnly=yes' git push -u origin feat/mobile-auth-actions
```
Expected: `* [new branch] feat/mobile-auth-actions`

开 MR（PAT 需 `api` scope；铸造见 `~/.pi/agent/runbooks/gitlab-pat.md`）：

```bash
TOKEN=$(cat ~/.gitlab-pat/<你铸的-token-名>.token)
curl -s --cacert ~/.nexus-ca/caddy-root.crt -H "PRIVATE-TOKEN: $TOKEN" \
  -X POST 'https://gitlab.ts.huntercat.cn/api/v4/projects/huntercat-digital%2Flieshou-core-web/merge_requests' \
  --data-urlencode 'source_branch=feat/mobile-auth-actions' --data-urlencode 'target_branch=main' \
  --data-urlencode 'title=feat(auth): register / loginWithCode / useSendCode（移动端登录注册共享层）' \
  --data-urlencode 'remove_source_branch=true' \
  | python3 -c "import sys,json;d=json.load(sys.stdin);print('MR',d['iid'],d['state'])"
```
Expected: `MR <iid> opened`

合并（该仓无 CI，直接合）：

```bash
IID=<上一步的 iid>
SHA=$(curl -s --cacert ~/.nexus-ca/caddy-root.crt -H "PRIVATE-TOKEN: $TOKEN" \
  "https://gitlab.ts.huntercat.cn/api/v4/projects/huntercat-digital%2Flieshou-core-web/merge_requests/$IID" \
  | python3 -c "import sys,json;print(json.load(sys.stdin)['sha'])")
curl -s --cacert ~/.nexus-ca/caddy-root.crt -H "PRIVATE-TOKEN: $TOKEN" -X PUT \
  "https://gitlab.ts.huntercat.cn/api/v4/projects/huntercat-digital%2Flieshou-core-web/merge_requests/$IID/merge" \
  --data-urlencode "sha=$SHA" --data-urlencode 'should_remove_source_branch=true' \
  | python3 -c "import sys,json;d=json.load(sys.stdin);print(d['state'],d.get('merge_commit_sha'))"
```
Expected: `merged <merge_commit_sha>`

取合并后 commit（供下一步 bump pin）：

```bash
COREWEB_SHA=$(git fetch -q origin && git rev-parse origin/main)
echo "core-web merge sha = $COREWEB_SHA"
```

- [ ] **Step 2: `lieshou-app-mobile` MR（含 core-web pin bump）**

```bash
cd ~/dev/lieshou-delivery-template/mobile
git fetch -q origin
git worktree add -b feat/mobile-login-register-mr /tmp/wt-mobile-auth origin/main
cd /tmp/wt-mobile-auth
# 1) 重放 Task 3~8 的改动：从本分支 cherry-pick 对应 commit（或按 Task 3~8 逐步重做）
# 2) bump 子模块 pin 到 core-web 合并 commit
git update-index --cacheinfo 160000,"$COREWEB_SHA",open/core-web
pnpm install --offline --reporter=append-only
pnpm jest && pnpm typecheck
git add -A && git commit -m "feat(mobile): 登录/注册（手机号+验证码）· core-web pin bump"
GIT_SSH_COMMAND='ssh -i ~/.ssh/id_ed25519_gitlab -o IdentitiesOnly=yes' git push -u origin feat/mobile-login-register-mr
```
Expected: jest/typecheck 通过；推送成功 → 同 Step 1 的开 MR 命令（项目路径换成 `lieshou-app-mobile`）→ 合

- [ ] **Step 3: 交付/模板仓 pin bump（另提）**

```bash
cd ~/dev/lieshou-delivery-template && git fetch -q origin
git submodule status mobile          # 记录当前 pin
# 按交付仓既有流程把 mobile pin 提到 Step 2 的合并 commit（该仓 pin 由交付流程维护，勿手工乱改）
```
Expected: `git submodule status mobile` 指向含本次改动的 commit

---

## 完成定义（DoD）

- `core-web`：`pnpm test`（含新 13 个用例）+ `pnpm typecheck` 全绿
- `mobile`：`pnpm jest`（含新 15 个用例）+ `pnpm typecheck`/`pnpm lint` 无新增错误
- 真机（OPPO）：Task 9 的注册成功 + 5 项反例 + 3 项回归全部符合预期
- 两个 MR 已合并；模板/交付仓 pin 已 bump
