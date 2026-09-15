# Android 真机开发调试环境（honor-wsl）设计

> 2026-09-15 · 对应需求："本地直连安装调试"（路线 ②：正规克隆 + 本机工具链）

## 目标与验收

**目标**：在用户自己的开发机 `honor-wsl`（WSL2 · Ubuntu 24.04）上，把 `lieshou-mobile`（Expo 57 / RN 0.86 · CNG）构建成 **debug 包安装到真机**，并让 App **直连 Metro** 调试（不走 `adb reverse` USB 隧道）。

**验收标准**：

1. `honor-wsl` 上 `expo run:android` 能成功出包并安装到 PKT110（Android 16 / arm64-v8a）。
2. App 启动后首屏渲染，Metro bundle 通过 `100.64.0.7:8081`（tailnet 直连）加载。
3. 改一行代码，真机热更快照生效。
4. 登录失败是**预期**：`API_BASE` 回落 `https://dev.lieshoucloud.huntercat.cn`（已确认 DNS 不存在），本期不接后端。

## 拓扑与通道

```
[honor-wsl .7]                      [Windows LAPTOP-BE9ESJM5]        [PKT110 .36]
 repo ~/projects/lieshou-app-mobile   adb server :5037  ──USB──►   Expo dev 包
 JDK21 + SDK android-36 + NDK 27.1        (mirrored: localhost 互达)      └─ 直连 Metro
 Gradle 9.3.1 + Metro :8081 ◄────────────── tailnet (ACL: tag:phone → .7:8081)
```

- **构建**在 WSL 内；**adb 借用 Windows 侧 server**（`ADB_SERVER_SOCKET=tcp:127.0.0.1:5037`，mirrored 模式 localhost 直通，已实测设备可见）。
- **Metro 直连**：手机与 WSL 都是 headscale 节点，走 tailnet（`100.64.0.7:8081`），已加 ACL。
- **代码**从 GitLab 正规克隆（SSH `:22220`），submodule 递归。

## 前置条件（本期已落实）

| 项 | 状态 |
|---|---|
| ACL：honor 三台 → `tag:gateway`:80,443,22220（GitLab + Nexus） | ✅ headscale commit `80ae050` |
| ACL：`tag:phone` → `100.64.0.7:8081`（Metro 直连） | ✅ 同 commit |
| WSL SSH 公钥注册进 GitLab 账号 FutureWL（`honor-wsl-20260915`, key id=12） | ✅ 临时 `api` token 用完即吊销 |
| 仓库克隆到 `~/projects/lieshou-app-mobile`（HEAD `8f48d96` = origin/main） | ✅ 8 个 submodule 递归到位 |
| JDK / cmdline-tools / NDK / cmake / Gradle / pnpm install | 本期执行 |
| Windows 侧 OpenSSH + adb | ✅ 见 AGENTS.md 记忆 |

## 工具链版本（与 .30 上已验证成功的构建对齐）

- Gradle **9.3.1**（wrapper 自带，首次下载 ~1.5GB 依赖）
- compileSdk/targetSdk **36**、minSdk **24**（来自已成功产出的 `app-debug.apk` 元数据）
- NDK **27.1.12297006** + cmake **3.22.1**（`.cxx` 证据：reanimated/worklets 需要编译 C++）
- JDK：装 apt `openjdk-21-jdk-headless`（与 .30 成功案例一致；Gradle 9 要求 ≥17）
- Node：WSL 已有 `~/node/bin`（v22.23.1，匹配 `.nvmrc` = 22）

## 步骤

1. `honor-wsl`：apt 装 JDK 21；从 `.30` 同步 `cmdline-tools/latest`（WSL SDK 里原本没有）。
2. `sdkmanager` 装 `ndk;27.1.12297006` + `cmake;3.22.1`，接受 licenses；设 `ANDROID_HOME=~/android-sdk`。
3. 仓库内 `pnpm install`（公网 registry，无 `.npmrc` 覆盖）。
4. `ADB_SERVER_SOCKET=... npx expo run:android` → prebuild（生成 `android/`，已 gitignore）+ Gradle 构建 + `adb install`。
5. 手机上设 dev server host 为 `100.64.0.7:8081`（dev 菜单 → Settings），验证 bundle 加载与热更。

## 风险与回退

| 风险 | 回退 |
|---|---|
| Gradle 首次下载慢/断 | 重跑（增量），或从 .30 的 `~/.gradle` 同步 caches |
| JDK 21 与 AGP 不兼容 | 换 `openjdk-17-jdk`（Gradle 9 也支持） |
| 手机上 Clash 劫持 tailnet 流量 | 在 Clash 里给 `100.64.0.0/10` 加直连规则，或临时关闭 |
| 直连不通 | 退回 `adb reverse tcp:8081 tcp:8081`（USB 隧道，功能等价） |
| 内存吃紧（15G） | 构建时不同时跑其他重型任务；Gradle daemon 限制 `-Dorg.gradle.jvmargs=-Xmx3g` |

## 不做（本期边界）

- 不接后端、不改 `API_BASE`、不动 `app.json` 身份（「物联网云平台」待办另议）。
- 不 bump 版本号（`0.0.1` / `versionCode 1` 保持）。
- 不碰交付仓 pin 与 `deploy/prepare.mjs`（prepare 补槽是独立立项）。
- 不动 iOS（下一阶段用 macOS 那台）。
