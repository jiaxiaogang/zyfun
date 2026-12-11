# iOS 移植方案(zyfun 独立 App)

> 对应 Android 移植方案 B(Capacitor 壳 + 嵌入 nodejs-mobile v24 Fastify 后端)的 iOS 对应物。
> 现状:**POC 已通过**(2026-12-11,iOS 26.5 模拟器;矩阵 B 16 PASS / 0 FAIL 对标桌面基线);桌面与 Android 全链路已交付且零影响。
> 更新:2026-12-11。

## 一、可行性结论

**技术上可行,约 70% 直接复用**;新增成本集中在 iOS 原生启动层与分发流程。

| 层                                                    | 复用情况                                                                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| mobile-backend(Fastify/SyncBridge/DB/迁移/npminstall) | **100% 复用**——esbuild bundle 平台中立;`driver.ts` shim 本就是 node:sqlite,不涉 better-sqlite3;`ZYFUN_FILES_DIR`/`ZYFUN_LOCALE` 靠 env 注入 |
| 渲染层(TabBar/播放页/影视页 UX/boot gate)             | **100% 复用**——`isMobile` 由 `.env.mobile` 驱动(`VITE_MOBILE=1`),`ensureBackendReady()` 健康轮询平台无关                                    |
| www/nodejs 组装(sync-node)                            | **复用**——dist + main 清单 + npminstall 闭包去 symlink;`cap sync android` → `cap sync ios`                                                  |
| 原生启动层                                            | **重写**(Android 用 hampoelz 插件反射,iOS 插件是 stub)                                                                                      |
| 文件导入/导出、沉浸式全屏、横竖屏                     | 全量阶段重写(现 Kotlin/SAF 桥为 Android 专属)                                                                                               |

## 二、POC 验证结果(2026-12-11,iPhone 17 / iOS 26.5 模拟器)

| 验证项                                             | 结果                                                                                                                                                                                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 引擎启动                                           | ✅ `AppDelegate.didFinishLaunching` 反射调 `ZyfunNodeRunner.start()` → 后台线程 `node_start`;`process.platform=ios`、`node=24.20.0`、`mobile=24.20.0-0`                                                                            |
| 矩阵 A(真实后端 `dist/main.mjs`)                   | ✅ health 200;site INSERT/READ/UPDATE/set-default(node:sqlite + drizzle + 迁移);cms init/home/search(出站 fetch 到 mock-cms,搜回 mock 影片);**数据跨重启持久**                                                                     |
| 矩阵 B(poc harness,`ZYFUN_ENTRY` → `poc/main.mjs`) | ✅ **16 PASS / 0 FAIL**,对标桌面 16-PASS 基线:ESM TLA、worker roundtrip、**Atomics.wait in worker**(SyncBridge 核心)、远程同步 fetch(816ms)、workerpool、node:sqlite、drizzle、intl、unicode regex、axios/undici、fastify loopback |
| WebView E2E                                        | ✅ boot gate 过;TabBar/影视页渲染;mock-cms 站点卡片与 mock 影片卡片(home/category 数据经后端出站 fetch)                                                                                                                            |
| 桌面回归                                           | ✅ 桌面 dev 起、Fastify health 200、正常关闭;改动不触桌面代码路径                                                                                                                                                                  |
| 桌面 poc 基线复验                                  | ✅ 16 PASS / 0 FAIL(worker 路径修复后)                                                                                                                                                                                             |

**POC 期间发现并修复的上游问题**(修在 mobile-backend,非 iOS 下游 hack):

1. **esbuild worker 输出路径错位**:workers 发到 `dist/workers/`,而 poc 从自身 bundle 位置(`dist/poc/`)相对解析 → 桌面/移动双端同崩。修复:输出改 `poc/workers/`。
2. **`sync_fetch_package` 检查在嵌入运行时会拉起宿主 App 二进制**(execFileSync + `process.execPath`)→ iOS 单实例策略会杀掉 harness。修复:`process.versions.mobile` 存在时先行 SKIP(与 Android 的 SKIP 语义一致)。

**POC 期间的 iOS 侧事实修正**(与 Android 不同,实现时注意):

- Capacitor bridge 插件的 `load()` **不会**在启动时触发(实测 Application Support 未建)→ 引擎启动主路径是 `AppDelegate` 反射调用;`NodeJSPlugin.load()` 保留为次要路径(单启 guard 去重)。
- bundle 内 nodejs 项目在 `App.app/public/nodejs`(cap sync 的 webDir 布局),不是 `App.app/nodejs`。

## 三、已确认的关键事实(2026-12-11 核实)

### 引擎(digidem/nodejs-mobile)

- v24.20.0-0 发布 `nodejs-mobile-ios-24.20.0-0.zip`(39MB):`NodeMobile.xcframework` 含 **ios-arm64(设备)+ ios-arm64-simulator** 双 slice,带 module.modulemap,Swift 可直接 `import NodeMobile`;另含完整 `include/node` 头文件(供原生模块编译)。
- 入口唯一:`NodeMobile.h → int node_start(int argc, char *argv[])`;调用阻塞所在线程(=事件循环),须跑在专用后台线程。
- full flavor 保留 **ICU、inspector、node:sqlite、TS type-stripping**(Android lite 的小 ICU 问题在 iOS full 上不存在)。
- iOS 保持标准 V8 ABI(无指针压缩)→ 未来 better-sqlite3 交叉编译无 V8 ABI 坑。
- iOS 上 `TMPDIR`/`HOME` 系统已设好(无 Android AT_SECURE env 坑);持久数据放 `Library/Application Support`(默认不存在需自建)。
- child_process 不可用(与 Android 同;npminstall 只需 require.resolve,不受影响)。

### 壳(Capacitor 8 + WKWebView)

- **hampoelz/capacitor-nodejs 的 iOS 是 7 行 stub**(README 明写 coming soon)→ 自写 app-local Swift 启动层(约百行),不做插件补丁。
- Capacitor 8 默认 **SPM** 模式(非 CocoaPods);capacitor-nodejs 无 Package.swift 被排除出 iOS 构建(stub 天然不进包)。
- NodeMobile 嵌入 = SPM `binaryTarget`(xcframework),由 `patch-runtime.mjs` 幂等注入 `CapApp-SPM/Package.swift`。
- loopback 明文放行 = `server.iosScheme: 'http'` + Info.plist `NSAppTransportSecurity → NSAllowsLocalNetworking`(与 Android `androidScheme`/`network_security_config` 同款镜像解法);后端 CORS 已是 `origin: true`(反射 + credentials)。
- 模拟器与宿主共享 loopback:后端监听 127.0.0.1:9978,**宿主 curl 直连**,mock-cms(127.0.0.1:19977)模拟器直接可达(比 Android 的 10.0.2.2 简单)。
- 模拟器开发迭代:app 容器就是宿主文件系统(`xcrun simctl get_app_container` 直写),等价 Android 的 tar-over-adb 调试通道。

### 环境

- Xcode 26.6 + iOS 26.5 模拟器全套(iPhone 17 等);Apple M4 Pro(arm64,xcframework 的 arm64-simulator slice 原生可跑;**Intel Mac 跑不了**,xcframework 只有 arm64 slice)。

## 四、POC 范围(当前)

**做**:引擎起 + `process.version` 带 mobile 标记、真实后端 health/site CRUD(node:sqlite + 迁移)、M0 能力矩阵对标桌面 16-PASS(`poc/main.mjs`,`SYNC_NODE_INCLUDE_POC=1` 打包带 poc/)、WKWebView boot gate + UI、mock-cms E2E、桌面回归。

**明确不做(全量阶段)**:better-sqlite3 iOS 交叉编译、真机签名/分发($99 账号或 7 天免费签)、SAF 导入导出桥、沉浸式全屏/横竖屏原生层、`zyfunNative` JS 桥 iOS 等价、release 构建。

## 五、改动清单

| 位置                                        | 内容                                                                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/mobile-shell/capacitor.config.ts` | `server.iosScheme: 'http'`                                                                                                                             |
| `ios/App/App/Info.plist`                    | `NSAllowsLocalNetworking`                                                                                                                              |
| `scripts/patch-runtime.mjs`                 | iOS 段:下载 iOS zip(gh-proxy,缓存 `~/.cache/zyfun-mobile/`)→ 解包 xcframework 到 `ios/App/` → 幂等注入 `CapApp-SPM/Package.swift`(binaryTarget + 依赖) |
| `ios/App/App/NodeRunner.swift`              | 首启拷 bundle `public/nodejs` → Application Support;setenv 三件套;后台线程 `node_start`;单启 guard;`AppDelegate` 接线                                  |
| `scripts/push-node-ios.mjs`                 | simctl 直写容器 + terminate/launch                                                                                                                     |
| `scripts/sync-node.mjs`                     | `SYNC_NODE_INCLUDE_POC=1` 时保留 `poc/`(默认关,Android 零影响)                                                                                         |
| `package.json`                              | `cap:sync:ios`、`ios:build` scripts                                                                                                                    |

## 六、风险与预案

1. **`node_start` argv 的 C 字符串生命周期**(strdup)——社区标准模式成熟,编译期可验证。
2. **cap sync 可能重写 `CapApp-SPM/Package.swift`**——patch 幂等,`ios:build` 前强制跑一次 patch。
3. **WKWebView loopback 细节**——若 origin 行为有差,排查 CORS 反射 origin(已是 `origin: true`)。
4. **退后台挂起**(iOS 系统行为)——自用场景可接受,文档明示。
5. **真机分发是流程问题非技术问题**——需 $99/年开发者账号(Ad Hoc 100 台 / TestFlight)或免费签 7 天重签。

## 七、全量移植路线(POC 验证后)

1. **M1 等价**:NodeRunner 完善(项目提取 app-update 门、`ZYFUN_ENTRY` 正式化)→ 真机跑通(签名)。
2. **原生桥**:iOS 等价 `zyfunNative`——全屏(状态栏可藏,home indicator 仅上滑临时)、横竖屏 lock(@capacitor/screen-orientation iOS 实现)、SAF → UIDocumentPicker 导入导出、剪贴板。
3. **验证**:迁移 shim 全套、播放全链路、真机验收。
4. **交付**:TestFlight 或 Ad Hoc 包。
