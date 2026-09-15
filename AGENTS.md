# 项目记忆

> 由 pi 的 project-memory 扩展创建，与人类维护者共同维护。记录关键事实、决策与约定。

## 项目身份
- 名称: lieshou-mobile（@lieshoucloud/mobile-app）
- 类型: 移动端（Expo 57 + React Native 0.86 + expo-router 文件路由 + zustand）
- 仓库: gitlab.ts.huntercat.cn/huntercat-digital/lieshou-mobile（默认分支 main，已切 SSH 协议）
- 技术栈: Expo ~57 · RN 0.86 · React 19 · TypeScript strict · jest-expo · pnpm workspace

## 架构速览
通用版开源移动端，客户/行业能力经「装配点」注入，业务逻辑上收 `open/core-web`：
- `app/` expo-router 路由（login + (main) 工作台，导航由 workbench 配置驱动）
- `src/services/` 业务 API 封装（走 contract-api `request`）；`src/stores/auth` = core-web re-export
- `open/` 8 个 submodule，**实际用到 5 个**：`contract-api`（HTTP 客户端，401 单飞 refresh）、`contract-types`（契约）、`contract-config`（resolveApiBase）、`ui-native`（移动端组件，`rn` 子路径，**未在 package.json 声明**，靠 tsconfig paths + workspace 链接兜着）、`core-web`（业务核心层：features/auth+approval+workbench、ports/api+navigation+storage）；`ui` / `hooks` / `i18n` 本仓零 import（纯死重，待清）
- 端口-适配器：`app/_layout.tsx` `configureCore` 注入 Expo 实现（router/fetch/token）
- 客户能力装配槽 `src/config/editions/extra.ts`（EXTRA_TABS/EXTRA_HIDDEN/BRAND/PORTAL/API_BASE/TENANT_CODE/PRIMARY_COLOR/PROFILE_HOME/INDUSTRY_INIT），客户仓 deploy:prepare 生成

## 关键约定
- 改业务逻辑 → 改 `lieshou-core-web`（上游同源），本仓只做薄壳装配，禁止复制底层代码
- 客户注入槽位 `editions/extra.ts` 由客户仓 prepare 覆盖（一个部署 = 一个客户）
- **类型契约**：ClientTab/BrandConfig 在 `@lieshoucloud/core-web`，EditionPortal 在 `contract-types`（禁止客户仓 prepare 复制粘贴定义）
- **注入槽契约文件不得放进 `extra.ts`**：`ProfileHomeProps` 落在 `src/config/editions/profile-home.ts`（`extra.ts` 会被 prepare **整份覆盖**，契约放进去等于让生成侧重定义一份）
- **上游仓零客户标识**（2026-09-14 起）：行业包只经 `INDUSTRY_INIT(api)` 槽注入，`app/_layout.tsx` 不得 `require('@lieshoucloud/<client>/*')`（旧写法是**字面量** require，Metro 静态解析 → 通用版根本 bundle 不了）；本仓也禁止 import 客户包
- Commit: Conventional Commits；TS `strict`，不用 any
- 导航/图标：Tab 图标用 MaterialCommunityIcons 矢量，禁 emoji
- **iOS 真机联调**（iPad/iPhone）踩坑 + 调试通道 → `docs/ios-device-debug.md`（ATS 覆盖陷阱 / React-Core-prebuilt 下 ip.txt 失效 / headless 签名 / hermes 走阿里云 maven）

## Submodule 维护纪律（2026-09-10 固化）
- `open/*` 5 个共享仓，SSH 协议（HTTPS 被网络阻断 TLS 失败）
- 改共享仓：在 submodule 内提交 → push 到对应仓 main（先 fetch+rebase）→ 本仓 bump pin（`git add open/<x> && git commit`）分两个提交
- 开工先 `git submodule update --init --recursive` + `git submodule status` 查漂移
- core-web 改动后 `codegraph sync` 刷新索引

## API 基址约定（2026-09-10 治本）
- `/api` 前缀由 `contract-api normalizeApiPath` 幂等归一（单一兜底点），path 写不写 /api 都安全
- **baseUrl 一律纯域名/空串**（同源反代）——禁止在 VITE_API_BASE/API_BASE_URL 注入带 `/api` 后缀（normalize 兼容但易歧义；desktop 生产注入历史带 /api，见下）
- 遗留：desktop 生产注入 VITE_API_BASE 带 /api 后缀（发布脚本）——normalize 的「baseUrl 含 /api 段 → path 不动」分支兼容；**待办：后续统一为纯域名**

## 当前阶段
- 2026-09 组合化重构铺开：core-web 已提供 auth/approval/workbench，本地实现持续上收
- 客户 tab 由 EXTRA_TABS 注入（客户仓 prepare 生成）；web 端 SPA + 同源 API（nginx /api → gateway）

## mobile 上收 core-web 路线图（2026-09-10 评估）

core-web 已含 18 个 feature（cca4388）：approval/audit/auth/contact/contract/crm/customer-success/dispatch/member/quality/role/supply/teacher/tenant/user/workbench。mobile 对齐后：

| mobile services | core-web 对应 | 状态 |
| --- | --- | --- |
| approval | features/approval/approval.api.ts | ✅ 签名一致可薄壳化（approve 可选 body；类型用 contract-types/business/approval） |
| customer | features/crm/crm.api.ts | ✅ 签名一致（listCustomers(keyword,status)）可薄壳化 |
| users | features/user/user.api.ts | ⚠️ 类型不同（TenantUser vs User）需适配 |
| finance/inventory/lead | 无 | ❌ 需 core-web 新增 feature（专项） |

**上收前置**（每个 service 逐一核对）：
1. 函数签名/返回类型与 core-web 兼容（类型用 contract-types，弃本地接口）
2. UI 辅助（APPROVAL_TYPE_META / STATUS_META / ApiError 扩展 / userDisplayName）core-web 不提供——决策：上收 core-web 或留端壳本地
3. 页面 import 从 `src/services/*` 改 core-web（或 services 保留 re-export 兼容页）

模式参照 admin-web：services/xx.ts 变薄 re-export + 新测试文件测 ApiPort 透传（全路径带 /api 前缀）。

## 待办
- [ ] **交付仓 prepare 补槽**（跟随项 A）：7 个交付仓 `deploy/prepare.mjs` 的 mobile 段仍只生成 `EXTRA_TABS/EXTRA_HIDDEN/BRAND/API_BASE/PRIMARY_COLOR`，缺 `PROFILE_HOME`（编译期 TS2305 硬失败）与 `INDUSTRY_INIT`（静默跳过行业初始化）→ 不同步就不能把 mobile 升到 2026-09-14 之后的发布点
- [x] `app.json` 产品身份：`expo.name` 统一为「猎手云」（2026-09-15，原 IoT 端骨架遗留的「物联网云平台」）
- [ ] 品牌图资产（跟随项 A2，仍未拍板）：`assets/logo.png` 深蓝 `#005d9a` 被 icon/splash/adaptive 三处引用、`logo-grid.png` 与 `splash-icon.png` 内容重复 —— 影响 13 个交付仓产物
- [ ] 清历史客户残留（跟随项 B）：8 个客户页面 + 25 个提交仍在 git 历史里（工作树已干净），需 filter-repo 另立项
- [ ] 修 `pnpm lint` pre-existing 红：`babel-transformer.js:21 no-undef __dirname`（`0abf27a`）

## 关键决策
- 2026-09: core-web 为业务唯一源，移动端 auth store 仅 re-export
- 2026-09: 行业版变体（edu/iot/legal-mobile）已废弃收敛回通用仓，行业经 edition 装配槽（extra.ts）注入
- 2026-09-10: 修复上游回归——API_BASE 占位导出、workbench extraTabs 注入参数、index.tsx hooks 顺序
- 2026-09-14: 通用仓去客户化（`6f2af12`…`d7994f7`）——客户行业包 `require` 与客户门户兜底功能卡全部移出，改槽位注入；`guard-client-content.mjs --tree` 由 1 处 hard → 0（已合 main）
- 2026-09-15: 上游依赖改经 Nexus 按版本消费（计划 `docs/superpowers/plans/2026-09-14-upstream-via-nexus.md`）——Task 0/0B 已落，Task 1–8 待做（发布 contract-config/core-web/ui-native + 删 submodule）
