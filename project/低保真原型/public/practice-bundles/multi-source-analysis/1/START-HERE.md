# 多来源业务分析

解压后在此目录打开终端。使用 Node.js 24、任务书和字段说明开始。

1. 阅读 assignment.md 和 input/dictionary.md。
2. 运行 `node verify.mjs --reference` 复现参考结果。
3. 按任务要求补全 solution.mjs，运行 `node verify.mjs` 检查自己的结果。首次运行起始文件会报告待修项。
- SQL：先运行 `node run-sql.mjs --reference` 看参考输出，编写 query.sql 后执行 `node run-sql.mjs`。
- 参考变式 data-1：`node instance-runner-1.mjs data-1 --reference --sql`。做自己的变式时用任务选定的 ID，并去掉 --reference。
- 参考变式 data-2：`node instance-runner-1.mjs data-2 --reference --sql`。做自己的变式时用任务选定的 ID，并去掉 --reference。

请在当前解压目录完成任务。project.zip 是保留的归档文件。DELIVERY.json 记录材料与下载包版本。

---

# Multi-source business analysis

Extract the archive and open a terminal in this directory. Use Node.js 24, the assignment and the data dictionary.

1. Read assignment.en.md and input/dictionary.md.
2. Run `node verify.mjs --reference` to reproduce the reference result.
3. Implement solution.mjs and run `node verify.mjs` to check your result. The initial starter run flags work still needed.
- SQL: run `node run-sql.mjs --reference` for the reference result. Edit query.sql, then run `node run-sql.mjs`.
- Reference variant data-1: `node instance-runner-1.mjs data-1 --reference --sql`. Use the assigned variant ID and remove --reference to check your work.
- Reference variant data-2: `node instance-runner-1.mjs data-2 --reference --sql`. Use the assigned variant ID and remove --reference to check your work.

Work from this extracted directory. project.zip is a retained archive. DELIVERY.json records the material and download revisions.
