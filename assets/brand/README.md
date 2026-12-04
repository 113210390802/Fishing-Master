# 钓鱼大师 Logo

金色跃鱼是主体，环形鱼线在左下方收成鱼钩，下方的翡翠水波表示水域。配色沿用游戏界面的深绿和香槟金。

- `fishing-master-mark.svg`：可编辑、可无损缩放的矢量原稿。
- `fishing-master-logo-1024.png`：1024 × 1024 透明底 PNG，适合展示和宣传。
- `fishing-master-logo-512.png`：512 × 512 透明底 PNG，适合应用图标。
- `fishing-master-icon-64.png`：浏览器标签图标。

透明区域位于圆形徽章外；徽章内部保留深绿底色。图形不含文字，游戏名称由界面排版展示，以保持小尺寸清晰。

制作方式：原创 SVG 路径绘制，使用 Sharp 渲染导出。内置 imagegen 服务本次不可用，交付文件不由该服务生成。

设计说明：单个圆形徽章；金色向右上方跃起的鱼；外圈由鱼线延伸为鱼钩；一笔翡翠色水波；简洁实色；外部透明；适配小尺寸；无额外文字、阴影和装饰纹理。

在已安装 Sharp 的环境运行 `node tools/export-logo.cjs`，即可根据 SVG 重新导出 PNG 和 `js/brand-mark.js`。也可以通过 `SHARP_MODULE` 指定已有 Sharp 的模块路径。
