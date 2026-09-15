# iOS 真机联调 runbook（iPad / iPhone）

> 2026-09-15 实测记录（iPad 6th gen · iPadOS 17.7.11）。踩了 4 个坑，每个的**现象都很误导**，照这里走可省半天。

## 拓扑（本次实测的那套）

```
iPad ──WireGuard(10.200.0.3)──▶ edge-01 ──MASQUERADE(100.64.0.1)──▶ tailnet ──▶ ubt-ofc-weilai(.30)
                                                                              ├─ :8082 Metro（iOS bundle）
                                                                              └─ :9000 API 网关
```

构建机：**honor-macos**（VMware 里的 macOS 26.6 + Xcode 26.6 + CocoaPods 1.17）。
Metro/后端都在 `.30`；iPad 通过 WireGuard 进 tailnet 直连 `.30`（不依赖局域网）。

## 坑 1 · ATS：`NSAllowsLocalNetworking` 会「吃掉」`NSAllowsArbitraryLoads` ★最坑

Expo prebuild 生成的 `ios/<app>/Info.plist` 默认是：

```xml
NSAllowsArbitraryLoads  = false
NSAllowsLocalNetworking = true
```

iOS 10+ 的规则：**两者同时存在时 `NSAllowsArbitraryLoads` 被忽略**。而 tailnet 的 `100.64.0.0/10` 是 CGNAT，
不算 “local networking”（该键只覆盖 `.local`、无限定主机名、link-local），
于是明文 HTTP 在**建连之前**就被 ATS 拦掉。

**误导性现象**：App 控制台打印了 `[RCTMultipartDataTask] GET http://…`，但抓包在对端
**一个包都收不到**（不是超时，是压根没发出去）；Metro 侧也没有任何请求记录。

**修**：删掉 `NSAllowsLocalNetworking`（只留 `NSAllowsArbitraryLoads = true`），或给目标 IP 加
`NSExceptionDomains`。注意 `ip.txt` 用 `192.168.x`（RFC1918）时不会踩这个坑 —— **只在 tailnet / CGNAT / 公网 IP 下暴露**。

## 坑 2 · `React-Core-prebuilt` 下 `ip.txt` / `RCTBundleURLProvider` 不生效 → “No script URL”

RN 0.86 默认用**预编译的 `React-Core-prebuilt`**（debug / release 两种 flavor，按 configuration 换）。
`RCTBundleURLProvider` 的逻辑跑在 Meta 编好的二进制里，`#if RCT_DEV`、默认端口都是**预编译时定死的** →
真机 Debug 构建取不到 packager 地址时，红屏就是：

```
No script URL provided. Make sure the packager is running or you've bundled your app.
```

**绕过**（改生成物、不入库）：在 `ios/<app>/AppDelegate.swift` 的 `bundleURL()` 里显式返回 dev bundle URL：

```swift
override func bundleURL() -> URL? {
#if DEBUG
    if let forced = URL(string: "http://<metro-host>:<port>/.expo/.virtual-metro-entry.bundle?platform=ios&dev=true&minify=false") {
      return forced
    }
    return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: ".expo/.virtual-metro-entry")
#else
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
}
```

备选：`RCTBundleURLProvider.mm` 的 `serverRootWithHostPort()` 支持 `ip.txt` 里直接写 `host:port`
（含冒号则原样使用），所以若 `ip.txt` 路径可靠，只改 `ip.txt` 即可（不必改 Swift）。

## 坑 3 · headless（SSH）构建：`codesign … errSecInternalComponent`

SSH 会话里 codesign 拿不到 login keychain 的私钥。修法（把「解锁 + 构建」放**同一条命令**里，
因为 VM 屏幕一睡 keychain 会再锁）：

```bash
security unlock-keychain -p "<keychain 密码>" ~/Library/Keychains/login.keychain-db
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "<keychain 密码>" ~/Library/Keychains/login.keychain-db
xcodebuild …
```

（keychain 密码为空的机器直接 `-p ""`。）

## 坑 4 · `pod install` 拉 hermes 被墙

`hermes-engine` podspec 从 GitHub / Maven Central 取件，国内不通，报：

```
fatal: unable to access 'https://github.com/facebook/hermes.git/': Could not resolve host: github.com
[!] Failed to load 'hermes-engine' podspec
```

podspec 自带镜像开关（`hermes-utils.rb` 的 `ENTERPRISE_REPOSITORY`，默认 `https://repo1.maven.org/maven2`）：

```bash
export ENTERPRISE_REPOSITORY=https://maven.aliyun.com/repository/central
pod install
```

阿里云有 `com/facebook/hermes/hermes-ios/<ver>/hermes-ios-<ver>-hermes-ios-debug.tar.gz`；
hermes 版本看 `node_modules/react-native/sdks/.hermesversion`。Mac 上亦需先修 DNS
（VMware NAT 网关 `192.168.255.2` 不代理 DNS → `networksetup -setdnsservers Ethernet 223.5.5.5 114.114.114.114`）。

## 调试通道

| 需求 | 命令 / 位置 |
| --- | --- |
| 断点 / Console / React 组件树 / Network | Chrome 打开 Metro 的 fusebox 前端：<br>`URL=$(curl -s http://<metro-host>:8082/json/list \| jq -r '.[0].devtoolsFrontendUrl')`<br>`http://<metro-host>:8082$URL`<br>⚠️ `device=` 参数**每次 App 重启都变**，重启后重新生成 |
| JS `console.log` / 报错 | Metro 终端 |
| iOS 原生日志（NSLog / 异常） | `xcrun devicectl device process launch --device <UDID> --console <bundleId>` |
| dev menu（Reload / DevTools） | 真机**摇一摇** |
| 安装 | `xcrun devicectl device install app --device <UDID> <app.app>` |
| 启动 | `xcrun devicectl device process launch --device <UDID> <bundleId>` |

## 构建顺序（照抄）

```bash
cd <repo>
pnpm install
npx expo prebuild -p ios          # 生成 ios/ 并 pod install（记得先 export ENTERPRISE_REPOSITORY）
# 按需改 ios/<app>/Info.plist（坑 1）与 AppDelegate.swift（坑 2）
security unlock-keychain …        # 坑 3
xcodebuild -workspace ios/<app>.xcworkspace -scheme <app> -configuration Debug \
  -destination "generic/platform=iOS" -derivedDataPath ios/build -allowProvisioningUpdates build
xcrun devicectl device install app --device <UDID> ios/build/Build/Products/Debug-iphoneos/<app>.app
```

`-allowProvisioningUpdates` 会用 Xcode 里已登录的 Apple ID 自动创建描述文件（bundleId 需与
`app.json` 的 `expo.ios.bundleIdentifier` 一致）；首次会自动注册当前连接的设备。
