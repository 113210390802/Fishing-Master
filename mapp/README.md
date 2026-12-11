# Discourse 微应用接入

可以接入 `mapp-developer-guide` 描述的 Discourse 微应用平台。Canvas 2D 场景、Three.js 手臂与钓具、横屏输入、金币装备、耐力搏鱼和低概率意外挂鱼都复用现有实现。根目录 `index.html` 继续支持浏览器直接打开。

本目录是接入配置和说明；运行文件由游戏源码构建，不维护第二套游戏。

## 构建与打包

正式发布配置保存在 `mapp/release.json`，应用 ID 为 `01a2402a-75f4-7c8a-951e-ed26018fc051`，当前版本 `1.0.2`，上传 ZIP 必须严格小于 4096 KiB。

```powershell
node tools/build-mapp.mjs --release
node test/mapp-browser.cjs --release
```

发布构建需要 Sharp（与 Logo 导出工具相同）；可安装 `sharp`，或用 `SHARP_MODULE` 指向已有的模块目录。首次构建会逐张编码图片，后续复用 `.test-artifacts/mapp-image-cache/` 中按源文件和编码参数校验的缓存。Sharp 只用于构建，不进入运行包。

**上传文件：`dist/mapp-release/package/app.zip`。** 该包由官方 SDK 打包；超出配置的大小预算会使构建失败并移除超限 ZIP。`dist/mapp-release/build-report.json` 记录精确字节数、KiB、SHA-256 和压缩参数。`package.json` 是构建元数据，不上传。

当前发布包保存在 [`releases/1.0.2/app.zip`](../releases/1.0.2/app.zip)，随源码提交，可直接用于上传。大小为 4,050,369 字节（3955.44 KiB），SHA-256 为 `edee86a5c04ffa1cf676282cf1ec44b634ae9473b86c78b8a4a497d782042c69`。本地发布包检查 73 项、离线完整游玩检查 50 项通过；新版仍需上传平台沙箱验证。

`1.0.2` 固定游戏外壳和导航的高度，图鉴、钓具、手记在各自页面内滚动，避免长内容撑高平台容器。保留手机横屏与旋转布局，窗口调整时重新适应可用空间；旋转后的列表将触摸位移映射到画面坐标，滑动不会误开鱼类详情。移除平台主题对游戏颜色的覆盖，导航使用游戏原本的透明背景和深色底色。

`1.0.0` 在真实平台因 `innerHTML` 字符串赋值触发 Trusted Types 而启动失败，保留其 ZIP 仅供历史追溯，上传时请选 `1.0.2`。从 `1.0.1` 起统一使用 DOM 节点创建和文本赋值来渲染标题、地图、鱼饵、图鉴、商店、成就及结算弹窗；不创建放行策略或改动平台安全设置。启动失败时可展开“查看错误详情”，复制版本号和具体异常。

精简发布保留 7 张地图、350 种水域收藏、8 项遗物、完整手部网格、全部玩法和署名文件。仅在构建输出中，将标本图优化为最长边 300px 的透明 WebP、场景宽度不超过 1280px、手臂贴图 1024px WebP；13 张只在素材制作时使用的基础图版不进入发布包，它们的嘴部/尾部定位元数据仍保留。原始素材及直接打开的 `index.html` 不受发布压缩影响。

`--release` 浏览器测试读取发布目录，使用官方 SDK 重新打包并逐字节比对上传 ZIP，验证所有标本解码、严格 CSP、Trusted Types、WebGL、存档和手机横屏。测试通过响应头启用 `require-trusted-types-for 'script'; trusted-types 'none'`；旧 `1.0.0` 包在此环境可复现与平台相同的 `renderLocbar` 启动报错。

下面的普通构建保留原始图片质量，用于开发验证。

使用 Node.js 22+，无需安装新的运行依赖。此构建仅使用 SDK 的 `pack`，没有模块分包构建，因此不需要 Bun。已在 Node.js 24.22.3 和本地 SDK 0.4.0 上验证。

```powershell
node tools/build-mapp.mjs
```

输出在 `dist/mapp/`：

- `web/`：正文片段 `index.html`、单 IIFE `app.js`、`app.css`、`strings.json` 及声明的资源。
- `manifest.template.json`：未提供应用 ID 时输出的清单草稿，`id` 留空。
- `build-report.json`：文件数量、大小和验证范围。它不进入运行 ZIP。

该目录的 HTML 是平台正文片段，不能单独双击运行；本地游玩请打开仓库根目录的 `index.html`。

正式打包时，从平台「创建应用」取得 ID，并在 PowerShell 设置：

```powershell
$env:MINI_APP_ID = '替换为平台实际分配的 UUIDv7'
$env:MINI_APP_VERSION = '1.0.0'
$env:MAPP_GUIDE_DIR = 'D:\github\mapp-developer-guide'
node tools/build-mapp.mjs --pack
```

默认从相邻的 `../mapp-developer-guide/sdk/pack.mjs` 读取官方打包器；目录不同才需设置 `MAPP_GUIDE_DIR`。每次打包从当前源码和 manifest 清单读取文件，不把旧输出、测试、预览或原始模型源文件带进 ZIP。

只上传 `dist/mapp/package/app.zip`。旁边的 `package.json` 是 SDK 构建元数据，不上传。没有应用 ID 时，`--pack` 会失败，避免生成身份错误的发布包。

原画质普通构建有 392 个运行文件、380 张图片（包括基础图版），解压后约 11.8 MiB，测试 ZIP 约 10.6 MiB；这个版本不满足当前上传限制。发布请使用上方 `--release` 命令。原始 glTF、历史图版原图、预览图片和测试材料均未进入运行包，第三方署名、鱼类素材来源记录、CC BY 4.0 与 Three.js MIT 文本已保留。

## 已完成的适配

| 部分 | 微应用实现 |
| --- | --- |
| 图片和模型 | 构建时拆出内嵌图片；图片和模型数据列入 `manifest.assets`，通过 `sdk.assets` 读取，图片转 Blob URL；生成的装备、徽章等图片也使用 Blob URL。无需联网权限。 |
| 页面与样式 | 从原 HTML 抽取正文片段，合并 CSS 与 JS；动态界面通过 `createElement` / `createElementNS`、`append` / `replaceChildren` 和文本节点构建，兼容 Trusted Types；地图位置、图鉴进度和标尺使用 CSSOM 设置。 |
| 启动 | 先显示加载界面并调用 `lifecycle.ready()`，再等待存档与资源；启动失败显示提示和可展开的错误详情。音频恢复不会阻塞首屏。 |
| 存档 | SDK 异步读取完成后才初始化游戏；写入排队，避免旧请求覆盖新进度。读取失败、缺少读取权限或存档损坏时保留原存档，本次只在内存游玩。设置菜单显示保存状态。 |
| 全屏与图鉴导出 | 点击后分别调用 `sdk.fullscreen.request/exit` 和 `sdk.files.save`；取消不显示成功，拒绝权限不阻止垂钓。 |
| 音频 | 申请 `audio.webAudio`，保留原有合成音效；未获权限时继续无声游玩。 |
| 配色与动效 | 游戏使用自身的深色配色，不随平台深浅主题变化；仅接收平台减少动效偏好，玩家自己的设置优先。 |
| 手机与生命周期 | 保留手机横屏及触控坐标转换；失焦和隐藏时暂停；离开时取消订阅、停止动画并释放 WebGL/音频/Blob 资源。 |

默认只申请 `storage.read`、`storage.write`、`theme.read`、`fullscreen`、`audio.webAudio`、`files.save`。

当在 `mapp/release.json` 配置 `"apiBase"`（或环境变量 `MINI_APP_API_BASE`）指向部署好的 Cloudflare Worker 后端（见 `worker/README.md`）后，构建脚本会自动在 `manifest.json` 中追加 `user.read`、`network.request` 权限和 3 个 HTTPS 端点（`getSave`、`putSave`、`getBossLeaderboard`），启用**跨设备云存档**与**最大红鱼排行榜**；访客或未授权时自动降级为单机本地存档。

平台存档按应用和运行环境隔离，只保存在当前浏览器，**不是云存档**。正式环境和沙箱各自独立；切换论坛账号不会自动换一份存档。独立网页版旧存档不会自动迁入平台，如后续需要可另做用户主动导入。多人排行、跨设备存档和论坛积分需要额外设计服务端接口。

全屏和文件导出由平台展示操作确认，开发代码不能跳过平台规则。

## 验证与上线剩余事项

```powershell
node test/mapp-host.cjs
node test/mapp-browser.cjs
node test/mapp-browser.cjs --release
node test/browser.cjs --trusted-types
node test/smoke.js
```

浏览器测试需要 Playwright 和 Chrome；可用 `PLAYWRIGHT_MODULE` 指定已有 Playwright 模块目录，无需把依赖复制进游戏。`mapp-browser.cjs` 同样从 `MAPP_GUIDE_DIR` 或相邻目录读取官方打包器。

- 适配层测试覆盖异步旧存档、写入排序、失败重试、权限拒绝、损坏存档保护和首屏就绪。
- 浏览器测试用单 IIFE、严格 CSP（禁止内联样式、data 图片及直连网络）、强制 Trusted Types 和本地 SDK 接口模拟，检查实际素材、WebGL、金币升级保存、全屏/导出及取消、地图/标尺布局、收线暂停、手机横屏和初始化失败。
- 模拟按文档高度调整 iframe 的宿主，重复切换图鉴、钓具、手记并滚动至底部，检查导航、游戏和外层文档尺寸稳定；同时检查桌面窗口缩放、手机横竖屏切换，以及平台主题变更不影响游戏颜色。旧 `1.0.1` 在此测试中从 640px 被图鉴撑到 3285px。
- 官方 `pack` 对测试清单和资源集合的校验通过。测试 ZIP 使用明确的测试 ID，只写入 `.test-artifacts/mapp/test-only-package/`，**不能上传**。
- 普通包截图和结果在 `.test-artifacts/mapp/`，发布包在 `.test-artifacts/mapp-release/`。`test/browser.cjs --trusted-types` 的完整游玩截图和结果在 `.test-artifacts/trusted-ui/`，覆盖桌面/手机上鱼结算、搜索筛选、商店、地图和动态文本字面显示。这些测试不等同于真实平台安全运行环境。

`1.0.2` 回归通过直接打开本地 HTML 的 `test/browser.cjs`（50 项）、`test/mapp-browser.cjs --release`（73 项）和适配层 `test/mapp-host.cjs`（14 项）。发布包测试中的 Trusted Types 限制由真实 Chrome 执行；滚动测试使用鼠标滚轮和触摸滑动输入。

应用 ID 已配置。将 `1.0.2` ZIP 上传到应用沙箱并打开新构建，检查真实 SDK、平台声音开关、全屏确认、访客权限、刷新存档和手机嵌入页，再选择该构建提审。旧沙箱链接仍指向旧包，上传新版后应使用新沙箱链接。当前 `1.0.2` 尚未验证真实平台运行通过。

接入依据为本地指南的 `docs/developer-guide.md`、`docs/execution.md`、`docs/browser-capabilities.md`、`docs/submission-review.md`，以及 `sdk/index.d.ts`、`sdk/pack.mjs` 和 `demos/brick-breaker`。
