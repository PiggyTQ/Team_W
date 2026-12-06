const bilingual = (zh, en) => ({zh, en});

export const interestDimensions = {
  R: {
    label: bilingual('实际型', 'Realistic'),
    description: bilingual('你更容易被能动手操作、验证和改进的任务吸引，喜欢看到切实可用的成果。', 'You are drawn to hands-on tasks you can test and improve, with a tangible result at the end.'),
    directions: [bilingual('工程与设备', 'Engineering and equipment'), bilingual('实施与运维', 'Implementation and operations')],
    color: '#a4532b',
  },
  I: {
    label: bilingual('研究型', 'Investigative'),
    description: bilingual('你更容易被值得追问的问题吸引，喜欢查找证据、比较解释，并用分析或实验验证想法。', 'You enjoy questions that reward inquiry, evidence, competing explanations, and testing ideas.'),
    directions: [bilingual('数据分析', 'Data analysis'), bilingual('研究与技术开发', 'Research and development')],
    color: '#265b9b',
  },
  A: {
    label: bilingual('艺术型', 'Artistic'),
    description: bilingual('你喜欢开放的创作空间，常通过设计、叙事或其他表达方式让想法变得可感知。', 'You enjoy open-ended creative work and make ideas tangible through design, storytelling, or other forms of expression.'),
    directions: [bilingual('交互与视觉设计', 'Interaction and visual design'), bilingual('内容创作', 'Content creation')],
    color: '#8e4280',
  },
  S: {
    label: bilingual('社会型', 'Social'),
    description: bilingual('你更关注真实的人和他们的需要，喜欢通过交流、指导或服务直接帮助他人。', 'You are drawn to people and their needs, and enjoy helping through communication, guidance, or service.'),
    directions: [bilingual('教育与培训', 'Education and training'), bilingual('社区与用户服务', 'Community and user support')],
    color: '#297667',
  },
  E: {
    label: bilingual('企业型', 'Enterprising'),
    description: bilingual('你喜欢发起项目、说服和凝聚不同的人，并在实际约束下推动想法落地。', 'You enjoy starting initiatives, bringing people on board, and moving ideas forward with real-world constraints.'),
    directions: [bilingual('产品与项目', 'Product and projects'), bilingual('商务与运营', 'Business development and operations')],
    color: '#956426',
  },
  C: {
    label: bilingual('常规型', 'Conventional'),
    description: bilingual('你喜欢让信息和流程井然有序，会被规则清楚、细节明确、可以逐项核对的任务吸引。', 'You enjoy organizing information and processes and are drawn to clear procedures, details, and checks.'),
    directions: [bilingual('财务与合规', 'Finance and compliance'), bilingual('流程与质量管理', 'Process and quality management')],
    color: '#54607e',
  },
};

const item = ([id, type, icon, zh, en]) => ({id, type, icon, label: bilingual(zh, en)});

export const interestActivityLimit = 3;

export const interestActivities = [
  ['assemble', 'R', 'tools', '组装调试一套传感器', 'Assemble and test a sensor kit'],
  ['data', 'I', 'chart', '从公开数据里找规律', 'Find patterns in a public dataset'],
  ['brand', 'A', 'pencil', '给学生社团设计视觉形象', 'Design an identity for a student club'],
  ['mentor', 'S', 'people', '带新同学熟悉校园', 'Help a new student find their way around campus'],
  ['pitch', 'E', 'flag', '为校园活动说服合作方', 'Recruit partners for a campus event'],
  ['archive', 'C', 'folder', '把混乱的资料归档和命名', 'Sort and label a disorganized archive'],
  ['repair', 'R', 'bolt', '排查并修好一台设备', 'Troubleshoot and repair a device'],
  ['experiment', 'I', 'flask', '设计实验检验一个猜想', 'Design an experiment to test an idea'],
  ['film', 'A', 'film', '剪辑一支有故事的短片', 'Edit a short film that tells a story'],
  ['listen', 'S', 'chat', '倾听同伴并帮他找到资源', 'Listen to a peer and help them find support'],
  ['team', 'E', 'people', '组建小团队实现一个点子', 'Build a small team around an idea'],
  ['reconcile', 'C', 'checklist', '核对票据与报销记录', 'Reconcile receipts with expense records'],
  ['fieldwork', 'R', 'compass', '到现场测量并记录环境条件', 'Take measurements at a field site'],
  ['sources', 'I', 'search', '查证一条流传很广的说法', 'Check the evidence behind a popular claim'],
  ['layout', 'A', 'layout', '设计一个有趣的展览导览', 'Design an engaging exhibition guide'],
  ['teach', 'S', 'book', '给同学讲清楚一个难点', 'Teach a classmate a difficult concept'],
  ['initiative', 'E', 'spark', '为一个新服务制定推广计划', 'Plan how to launch a new service'],
  ['check', 'C', 'checklist', '制定交付清单并逐项验收', 'Run a delivery checklist and verify each item'],
  ['model', 'R', 'cube', '把草图做成可用的小模型', 'Build a working model from a sketch'],
  ['debug', 'I', 'code', '从程序日志追查故障原因', 'Trace a failure through software logs'],
  ['interface', 'A', 'layout', '为一个应用画出新的界面', 'Sketch a new interface for an app'],
  ['volunteer', 'S', 'heart', '为社区志愿者提供现场协助', 'Support community volunteers on site'],
  ['organize', 'E', 'calendar', '组织一次跨专业合作', 'Organize a collaboration across disciplines'],
].map(item);

export const interestWorkStyles = [
  ['start', '怎么开始', 'Getting started', '先试做，边做边改', '先理清步骤，再动手', 'Try it and adjust as I go', 'Plan the steps, then start'],
  ['setting', '工作环境', 'Work environment', '安静地做事', '边交流边做事', 'Work in quiet', 'Talk things through as I work'],
  ['scope', '任务范围', 'Task scope', '钻研一个难点', '换着做，了解全局', 'Dig into one challenge', 'Switch tasks to see the whole picture'],
  ['feedback', '什么时候分享', 'When to share', '做成形再分享', '早点给人看，听听反馈', 'Share once it takes shape', 'Share early and ask for feedback'],
  ['structure', '做事方法', 'How to work', '自己想办法', '按成熟流程做', 'Find my own way', 'Follow a proven process'],
  ['rhythm', '每天的节奏', 'Daily rhythm', '留点时间试新东西', '按稳定的节奏做', 'Make time to try new things', 'Keep a steady routine'],
  ['evidence', '先从哪看', 'Where to look first', '先想几种可能', '先看数据和记录', 'Think through a few possibilities', 'Start with data and records'],
  ['ownership', '项目分工', 'Project roles', '做好自己这一环', '协调各环节衔接', 'Do my part well', 'Coordinate how the parts fit together'],
  ['learning', '怎么学新东西', 'Learning something new', '先动手，再学原理', '先学原理，再动手', 'Try it, then learn the principles', 'Learn the principles, then try it'],
  ['outcome', '怎么推进', 'Moving forward', '多试几条思路', '先定下要交的成果', 'Try several approaches', 'Decide what to deliver first'],
].map(([id, topicZh, topicEn, leftZh, rightZh, leftEn, rightEn]) => ({
  id,
  topic: bilingual(topicZh, topicEn),
  left: bilingual(leftZh, leftEn),
  right: bilingual(rightZh, rightEn),
}));

function pair([id, left, right]) {
  return {id, options: [left, right].map(([type, icon, zh, en]) => ({type, icon, label: bilingual(zh, en)}))};
}

export const interestQuickPairs = [
  ['festival', ['R', 'bolt', '搭建灯光装置', 'Set up a lighting rig'], ['C', 'folder', '核对物资台账', 'Verify the inventory records']],
  ['class', ['S', 'people', '给同学做学习辅导', 'Tutor a classmate'], ['I', 'search', '研究大家容易做错的原因', 'Investigate why learners make the same mistake']],
  ['library', ['E', 'flag', '向周边社团招募合作方', 'Recruit local clubs as partners'], ['A', 'pencil', '设计活动的视觉主题', 'Design the visual theme for the event']],
].map(pair);

export const interestPathPairs = [
  ['mobility', ['R', 'tools', '组装并试骑一辆改装自行车', 'Assemble and test-ride a modified bike'], ['I', 'chart', '分析出行记录，找出拥堵成因', 'Analyze travel data to explain congestion']],
  ['museum', ['A', 'layout', '把展品故事画成视觉导览', 'Illustrate a guide that tells the stories behind exhibits'], ['S', 'chat', '带领新访客体验一条展览路线', 'Guide first-time visitors through an exhibition']],
  ['market', ['E', 'flag', '和不同摊主谈合作，把活动办起来', 'Recruit vendors and get an event off the ground'], ['C', 'calendar', '维护场地排期与摊位清单', 'Maintain the venue schedule and vendor roster']],
  ['workshop', ['S', 'people', '教新成员安全使用工具', 'Teach newcomers how to use the tools safely'], ['R', 'bolt', '检查工具并更换磨损零件', 'Check tools and replace worn parts']],
  ['service', ['I', 'search', '用访谈和数据找出服务中的卡点', 'Use interviews and data to find where a service gets stuck'], ['E', 'people', '协调不同部门试行一个新服务', 'Bring teams together to pilot a new service']],
  ['community', ['C', 'folder', '把社区的旧文件整理成可检索的目录', 'Turn community records into a searchable catalog'], ['A', 'film', '把社区居民的口述记忆剪成短片', 'Edit residents’ oral histories into a short film']],
  ['launch', ['R', 'cube', '把一张草图做成可以演示的装置', 'Turn a sketch into a working demonstration'], ['E', 'spark', '向评审展示方案并争取试点机会', 'Pitch a proposal to secure a pilot']],
  ['journal', ['I', 'flask', '验证一则科普稿的证据是否可靠', 'Check the evidence behind an article about science'], ['A', 'pencil', '为抽象概念画一组配图', 'Illustrate an abstract concept']],
  ['volunteers', ['S', 'heart', '为求助者匹配合适的志愿服务', 'Connect someone seeking help with the right support'], ['C', 'checklist', '校对志愿者名单、时段和物资', 'Check volunteer rosters, shifts, and supplies']],
  ['festival-stage', ['A', 'film', '设计校园演出的舞台场景', 'Design the stage scenery for a campus show'], ['R', 'tools', '安装舞台设备并做现场联调', 'Install stage equipment and run a technical check']],
  ['interns', ['E', 'flag', '说服多支团队加入实习项目', 'Bring several teams into an internship program'], ['S', 'book', '陪实习生练习工作中的沟通', 'Coach interns through workplace conversations']],
  ['quality', ['C', 'checklist', '维护交付规范和核对记录', 'Maintain delivery standards and inspection records'], ['I', 'code', '追查造成重复故障的原因', 'Investigate the cause of recurring failures']],
].map(pair);

export const interestSkills = [
  ['build', 'R', 'tools', '原型制作', 'Prototyping', '用现有工具做出能验证想法的样品。', 'Use available tools to make something that tests an idea.'],
  ['troubleshoot', 'R', 'bolt', '故障排查', 'Troubleshooting', '逐步缩小问题范围，找到可验证的原因。', 'Narrow down a problem to a cause you can verify.'],
  ['analysis', 'I', 'bar-chart', '数据分析', 'Data analysis', '用表格、图表或简单脚本回答问题。', 'Use tables, charts, or a simple script to answer a question.'],
  ['research', 'I', 'search', '证据检索', 'Finding evidence', '查找相关资料并判断来源的可靠性。', 'Find relevant material and judge how reliable it is.'],
  ['visual', 'A', 'pencil', '视觉表达', 'Visual communication', '用图示、排版或影像解释一个想法。', 'Use a diagram, layout, or image to express an idea.'],
  ['writing', 'A', 'book', '内容写作', 'Writing', '根据读者的需要组织和修改一篇内容。', 'Organize and revise a piece for its intended readers.'],
  ['explain', 'S', 'chat', '讲解与指导', 'Teaching and guidance', '根据对方的理解程度调整讲解方式。', 'Adapt an explanation to what someone already understands.'],
  ['listen', 'S', 'heart', '倾听与反馈', 'Listening and feedback', '澄清对方的需要，并给出具体回应。', 'Clarify someone’s needs and give a concrete response.'],
  ['lead', 'E', 'flag', '组织协作', 'Team coordination', '把目标拆成任务并推动分工与交付。', 'Turn a goal into tasks and coordinate who delivers what.'],
  ['present', 'E', 'spark', '方案展示', 'Presenting a proposal', '清楚说明方案的价值、约束和下一步。', 'Explain a proposal’s value, constraints, and next step.'],
  ['plan', 'C', 'calendar', '进度管理', 'Schedule management', '维护进度表并及时记录变化与风险。', 'Keep a timeline and record changes and risks promptly.'],
  ['verify', 'C', 'checklist', '核对与验收', 'Checking and verification', '按准则检查信息和成果，记录异常。', 'Check information and deliverables against criteria and log exceptions.'],
].map(row => ({...item(row), description: bilingual(row[5], row[6])}));

export const interestScenes = [
  ['maker', 'R', 'tools', '创客工坊', 'Maker workshop'],
  ['research-lab', 'I', 'flask', '实验研究台', 'Research lab'],
  ['studio', 'A', 'pencil', '设计工作室', 'Design studio'],
  ['learning-room', 'S', 'book', '学习辅导室', 'Learning center'],
  ['launch-room', 'E', 'flag', '项目发布现场', 'Project launch'],
  ['records-room', 'C', 'folder', '数字档案室', 'Digital archive'],
  ['test-field', 'R', 'compass', '户外测试场', 'Outdoor test site'],
  ['analysis-desk', 'I', 'chart', '数据分析台', 'Data analysis desk'],
  ['editing-suite', 'A', 'film', '影像剪辑室', 'Editing suite'],
  ['community-center', 'S', 'heart', '社区服务中心', 'Community support center'],
  ['partnership-room', 'E', 'people', '团队合作洽谈', 'Partnership meeting'],
  ['quality-desk', 'C', 'checklist', '质量核验工作台', 'Quality review station'],
].map(item);
