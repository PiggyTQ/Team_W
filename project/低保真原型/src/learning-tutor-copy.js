const options = {
  lesson: [
    ['用一个例子解释当前小节', 'Explain this section with an example.'],
    ['这里最容易弄错什么？', 'What is easy to get wrong here?'],
    ['给我一个提示，让我自己继续做', 'Give me a hint so I can keep working.'],
  ],
  step: [
    ['这一步要交付什么？', 'What should I produce in this step?'],
    ['先从哪份材料开始？', 'Which material should I start from?'],
    ['给我一个提示，让我自己继续做', 'Give me a hint so I can keep working.'],
  ],
  project: [
    ['这个项目最后要交付什么？', 'What should this project deliver?'],
    ['帮我理解项目提供的样例', 'Help me understand the project example.'],
  ],
  resources: [
    ['这些资料各适合解决什么问题？', 'What questions do these resources help with?'],
    ['我应该先从哪一份读起？', 'Which one should I start with?'],
  ],
};

export function learningPrompts(kind, language) {
  return options[kind].map(pair => pair[language === 'en' ? 1 : 0]);
}
