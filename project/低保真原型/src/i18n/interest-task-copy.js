const cardCopy = {
  festival: [
    ['动手实践', 'Hands-on work', '组装并调试灯光，实现指定效果。', 'Assemble and adjust lights to achieve the intended effect.'],
    ['物资核对', 'Inventory check', '比对物资清单与台账记录，核查数量。', 'Compare inventory records with the supplies list and verify quantities.'],
  ],
  class: [
    ['学习辅导', 'Tutoring', '帮助同学梳理知识、解答问题。', 'Help a classmate review material and work through questions.'],
    ['研究分析', 'Research', '收集错题案例，分析规律并提出改进建议。', 'Review common errors, look for patterns, and suggest improvements.'],
  ],
  library: [
    ['社团合作', 'Club partnerships', '联系社团、介绍活动并促成合作。', 'Reach out to clubs, explain the event, and work out a partnership.'],
    ['视觉设计', 'Visual design', '构思主题风格，完成活动的视觉方案。', 'Develop a visual style and create a design for the event.'],
  ],
  mobility: [
    ['动手实践', 'Hands-on work', '动手调试，边做边验证方案。', 'Tune the bike and test your changes as you go.'],
    ['数据分析', 'Data analysis', '整理信息、分析规律并定位问题。', 'Organize the records, look for patterns, and pinpoint the problem.'],
  ],
  museum: [
    ['视觉呈现', 'Visual storytelling', '将展品内容梳理成清晰易懂的导览图。', 'Turn exhibit stories into an illustrated guide visitors can follow.'],
    ['参观体验', 'Visitor experience', '规划参观路线，介绍重点展品与亮点。', 'Plan a route and introduce visitors to the exhibition highlights.'],
  ],
  market: [
    ['合作协作', 'Partnerships', '联系摊主，协调资源，推进活动筹办。', 'Contact vendors, coordinate resources, and help prepare the event.'],
    ['运营执行', 'Event operations', '统筹时间、管理清单，让现场安排清晰。', 'Organize time slots and maintain a clear list of booths.'],
  ],
  workshop: [
    ['工具安全', 'Tool safety', '编写使用指南，示范操作并解答疑问。', 'Prepare a guide, demonstrate safe use, and answer questions.'],
    ['设备维护', 'Equipment maintenance', '检查工具状态，识别并更换磨损零件。', 'Inspect the tools, identify wear, and replace worn parts.'],
  ],
  service: [
    ['用户研究', 'User research', '听取用户反馈，分析数据并找出使用中的问题。', 'Listen to users and analyze the data to find where they get stuck.'],
    ['跨部门协作', 'Team coordination', '沟通试行目标，协调各团队的分工和资源。', 'Agree on the pilot goals and coordinate roles and resources across teams.'],
  ],
  community: [
    ['文件整理', 'Records management', '整理归档，建立便于查找的目录。', 'Organize the records and create a catalog people can search.'],
    ['记忆剪辑', 'Video editing', '整理口述素材，剪辑成可分享的短片。', 'Organize the recordings and edit them into a short film to share.'],
  ],
  launch: [
    ['动手实践', 'Hands-on work', '动手组装、调试，验证想法的可行性。', 'Build and test a prototype to see whether the idea works.'],
    ['方案展示', 'Presenting a proposal', '整理方案亮点，向评审说明试点如何开展。', 'Explain the proposal’s strengths and how a pilot could work.'],
  ],
  journal: [
    ['科学验证', 'Evidence checking', '查找资料、核对来源、判断可信度。', 'Find relevant sources and check how well they support the claims.'],
    ['概念表达', 'Concept illustration', '理解概念、提炼要点、用图形表达。', 'Identify the main ideas and communicate them through illustrations.'],
  ],
  volunteers: [
    ['服务匹配', 'Volunteer services', '了解求助者的需要，推荐合适的志愿服务。', 'Learn what the person needs and suggest suitable volunteer support.'],
    ['志愿统筹', 'Volunteer scheduling', '核对值班时段、人员安排和物资记录。', 'Check volunteer shifts, assignments, and supply records.'],
  ],
  'festival-stage': [
    ['舞台设计', 'Stage design', '构思演出布景，规划舞台上的视觉元素。', 'Sketch the scenery and plan the visual elements on stage.'],
    ['现场联调', 'Technical setup', '安装灯光和音响，检查设备能否协同工作。', 'Set up lighting and sound, then check that the equipment works together.'],
  ],
  interns: [
    ['项目招募', 'Program recruitment', '向各团队介绍实习项目，争取参与。', 'Introduce the internship program to teams and invite them to join.'],
    ['沟通辅导', 'Communication coaching', '模拟工作对话，练习表达和回应。', 'Role-play workplace conversations and practice giving clear responses.'],
  ],
  quality: [
    ['交付规范', 'Delivery standards', '更新交付要求、检查清单和核对记录。', 'Update delivery requirements, checklists, and inspection records.'],
    ['故障排查', 'Troubleshooting', '比对故障记录，逐步缩小原因范围。', 'Compare fault records to narrow down the likely cause.'],
  ],
};

export function taskCardCopy(id, option, language) {
  const [categoryZh, categoryEn, descriptionZh, descriptionEn] = cardCopy[id][option];
  return language === 'en' ? [categoryEn, descriptionEn] : [categoryZh, descriptionZh];
}
