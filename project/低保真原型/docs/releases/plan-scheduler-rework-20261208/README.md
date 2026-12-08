# 计划排期页内新增计划

2026-12-08 · 本地基线 `dev / fa4f705` 与共享工作区更新。

「新增计划」位于计划清单顶部，点击后在同页详情区填写名称、周期、优先级、截止日期和说明。保存后选中新计划，可继续安排执行日期和时间。当前周期的计划可在详情区编辑或确认删除。窄屏将表单带入视口。

移除独立的「目标编辑」页和排期页内的「去制定目标」入口。旧 `/plan/goals` 链接进入排期页，带新增意图的旧链接、空周期入口和职业报告的「添加到计划」直接打开同页表单。使用现有周期计划记录、草稿及账户保存接口。

[排期页参考](reference-scheduler.jpg) · [旧目标编辑页参考](reference-goal-editor.jpg) · [设计说明](design.md) · [宽窄屏线框](structure.svg)

- Edge 实测中文桌面和英文 390 px，验证新增、取消、旧草稿恢复、已有计划编辑和确认删除、刷新回选、排期和日历显示，并通过报告入口及过渡焦点回归。[桌面表单](actual/desktop-add-plan.png) · [排期完成](actual/desktop-scheduled-plan.png) · [英文窄屏](actual/mobile-en-add-plan.png) · [浏览器记录](browser-results-editor.json)
- 隔离账户验证旧链接直接打开表单、打开时工作区版本一致、保存后进入待排期、刷新和日历回读。[账户实拍](actual/account-desktop-add-plan.png) · [账户记录](browser-results-account.json)
- 计划排期 14 项浏览器回归、计划总览相关 4 项和页面过渡 15 项通过。全量 Node 测试 753 项通过、1 项跳过，16,408 条双语文案零缺译，演示版和账户版构建通过。

生产发布与线上验收待安排。
