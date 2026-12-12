const directions = {
  frontend: /前[端台]|前端开发|front[ -]?end|web development|网页开发/iu,
  backend: /后端|back[ -]?end/iu, data: /数据分析|data analy[st]/iu,
  ai: /人工智能|机器学习|machine learning/iu, security: /网络安全|cybersecurity/iu,
  ops: /运维|devops/iu, engineering: /数据工程|data engineering/iu,
  testing: /软件测试|software testing/iu, software: /软件开发|software development/iu,
  delivery: /交付管理|delivery management/iu
};

const frontendTopics = [
  [/\bhtml\b|语义化/iu, 'semantic-html'], [/\bcss\b|flexbox|grid|响应式/iu, 'responsive-css'],
  [/javascript|\bjs\b|数组|变量|函数/iu, 'javascript'], [/\bdom\b|事件/iu, 'dom']
];
const naturalNumber = {零:0, 〇:0, 一:1, 二:2, 两:2, 三:3, 四:4, 五:5, 六:6, 七:7, 八:8, 九:9, 十:10, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8};
const chineseWeeklyTime = /(?:每周|一周|周预算)[^\d零〇一二两三四五六七八九十]{0,12}(\d+(?:\.\d+)?|[零〇一二两三四五六七八九十]+)\s*(小时|分钟)(半)?/iu;
const englishWeeklyTime = /(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight)\s*(hours?|hrs?|minutes?|mins?)\s*(?:per|each|a|every)\s*week/iu;
const studyDuration = /(\d+(?:\.\d+)?|[零〇一二两三四五六七八九十]+|one|two|three|four|five|six|seven|eight)\s*(?:个\s*)?(月|周|星期|天|个月|months?|weeks?|days?)(?!\s*(?:预算|可|能|只有))/iu;

function number(value) {
  if (!value) return null;
  value = value.toLowerCase();
  if (Object.hasOwn(naturalNumber, value)) return naturalNumber[value];
  if (value.length > 1 && /十/u.test(value)) {
    const [tens, ones] = value.split(/十/u);
    return (naturalNumber[tens] ?? 1) * 10 + (naturalNumber[ones] ?? 0);
  }
  return Number(value);
}

export function learningQuestionKind(question, force = false) {
  const text = question.trim().normalize('NFKC');
  if (!text) return null;
  if (/改期|改到|挪到|移到|调到|取消|reschedule|move|cancel/iu.test(text) &&
      /学习|课程|任务|计划|安排|lesson|task|study|plan/iu.test(text) &&
      /今天|明天|昨天|周[一二三四五六日天]|星期|\d[-月/]|today|tomorrow|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday/iu.test(text)) return 'change';
  if (/学什么|学习什么|有(?:什么|哪些)安排|安排了什么|排了(?:什么|哪些)|有什么任务|有哪些任务|查看.*(?:计划|排期)|最新.*(?:计划|安排)|(?:今天|明天|昨[天日]|[上下本这]周|周[一二三四五六日天]).*(?:学习安排|学习计划|日程|任务)(?:[？?吗]|$)|what (?:do|should|am|is|have).*\b(?:study|learn|scheduled|plan|tasks)\b|show (?:me )?(?:my )?(?:schedule|plan)/iu.test(text) &&
      !/怎么安排|如何安排|帮我安排|帮我制定|^安排|安排一个|生成/iu.test(text)) return 'read';
  const study = /学(?:习|会|完)|学(?=前端|后端|HTML|CSS|JavaScript|数据|编程)|课程|入门|learn|study|lesson/iu.test(text);
  const request = /计划|排期|安排|每周|周预算|一个月内|帮我排|给我排|规划|schedule|study plan|learning plan|hours a week|hours per week/iu.test(text);
  return force || study && request ? 'generate' : null;
}

export function learningRequest(question, goal) {
  const text = question.trim().normalize('NFKC');
  const explicitCareer = Object.entries(directions).find(([, matcher]) => matcher.test(text))?.[0];
  const technology = /\b(?:(?:vue|react)(?:\.js)?|typescript|angular|svelte)\b/iu.exec(text)?.[0];
  const topicText = text.replace(/\b(?:vue|react)\.js\b/giu,' ');
  const topics = frontendTopics.filter(([matcher]) => matcher.test(topicText)).map(([, skill]) => skill);
  const time = text.match(chineseWeeklyTime) || text.match(englishWeeklyTime);
  const hoursAndMinutes = time?.[2] === '小时' ? text.slice(time.index + time[0].length).match(/^\s*(\d{1,2})\s*分钟/u)?.[1] : undefined;
  const minutes = time ? Math.round(number(time[1]) * (/^(?:分钟|min)/iu.test(time[2]) ? 1 : 60) + (time[3] ? 30 : 0) + Number(hoursAndMinutes ?? 0)) : null;
  const duration = text.replace(/\d{1,2}月\d{1,2}[日号]?/gu,' ').match(studyDuration);
  return {
    career: explicitCareer || (topics.length || technology ? 'frontend' : goal), topics:topics.map(skill=>({javascript:'js-fundamentals',dom:'dom-events'})[skill]||skill), technology,
    minutes, extra: /额外|再投入|additional|extra/iu.test(text),
    project:/项目|做(?:一个|个)?(?:网页|页面)|\bproject\b|build a web\s?page/iu.test(text),
    duration: duration ? {count:number(duration[1]), unit:/月|month/iu.test(duration[2])?'month':/天|day/iu.test(duration[2])?'day':'week'} : null
  };
}
