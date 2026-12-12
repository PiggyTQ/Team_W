# 奶油色工作风格页 · 2026-12-06

页头插画已迭代为独立分列布局。[新版芝识分子与桌面实拍](../interest-style-mascot-20261206/README.md)

本地基线为 `dev / e610104` 加共享工作区中的问卷更新。

[用户参考图](reference/01-cream-workstyle.png)里的奶油色背景、暖色波形、金色标题笔划和分色题卡已应用到工作风格页。页头用真实标题和说明叠加网页窗口、书本与杯子。题目进度和答案继续使用用户的实际作答。

内置 ImageGen 生成了场景道具。芝识分子沿用站内 AI 工作台的原笔记本角色，构图保留轮廓、圆眼镜、表情和电脑。角色转为保留透明通道的 1160 × 580 无损 WebP，桌面实际显示宽度约 365 CSS 像素。柔化只用于道具插画的边缘接缝。滑块保持原站点图标，移除额外模糊阴影，倾斜时令头像保持正向。

[实施前布局](structure.svg) · [生成提示词](image-prompt.txt) · [网页道具](../../../public/illustrations/interest-work-style-cream.webp) · [角色资产](../../../public/illustrations/interest-work-style-chee.webp)

## 本轮验证

Edge 演示版实测中文 1672 × 1000、1366 × 850，英文 1440 × 900、1024 × 768，及中英 390 × 844 模拟触屏。检查角色透明边缘、图片下载、文字与图像分区、五档点选、拖动、键盘、落点彩带、减少动态、刷新恢复和进入加测。页面运行错误为零。

27 项相关测试、双语 16,242 条零缺译、演示和账户两版构建通过。5184 可本地预览，生产发布待另行安排。

[中文桌面](actual/01-desktop-zh.png) · [落点彩带](actual/03-landing-ribbons.png) · [英文桌面](actual/04-desktop-en.png) · [模拟触屏](actual/05-compact-touch.png) · [浏览器记录](browser-results.json)
