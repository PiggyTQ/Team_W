# 可演进服务与迁移交接

解压后在此目录打开终端。使用 Node.js 24、任务书和字段说明开始。

1. 阅读 assignment.md 和 input/dictionary.md。
2. 运行 `node verify.mjs --reference` 复现参考结果。
3. 按任务要求补全 solution.mjs，运行 `node verify.mjs` 检查自己的结果。首次运行起始文件会报告待修项。
- 本机服务：先运行 `node serve.mjs --reference`。在同一个本机服务上比较 GET /v1/records 和 GET /v2/records。

请在当前解压目录完成任务。project.zip 是保留的归档文件。DELIVERY.json 记录材料与下载包版本。

---

# Service evolution and migration

Extract the archive and open a terminal in this directory. Use Node.js 24, the assignment and the data dictionary.

1. Read assignment.en.md and input/dictionary.md.
2. Run `node verify.mjs --reference` to reproduce the reference result.
3. Implement solution.mjs and run `node verify.mjs` to check your result. The initial starter run flags work still needed.
- Local service: run `node serve.mjs --reference`. Compare GET /v1/records and GET /v2/records on the same loopback service.

Work from this extracted directory. project.zip is a retained archive. DELIVERY.json records the material and download revisions.
