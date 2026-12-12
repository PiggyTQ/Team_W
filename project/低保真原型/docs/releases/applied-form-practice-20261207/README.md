# 报名表单实操与交付

2026-12-07 · 本地基线 `dev / f7a7397` 加本轮修改。

## 入口

| 入口 | 操作与下一步 |
| --- | --- |
| 职业探索 → 前端开发 → 入门练习 | 配置表单、运行场景检查、试填、下载 HTML。提交后在职业练习草稿查看记录，或继续技能课和职业项目。 |
| 职业与技能地图 → 前端开发 → 交互与无障碍 → 表单错误与提示 | 在「独立任务」制作表单并写复核依据。提交后可进原技能检验。原工作纸仍可展开，跟随与排错各自保留作答。 |
| 学习实践 → 可访问表单与状态恢复 | 可带入已保存的工作台表单，以技能练习优先。已有自定义项目文件时由本人选择是否导入替换。安排任务后将 HTML 和按项目输入实际运行的结果写入产物，补项目说明和本人贡献，再检查、提交、复核、归档。 |
| 站外设计扩展 | 在新标签页打开 Penpot。用表单的填写、错误、结果与重试路径制作原型，复制 HTTPS 分享链接回原页。链接与文字留在职业草稿、技能练习记录或项目 `notes.md` 中，供本人复核。 |

独立场景检查覆盖标题与标签、必填、格式、正常提交和防重、失败后重试、等待时改输入、超时。预览和下载的 HTML 使用同一套本机响应逻辑，示例邮箱无需远程服务。项目仍接受原实践包产物，已安排的项目可从详情直接恢复到提交区。链接保存只登记本人提供的作品地址和说明。完整的辅助技术验证、真实表单服务、其他技能专用站内工作台及真人试学待后续安排。

站外资料：[Penpot 交互原型](https://help.penpot.dev/user-guide/prototyping-testing/prototyping/) · [分享原型](https://help.penpot.dev/user-guide/prototyping-testing/testing-view-mode/)。

## 本轮证据

- [实施前局部线框](design.md)；原页实拍 [Career](before-career.png) · [Skills Map](before-skill.png) · [职业项目](before-project.png)。
- 改后中文桌面 [表单制作](career-form-zh-desktop.png) · [站外作品回填](career-external-zh-desktop.png) · [技能练习](skills-zh-desktop.png) · [项目提交区](project-delivery-zh-desktop.png) · [项目归档](project-archived-zh-desktop.png)。
- 改后英文 390 px [Career](career-en-mobile.png) · [Skills Map](skills-en-mobile.png) · [职业项目](project-en-mobile.png)。[浏览器验收记录](browser-results.json)。
- Node 24 全量 730 项，729 通过、1 项跳过。双语 16,328 条零缺译，账户与演示构建通过。界面静态检测结果为空。已构建演示版另验职业练习本地保存、后续链接与项目带入。
- 另外调用了四个旧日期专项浏览器脚本。36 个项目的旧演示脚本通过；三条旧脚本分别止于下载摘要、旧选择器和布局选择器。它们用于生成首轮诊断，发生在本轮构建前，没有计入全量和本轮浏览器通过结果。

本轮使用隔离本机账户与合成练习。外跳实际打开新标签，验收用模拟页面和作品链接。生产发布待安排。
