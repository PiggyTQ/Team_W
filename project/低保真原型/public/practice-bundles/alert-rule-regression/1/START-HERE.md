# 告警规则与反例

解压后在此目录打开终端。使用 Node.js 24、任务书和字段说明开始。

1. 阅读 assignment.md 和 input/dictionary.md。
2. 运行 `node verify.mjs --reference` 复现参考结果。
3. 按任务要求修改 rules.json，再运行 `node instance-runner-1.mjs base`。起始规则含待修条件。修正时核对 input/fixture.json 内的 rule 或 maxError。
- 参考变式 rules-1：`node instance-runner-1.mjs rules-1 --reference`。做自己的变式时用任务选定的 ID，并去掉 --reference。
- 参考变式 rules-2：`node instance-runner-1.mjs rules-2 --reference`。做自己的变式时用任务选定的 ID，并去掉 --reference。

请在当前解压目录完成任务。project.zip 是保留的归档文件。DELIVERY.json 记录材料与下载包版本。

---

# Alert rules and counterexamples

Extract the archive and open a terminal in this directory. Use Node.js 24, the assignment and the data dictionary.

1. Read assignment.en.md and input/dictionary.md.
2. Run `node verify.mjs --reference` to reproduce the reference result.
3. Update rules.json using the assignment, then run `node instance-runner-1.mjs base`. The starter rule needs changes. Check rule or maxError in input/fixture.json for the required policy.
- Reference variant rules-1: `node instance-runner-1.mjs rules-1 --reference`. Use the assigned variant ID and remove --reference to check your work.
- Reference variant rules-2: `node instance-runner-1.mjs rules-2 --reference`. Use the assigned variant ID and remove --reference to check your work.

Work from this extracted directory. project.zip is a retained archive. DELIVERY.json records the material and download revisions.
