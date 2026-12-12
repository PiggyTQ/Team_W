# 技能自评工作台 · 2026-12-06

本地基线为 `dev / 2725531` 加本轮技能自评更新。

技能自评采用浅蓝扫描传送带、实际技能卡和五只评级篮。页面延用任务选择的蓝黄波浪和工作风格的暖白纸色，传送带末端使用站内芝识分子巡检形象。设备插画由内置 ImageGen 生成并导出为透明 WebP。角色源图为站内 `public/mascot/q-track.png`，裁去多余透明边距并导出 WebP。

点击或拖入均可评分。拖拽时落点篮以虚线提示，卡片上抬让出等级文字。篮下的归档图标用于回看和修改，题目、五档评级、答题顺序和结果字段沿用测评原有逻辑。

[用户参考](reference/01-skill-workbench.png) · [实施前布局](structure.svg) · [改前实拍](actual/01-before.png) · [设备资产](../../../public/illustrations/interest-skill-conveyor.webp) · [芝识分子资产](../../../public/illustrations/interest-skill-tracker.webp) · [补绘提示词](image-prompt.txt)

## 验证

Edge 演示版覆盖中文 1672 × 925、1366 × 850 和英文 1440 × 900、1024 × 768。核对十二题在传送带内的卡片位置、五档评分篮、拖拽落点高亮、拖到空白处取消、刷新恢复和归档改分。中文桌面另验证键盘操作、继续到场景探索及场景滑动后返回。页面脚本错误为零。

27 项相关测试、双语 16,242 条零缺译、演示与账户两版构建通过。5184 可本地预览，生产发布待安排。

[中文桌面](actual/02-zh1672.png) · [拖拽目标](actual/03-drag-target.png) · [评分完成](actual/04-zh-review.png) · [1024 px 英文桌面](actual/02-en1024.png) · [浏览器记录](browser-results.json)
