# 任务选择卡片插画 · 2026-12-06

本地基线为 `dev / e610104` 加共享工作区中的问卷更新。

以用户图一的奶黄 A 卡、浅蓝 B 卡、圆角、白色 VS 圆牌和底部波浪为共同版式。网页渲染任务类别、题目和说明，题号由实际作答位置计算。卡片按当前桌面宽度统一定高，插画放在各卡底部的同一位置。

参考截图按任务 ID 对应。前十一题提取用户截图中的卡内插画。第十二至十五题参考同一配色、线条和构图，用内置 ImageGen 补画。30 张插画均导出为 560 × 216 的 WebP，总计约 678 KB。

| 题号 | 任务 | 卡内插画来源 |
| --- | --- | --- |
| 1 | 灯光装置、物资台账 | [参考](reference/01-festival.png) |
| 2 | 学习辅导、研究错因 | [参考](reference/02-class.png) |
| 3 | 社团合作、视觉主题 | [参考](reference/03-library.png) |
| 4 | 改装自行车、出行数据 | [图一与版式基准](reference/04-mobility.png) |
| 5 | 展品导览、带访客参观 | [参考](reference/05-museum.png) |
| 6 | 摊主合作、场地排期 | [参考](reference/06-market.png) |
| 7 | 安全使用工具、设备维护 | [参考](reference/07-workshop.png) |
| 8 | 服务研究、跨部门试行 | [参考](reference/08-service.png) |
| 9 | 社区档案、口述短片 | [参考](reference/09-community.png) |
| 10 | 装置原型、方案展示 | [参考](reference/10-launch.png) |
| 11 | 科普证据、抽象配图 | [参考](reference/11-journal.png) |
| 12 | 志愿服务匹配、名册与物资 | 补绘 |
| 13 | 演出布景、舞台联调 | 补绘 |
| 14 | 实习项目招募、沟通辅导 | 补绘 |
| 15 | 交付规范、排查反复故障 | 补绘 |

[实施前布局](structure.svg) · [补绘提示词](image-prompts.json) · [卡片插画资产目录](../../../public/illustrations/interest-tasks/) · [改前任务选择实拍](../interest-task-choices-20261206/actual/02-zh-fourth.png)

## 验证

Edge 演示版覆盖中文 1672 × 980、1366 × 850 和英文 1440 × 900、1024 × 768。逐题核对插画路径、成功解码、题目文案、卡片等高和同一视口内跨题的尺寸一致。1672 宽桌面每张卡约 599 × 427 CSS 像素。完整作答、缩略卡改选、旧草稿恢复、进度与结果保存均通过，页面脚本错误为零。

27 项相关测试、双语 16,242 条零缺译、演示及账户构建通过。本地 5184 可预览，生产发布待安排。

[第 1 题实拍](actual/01-zh-first.png) · [图一对应的第 4 题实拍](actual/02-zh-fourth.png) · [第 12 题补绘](actual/question-12-zh.png) · [第 15 题补绘](actual/question-15-zh.png) · [1024 px 英文实拍](actual/legacy-en1024.png) · [浏览器记录](browser-results.json)
