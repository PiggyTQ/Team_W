# 学习实践交付版

2026-12-01。本轮核对学习实践目录、项目详情及课程关联入口，覆盖页面原先标为「本地试用」的 32 个项目。当前本地基线为 `dev / a6b1950` 加共享工作区已有修改。

## 交付内容

- 32 个新项目在演示与本地账户目录中显示「交付版」。每个标签绑定已验证的材料版本、manifest 与下载包 SHA-256。目录保有原四个正式项目。
- 每个 ZIP 的 START-HERE.md 按实际材料说明运行步骤，页面也能直接打开。SQL、规则、界面与变式命令只出现在对应的包里。30 个项目的冻结教学材料继续使用原版本，外层下载包升级至第 2 版。
- 两个权限项目改为 v2 离线权限策略和复核记录练习。旧版本人任务可导出原记录，当前版本可另开。两份构建不包含旧材料和下载包，目录接口拒绝旧版开始和资源下载。
- 「交付版」表示本地技术验收完成。对外发布需另行处理来源再分发、独立领域审阅、试学与维护负责人。正式上线待安排。

[本地演示与账户构建用法](../../../发布包/实践项目交付版_20261201/README.md) · [构建摘要](build-manifest.json)

## 本轮验证

| 核查 | 结果 |
| --- | --- |
| 下载与复现 | 32/32 个实际 ZIP 安全解压、CRC、文件摘要和参考执行通过。两个离线权限练习在真实解压目录中分别验证错误记录拒绝、正确记录通过。 [下载回执](package-acceptance.json) · [离线验证](policy-extracted-verification.json) |
| 真实页面 | 两种构建各 36 个入口。32 个交付项目各走一遍下载、草稿保存、刷新、缺项拦截、正确核对、提交、本人复核、归档和刷新恢复，共 64 条闭环。两个版本各核对 4 个原项目入口。 |
| 旧版与窄屏 | 两份构建中的旧版资源 URL 返回 404。演示版实际导出旧任务中的本人草稿并切至 v2，390 px 英文项目页检查无页面横向溢出。 |
| 回归 | 680 项自动测试中 679 通过、1 项已有跳过、0 失败。此前报告技能路径和任务双语快照已按当前源数据同步。15,976 条双语预检零缺失，演示和账户构建通过。 [回归摘要](test-summary.txt) |

通过最新版构建在隔离 Edge 会话和临时本地账户复跑。无浏览器未捕获异常，外网请求和付费模型调用为 0。

[目录实拍](edge/demo-0/library-zh-1366.png) · [安全项目 v2 桌面](edge/demo-0/offline-policy-delivery-zh.png) · [英文 390 px](edge/demo-0/offline-policy-delivery-en-390.png)

## 32 项验收明细

| 项目 | ID | 材料版本 | 下载与参考 | 演示归档 | 账户归档 |
| --- | --- | --- | --- | --- | --- |
| 多来源业务分析 | multi-source-analysis | 1 | 通过 | 通过 | 通过 |
| 数据变化下的分析交付 | analysis-change-handoff | 1 | 通过 | 通过 | 通过 |
| 基线与独立评估 | baseline-evaluation | 1 | 通过 | 通过 | 通过 |
| 受限知识助手交付 | grounded-assistant-delivery | 1 | 通过 | 通过 | 通过 |
| 应用权限整改复验 | app-authorization-retest | 2 | 通过 | 通过 | 通过 |
| 检测与响应交接 | detection-response-handoff | 1 | 通过 | 通过 | 通过 |
| 告警规则与反例 | alert-rule-regression | 1 | 通过 | 通过 | 通过 |
| 服务上线与可靠性演练 | reliability-release-drill | 1 | 通过 | 通过 | 通过 |
| 可访问表单与状态恢复 | accessible-form | 1 | 通过 | 通过 | 通过 |
| 数据工作台与接口异常 | data-workbench | 1 | 通过 | 通过 | 通过 |
| 业务界面完整交付 | frontend-release-delivery | 1 | 通过 | 通过 | 通过 |
| 校验与权限明确的API | contract-api | 1 | 通过 | 通过 | 通过 |
| 重复请求与并发一致性 | retry-concurrency | 1 | 通过 | 通过 | 通过 |
| 可演进服务与迁移交接 | service-evolution-delivery | 1 | 通过 | 通过 | 通过 |
| 原始表到可复算数据模型 | relational-model | 1 | 通过 | 通过 | 通过 |
| 固定分区重跑与发布 | partition-replay | 1 | 通过 | 通过 | 通过 |
| 数据契约演进与下游交付 | data-contract-evolution | 1 | 通过 | 通过 | 通过 |
| 需求到可复现缺陷 | defect-evidence | 1 | 通过 | 通过 | 通过 |
| 接口与界面回归 | api-ui-regression | 1 | 通过 | 通过 | 通过 |
| 发布风险与验证交接 | release-risk-review | 1 | 通过 | 通过 | 通过 |
| 规则或转换工具 | rule-tool | 1 | 通过 | 通过 | 通过 |
| 遗留代码变更与重构 | legacy-change | 1 | 通过 | 通过 | 通过 |
| 可发布与可维护工具包 | versioned-toolkit | 1 | 通过 | 通过 | 通过 |
| 需求到配置与验收 | config-acceptance | 1 | 通过 | 通过 | 通过 |
| 数据迁移与系统集成 | migration-reconciliation | 1 | 通过 | 通过 | 通过 |
| 上线培训与支持交接 | rollout-support-handoff | 1 | 通过 | 通过 | 通过 |
| 活动报名服务联合交付 | cross-registration-service | 1 | 通过 | 通过 | 通过 |
| 指标与数据服务交付 | cross-metric-service | 1 | 通过 | 通过 | 通过 |
| 受限知识助手联合交付 | cross-knowledge-assistant | 1 | 通过 | 通过 | 通过 |
| 服务发布与故障联合演练 | cross-service-incident | 1 | 通过 | 通过 | 通过 |
| 应用安全整改闭环 | cross-security-remediation | 2 | 通过 | 通过 | 通过 |
| 业务系统迁移上线交接 | cross-migration-launch | 1 | 通过 | 通过 | 通过 |
