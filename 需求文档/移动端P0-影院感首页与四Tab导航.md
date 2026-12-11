# P0 移动端影院感首页 + 四 Tab 导航

## Context

原型 `需求文档/移动端布局美化原型.html` 01/02 节（影院感首页信息流、底部导航），参考爱奇艺/优酷/腾讯视频夜间模式。P0 目标：移动端从桌面骨架（侧栏 + 三 tab：影视/解析/设置）升级为**暗色影院风首页 + 四 tab**（首页/片库/解析/我的），全部落在 `isMobile` 分支内，桌面零影响。

原型「待定稿」已拍板：

- 主题：**暗色影院感**，主色沿用应用绿（TDesign 品牌色）。
- TabBar：**4 tab**，「片库」独立成 tab。
- Hero：站点无推荐接口时**降级为横滑行**，不阻塞首页。

目标：移动端默认进入 `/home` 信息流首页；桌面侧栏与页面结构原样。

## 方案

### 1. 暗色主题（全局）

- `installMobileBridge`（Vue 挂载前）给 `<html>` 打 `theme-mode=dark`，首屏不闪白。
- setting store 的 `displayTheme` getter：移动端把 `SYSTEM` 解析为 **dark**——WebView 的 `prefers-color-scheme` 跟随系统而非 app，不可靠；显式 Light/Dark 选择仍生效（P2 将其做成用户可选项）。
- 复用 TDesign `[theme-mode=dark]` 全套变量 + 绿色品牌，**零新调色**。

### 2. 路由与 TabBar

- 新增 mobile-only `/home` 路由（`pages/home/index.vue`），挂 Base 布局下、`orderNo: -1`，桌面菜单不出现。
- `RouteMeta.mobileTitle`（新）：Film→片库、Setting→我的；`TabBar.vue` 读 `meta.mobileTitle ?? meta.title`，桌面 SideNav 仍只读 `title`，行为不变。
- 四 tab：首页（/home）/ 片库（/film）/ 解析（/parse）/ 我的（/setting）。

### 3. 首页信息流 `src/renderer/src/pages/home/index.vue`

**零新后端接口**，全部复用现有 API：

- `fetchSiteActive` 取默认站点；`fetchCmsHome`（推荐频道 `tid=''`）→
  - Hero = `recList[0]`（大卡 + 站点来源角标 + 1080P/更新角标）；
  - 正在热播 = `slice(1,9)`，16:9 横滑行；
  - 猜你喜欢 = `slice(9,21)`，三列海报网格。
- 分类频道：按关键词（电影/剧集/连续剧/动漫/动画/综艺/短剧）匹配站点分类，最多 5 个 section（`pages/home` i18n 标题）。
- 频道切换 → `fetchCmsCategory` + `InfiniteLoading`（以 identifier 重挂载），触底追加，结束显示 Load Complete。
- 历史/收藏底部 sheet：`fetchHistoryPage` / `fetchStarPage` 取行，点击 `fetchCmsDetail` → player 续播。
- 无站点态：仅当站点列表本身为空才拦截并给「去配置」弹窗；默认站点为空时**兜底 `list[0]`**（commit 872f93a9 真机修复——此前把「无 default」误当「未配置」）。

### 4. mock-cms 扩展（E2E 配套）

`packages/mobile-shell/scripts/mock-cms.mjs` 扩到四分类（电影/剧集/动漫/综艺）+ 生成 30 条 vods（picsum seed 占位图），撑起 hero/横滑行/网格/多 section 的截图验收；vod 1/2 的 `vod_pic` 留空以验证 LazyBg 占位。

### 5. 已知遗留（转 P1）

- 历史/收藏 sheet 初版用 `<t-popup>` **默认插槽**承载内容 → 整块常驻文档流（P1 用 teleport 修复）。
- 首页内站点抽屉、影视页筛选链、`defaultSite` 持久化 → P1。

## 关键文件

- `src/renderer/src/utils/platform.ts`（boot dark）
- `src/renderer/src/store/modules/setting.ts`（SYSTEM→dark）
- `src/renderer/src/router/modules/homepage.ts`（/home + mobileTitle）
- `src/renderer/src/layouts/components/TabBar.vue`
- `src/renderer/src/pages/home/index.vue`（新，~840 行）
- `src/renderer/src/types/interface.d.ts`（RouteMeta）
- `src/shared/locales/lang/{zh-CN,zh-TW,en-US}/pages/home.ts`
- `packages/mobile-shell/scripts/mock-cms.mjs`

## 验证（2026-12-11，commit 7766480e，前置原型 commit 70bb43f8）

- 模拟器 E2E：暗色全页、4 tab、feed 五频道切换、频道网格 + Load Complete、卡片 → HLS 播放、历史 sheet 真实行 → 续播、收藏空态；film/parse/setting 三页暗色。
- `pnpm lint` + 71 tests 绿；桌面冒烟无变化（SideNav 原样、mobileTitle 不被桌面读）。
- 后续修复 commit 872f93a9：home feed 无默认站点时回落到首个活跃站点。
- 结论：P0 交付验收通过，进入 P1。
