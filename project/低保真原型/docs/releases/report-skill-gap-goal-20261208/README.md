# 从岗位能力缺项新增目标

2026-12-08 · 本地基线 `dev / fa4f705` 与共享工作区更新。

「职业要求与核对依据」里的缺项默认显示「待补充」。悬停或键盘聚焦时，文字切换为「添加到计划」，背景和边框在 220 毫秒内过渡为黄色。按钮尺寸固定，触屏直接点击，减少动态效果时即时切换。

点击进入目标编辑页并打开现有「新增目标」表单，焦点进入目标名称。表单沿用默认值与已有新目标草稿。明确保存后，目标进入待排期。

[缺项参考](reference-skill-gap.png) · [表单参考](reference-add-goal.png) · [设计说明](design.md) · [局部线框](structure.svg)

Edge 实测中文桌面和英文 390 px，覆盖颜色与文字中间态、键盘、触屏、取消、返回和已有能力状态。隔离账户核对打开表单时工作区版本一致，保存后目标可在「待排期」查看。目标编辑器 4 项浏览器回归、23 项相关测试、16,451 条双语检查及两版构建通过。[桌面默认](actual/desktop-zh-idle.png) · [桌面悬停](actual/desktop-zh-hover.png) · [账户表单](actual/account-zh-add-goal.png) · [英文窄屏](actual/mobile-en-add-goal.png) · [浏览器记录](browser-results.json) · [账户记录](browser-results-account.json)

生产发布与线上验收待安排。
