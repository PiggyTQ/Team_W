# 场景探索 · 2026-12-07

本地基线为 `dev / 2725531` 加共享工作区中的问卷更新。

参考图的暖白底、浅蓝波浪、圆角卡堆、两侧操作键、题号与右下角芝识分子已接入场景探索。滑卡和复核网格通过同一个场景 ID 读取插画。设计工作室截取用户参考中的卡内画面，保留现场摆设和角色。其余十一张以该卡为风格参考，使用内置 ImageGen 单独制作，并为每个场景配置不同的道具和环境。

| 顺序 | 场景 | 画面主体 |
| --- | --- | --- |
| 1 | 创客工坊 | [原型车、工具墙与零件台](../../../public/illustrations/interest-scenes/maker.webp) |
| 2 | 实验研究台 | [显微镜、试管与实验记录](../../../public/illustrations/interest-scenes/research-lab.webp) |
| 3 | 设计工作室 | [参考图的手绘屏、台灯与色卡](../../../public/illustrations/interest-scenes/studio.webp) |
| 4 | 学习辅导室 | [学习桌、练习册与教具](../../../public/illustrations/interest-scenes/learning-room.webp) |
| 5 | 项目发布现场 | [发布舞台、展屏与观众区](../../../public/illustrations/interest-scenes/launch-room.webp) |
| 6 | 数字档案室 | [扫描仪、档案盒与数字目录](../../../public/illustrations/interest-scenes/records-room.webp) |
| 7 | 户外测试场 | [传感器、测试小车与标记锥](../../../public/illustrations/interest-scenes/test-field.webp) |
| 8 | 数据分析台 | [图表显示器、计算器与分析记录](../../../public/illustrations/interest-scenes/analysis-desk.webp) |
| 9 | 影像剪辑室 | [剪辑时间线、耳机与场记板](../../../public/illustrations/interest-scenes/editing-suite.webp) |
| 10 | 社区服务中心 | [服务前台、物资和信息展示](../../../public/illustrations/interest-scenes/community-center.webp) |
| 11 | 团队合作洽谈 | [会谈桌、协作方案与展示屏](../../../public/illustrations/interest-scenes/partnership-room.webp) |
| 12 | 质量核验工作台 | [卡尺、检测零件和核验表](../../../public/illustrations/interest-scenes/quality-desk.webp) |

十二张插画统一为 960 × 540 WebP，总计约 789 KB。滑卡会预取下一张，复核图按需加载。

[用户参考](reference/01-design-studio.png) · [实施布局](structure.svg) · [十一张图的生成提示词](image-prompts.json)

## 验证

Edge 演示版覆盖中文 1672 × 941、1366 × 850 和英文 1440 × 900、1024 × 768。逐张核对十二个题目、插画请求、画面尺寸和复核卡对应。中文桌面另实测双向拖动、短拖取消、点击和键盘、缩略卡回看、刷新续答、复核改选及结果保存。无页面脚本错误或插画加载失败。

27 项相关测试、双语 16,242 条零缺译、演示与账户两版构建通过。5184 可本地预览，生产发布待安排。

[设计工作室](actual/01-studio-zh1672.png) · [拖动中](actual/02-zh-drag.png) · [户外测试场](actual/03-zh-outdoor.png) · [十二张复核全览](actual/04-zh-review.png) · [1024 px 英文实拍](actual/01-studio-en1024.png) · [浏览器记录](browser-results.json)
