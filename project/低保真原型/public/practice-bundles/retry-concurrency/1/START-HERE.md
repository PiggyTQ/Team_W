# 重复请求与并发一致性

解压后在此目录打开终端。使用 Node.js 24、任务书和字段说明开始。

1. 阅读 assignment.md 和 input/dictionary.md。
2. 运行 `node verify.mjs --reference` 复现参考结果。
3. 按任务要求补全 solution.mjs，运行 `node verify.mjs` 检查自己的结果。首次运行起始文件会报告待修项。
- 本机服务：先运行 `node serve.mjs --reference`。预约接口是 POST /book。可使用给定输入的请求，或运行下方 HTTP 变式。
- 参考变式 api-1：`node instance-runner-1.mjs api-1 --reference --http`。做自己的变式时用任务选定的 ID，并去掉 --reference。
- 参考变式 api-2：`node instance-runner-1.mjs api-2 --reference --http`。做自己的变式时用任务选定的 ID，并去掉 --reference。

请在当前解压目录完成任务。project.zip 是保留的归档文件。DELIVERY.json 记录材料与下载包版本。

---

# Retry and concurrent consistency

Extract the archive and open a terminal in this directory. Use Node.js 24, the assignment and the data dictionary.

1. Read assignment.en.md and input/dictionary.md.
2. Run `node verify.mjs --reference` to reproduce the reference result.
3. Implement solution.mjs and run `node verify.mjs` to check your result. The initial starter run flags work still needed.
- Local service: run `node serve.mjs --reference`. The booking route is POST /book. Use a request from the fixture or the automated HTTP variant below.
- Reference variant api-1: `node instance-runner-1.mjs api-1 --reference --http`. Use the assigned variant ID and remove --reference to check your work.
- Reference variant api-2: `node instance-runner-1.mjs api-2 --reference --http`. Use the assigned variant ID and remove --reference to check your work.

Work from this extracted directory. project.zip is a retained archive. DELIVERY.json records the material and download revisions.
