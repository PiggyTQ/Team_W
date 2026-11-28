# 微技能到项目的迁移核查

原页面只从branch.project接四个老项目，且链接藏在来源展开。新32项目已声明51条精确skillLinks，却没有在练习收尾使用。

本轮读取实际project.json、requiredFiles、RUN.md及部分起始界面，保留能匹配真实技能ID和产物文件的51条关联，拒绝2条明确unknown。另逐文件确认accessible-form包含键盘、错误、等待和旧响应状态，可承接browser-tests的浏览器操作子集；它的本机mock不能证明服务器持久化。共28技能、52关联，展示至多2项，并标本地试用。

项目文件里的learning-link表示相关实践，而不是技能授予或已完成。页面仍不执行任意学习者代码，shared/practice-artifact.js核对的是文件结构与冻结结果。真实执行需要按RUN.md在本机运行/使用浏览器，并留下源码、命令/版本与观察。项目未实际覆盖的部分不能凭同职业扩张为已掌握。

解析结果及被排除项见[project-link-audit.json](project-link-audit.json)。当前直接关联覆盖有限，没有为余下95课制造宽泛推荐；课程内的微技能价值与完整项目能力分别呈现。后续扩展应先补真正消费该技能产物的项目，再增加链接。
