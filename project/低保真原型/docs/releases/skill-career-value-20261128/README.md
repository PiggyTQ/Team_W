# 技能职业价值核查的页面与证据

2026-11-28。本轮沿用现有界面，修改教学和练习逻辑。`design.md` 是文字修改方案；以下均为本机实际页面，未制作新的视觉效果图，也不作为生产页面截图。无新增用户参考图。

## 修改前实际页面

| 页面 | 实拍 |
| --- | --- |
| 缺陷复现旧示范 | [查看](baseline/testing-defect-reproduction-worked-before.png) |
| 响应式旧示范 | [查看](baseline/frontend-responsive-css-worked-before.png) |
| 重复随堂自由作答 | [查看](baseline/duplicate-transfer-before.png) |

## 修改后实际页面

| 课程或链路 | 实拍 |
| --- | --- |
| 数据质量 | [查看](after/data-quality-rules-worked.png) |
| 透视汇总 | [查看](after/data-pivot-tables-worked.png) |
| 图表选择 | [查看](after/data-chart-choice-worked.png) |
| 数据切分 | [查看](after/ai-split-leakage-worked.png) |
| 模型泛化 | [查看](after/ai-generalization-worked.png) |
| 数据更正 | [查看](after/engineering-backfills-worked.png) |
| 安全控制验证 | [查看](after/security-verify-control-worked.png) |
| 信号排查 | [查看](after/ops-signal-triage-worked.png) |
| 响应式布局 | [查看](after/frontend-responsive-css-worked.png) |
| 事件委托与表单提交 | [查看](after/frontend-dom-events-worked.png) |
| 订单服务分层 | [查看](after/backend-service-structure-worked.png) |
| 集成测试 | [查看](after/backend-integration-tests-worked.png) |
| 缺陷复现 | [查看](after/testing-defect-reproduction-worked.png) |
| 单元测试 | [查看](after/software-unit-tests-worked.png) |
| 业务验收 | [查看](after/delivery-uat-worked.png) |
| 中文1366学习收尾 | [查看](after/continuation-1366-zh.png) |
| 英文1616学习收尾 | [查看](after/continuation-1616-en.png) |
| 英文2560学习收尾 | [查看](after/continuation-2560-en.png) |
| 英文1024学习收尾 | [查看](after/continuation-1024-en.png) |
| 浏览器独立任务 | [查看](after/browser-tests-independent-en.png) |
| 对应项目真实页面 | [查看](after/linked-project-is-available.png) |

## 隔离账户实际页面

以下只含合成账户和明确的测试原稿，不含真实个人信息。账户操作另验证SQL与告警原独立工作区可达，没有为这两次导航另截图片。

| 检查 | 实拍 |
| --- | --- |
| 旧随堂作答保留 | [查看](account/retained-classroom-draft.png) |
| 英文恢复同一独立任务 | [查看](account/independent-continuation-restored-en.png) |
| 自查后的精确项目入口 | [查看](account/precise-browser-project-continuation.png) |

共3张修改前、21张修改后、3张隔离账户图。测试和内容结论见[本轮验收说明](../skill-career-value-20261128.md)。可复核机器结果位于工程内 `checks/skill-career-value-20261128/` 的 `baseline-results.json`、`after-results.json`、`account-results.json`、`data-ops-validation.json` 与相关日志；这些是功能与内容证据，不是真人学习成效。
