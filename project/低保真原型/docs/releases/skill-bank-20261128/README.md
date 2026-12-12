# 首批技能题库实际页面与验证

2026-11-28。沿用现有树旁检验比例。本轮没有新增用户参考图或视觉效果图；[实施前文字方案](design-ui.md)与以下实际页面分开记录。实际图来自本机演示和独立临时账户，不是生产页面。

## 实际临时账户页面

| 观察位置 | 实拍 |
| --- | --- |
| data-metric-definition-application | [查看](actual/account/data-metric-definition-application.png) |
| sql-same-attempt-restored-en | [查看](actual/account/sql-same-attempt-restored-en.png) |
| data-sql-joins-application | [查看](actual/account/data-sql-joins-application.png) |
| sql-executed-result | [查看](actual/account/sql-executed-result.png) |
| ai-split-leakage-application | [查看](actual/account/ai-split-leakage-application.png) |
| security-authorization-application | [查看](actual/account/security-authorization-application.png) |
| ops-signal-triage-application | [查看](actual/account/ops-signal-triage-application.png) |
| engineering-backfills-application | [查看](actual/account/engineering-backfills-application.png) |
| frontend-responsive-css-application | [查看](actual/account/frontend-responsive-css-application.png) |
| frontend-browser-tests-application | [查看](actual/account/frontend-browser-tests-application.png) |
| backend-atomicity-application | [查看](actual/account/backend-atomicity-application.png) |
| testing-boundary-application | [查看](actual/account/testing-boundary-application.png) |
| software-unit-tests-application | [查看](actual/account/software-unit-tests-application.png) |
| delivery-uat-application | [查看](actual/account/delivery-uat-application.png) |
| concurrent-response-preserved | [查看](actual/account/concurrent-response-preserved.png) |
| tree-check-1366-zh | [查看](actual/account/tree-check-1366-zh.png) |
| tree-check-1616-en | [查看](actual/account/tree-check-1616-en.png) |
| tree-check-2560-en | [查看](actual/account/tree-check-2560-en.png) |
| tree-check-1024-en | [查看](actual/account/tree-check-1024-en.png) |
| explicit-review-after-exhaustion | [查看](actual/account/explicit-review-after-exhaustion.png) |
| review-adds-no-new-evidence | [查看](actual/account/review-adds-no-new-evidence.png) |

## 实际本机演示页面

| 观察位置 | 实拍 |
| --- | --- |
| sql-same-attempt-restored-en | [查看](actual/demo/sql-same-attempt-restored-en.png) |
| data-sql-joins-application | [查看](actual/demo/data-sql-joins-application.png) |
| sql-executed-result | [查看](actual/demo/sql-executed-result.png) |
| frontend-responsive-css-application | [查看](actual/demo/frontend-responsive-css-application.png) |
| tree-check-1366-zh | [查看](actual/demo/tree-check-1366-zh.png) |
| tree-check-1616-en | [查看](actual/demo/tree-check-1616-en.png) |
| tree-check-2560-en | [查看](actual/demo/tree-check-2560-en.png) |
| tree-check-1024-en | [查看](actual/demo/tree-check-1024-en.png) |
| explicit-review-after-exhaustion | [查看](actual/demo/explicit-review-after-exhaustion.png) |
| review-adds-no-new-evidence | [查看](actual/demo/review-adds-no-new-evidence.png) |

共31张实际图：账户21张、演示10张。快照为聚焦材料/结果位置时的实际视口。

真实链路结果在工程 `checks/skill-bank-20261128/account-results.json` 与 `demo-results.json`；前者七类、后者三类检查通过。其余证据为 `unit-related.log`（75通过）、`bilingual.log`、`bundle-results.json`、`build-server.log`、`build-demo.log`。

`ui-contract-results.json`与`ui-sql-display-results.json`另记录五类交互及四类SQL展示的假API组件检查，不冒充后端或用户执行。内容依据分别见[数据组](content-data-review.md)、[开发组](content-web-review.md)，[完整实现与限制](../skill-bank-20261128.md)。
