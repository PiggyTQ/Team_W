# 校验与权限明确的API

解压后在此目录打开终端。使用 Node.js 24、任务书和字段说明开始。

1. 阅读 assignment.md 和 input/dictionary.md。
2. 运行 `node verify.mjs --reference` 复现参考结果。
3. 按任务要求补全 solution.mjs，运行 `node verify.mjs` 检查自己的结果。首次运行起始文件会报告待修项。
- 本机服务：先运行 `node serve.mjs --reference`。读取已授权对象使用 GET /objects/{id}，账号和对象取自给定输入。

请在当前解压目录完成任务。project.zip 是保留的归档文件。DELIVERY.json 记录材料与下载包版本。

---

# Validated and authorized API

Extract the archive and open a terminal in this directory. Use Node.js 24, the assignment and the data dictionary.

1. Read assignment.en.md and input/dictionary.md.
2. Run `node verify.mjs --reference` to reproduce the reference result.
3. Implement solution.mjs and run `node verify.mjs` to check your result. The initial starter run flags work still needed.
- Local service: run `node serve.mjs --reference`. The authorized read route is GET /objects/{id}. Use an object and its owner from the fixture.

Work from this extracted directory. project.zip is a retained archive. DELIVERY.json records the material and download revisions.
