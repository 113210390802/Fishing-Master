# Discourse 微应用接入

可以接入 `mapp-developer-guide` 描述的 Discourse 微应用平台。Canvas 2D 场景、Three.js 手臂与钓具、横屏输入、金币装备、耐力搏鱼和低概率意外挂鱼都复用现有实现。根目录 `index.html` 继续支持浏览器直接打开。

本目录是接入配置和说明；运行文件由游戏源码构建，不维护第二套游戏。

## 构建与打包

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

扩充 350 项水域收藏后，运行文件共 392 个，含 380 张图片（包括复用的基础图版），解压后约 11.8 MiB；官方打包器生成的测试 ZIP 约 10.6 MiB。发布包的准确大小由构建报告给出。原始 glTF、历史图版原图、预览图片和测试材料均未进入运行包，第三方署名、鱼类素材来源记录、CC BY 4.0 与 Three.js MIT 文本已保留。

## 已完成的适配

| 部分 | 微应用实现 |
| --- | --- |
| 图片和模型 | 构建时拆出内嵌图片；图片和模型数据列入 `manifest.assets`，通过 `sdk.assets` 读取，图片转 Blob URL；生成的装备、徽章等图片也使用 Blob URL。无需联网权限。 |
| 页面与样式 | 从原 HTML 抽取正文片段，合并 CSS 与 JS；动态地图位置、图鉴进度和标尺使用 CSSOM 设置。 |
| 启动 | 先显示加载界面并调用 `lifecycle.ready()`，再等待存档与资源；启动失败显示错误。音频恢复不会阻塞首屏。 |
| 存档 | SDK 异步读取完成后才初始化游戏；写入排队，避免旧请求覆盖新进度。读取失败、缺少读取权限或存档损坏时保留原存档，本次只在内存游玩。设置菜单显示保存状态。 |
| 全屏与图鉴导出 | 点击后分别调用 `sdk.fullscreen.request/exit` 和 `sdk.files.save`；取消不显示成功，拒绝权限不阻止垂钓。 |
| 音频 | 申请 `audio.webAudio`，保留原有合成音效；未获权限时继续无声游玩。 |
| 主题与动效 | 导航栏跟随平台深浅主题；跟随平台减少动效偏好，玩家自己的设置优先。 |
| 手机与生命周期 | 保留手机横屏及触控坐标转换；失焦和隐藏时暂停；离开时取消订阅、停止动画并释放 WebGL/音频/Blob 资源。 |

只申请 `storage.read`、`storage.write`、`theme.read`、`fullscreen`、`audio.webAudio`、`files.save`。当前不读取论坛账号，不请求外部网络，不把游戏金币兑换为论坛积分。

平台存档按应用和运行环境隔离，只保存在当前浏览器，**不是云存档**。正式环境和沙箱各自独立；切换论坛账号不会自动换一份存档。独立网页版旧存档不会自动迁入平台，如后续需要可另做用户主动导入。多人排行、跨设备存档和论坛积分需要额外设计服务端接口。

全屏和文件导出由平台展示操作确认，开发代码不能跳过平台规则。

## 验证与上线剩余事项

```powershell
node test/mapp-host.cjs
node test/mapp-browser.cjs
node test/smoke.js
```

浏览器测试需要 Playwright 和 Chrome；可用 `PLAYWRIGHT_MODULE` 指定已有 Playwright 模块目录，无需把依赖复制进游戏。`mapp-browser.cjs` 同样从 `MAPP_GUIDE_DIR` 或相邻目录读取官方打包器。

- 适配层测试覆盖异步旧存档、写入排序、失败重试、权限拒绝、损坏存档保护和首屏就绪。
- 浏览器测试用单 IIFE、严格 CSP（禁止内联样式、data 图片及直连网络）和本地 SDK 接口模拟，检查实际素材、WebGL、金币升级保存、全屏/导出及取消、地图/标尺布局、收线暂停、手机横屏和初始化失败。
- 官方 `pack` 对测试清单和资源集合的校验通过。测试 ZIP 使用明确的测试 ID，只写入 `.test-artifacts/mapp/test-only-package/`，**不能上传**。
- 截图和结果在 `.test-artifacts/mapp/`。这些测试不等同于真实平台安全运行环境。

本次原版回归另运行 `test/browser.cjs`（46 项）、`test/scene-ui-browser.cjs`（68 项）与 `test/tackle-rig-browser.cjs`（73 项），均通过；`test/smoke.js` 的完整玩法与存档检查通过。适配层 14 项测试及微应用浏览器测试覆盖上表所述接入路径。

下一步是取得真实应用 ID，用上面的命令生成 ZIP，再上传平台沙箱检查真实 SDK、平台声音开关、全屏确认、访客权限、刷新存档和手机嵌入页。当前没有平台地址或应用 ID，因此尚未上传、提审或确认真实平台运行通过。

接入依据为本地指南的 `docs/developer-guide.md`、`docs/execution.md`、`docs/browser-capabilities.md`、`docs/submission-review.md`，以及 `sdk/index.d.ts`、`sdk/pack.mjs` 和 `demos/brick-breaker`。
