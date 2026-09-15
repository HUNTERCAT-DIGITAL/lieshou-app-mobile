# lieshou-cloud-mobile · 猎手云移动端(开源)

> 猎手云(开源)的主移动端:Expo ~57(React Native),承载登录 / 工作台 / 客户 / 线索 / 库存 / 记账 / 审批等通用业务。
> 行业能力与客户定制通过 **Edition 装配槽**（`src/config/editions/extra.ts`）注入,不在本仓内(行业包为闭源商业模块)。

<p align="center">
  <img src="https://img.shields.io/badge/Expo-57-4630EB" alt="Expo 57"/>
  <img src="https://img.shields.io/badge/React%20Native-0.79-61dafb" alt="React Native"/>
  <img src="https://img.shields.io/badge/License-Apache--2.0-brightgreen" alt="Apache-2.0"/>
</p>

## 技术栈

- Expo ~57(React Native + TypeScript)+ expo-router
- 共享层 `@lieshoucloud/{contract-api,contract-types,contract-config,core-web}` 经 `open/` submodule 挂载 [lieshou-cloud-web](https://gitlab.ts.huntercat.cn/huntercat-digital/lieshou-cloud-web)

## 快速开始

```bash
git clone ssh://git@gitlab.ts.huntercat.cn:2222/huntercat-digital/lieshou-app-mobile.git
git submodule update --init --recursive   # 拉 open/(lieshou-cloud-web 共享包)
pnpm install
pnpm start                                # Expo dev server
```

## 脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm start` | Expo 开发服务器 |
| `pnpm typecheck` | tsc --noEmit |
| `pnpm test` | Jest |
| `pnpm build` | 生产打包（`expo export --platform all`）|

## 客户/行业装配

本仓只含**通用部分**;行业能力与客户定制经装配点注入:

- `src/config/editions/extra.ts`:客户能力装配槽(EXTRA_TABS/EXTRA_HIDDEN/BRAND/PORTAL/API_BASE/TENANT_CODE/PRIMARY_COLOR/PROFILE_HOME/INDUSTRY_INIT;客户仓 `deploy:prepare` 生成)
- 客户薄壳页由客户仓注入(如 `app/(main)/<client>/workspace.tsx`)

## 共享层升级流程

共享层（`open/` 下 submodule：contract-api / contract-types / contract-config / ui / core-web）由独立仓维护：

1. 改共享仓（如 `lieshou-core-web`）→ 提交 + push
2. 本端升级：`git -C open/core-web fetch origin main && git -C open/core-web checkout <commit>`
3. 本端提交 gitlink bump（`open/*` 指针变更）

> 纪律：共享仓提交后**立即** bump 各端 pin，避免 submodule 漂移。

## 关联仓库

- 共享层(开源):`https://gitlab.ts.huntercat.cn/huntercat-digital/lieshou-cloud-web`
- 后端底座(开源):`https://gitlab.ts.huntercat.cn/huntercat-digital/lieshou-cloud`
- 其他端(开源):`lieshou-cloud-admin-web` · `lieshou-cloud-desktop` · `lieshou-cloud-mini-program`
- 商业主仓:`https://gitlab.ts.huntercat.cn/huntercat-digital/lieshou-cloud-pro`

## License

Apache-2.0,见 [LICENSE](LICENSE)。
