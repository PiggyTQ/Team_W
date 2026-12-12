# 数据、AI、数据工程、安全与运维：62项职业价值核查

2026-11-28。核对本地实际教学、练习解析优先级及现有guided/independent覆写；范围为data-ai.json与security-ops.json共62项。本轮保留UI、叶ID、最终题与版本。

## 判断与改动

62个选题均能找到具体工作任务关系；没有证据支持为了凑数删除一门。41项保留、21项加强：14处学习/练习材料断层已同步，另外7课把空泛描述改为明确输入→处理→交付表→核对/行动。8份独立+7份guided新包写入skill-career-practice-data.json。

低价值的是某些活动而非整门选题：只写“继续关注”、再写一份近似权限矩阵、只报百分比、只列图形/字段名，不能充分提供可复用工作证据。现改为影响表、切分表、候选门槛表、源表/图稿、具体回执缺陷与发布/复验清单。

## 第一方依据与推断边界

- [GOV数据分析师](https://understand-digital-data-roles-skills.service.gov.uk/role/data-analyst/)：支持准备、分析、可视化与沟通这组任务；本轮据此核查具体产物，不把英国等级直接映射国内招聘。
- [GOV数据工程师](https://understand-digital-data-roles-skills.service.gov.uk/role/data-engineer/)：支持数据流、映射、ETL与可重复交付；本站小题仍是入门片段。
- [GOV数据科学家](https://understand-digital-data-roles-skills.service.gov.uk/role/data-scientist/)：支持数据探索、量化方法与工作问题；当前AI路径主要是应用/评估/控制基础。
- [GOV机器学习工程师](https://understand-digital-data-roles-skills.service.gov.uk/role/machine-learning-engineer/)目前列senior/lead，包含开发/部署/维护模型；本站13课不能据此声称构成完整MLE上岗能力。
- [NIST NICE](https://www.nist.gov/itl/applied-cybersecurity/nice/nice-framework-resource-center/about)以任务、知识、技能描述工作；课程与题目只是其中局部证据，不等于职业认证。
- [OWASP ASVS](https://asvs.owasp.org/)及[授权核查](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)支持以控制/允许拒绝结果设计验证。
- [Google SRE监测](https://sre.google/sre-book/monitoring-distributed-systems/)与[灰度发布](https://sre.google/workbook/canarying-releases/)支持用户影响、证据排查、受控发布与恢复。
- [scikit-learn常见陷阱](https://scikit-learn.org/stable/common_pitfalls.html)支持先切分、仅从训练拟合处理器；[Airflow数据窗口](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/dag-run.html)说明窗口与timetable/版本有关。现有dag-intervals明确依赖显式合同，未错误宣称所有daily调度默认处理昨天。
- [NIST随机设计](https://www.itl.nist.gov/div898/handbook/pri/section3/pri331.htm)、[政府图表指南](https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-charts/)用于检查实验单位与图表交付逻辑。

这里的职业关联是本轮基于框架与工程规范的编辑判断，不是招聘概率、岗位胜任评分、真人学习增益或就业效果研究；没有用浏览/完成数量代替这些证据。多数课的题内计算与分析有帮助，但纸上设计不能替代真实工具执行、同伴审查、项目消费者验收及一段时间后的无提示迁移。

## 逐项决定

|技能|工作任务|应留下的局部证据|决定|
|---|---|---|---|
|data:metric-definition|定义业务指标及可追溯分子分母|成熟订单集合、去重退款ID、观察窗与50%/37.5%计数|保留；实际项目另验|
|data:sql-joins|按业务实体关联并避免汇总膨胀|SQLite每单一行输出、原订单金额及NULL对照|保留；实际项目另验|
|data:aggregation|制作可解释分组和总体汇总|组内计数、比率、筛选前后分母及总计|保留；实际项目另验|
|data:missing|定位记录到达与字段缺失问题|到达率、字段覆盖率、有效均值及待查实体|保留；实际项目另验|
|data:duplicate-conflict|清洗重复并保留待裁决冲突|原行映射、冲突清单、已确认小计|保留；实际项目另验|
|data:quality-rules|把用途转成可运行质量规则|适用30单、O01–O05失败ID、两种分母与复测计划|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|data:descriptive|解释典型表现及长尾资源负担|中位数、均值、尾部占比与原始异常核查|保留；实际项目另验|
|data:sampling|识别样本覆盖并计算分层估计|样本/总体权重、58%或68%估计与覆盖缺口|保留；实际项目另验|
|data:experiment|评估产品实验并提出可验收下一轮|效应表、唯一分配/观察窗缺陷、修复与复验要求|加强：原独立主要复算两个效应数字并写两句推广前核查，未让用户审一项实际分配/观察窗缺陷。|
|data:star-schema|设计事实/维度关系并验连接基数|明细与订单粒度、维键唯一性、35与55差异|保留；实际项目另验|
|data:pivot-tables|制作并维护地区业务汇总表|初版3笔/60、新版4笔/70、源表ID和金额对账|加强：原重点是字段、范围与刷新文字，实际汇总产物及计数/金额双对账不够显眼。|
|data:chart-choice|把读者比较问题转成图表产物|两份源表、图稿轴/单位/缺测规格及读数核对|加强：原任务容易交图形名与风险提醒而没有源表、轴、单位和具体可复现图稿。|
|data:decision-brief|把分析证据交给业务作决策|同口径观察、竞争解释、缺失分组资料与下一行动|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|engineering:dataset-grain|设计可加总的数据模型|订单/明细键、45商品额与10运费或80/14新例|保留；实际项目另验|
|engineering:transform-sql|追踪转换各阶段的丢失或膨胀|窗口/状态/关联逐阶段计数、金额与重复维键|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|engineering:partition-evolution|评估新旧表布局与读者兼容|跨规格键/金额对账、字段NULL语义与读者矩阵|保留；实际项目另验|
|engineering:dag-intervals|让补跑处理固定逻辑窗口|带时区的半开边界、事件归属及重跑输入身份|保留；实际项目另验|
|engineering:idempotent-batch|设计失败后可重复发布的批次|暂存与发布回执、20唯一ID/200、重跑不增量|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|engineering:backfills|修复历史输入及受影响下游指标|7–13日影响表、77/11复算、14日不变与发布单|加强：原独立题未明确“7日”为日期、完整滚动窗口和更正量；无法复算影响范围。教学也缺早期三日窗输入。|
|engineering:event-time|按事件时间和到达策略维护结果版本|事件归属、临时5→更正12、迟到后续流程|保留；实际项目另验|
|engineering:dedup-replay|区分重复事件与冲突更正|事件ID/内容映射、接受与冲突清单、金额发布条件|保留；实际项目另验|
|engineering:incremental-validation|核对新增、修改和删除后的目标|逐键差异、2键/27或3键/95与同截点全量对照|保留；实际项目另验|
|engineering:pipeline-tests|将数据约束变成可定位失败|规则/失败行ID、合法0、阻断发布及回归清单|保留；实际项目另验|
|engineering:lineage|追踪哪次运行和消费者受更正影响|源/运行/窗口/版本/消费者图及重算对象|保留；实际项目另验|
|engineering:freshness-recovery|按下游可用而非进程结束验收数据|截止时间、输入/质量/发布/可读节点及延迟|保留；实际项目另验|
|ai:task-baseline|把业务需要定义为可评估预测任务|预测时点字段、人工容量、规则基线与漏检/误报|保留；实际项目另验|
|ai:python-data|准备可追踪的模型输入|保留前导零、原日期/解析列、missing/invalid标记|保留；实际项目另验|
|ai:split-leakage|构造符合目标时点的训练与评估集|逐行/客户/标签可用分配、训练均值3或15、评估转换|加强：原独立题仅三个客户时间记录、没有冻结与标签可用时点；学习只算2/4/100均值，目标与切分产物不成链。|
|ai:generalization|按工作目标选择并修复模型候选|完整分组计数、事前双门槛表、未合格候选的下一步|加强：原独立只要求写总体/小组提醒，缺同任务候选全表和可执行选择条件；容易停在“不能推广”的口头提醒。|
|ai:output-contract|核模型输出结构、事实和业务可执行性|枚举/范围/来源/主体检查及unknown修订|保留；实际项目另验|
|ai:retrieval-grounding|回答时选对资料版本和适用条款|生效日期、对象范围、逐条引用与未提供例外|保留；实际项目另验|
|ai:tool-boundaries|把模型建议接到受控工具执行|读/预览/付款边界、确认绑定、超时原键回执|保留；实际项目另验|
|ai:metric-tradeoff|按损失与容量评估分类阈值|TP/FP/FN、precision/recall与人工复核量表|保留；实际项目另验|
|ai:eval-cases|建立模型案例评测和严重问题门槛|逐例输入/输出/判据、8/10及泄漏1次阻断|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|ai:failure-review|从具体链路隔离检索和生成失效|召回范围、主张/引用、版本与相邻回归用例|保留；实际项目另验|
|ai:reproducibility|让候选比较可追溯并保护敏感资料|数据/文档/模型/提示/代码身份、原输出及评分规则|保留；实际项目另验|
|ai:monitoring|将质量、性能与权限异常分派给负责人|样本门槛、5分钟延迟、标注覆盖与停用/恢复计划|保留；实际项目另验|
|ai:human-oversight|给发布或高影响动作设置有效人工复核|内容/数据版本、披露范围、批准失效和重新确认|保留；实际项目另验|
|security:network-path|按协议阶段缩小连接故障范围|DNS/TCP/TLS/HTTP记录与下一项获准核查|保留；实际项目另验|
|security:transport-trust|核传输段保护与对端身份|逐跳加密/验证矩阵及独立对象授权检查|保留；实际项目另验|
|security:authorized-scope|把安全工作限定为获准任务|主体/资产/动作/时窗/排除与停止联系人|保留；实际项目另验|
|security:authentication|验证退出与重置后会话失效|退出前成功、撤销回执、旧身份拒绝及新登录对照|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|security:authorization|将对象权限需求转成允许拒绝矩阵|主体/动作/对象/成员状态及正文/副作用预期|保留；实际项目另验|
|security:secrets|协调密钥使用方迁移并验证撤销|A/B使用方回执、旧值拒绝/新值可用及时间|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|security:event-logs|整理调查时间线并核身份关联|原偏移与UTC、request/session证据及3/4采集覆盖|保留；实际项目另验|
|security:triage|对告警提出有证据的解释及升级|观察/假设/反证、获准下一证据与潜在影响|保留；实际项目另验|
|security:incident-handoff|把事件交给下一位继续处理|六字段记录、L17等来源、未知与负责人/UTC时间|保留；实际项目另验|
|security:threat-model|将服务数据流转成控制与验证工作|资产/边界/控制位置/允许拒绝对照表|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|security:safe-input|审阅查询结构与普通输入的边界|固定排序映射、绑定值、合法姓名与未知键预期|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|security:verify-control|判断控制是否按可观察结果生效|具体403/404正文泄漏缺陷、允许/拒绝/对象状态回归|加强：原独立仅让用户再设计一份权限清单，与authorization产物重叠，缺实际回执中可定位的泄漏缺陷。|
|ops:service-account|用运行身份与路径权限定位访问失败|目录遍历与文件读取解释、最小改动及允许拒绝矩阵|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|ops:http-diagnosis|先定位返回/失败层再安排排查|403和连接超时的不同证据、请求ID与下一检查|保留；实际项目另验|
|ops:signal-triage|从用户症状形成可证伪排查和行动|同窗版本失败率、trace等待证据、反证与获准动作|加强：原给定偏相关性和原因未知提醒，缺可交的影响表、可反证机制及当前授权动作。|
|ops:container-build|设计可追溯且缩小暴露的运行交付|构建/运行清单、秘密排除、多阶段与实际验收待办|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|ops:deployment-health|按启动、接流量和本地恢复设计探针|场景/探针/动作表、避免重启风暴及业务复验|保留；实际项目另验|
|ops:infra-state|识别配置、状态和资源漂移的影响|绑定ID、只读计划、人工变更与容量评审|保留；实际项目另验|
|ops:four-signals|编写可计算且有行动入口的服务告警|计数/比例、for状态、噪声/延迟、缺测及负责人|保留；实际项目另验|
|ops:slo-budget|维护用户结果的可靠性账本|SLI分母/好事件、预算耗用、未覆盖入口失败|保留；实际项目另验|
|ops:telemetry|把指标、日志、trace连成有边界证据链|关联ID/跨度、采样覆盖、缺失线索与下一采集|保留；实际项目另验|
|ops:canary-gate|按预设规则决定是否扩大发布|同窗样本/版本比率、暂停门槛与恢复验收|保留；实际项目另验|
|ops:rollback-verify|核回退版本、兼容性和用户结果|运行摘要、队列schema/消息ID、重放与未决结果|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|
|ops:incident-review|把事件分析变成能验收的改进工作|单次时间线、因素证据、预防/发现两行动的负责人验收|加强：上轮完整guided已补合成记录或契约，但学习示范仍读取旧given/步骤，出现未提供的ID、回执或将待执行写成既定结果。|

逐项sourceUrl、技术来源、finding/action及对应覆写模式见[audit-data-ops.json](audit-data-ops.json)。所有合成案例由本站编写；引用框架的方法范围，不复制其课程。

## 验证范围

本组用独立算例复算窗口、均值填补、候选门槛、比例与正文泄漏判断，并检查中英成对/英文无汉字、14处示范与guided一致。具体回执见checks/skill-career-value-20261128/data-ops-validation.json。本组未执行真实模型训练、Docker构建、权限修改或生产网络测试；最终浏览器、双语与项目桥接由主任务另外验收。
