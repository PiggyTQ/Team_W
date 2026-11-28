# 开发测试交付题库内容审查

2026-11-28，首批6技能、54题。每技能有3道材料解读、3道错误诊断、3道应用任务，标注9个情境family。题目和材料为本站原创合成情境，中文与英文是同题的两个版本，题量不重复计数。没有复制官方样卷题干或选项。

当前审查包括作者逐题解答、输入自足性检查、程序复算和字段判定检查。`reviewStatus=reviewed`表示这一内容审阅已完成；`difficulty=core`是编辑分层，不是根据真人样本估计的难度。本轮尚无真人试做、区分度或不同试卷等值性数据。

## 第一方依据

- [W3C CSS Grid Level 2](https://www.w3.org/TR/css-grid/)和[MDN min-width](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/min-width)：检查自动最小尺寸、可收缩轨道及项目；[Chrome CSS布局指南](https://developer.chrome.com/docs/modern-web-guidance/guides/css/css-layout)用于检查容器宽度与containment的关系。图片尺寸部分另对照MDN图片元素说明。
- [Playwright最佳实践](https://playwright.dev/docs/best-practices)：围绕用户可见行为、隔离、可靠定位和可重试断言。题目中的后端和请求时序契约由题目明确给出，不把mock当作数据库证据。
- [PostgreSQL事务教程](https://www.postgresql.org/docs/current/tutorial-transactions.html)：检查成组提交、回滚和保存点。本题明确单库事务范围；“捕获插入异常后仍可继续”的一道诊断题有单独假设，不把它当成PostgreSQL默认行为。
- [ISTQB CTFL v4.0.1第4.2.2节](https://istqb.org/wp-content/uploads/2024/11/ISTQB_CTFL_Syllabus_v4.0.1.pdf)：用于核对边界分析方法。题目独立指定数值类型、单位和包含关系，不使用认证样题，也不宣称通过即有认证能力。
- [Jest Expect](https://jestjs.io/docs/expect)、[Jest API](https://jestjs.io/docs/api)和[Timer Mocks](https://jestjs.io/docs/timer-mocks)：检查精确断言、异常函数包装、异步等待和可控时钟。题目中的函数及错误实现为原创短例。
- [ISTQB Acceptance Testing概览](https://istqb.org/certifications/certified-tester-acceptance-testing/)：核对业务验收与角色、业务规则和验收结果的关系。所有门槛和签收者都是题内协议，不声称所有组织相同。

## 各技能的覆盖和答案复核

| 技能 | 材料解读3题 | 错误诊断3题 | 应用任务3题与独立复核 |
| --- | --- | --- | --- |
| frontend:responsive-css | 网格自动最小值、flex长文件名、图片占位比例 | 视口/容器查询混淆、content-box溢出、宽表被全页裁切 | 编辑器修复组合及340/700宽度行为；图库180/460/700宽度列数为1/2/3；440/960组件容器布局与H/F/P阅读顺序。不是只算列宽。 |
| frontend:browser-tests | 持有网络响应后检查等待/成功状态、唯一ref隔离、异步渲染断言 | 旧Saved假通过、共享账户污染、mock不能证明持久化 | RQ-58冲突后保留New-Blue/Old的不同含义；RQ-B先成功且RQ-A迟到失败时保持Lyra；删除S-12后两次应为0行且点击次数不充分。 |
| backend:atomicity | RELEASE不提交外层事务、外部邮件不被数据库回滚、保存点局部回滚 | 更新0行也需业务失败、吞异常后提交、原子性不等于幂等 | 独立初态120/40，成功90/70、失败120/40；逐行保存点提交2行合计20且1行拒绝；成对记账成功1行/59，失败0行/50。 |
| testing:boundary | 整数闭区间邻值、操作后变化的剩余额度、按可信套餐分支的上限 | OR范围条件、包含上界写成小于、先舍入后校验原值 | 票数向量R,A,A,A,R,R并用1.5揭示缺陷；时间窗R,A,A,R；字节向量A,A,R,A，éé/ééa分别4/5字节。 |
| software:unit-tests | 精确值优于真值、toThrow包装、输出和输入不变 | 未等待rejects、未受控时钟导致偶发失败、吞异常无断言 | 0或10能揭示端点变异；[Red]与[red]区分保留原拼写；空串应THROW而错误实现返回0。程序实际计算这些作者提供的微型反例，未执行用户代码。 |
| delivery:uat | 业务金额核对、真实角色允许/拒绝、签收权限 | “感觉正常”不可复验、管理员掩盖外包拒绝、关键门槛未满足 | AG7/SP2矩阵A,R,A,A且拒绝新增0行；迁移差额2笔/20元则HOLD并重跑CHK-M；PAY-2/P1门槛失败则交BO5且修复后RETEST。 |

9个family表示同一技能下材料和判断点的不同情境，不表示9项新技能或经过统计等值的试卷。三个槽位均保持核心要求。现阶段每轮取每槽一题，最多支持三轮不重复题目；实际发题还应按用户已见记录避免family复用。

## 独立复核后的题族修订

跨组复核指出，五对初稿仍共享同一数字模板或能从前题解析直接推得后题答案，因此保留应用任务，改写对应解读/诊断题。新family分别为：`tier-specific-boundaries`核对套餐分支；`quota-state-boundary`核对成功、拒绝和删除之后的动态额度；`rounding-before-validation`核对有损预处理与原始实数范围；`uncontrolled-clock-flake`核对时钟依赖；`released-savepoint-not-commit`核对保存点释放与外层回滚。这些变化改动了约束和判断依据，不仅替换数字、业务名称或ID。

另将`pending-visible-state`的请求明确为测试控制的暂停响应：先观察等待状态，再主动放行。没有这项前提时，短暂等待态可能已消失，不能把观察时机假设当成通用可靠测试。

## 评分与证据边界

36道choice检查具体材料下的判断，18道fields重建结果向量、状态、反例或验收记录。字段使用明示代码/精确文本/数值，不使用开放作文的关键词命中评分。`first-spelling-preserved`必须区分`[Red]`与`[red]`；评分器不能对所有文本统一转小写。逗号向量是否允许空白，应由引擎显式规范化并保持向量顺序。

这些题可提供材料解读、判断与局部设计证据，不证明学习者已经操作浏览器、运行其测试、提交真实数据库事务或获得组织签收。实际执行能力仍需运行产物和记录；其中涉及执行的题目已经明确预期与实测的区别。

## 本轮测试

使用Node 24运行`node --test tests/skill-bank-content-web.test.mjs`，8项通过、0失败。包括54题身份/双语/来源/评分字段完整性，以及六类独立复算：容器列数和修复预测、请求乱序、事务初态和回滚、边界单位、能揭示错误实现的反例、业务门槛与决策身份。新增修订检查还独立计算动态额度、套餐边界、舍入误收、受控时钟，并在真实内存SQLite执行作者提供的RELEASE后外层ROLLBACK，核对两表均0行。没有将这些程序结果视作真人学习成效或用户软件实测。

接入前还需由主代理核对发布schema、抽题与已见排除、答案服务端保护，以及历史记录兼容。本文件不报告这些由主代理负责的集成结果。
