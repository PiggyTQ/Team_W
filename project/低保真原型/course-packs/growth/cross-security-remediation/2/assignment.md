# 应用安全整改闭环

轮换安全、开发和复核角色，核对权限表、记录更正及回归范围。

1. 阅读 input/fixture.json 与字段说明。
2. 列出每条记录的 id、rule、expected、recorded、matches。全部一致写 ready，否则写 needs-review。
3. 把 rows 和 review 保存到 result.json，写 notes.md 标注范围与下一步。
4. 按顺序核对三份交接件，填写三个阶段文件及 handoff.json。

参考格式见 reference/artifact.json。材料仅为离线合成记录。
