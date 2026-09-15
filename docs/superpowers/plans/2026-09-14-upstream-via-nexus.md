# mobile 上游改从 Nexus 按版本消费（弃 `open/*` submodule）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 本仓 6 个上游依赖从 git submodule + `workspace:*` 改为内网 Nexus 的版本化 npm 制品，删除本仓 8 个 `open/*` submodule，让移动端单仓 `pnpm install` 即可构建。

**Architecture:** 上游 4 个尚未发布的包按依赖拓扑发到 `nexus.ts.huntercat.cn/repository/npm-hosted/`（CI 走 `ai-kit/ci/npm-nexus.yml`，tag `v*` 触发；`workspace:*` 由各仓 `ci/prepublish.sh` 改写为已发布实际版本）。本仓只改包声明与解析配置，不动业务代码。

**Tech Stack:** pnpm 9.12 workspace → 单包 · Expo 57 / Metro · GitLab CI (runner tag `wqc`) · Nexus npm-group / npm-hosted

**关联：** `huntercat-ai-kit/docs/superpowers/plans/2026-09-12-upstream-release-system.md` W3「评估『超仓 `open/*` + `pnpm-workspace.yaml`』是否冗余」即本计划。

**执行状态（2026-09-15）**：**Task 0 + Task 0B 已完成并合入 `main`**（`26ac54a`…`d7994f7`，随发布点 `release-2026-09` 重指）——详见「执行记录」。**Task 1–8 未开始**（拍板 1/2/3 未执行、CI 未换、submodule 未摘），另开分支。⚠️ 升级下游前先做「跟随项 A」（交付仓 prepare 补 `PROFILE_HOME` / `INDUSTRY_INIT`）。

**分支**：`chore/nexus-upstream-2026-09` 已随去客户化部分合入 main；本计划剩余任务重开分支执行。

---

## 现状（2026-09-14 实测，含证据）

| 包 | mobile 实际 import | 版本 | npm-hosted | 仓状态 |
| --- | --- | --- | --- | --- |
| `contract-types` | `business/auth` 子路径 | 0.2.0 | ✅ 已有 | — |
| `i18n` | ✅ | 0.0.1 | ✅ 已有 | tag `v0.1.0` 与 version `0.0.1` 不符（历史误打，本次不动） |
| `contract-api` | ✅ | 0.2.0 | ❌ 404 | 0.2.0 的 bump commit `14b4f77` **仅本地，未推**；origin/main = 0.1.0；有 `ci/prepublish.sh` |
| `contract-config` | ✅（`open/config`） | 0.0.0 `private:true` | ❌ 404 | CI 注释明写「本仓不发布 npm 制品」；无 `publishConfig` |
| `core-web` | ✅ | 0.1.0 | ❌ 404 | 有 `ci/prepublish.sh`；无 `v*` tag |
| `ui-native` | `rn` 子路径（8 处） | 0.1.0 `private:true` | ❌ 404 | **无 `.gitlab-ci.yml`**；无 `publishConfig`；无 `prepublish.sh` |
| `ui` / `hooks` | ❌ 根本没 import | — | — | 本仓纯死重 |

证据（可复现）：
```bash
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt \
  npm view @lieshoucloud/core-web version --registry https://nexus.ts.huntercat.cn/repository/npm-group/   # → 404
curl -s -o /dev/null -w '%{http_code}\n' https://nexus.ts.huntercat.cn/repository/npm-hosted/@lieshoucloud%2fcore-web  # → 404
```

**本仓现状阻塞（都在 Task 0–7 处理）**
- `package.json` **没有声明 `@lieshoucloud/ui-native`**，却能 `import '@lieshoucloud/ui-native/rn'` —— 靠 `tsconfig.json` 的 `paths` + Metro 层级/workspace 符号链接兜着。改按版本消费后必须声明。
- `open/ui-native/open/contract-types/open/config` —— submodule 里还套 submodule（recursive 克隆的隐藏成本）。
- baseline **`pnpm typecheck` 是红的**：
  ```
  app/(main)/about.tsx(18,29): error TS2307: Cannot find module '@lieshoucloud/<client>/mobile'
  app/(main)/about.tsx(22,9):  error TS6133: 'theme' is declared but its value is never read.
  ```
  （实际包名见 `about.tsx:18`；按 client-guard 规则（`~/.git-hooks/client-identifiers.json`）客户标识不入上游仓文本，故此处写 `<client>`。）
  `pnpm test` 绿（2 passed）。→ 客户端包由 `5ea2e4b` 硬编码进通用仓，违反「客户能力经装配点注入」架构；它是独立 bug，但会挡住本计划的验收门。
- CI = **GitHub Actions**（self-hosted，`.github/workflows/ci.yml`），`submodules: recursive` + `pnpm install --frozen-lockfile`。

## 前置确认（需拍板，默认按推荐执行）

1. **contract-config 解除 `private` 并发布** —— 会推翻该仓 CI 里「不发布 npm 制品」的书面决定（该注释本身写明「真要发版时再改 include」）。推荐：**解**，否则 mobile 无法按版本装它。
2. **ui-native 解除 `private` + 新建 CI** —— 推荐：**解**（mobile 8 处 import 依赖它）。
3. **删除本仓全部 8 个 submodule**（含无人使用的 `ui`/`hooks`）—— 推荐：**删**。

## 不做（YAGNI）

- 不迁移 `admin-web` / `desktop` / `mini-program` / `mobile-web`（各自独立立项）。
- 不发 `ui` / `hooks` / `charts`（本仓不用）。
- 不修 `i18n` 的 tag/version 不符（与本目标无关）。
- 不给这些包加 `tsc` 构建产物（它们一直是「直接发 TS 源码」的形态，先沿用）。

---

### Task 0: 修 baseline 红（客户包泄漏）

**Files:**
- Modify: `src/config/editions/extra.ts`
- Modify: `app/(main)/about.tsx:18,22,35`

- [ ] **Step 1: 确认 baseline 失败**

```bash
cd /home/weilai/dev/gitlab-mirror/lieshou-app-mobile
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm run typecheck
```
Expected: FAIL，`TS2307 @lieshoucloud/<client>/mobile` + `TS6133 theme`

- [ ] **Step 2: 给 `ProfileHome` 建注入槽（对齐 `PORTAL` 的既有做法）**

在 `src/config/editions/extra.ts` 末尾追加：

```ts
import type { ComponentType } from "react";
import type { CurrentUser } from "@lieshoucloud/contract-types/business/auth";

/** 个人驾驶舱（L3 个人域）的 props 契约（客户包实现方对齐此签名） */
export interface ProfileHomeProps {
  user?: CurrentUser;
  brandName: string;
  companyName?: string;
  version: string;
  editionId: string;
  onLogout: () => void;
}

/** 个人驾驶舱：客户仓 prepare 注入实现；generic 回落端默认卡片 */
export const PROFILE_HOME: ComponentType<ProfileHomeProps> | undefined = undefined;
```

- [ ] **Step 3: `about.tsx` 改用注入槽 + 删死代码**

删除 `about.tsx:18` 那条客户端包 import（`import { ProfileHome } from '@lieshoucloud/<client>/mobile';`；**提交信息/报告里不要复述客户标识**，client-guard 会拒），改为：

```tsx
import { PROFILE_HOME } from '../../src/config/editions/extra';
```

把原 `<ProfileHome ... />` 渲染处改为（generic 回落一个最小卡片，沿用 `edition` 已有的品牌信息）：

```tsx
{PROFILE_HOME ? (
  <PROFILE_HOME
    user={user ?? undefined}
    brandName={edition.brandName}
    companyName={edition.companyName ?? edition.slogan}
    version={APP_VERSION}
    editionId={edition.id}
    onLogout={() => void handleLogout()}
  />
) : (
  <View style={styles.fallback}>
    <Text style={{ color: theme.colors.onSurface, fontSize: 18 }}>{edition.brandName}</Text>
    <Text style={{ color: theme.colors.outline }}>{user?.username ?? '未登录'} · v{APP_VERSION}</Text>
    <Pressable onPress={() => void handleLogout()}>
      <Text style={{ color: theme.colors.primary }}>退出登录</Text>
    </Pressable>
  </View>
)}
```

并在 `styles` 里加 `fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 }`；
按需补 `View` / `Text` / `Pressable` 的 `react-native` import。

> `theme` 因此仍被使用，`TS6133` 自然消失；若确实变成未使用才删。

- [ ] **Step 4: 验证**

```bash
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm run typecheck   # → 0 error
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm run test        # → 2 passed
```

- [ ] **Step 5: 提交**

```bash
git add src/config/editions/extra.ts 'app/(main)/about.tsx'
git commit -m "fix(about): ProfileHome 改经 editions 注入槽，去客户包硬编码依赖"
```

---

### Task 1: 发布 `@lieshoucloud/contract-config@0.1.0`

**Files:**（仓：`~/dev/gitlab-mirror/lieshou-contract-config`）
- Modify: `package.json`
- Modify: `.gitlab-ci.yml`

- [ ] **Step 1: `package.json` 解私有 + 加重发配置**

三处改动：`"version": "0.0.0"` → `"0.1.0"`；删掉 `"private": true,`；在 `"types"` 之后加：

```json
  "publishConfig": {
    "registry": "https://nexus.ts.huntercat.cn/repository/npm-hosted/"
  },
```

> ponytail: 不加 `files` —— 包内全是 `src/` + `tsconfig.base.json` + `eslint.config.js`（exports 里引用的三个都在），npm 默认排除 `node_modules`，加了只是多一行要维护。将来混入杂物再加。

- [ ] **Step 2: CI 接入发布模板**

`.gitlab-ci.yml`：`stages: [verify]` → `stages: [verify, publish]`，并在文件顶部加：

```yaml
include:
  - project: huntercat-digital/huntercat-ai-kit
    ref: main
    file: /ci/npm-nexus.yml
```

同时删掉文件头「⚠️ 本仓不发布 npm 制品…」那一段注释（已不成立）。

- [ ] **Step 3: 本地门禁**

```bash
cd ~/dev/gitlab-mirror/lieshou-contract-config
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm install --frozen-lockfile
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm typecheck && pnpm lint && pnpm test
```
Expected: 全绿（`pnpm test` = vitest 全过）

- [ ] **Step 4: 提 MR 合 main**（main 受保护，无人可直推）

```bash
git checkout -b chore/npm-publish-2026-09
git add package.json .gitlab-ci.yml && git commit -m "chore(release): 接入 Nexus 发布（0.1.0）"
git push -u origin chore/npm-publish-2026-09 \
  -o merge_request.create -o merge_request.target=main -o merge_request.title="chore(release): 接入 Nexus 发布（0.1.0）"
```

- [ ] **Step 5: 合入后打 tag 触发发布**

```bash
git checkout main && git pull
git tag -a v0.1.0 -m "contract-config v0.1.0（首个 Nexus 发布）"
git push origin v0.1.0
```

- [ ] **Step 6: 验发布（匿名视角）**

```bash
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt \
  npm view @lieshoucloud/contract-config version --registry https://nexus.ts.huntercat.cn/repository/npm-group/
```
Expected: `0.1.0`

---

### Task 2: 发布 `@lieshoucloud/contract-api@0.2.0`

**Files:**（仓：`~/dev/gitlab-mirror/lieshou-contract-api`）
- 已存在 `ci/prepublish.sh`（把 `@lieshoucloud/i18n` 从 `workspace:*` 改写为已发布版本）→ 无需新建

- [ ] **Step 1: 核对依赖已在 hosted**

```bash
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt \
  npm view @lieshoucloud/i18n version --registry https://nexus.ts.huntercat.cn/repository/npm-group/
```
Expected: `0.0.1`（已发布，prepublish 会改写成 `^0.0.1`）

- [ ] **Step 2: 推本地未推的 0.2.0 bump**

```bash
cd ~/dev/gitlab-mirror/lieshou-contract-api
git log --oneline origin/main..HEAD          # → 应为 14b4f77 chore(release): 0.1.0 → 0.2.0
git checkout -b chore/release-0.2.0-nexus
git push -u origin chore/release-0.2.0-nexus \
  -o merge_request.create -o merge_request.target=main -o merge_request.title="chore(release): 0.2.0 接入 Nexus 发布"
```

- [ ] **Step 3: 合入后打 tag**

```bash
git checkout main && git pull
git tag -a v0.2.0 -m "contract-api v0.2.0（首个 Nexus 发布）"
git push origin v0.2.0
```

- [ ] **Step 4: 验发布**

```bash
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt \
  npm view @lieshoucloud/contract-api version --registry https://nexus.ts.huntercat.cn/repository/npm-group/
```
Expected: `0.2.0`

---

### Task 3: 发布 `@lieshoucloud/core-web@0.1.0`

**Files:**（仓：`~/dev/gitlab-mirror/lieshou-core-web`）
- 已有 `ci/prepublish.sh`（改写 `contract-api` / `contract-types` / `i18n`）与 `include: /ci/npm-nexus.yml` → **无需改任何文件**

- [ ] **Step 1: 确认三个依赖都已发布**（prepublish 会在缺依赖时中止）

```bash
export NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt
R=https://nexus.ts.huntercat.cn/repository/npm-group/
for d in contract-api contract-types i18n; do printf '%-16s ' $d; npm view @lieshoucloud/$d version --registry $R; done
```
Expected: `0.2.0` / `0.2.0` / `0.0.1`

- [ ] **Step 2: 打 tag 触发发布**

```bash
cd ~/dev/gitlab-mirror/lieshou-core-web && git checkout main && git pull
git tag -a v0.1.0 -m "core-web v0.1.0（首个 Nexus 发布）"
git push origin v0.1.0
```

- [ ] **Step 3: 验发布**

```bash
npm view @lieshoucloud/core-web version --registry $R    # → 0.1.0
```

---

### Task 4: 发布 `@lieshoucloud/ui-native@0.1.0`

**Files:**（仓：`~/dev/gitlab-mirror/lieshou-ui-native`）
- Modify: `package.json`
- Create: `ci/prepublish.sh`
- Create: `.gitlab-ci.yml`

- [ ] **Step 1: `package.json` 解私有 + 加重发配置**

同 Task 1 Step 1：删 `"private": true,`；`"types"` 之后加：

```json
  "publishConfig": {
    "registry": "https://nexus.ts.huntercat.cn/repository/npm-hosted/"
  },
```

- [ ] **Step 2: 新建 `ci/prepublish.sh`（改写两个 workspace 依赖）**

```bash
#!/usr/bin/env bash
# 发布前改写（由 ai-kit 的 ci/npm-nexus.yml 在发布第一步调用）
# workspace:* 原样打进 tarball 消费方装不上 → 换成 npm-hosted 上已发布的实际版本。
set -euo pipefail
: "${NPM_REGISTRY:?需要 NPM_REGISTRY（nexus npm-group）}"
for d in @lieshoucloud/contract-types @lieshoucloud/core-web; do
  v=$(npm view "$d" version --registry "$NPM_REGISTRY") || {
    echo "❌ $d 未发布到 Nexus（npm-hosted）—— 先发依赖再发本仓" >&2
    exit 1
  }
  npm pkg set "dependencies.$d=^$v"
  echo "  $d -> ^$v"
done
```

```bash
chmod +x ci/prepublish.sh
```

- [ ] **Step 3: 新建 `.gitlab-ci.yml`**（本仓此前完全没有 CI；`ai-kit` 模板用 `needs: [verify]`，所以 `verify` job 必须存在）

```yaml
# lieshou-ui-native 质量门禁 + Nexus 发布（GitLab CI · 2026-09）
#
# 本仓 dependencies 是 workspace:*，单独 clone 装不上 ⇒ verify 里 clone 兄弟仓到 open/
# 并生成临时 workspace（与 lieshou-core-web 的做法一致）。
# 发布（tag v*）统一走 ai-kit 模板；仓特异的依赖改写放 ci/prepublish.sh。
include:
  - project: huntercat-digital/huntercat-ai-kit
    ref: main
    file: /ci/npm-nexus.yml

stages: [verify, publish]

workflow:
  rules:
    - if: '$CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS'
      when: never
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH'
    - if: '$CI_COMMIT_TAG'

variables:
  GIT_SSL_CAINFO: /root/.m2/caddy-root.crt
  NODE_EXTRA_CA_CERTS: /root/.m2/caddy-root.crt
  NPM_REGISTRY: https://nexus.ts.huntercat.cn/repository/npm-group/
  COREPACK_NPM_REGISTRY: https://nexus.ts.huntercat.cn/repository/npm-group/

default:
  image: node:22-bookworm
  tags: [wqc]

before_script:
  - corepack enable && corepack prepare pnpm@9.12.0 --activate
  - pnpm config set registry "$NPM_REGISTRY"
  - mkdir -p open
  - |
    for r in contract-types core-web; do
      git clone --depth 1 "https://gitlab-ci-token:${CI_JOB_TOKEN}@gitlab.ts.huntercat.cn/huntercat-digital/lieshou-$r.git" "open/$r"
    done
  - printf 'packages:\n  - "."\n  - "open/*"\n' > pnpm-workspace.yaml

verify:
  stage: verify
  timeout: 20m
  interruptible: true
  script:
    - pnpm install --no-frozen-lockfile
    - pnpm typecheck
    - pnpm test
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_BRANCH'
    - if: '$CI_COMMIT_TAG'
```

> 注：`open/core-web` 自己还会 `git clone` 它的兄弟仓做 verify —— 这里用 `--depth 1` 单层克隆即可，不递归其 submodule（本仓 verify 不需要它）。

- [ ] **Step 4: 本地门禁**

```bash
cd ~/dev/gitlab-mirror/lieshou-ui-native
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm install --no-frozen-lockfile
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm typecheck && pnpm test
```
Expected: 全绿

- [ ] **Step 5: MR 合 main（main 受保护）**

```bash
git checkout -b chore/npm-publish-2026-09
git add package.json ci/prepublish.sh .gitlab-ci.yml
git commit -m "chore(release): 接入 Nexus 发布（0.1.0）"
git push -u origin chore/npm-publish-2026-09 \
  -o merge_request.create -o merge_request.target=main -o merge_request.title="chore(release): 接入 Nexus 发布（0.1.0）"
```

- [ ] **Step 6: 合入后打 tag + 验发布**

```bash
git checkout main && git pull
git tag -a v0.1.0 -m "ui-native v0.1.0（首个 Nexus 发布）" && git push origin v0.1.0
export NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt
npm view @lieshoucloud/ui-native version --registry https://nexus.ts.huntercat.cn/repository/npm-group/   # → 0.1.0
```

---

### Task 5: 本仓依赖声明改按版本

**Files:**
- Modify: `package.json:22-29`

- [ ] **Step 1: 替换依赖块**（4 个 `workspace:*` → 版本，并补上缺失的 `ui-native`）

```json
    "@lieshoucloud/contract-api": "^0.2.0",
    "@lieshoucloud/contract-config": "^0.1.0",
    "@lieshoucloud/contract-types": "^0.2.0",
    "@lieshoucloud/core-web": "^0.1.0",
    "@lieshoucloud/i18n": "^0.0.1",
    "@lieshoucloud/ui-native": "^0.1.0",
```

> `i18n` 的 `^0.0.1` 等于「只认 0.0.1」（0.0.x 的 caret 语义）—— 记在风险里，i18n 升版必须同步改这里。

- [ ] **Step 2: 删 workspace（本仓不再是 monorepo）**

```bash
git rm pnpm-workspace.yaml
```

- [ ] **Step 3: 提交**

```bash
git add package.json && git commit -m "chore(deps): 上游改按 Nexus 版本消费（弃 workspace:*）"
```

---

### Task 6: 清掉 `open/*` 解析与 submodule

**Files:**
- Modify: `tsconfig.json`
- Delete: `.gitmodules`、8 个 submodule

- [ ] **Step 1: `tsconfig.json` 删 `paths` 里的 8 条 `@lieshoucloud/*` 映射**（保留 `@/*`），并删掉 `exclude` 里的 `"open"` / `"open/**"`（保留 `"node_modules"`）

保留后应为：
```json
    "paths": {
      "@/*": ["./src/*"]
    }
```
```json
  "exclude": ["node_modules"]
```

- [ ] **Step 2: 摘除 submodule**

```bash
cd /home/weilai/dev/gitlab-mirror/lieshou-app-mobile
git submodule deinit -f --all
git rm -r --cached open/contract-api open/contract-config open/contract-types \
  open/core-web open/hooks open/i18n open/ui open/ui-native
git rm .gitmodules
rm -rf open .git/modules
```

- [ ] **Step 3: 验证工作区干净**

```bash
git status --short            # 只应有 tsconfig.json 的 M 与 open/* 的 D、.gitmodules 的 D
git submodule status          # → 无输出
```

- [ ] **Step 4: 提交**

```bash
git add tsconfig.json && git commit -m "chore: 摘除 open/* submodule 与 TS paths 兜底（上游已改 Nexus 版本消费）"
```

---

### Task 7: CI 去掉 submodule 拉取

**Files:**
- Modify: `.github/workflows/ci.yml:19-22`

- [ ] **Step 1: 改 checkout 步骤**

```yaml
      - name: Checkout
        uses: actions/checkout@v4
```

- [ ] **Step 2: 给出内网 CA**（`@lieshoucloud/*` 现在只能从 Nexus 装；之前走 workspace 符号链接不需要 CA）

```yaml
      - name: Install dependencies
        run: pnpm install --frozen-lockfile
        env:
          NODE_EXTRA_CA_CERTS: /usr/local/share/ca-certificates/lab-caddy-root.crt
```

> ⚠️ 该路径取自本机 `/usr/local/share/ca-certificates/lab-caddy-root.crt`；**执行时必须在 self-hosted runner 上核对真实路径**，核不到就换 `cafile=` 写进 runner 的 `~/.npmrc`。

- [ ] **Step 3: 提交**

```bash
git add .github/workflows/ci.yml && git commit -m "ci: 去掉 submodule 拉取，补内网 CA（依赖走 Nexus）"
```

---

### Task 8: 端到端验收

- [ ] **Step 1: 干净装（不碰 submodule、锁文件重生成）**

```bash
cd /home/weilai/dev/gitlab-mirror/lieshou-app-mobile
rm -rf node_modules
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm install
grep -c 'open/' pnpm-lock.yaml || echo "lock 中已无 open/* 引用"
```
Expected: 装成功；lock 中无 `open/` 链接项

- [ ] **Step 2: 门禁**

```bash
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm run typecheck   # → 0 error
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm run test        # → 2 passed
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm run lint        # ⚠️ baseline 本来就红
```

> ⚠️ `pnpm lint` 在切之前的 baseline 就 exit 1（`babel-transformer.js:21 no-undef __dirname`，`0abf27a` 引入）。本计划的 lint 门只能是「**不新增** error/warning」，别把它当作变绿的验收项；要真绿得另开一个修 `babel-transformer.js` 的小任务。

- [ ] **Step 3: 打包实测（本计划最大风险点）**

```bash
NODE_EXTRA_CA_CERTS=/home/weilai/.nexus-ca/caddy-root.crt pnpm run build   # expo export --platform all
```
Expected: 成功产出。**这一步验证 Metro 能否转译 `node_modules` 里的 TS 源码包**（这些包的 `main` 直指 `./src/index.ts`，之前全靠 workspace 符号链接 + `watchFolders`）。

- [ ] **Step 4: 写明证据**（`<环境>: <命令> → <结果>`），回填 ai-kit `releases/2026-09.json` 的 mobile 条目

- [ ] **Step 5: 更新文档**

- 本仓 `AGENTS.md`：删「Submodule 维护纪律」段，改为「上游版本消费」段（改上游 → 上游发包 → 本仓 bump 版本号）
- `huntercat-ai-kit/docs/superpowers/plans/2026-09-12-upstream-release-system.md` W3 那条「评估 `open/*` 冗余」打勾并链到本计划

---

## 风险与回退

| 风险 | 处置 |
| --- | --- |
| **Metro 转译 `node_modules` 的 `.ts` 失败**（Task 8 Step 3） | 首选：`metro.config.js` 白名单 `transformIgnorePatterns` 放行 `@lieshoucloud/*`。次选：这些包改 `tsc` 出 `dist`（大工程，另立项）。回退：本仓 revert Task 5–7 三个 commit，submodule 恢复 |
| **版本漂移带来行为变化** | 现在 pin 的 `contract-types` 是 `v0.1.0`（submodule `123b527`），而 hosted 上是 `0.2.0` —— 切换后代码确实会变。Task 8 的 test/build 就是抓它的门；真出问题可先发 `contract-types@0.1.1`（旧代码 + 新版本号） |
| **交付仓 pin 语义变化** | 交付仓 `pin.mjs inventory` 看不到 mobile 的上游版本了（改由本仓 `package.json` + lockfile 记账）。属预期变化，Task 8 Step 4 在 ai-kit 清单里记一笔 |
| **GH self-hosted runner 无内网 CA** | Task 7 Step 2 执行时现场核对路径；核不到则配 runner 的 `~/.npmrc` `cafile=` |
| **`contract-config` 发布推翻既有书面决定** | 前置确认 1；若不接受，则本仓保留 `open/contract-config` 一个 submodule（混合模式，其余照常） |
| 发布是**只增不改** | 已发版本不回滚（Nexus 上多几个制品是无害的）。回退只在本仓做 |

## 验收

- [ ] 4 个包在 npm-hosted 可匿名解析：`contract-config@0.1.0` / `contract-api@0.2.0` / `core-web@0.1.0` / `ui-native@0.1.0`
- [ ] 本仓 `git submodule status` 无输出；`grep -r open/ tsconfig.json pnpm-workspace.yaml package.json` 无命中
- [ ] 本仓 `pnpm install && typecheck && test && build` 全绿（无 submodule、纯 Nexus 安装），`pnpm lint` **不新增**报错
- [ ] ai-kit 的 W3 条目已勾选并链接本计划

## 执行记录 / 附随跟进项

### Task 0（已完成）
- `26ac54a`：`PROFILE_HOME` 注入槽 + generic 回落卡片；`app/(main)/about.tsx` 去客户端包硬编码。
- `54a644d`：review 发现「契约不能声明在会被 prepare 整份覆盖的 `extra.ts` 里」→ 新建 `src/config/editions/profile-home.ts` 存 `ProfileHomeProps`，`extra.ts` 只 `import type`。
- 证据：`pnpm run typecheck` exit 0；`pnpm run test` 2 passed；`npx eslint 'app/(main)/about.tsx' src/config/editions/` exit 0。

### Task 0B（上游仓去客户化）已完成
`6f2af12` + `0f05741` + `d7994f7`（同一分支）：
- `app/_layout.tsx`：硬编码 `require('@lieshoucloud/<client>/industry')` + `initIotApi` + try/catch **整段删除**，改为 `INDUSTRY_INIT?.(api)`；`extra.ts` 新增 `INDUSTRY_INIT: ((api: ApiClient) => void) | undefined`。顺带修掉一个潜伏缺陷：原注释自称「非字面量 require」，实际是**字面量**，Metro 会静态解析 → generic 仓根本 bundle 不了（try/catch 只拦运行时不拦打包）。
- `app/portal.tsx`：门户兜底功能卡从客户行业业务改为中性通用平台能力（待办审批/工作台/通讯录/消息通知，四条均对得上 core-web 的 approval/workbench/contact/notification 真实能力）。
- `.gitignore` / `AGENTS.md` / `README.md` / 注释：中性化；删掉 README 里两个**不存在的文件**引用（`src/config/industry.ts`、`src/config/workbench.ts`）。
- 证据：`pnpm run typecheck` exit 0；`pnpm run test` 2 passed；`npx eslint app src` 0 error；`guard-client-content.mjs --tree HEAD` 由 **1 处 hard 命中 → 0**；`git grep -nE '@lieshoucloud/(legalmind|dwjk|jiangcai|xiehui)'` 零命中。

### ⚠️ 跟随项 A：客户交付仓的 prepare 模板必须同步（否则编译期报错 / 静默退化）
各客户交付仓 `deploy/prepare.mjs` 的 mobile 段目前只生成 `EXTRA_TABS / EXTRA_HIDDEN / BRAND / API_BASE / PRIMARY_COLOR`（实测 7 个交付仓 `PROFILE_HOME` / `INDUSTRY_INIT` / `PORTAL` / `TENANT_CODE` 命中为 0）。由于 prepare 会把 `src/config/editions/extra.ts` **整份覆盖**，后果分两种：

| 缺失的槽位 | 后果 |
| --- | --- |
| `PROFILE_HOME`、`INDUSTRY_INIT` | **编译期显式失败**（`app/_layout.tsx` / `about.tsx` 是具名 import，`tsc` 报 TS2305）——这是期望的「漏注入 = 大声失败」 |
| 导出了但值为 `undefined`（模板写错值而非漏字段） | 静默跳过对应能力（上游无法区分「generic 构建」与「客户忘了注入」，此判断属客户仓 CI 责任） |
| `PORTAL` / `TENANT_CODE` | 静默回落 generic 默认（数据槽，无编译期约束） |

**动作**：客户仓 mobile 段补 `export const PROFILE_HOME`（从 `./profile-home` import 契约，不得重新定义类型）与 `export const INDUSTRY_INIT`，并加一条 prepare 后 `pnpm typecheck` 的断言。

参考实现形状（客户仓生成文件里）：
```ts
import type { ApiClient } from "@lieshoucloud/contract-api";
import type { ProfileHomeProps } from "./profile-home";
import { ClientProfileHome } from "@lieshoucloud/<client>/mobile";

export const PROFILE_HOME: import("react").ComponentType<ProfileHomeProps> = ClientProfileHome;
export const INDUSTRY_INIT = (api: ApiClient) => {
  require("@lieshoucloud/<client>/industry").initIotApi(api);
};
```

### ⚠️ 跟随项 A2：产品身份待决（本仓）
`app.json` 的 `expo.name` 仍是 **「物联网云平台」**（仓库由 Pro/IoT 端骨架演进而来），`assets/logo.png`（深蓝 `#005d9a`）被 icon/splash/adaptive 三处引用、`logo-grid.png` 与 `splash-icon.png` 内容重复（md5 一致）。改与不改都会影响 13 个交付仓的打包产物 → **需人拍板**，本轮不动。

### ⚠️ 跟随项 B：pre-existing 客户标识残留（与本计划无关，但会被 client-guard `--tree` 扫到）
`app/_layout.tsx` 4 处 + `app/portal.tsx` 1 处（历史提交引入）。按 `--range` 推送不受影响；若该仓接上 `--tree` 门禁会红。建议单独立项清理（`app/_layout.tsx` 那段行业包 `require` 的 try/catch 属旧的同类装配点写法，可一并考虑搬到槽位）。

### ⚠️ 跟随项 C：`pnpm lint` 的 pre-existing 红
`babel-transformer.js:21 no-undef __dirname`（`0abf27a`）。与本计划无关，但 Task 8 的 lint 门要按「不新增」口径判。
