# 工作风格页头插画 · 2026-12-06

本地基线为 `dev / e610104` 加共享工作区中的问卷更新。

页头右侧分两列。一列摆放蓝色网页图表和两本书，上下留白。另一列独立展示抱着电脑的芝识分子。角色以站内 AI 工作台原图为参考，延续金黄色奶酪、蓝色圆眼镜和浅蓝电脑，加入侧头、圆眼高光、红脸颊和笑容。两张 ImageGen 插画转成保留完整透明通道的 WebP，分别约 41 KB 和 80 KB。

[改前实拍](../interest-style-cream-20261206/actual/01-desktop-zh.png) · [实施前布局](structure.svg) · [生成提示词](image-prompt.txt) · [网页图表与书本](../../../public/illustrations/interest-work-style-chart-books.webp) · [芝识分子](../../../public/illustrations/interest-work-style-mascot-smile.webp)

## 本轮验证

Edge 演示版实测中文 1672 × 1000、1366 × 850 和英文 1440 × 900、1024 × 768。两张插画完整处于页头范围内，图片框之间净距约 20 至 44 CSS 像素，文案与图像分区清楚，页面运行错误为零。回归点选、拖动、键盘、落点彩带、减少动态、刷新恢复与进入加测。

27 项相关测试通过，16,242 条双语文案零缺译，演示及账户构建通过。5184 页面及角色图返回 HTTP 200，可本地预览。生产发布待安排。

[中文实拍](actual/01-desktop-zh.png) · [移动途中](actual/02-moving-before-contact.png) · [落点彩带](actual/03-landing-ribbons.png) · [英文实拍](actual/04-desktop-en.png) · [浏览器记录](browser-results.json)

## 补充办公桌和热水杯

在既有插画下方加浅木色桌沿，书旁摆放奶油色陶瓷杯和可见的蒸汽。热水杯用内置 ImageGen 单独生成，转为约 15 KB 的透明 WebP。

Edge 重测四组中英文桌面尺寸，原角色与图表的显示宽度及相互间距和上轮一致。水杯与书本、角色留有间隙，滑块五档、落点彩带、刷新与进入加测通过。相关 27 项测试、16,242 条双语文案检查及双构建通过。5184 杯子资产返回 HTTP 200，生产发布待安排。

[局部布局](desk-structure.svg) · [提示词](desk-image-prompt.txt) · [热水杯资产](../../../public/illustrations/interest-work-style-hot-water.webp) · [中文实拍](actual/06-desk-zh.png) · [英文实拍](actual/07-desk-en.png) · [浏览器记录](desk-browser-results.json)

## 重排桌面构图

图表与书本、热水杯、芝识分子分别占三个独立列。水杯蒸汽移开图表边缘。桌沿改为有进深的桌面，书、杯、电脑的底部对齐。紧凑桌面把英文引导标签与字标放在同一行。

Edge 实拍核对中文 1672 和 1366 px、英文 1440 和 1024 px。杯子两侧相邻插图框的最小横向净距约 15 px，书本、杯子和电脑的可见底部高度差在 2 px 内。五档交互、落点彩带、键盘、减少动态、刷新与进入加测通过，网页脚本错误为零。27 项相关测试、16,242 条双语文案检查和双构建通过。5184 可本地预览，生产发布待安排。

[改前实拍](actual/06-desk-zh.png) · [布局草图](desk-layout.svg) · [中文实拍](actual/08-desk-layout-zh.png) · [英文实拍](actual/09-desk-layout-en.png) · [1024 px 实拍](actual/10-desk-layout-compact.png) · [浏览器记录](desk-layout-browser-results.json)
