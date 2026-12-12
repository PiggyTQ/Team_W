# 动手练习：本轮实际页面与浏览器验证

2026-11-27，本机隔离Edge。最终演示/服务模式分别冻结到任务专属`after-dist`与`after-server-dist`（21:26:32 / 21:26:23），实际使用Node24编译。下列为真实本地网页图，实施前结构稿和[4张旧页面](../baseline/README.md)另存。本轮没有连接生产、真实账户、外部模型或招聘源。

## 本轮结论与范围

- 演示矩阵：**47组布局观察、4类检查、27张图通过，页面JS错误0**。十职业各抽一课，三任务模式均有输入、至少三步作答和开始入口；中英1366/1616/2560、英文1024/768无主区或视口横溢出。另在同一冻结版补1张1616中文已应用设置的操作区图，演示合计28张。
- 临时数据库账户：**5类功能检查、8张图通过，页面JS错误0**。三任务独立保存、旧稿保留、下载当前材料和作答、刷新/语言恢复、改稿撤销check/review、旧题修订不能启用检验。1366px Tutor旁实验不溢出，Escape关闭回焦；未调用模型。
- 实验实际读取DOM相对坐标。跟随80px位移修复为0，独立48px修复为0，排错原页面56px位移；原始/修改后记录分任务保存。没有将px变化冒称CLS分数、LCP/INP或真实用户P75。
- 原SQLite查询错→对检查通过，决策表/交接/告警专用工作区仍可达。没有重新执行全部专课任务或全站测试。

最终调整后共**36张图**，加4张基线共40张。工作纸的“已填齐”只证明每步有记录；本轮自动化没有评定开放方案正确或学习效果。暂未真人试学、屏幕阅读器、真实移动设备或生产验收。

## 十职业独立任务（中文1616×960）

三模式均有浏览器检查，下面保存其中独立任务的实拍，避免每模式重复存图。

| 方向 | 具体任务 |
| --- | --- |
| 数据分析 | [指标口径与退款队列](demo/data-metric-definition-independent-zh-1616.png) |
| 人工智能 | [政策版本与检索依据](demo/ai-retrieval-grounding-independent-zh-1616.png) |
| 网络安全 | [原日志、时区和关联边界](demo/security-event-logs-independent-zh-1616.png) |
| 运维工程 | [回退、消息积压与业务恢复](demo/ops-rollback-verify-independent-zh-1616.png) |
| 前端开发 | [表单语义和提交行为](demo/frontend-semantic-html-independent-zh-1616.png) |
| 后端开发 | [查询计划与实际行/循环](demo/backend-query-plan-independent-zh-1616.png) |
| 数据工程 | [转换逐步对账与重复维键](demo/engineering-transform-sql-independent-zh-1616.png) |
| 软件测试 | [导出缺陷的输入/输出证据](demo/testing-defect-reproduction-independent-zh-1616.png) |
| 通用软件开发 | [折扣边界与单元测试](demo/software-unit-tests-independent-zh-1616.png) |
| IT实施交付 | [失败记录与重跑迁移](demo/delivery-migration-independent-zh-1616.png) |

## 英文和窄窗口工作纸

- 1366×900：[日志](demo/security-event-logs-independent-en-1366.png)、[查询计划](demo/backend-query-plan-independent-en-1366.png)、[缺陷复现](demo/testing-defect-reproduction-independent-en-1366.png)、[迁移](demo/delivery-migration-independent-en-1366.png)。
- [1024×900英文](demo/narrow-worksheet-en-1024.png)、[768×1024英文](demo/narrow-worksheet-en-768.png)。

布局检查还核对工作纸至少获得`min(900px,可用宽度)`，而不只是没有横向滚动。旧两列规则曾令工作纸仅占左半边，已经修复并以最终几何断言验证。

## 性能练习：从操作到记录

| 视口 | 中文开始页 | 英文开始页 |
| --- | --- | --- |
| 1366×900 | [中文](demo/vitals-start-zh-1366.png) | [英文](demo/vitals-start-en-1366.png) |
| 1616×960 | [中文](demo/vitals-start-zh-1616.png) | [英文](demo/vitals-start-en-1616.png) |
| 2560×1440 | [中文](demo/vitals-start-zh-2560.png) | [英文](demo/vitals-start-en-2560.png) |

- 实际运行结果：[跟随80→0](demo/vitals-guided-measured-zh-1616.png)、[排错56→0](demo/vitals-debug-measured-zh-1616.png)、[独立48→0](demo/vitals-independent-measured-zh-1616.png)。
- [直接看怎样操作：预留输入、应用复测按钮与已插入内容](demo/vitals-controls-applied-zh-1616.png)：同一最终冻结版补拍，已实际运行80px原场景并预留80px复测到0位移。
- 窄窗口：[1024英文](demo/narrow-vitals-en-1024.png)、[768英文](demo/narrow-vitals-en-768.png)。

## 临时账户业务检查

临时SQLite、一次性本机账户；模型和邮件关闭，检查结束后清理临时库。

1. [空工作纸标出遗漏](account/01-workbook-missing-steps-zh.png)：首次未填写也绑定当前题修订，逐步显示反馈。
2. [完整性检查与本人复核](account/02-workbook-complete-review-zh.png)：只查填写，未将开放解释自动判为正确。
3. [刷新和英文切换后的作答](account/03-workbook-restored-en.png)：原独立作答、三模式草稿和旧稿仍在，改字段撤销旧check和复核。
4. [错误指标/预留不足反馈](account/04-vitals-wrong-reservation-zh.png)。
5. [DOM原始/复测坐标与复核](account/05-vitals-comparison-correct-zh.png)。
6. [独立情境刷新与英文恢复](account/06-vitals-independent-restored-en.png)。
7. [1366英文Tutor旁实验](account/06b-vitals-tutor-en-1366.png)：正文和面板不重叠，关闭回到触发按钮焦点。
8. [保留的SQLite真实执行](account/07-existing-sql-execution-zh.png)：原错误关联与预汇总修正可区分。

完成练习或进入最终检验没有创建assessment或生长事件；用户必须另行提交原最终检验。目标/经历/岗位/事件/任务/报告在相应工作纸往返检查中未改变。未以字段字数或完整性认定掌握。

## 可复查记录与命令

- [最终演示JSON](../../../../checks/practice-actionability-20261127/demo-results.json) / [脚本](../../../../checks/practice-actionability-20261127/demo-ui.mjs)
- [最终账户JSON](../../../../checks/practice-actionability-20261127/account-results.json) / [脚本](../../../../checks/practice-actionability-20261127/account-ui.mjs)
- [改前JSON](../../../../checks/practice-actionability-20261127/baseline-results.json)

在实际工程目录使用Node24运行Vite：`node node_modules/vite/bin/vite.js build --outDir checks/practice-actionability-20261127/after-dist`及`build --mode server --outDir checks/practice-actionability-20261127/after-server-dist`；随后运行上述`demo-ui.mjs`和`account-ui.mjs`。双语登记/相关单元测试由主任务记录，不在此冒称为浏览器检查。中间失败截图和探针在checks保留，未列作最终效果图。
