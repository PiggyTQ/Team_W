# 应用权限整改复验

依据给定权限表和六条合成观察记录，逐项核对允许和拒绝决策。

1. 阅读 input/fixture.json 与字段说明。
2. 列出每条记录的 id、rule、expected、recorded、matches。全部一致写 ready，否则写 needs-review。
3. 把 rows 和 review 保存到 result.json，写 notes.md 标注范围与下一步。

参考格式见 reference/artifact.json。材料仅为离线合成记录。
