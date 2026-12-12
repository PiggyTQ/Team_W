# DeepSeek 与 AI 工作台本地接通

2026-12-01。在 `dev / a6b1950` 和共享工作区修改上完成。密钥沿用 Windows 后端运行环境。服务端调用 DeepSeek 固定 HTTPS 接口，账户和话题授权继续校验。

## 接通和修复

- AI 工作台自由讨论、下一步、职业比较、成果表达、伙伴弹窗、账户菜单 AI 侧栏以及课程与项目 Tutor 复用模型回复接口。资料核对、课程线索、草稿预览及本人应用沿用各自的站内接口。
- 伙伴弹窗和工作台共用该话题的草稿。话题需要先核对资料、确认外发时，伙伴先保留草稿并可进入工作台完成授权。Tutor 展开同一讨论时会保留正在等待的回复。
- 官方人民币高峰费率复核为每百万未命中输入 2 元、输出 8 元。有效期复核至 2027-01-01 00:00（北京时间）。费率、安全倍数及累计预算账本身份沿用原配置。历史预留继续累计，重发由用户主动触发。[DeepSeek 模型和人民币价格](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)
- 计划提示要求按已选资料写说明，只有具备具体材料时才提示拟稿。结构校验处理空条目和空计划编辑行，引用检查和后续本人确认继续生效。

## 本轮实测

- 密钥通过模型列表检查。`career_consultation`、`assessment_explanation` 和 `plan_simulation` 用合成资料通过本机登录后的 HTTP 接口接收到有效的 `deepseek-flash` 回复。计划首测走过明确标注的资料回退，调整提示后复测为有效模型回复。另在 Edge 工作台实际经过授权、发送、显示回复、保存笔记和刷新恢复，浏览器只访问本机服务。[首次接口实测](live-api-initial.json) · [计划复测](live-plan-recheck.json) · [工作台真实模型实拍](workbench-live.png) · [浏览器实测记录](live-workbench.json)
- 在隔离账户中，以模型桩操作工作台、伙伴、账户菜单侧栏、Tutor 和三个任务页。核对外发控制、侧栏草稿、保存和恢复、Tutor 在等待回复时展开，以及 A/B 职业比较。工作台等 7 个场景、57 个 AI HTTP 响应通过。另在导入课程包的隔离账户中实测项目 Tutor 授权、发问和保存。页面异常为零。[浏览器记录](edge-account-checks.json) · [账户菜单侧栏](account-drawer.png) · [技能 Tutor 展开后](tutor-handoff.png) · [项目 Tutor](project-tutor.png) · [项目 Tutor 记录](project-tutor-check.json)
- 132 项 AI 相关测试通过。全量 667 项中 664 项通过、1 项跳过，另 2 项生成快照核对失败，差异在前端 DOM 事件和后端服务结构两课的中英文标题。15,962 条双语文本零缺译，账户和演示构建成功。扫描账户前端构建，配置的密钥未出现在产物中。
- 真实模型验收共 5 次，累计保守预留 0.483368 元，验收账本上限 0.50 元。预留不是供应商实际扣费。本地验收使用白名单隔离账户及合成资料。生产发布、生产账户开放和真实用户试用待安排。

## 本地账户启用

按项目 README 运行账户服务与前端。在启动后端的同一进程环境设置 `AI_ENABLED=1`、`AI_ACCESS_MODE=allowlist`、`DEEPSEEK_MODEL=deepseek-flash` 和获准的本地账户 ID。登录后的 `GET /api/auth/session` 提供账户 ID。预算数据库、账本 ID 和上限应沿用本机已有配置，具体变量见 [账户后端配置](../../../server/agent/README.md#配置)。`DEEPSEEK_API_KEY` 由后端继承系统环境，前端配置仅声明账户模式。
