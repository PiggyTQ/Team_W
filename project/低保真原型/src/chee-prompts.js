const prompts = {
  compare: [
    ['这几个职业的日常工作有什么区别？', 'How does day-to-day work differ across these careers?'],
    ['它们各自常交付什么？', 'What does each role usually deliver?'],
    ['各举一个适合入门的练习', 'Give me a starter exercise for each career.'],
  ],
  detail: [
    ['用一个例子解释这页的重点', 'Explain the key point on this page with an example.'],
    ['这个职业通常交付什么？', 'What does this role usually deliver?'],
    ['我可以先做哪个入门练习？', 'Which starter exercise could I try first?'],
  ],
  general: [
    ['帮我比较两个职业方向', 'Help me compare two career directions.'],
    ['帮我安排本周的学习', 'Help me plan my learning this week.'],
    ['帮我梳理一段项目经历', 'Help me describe a project I worked on.'],
  ],
};

export function cheePrompts(context, language) {
  const group = context?.kind === 'compare' && context.ids.length === 1 ? 'detail' : context?.kind;
  return (prompts[group] || prompts.general).map(pair => pair[language === 'en' ? 1 : 0]);
}
