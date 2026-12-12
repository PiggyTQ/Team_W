# AI 工作台回答显示与对话背景

2026-12-08 · 本地改版 · `dev / ad00b5c`。

新回答首次显示时保留逐字动画，可以随时选择「显示全文」。打开引用、切回窗口、从历史讨论返回时，已经显示过的回答直接呈现全文。切回窗口时仍会重新核对公开引用。

首问后的对话区使用浅暖白底、细纸纹和缓慢移动的淡金光晕。回答正文、浅蓝提问、引用和输入框各有清晰的色差。首问前沿用现有欢迎页。启用系统的减少动态效果后，背景静止，新回答直接显示全文。

[用户参考图](reference.png) · [设计说明](design.md) · [实施前局部视觉层次](contrast-plan.svg)

## 本地验收

- Edge 隔离账户共通过 7 项验证。旧版本在切回窗口、公开引用重新核对后会重播。新版复测首问、显示全文、引用开合、输入草稿、保存笔记、追问、切回窗口、历史、刷新和减少动态效果。模型请求由测试桩处理。[回答检查记录](actual/browser-results-replay.json)
- Edge 演示版复测中文桌面 1440 px 和窄屏 390 px。对话背景按设置缓慢移动或静止，欢迎页背景维持原样，回答与输入框有独立底色，两种尺寸均无横向溢出。[背景检查记录](actual/background-browser-results.json)
- Node 测试 762 项通过，1 项跳过。16,438 条双语文案零缺译，账户版和演示版构建通过。生产发布及线上验收待安排。

## 实拍

[账户版桌面回答](actual/desktop-answer-replay.png) · [演示版欢迎页](actual/desktop-welcome-demo.png) · [演示版桌面对话](actual/desktop-conversation-demo.png) · [窄屏对话与静态背景](actual/mobile-conversation-reduced-motion.png)

[打开本地预览](http://127.0.0.1:5298/assistant)
