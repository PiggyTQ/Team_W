import {competitionTitle,joinWrappedLines} from './material-review-model.js';

const titleLabel = /^(?:项目名称|project name)\s*[:：]\s*/i;
const listMarker = /^(?:[•●◉▪·]+\s*|[-–—*]\s+|\d{1,2}[.)、](?!\d)\s*)/;
const sectionLabels = [
  ['goal', /^(?:项目目标(?:或问题)?|项目背景|目标|问题|背景|project goal|project background|goals?|problem|objectives?)\s*(?:[:：]\s*|$)/i],
  ['contribution', /^(?:本人贡献(?:[、，]方法或工具)?|个人贡献|职责与贡献|本人负责|负责内容|具体行动|职责|方法|技术栈|my contribution|contributions?|responsibilities|methods?|tech stack)\s*(?:[:：]\s*|$)/i],
  ['result', /^(?:项目成果|项目结果|交付成果|结果与进展|成果|结果|进展|deliverables?|results?|outcomes?)\s*(?:[:：]\s*|$)/i]
];
const awardLabel = ['result', /^(?:奖项|获奖(?:情况|结果)?|竞赛名次|名次|awards?|placement)\s*(?:[:：]\s*|$)/i];
const contributionLead = /^(?:(?:本人|我)(?:曾|主要|独立)?\s*)?(?:负责(?!人)|主导|牵头|参与(?!者)|协助|承担|独立(?:完成|设计|搭建|开发|实现)|设计了|开发了|实现了|搭建了|编写了|复现了|撰写了)|^(?:I\s+)?(?:was responsible for|led|co-led|built|implemented|designed|developed|wrote|contributed to|maintained)\b/i;
const toolAction = /^(?:(?:本人|我)\s*)?(?:使用|运用|利用|采用|基于)\s*[^。！？；;]{1,100}(?:参与(?!者)|搭建|实现|开发|构建|训练|优化|编写|完成|处理|复现)|^(?:I\s+)?(?:used|leveraged)\s+[^.!?;]{1,100}\s+to\s+(?:build|implement|develop|design|train|test|create)\b/i;
const resultLead = /^(?:(?:项目|团队|系统|该方案|该模型)(?:最终|已|成功)?|最终|已|成功)?(?:交付(?!前|后)|产出|形成(?!性)|取得|通过了?验收|上线运行|发布了|提交了|获得了|发表于)|^(?:(?:I|we)\s+)?(?:delivered|produced|achieved|shipped|published)\b/i;
const metricChange = /^(?:(?:测试|验证|平均|整体|线上|系统|模型|项目|方案|工具|页面|检索)\s*)*(?:性能|准确率|精度|覆盖率|召回率|命中率|处理时间|响应时间|运行时间|等待时间|耗时|延迟|时延|效率|吞吐量|错误率|成本|内存占用|F1(?:\s*值)?|AUC)(?<change>[^,，。！？；;!?\n]{0,32}?)(?:提升|提高|增长|增加|下降|减少|降低|缩短|达到|增至|降至)\s*(?:了|至|到|约)?\s*[\dXxＸｘ一二三四五六七八九十两]/i;
const englishMetric = /^(?:(?:the|our|model|system|test|average|validation)\s+)*(?:accuracy|precision|recall|latency|runtime|throughput|F1(?: score)?|AUC|performance|error rate)(?<change>[^,;.?!]{0,32}?)(?:improved|increased|decreased|dropped|rose|fell|reached)\s*(?:by|to|from)?\s*[\dXx]/i;
const prospective = /计划|预计|预期|目标|希望|有望|没有|尚未|将会|\b(?:expected|planned|targeted|aim(?:s|ed)?|would|will|not)\b/i;
const describedGoal = /^(?:旨在|目标(?:是|为)|计划|拟将|预计|预期)|(?:是|为)(?:课程|本次|项目|阶段|主要|预设|最终|预期){0,3}(?:目标|计划)(?=[。！？;；，,]|$)|^(?:(?:the\s+)?(?:goal|objective|plan)\s+is\b|aims? to\b|intended to\b)/i;
const otherContributor = /^(?:团队|项目组|其他成员|同事|导师|指导老师)(?:主要)?(?:负责|主导|牵头|承担)|^(?:the\s+)?(?:team|colleagues?|mentor)\s+(?:led|built|implemented|was responsible for)\b/i;
const metricContinuation = /(?:提升|提高|增加|降低|下降|减少|缩短|达到|improved|increased|decreased|reached)\s*(?:了|至|约|by|to)?$/i;
const metricValue = /^(?:\d|[XxＸｘ]\s*[%％]|[一二三四五六七八九十两][个倍成点])/;
const sentenceEnd = /[。！？；;.!?]$/;
const competitionAward = /^(?:(?:(?:团队|项目组|参赛队|我们|本人|我)\s*)?(?:最终|成功)?(?:荣获|获得了?|获评|获|夺得)\s*)?(?:(?:全国|国赛|国家级|国际|省级|省赛|市级|市赛|校级|校赛|院级|赛区|总决赛|决赛)\s*)*(?:特等奖|[一二三四五六七八九十1-9]等奖|优秀奖|优胜奖|入围奖|[金银铜](?:奖|牌)|冠军|亚军|季军|第\s*[一二三四五六七八九十\d]+\s*名)(?:\s*[（(]团队[）)])?[。.!！;；]?$/;
const englishAward = /^(?:(?:(?:I|we|the team)\s+)?(?:won|received)\s+)?(?:(?:national|regional|international)\s+)?(?:(?:first|second|third|1st|2nd|3rd)\s+(?:prize|place)|(?:gold|silver|bronze)\s+(?:medal|award)|runner[- ]up|finalist)[.!;]?$/i;

function labelFor(text, competition) {
  if (competition && awardLabel[1].test(text)) return awardLabel;
  return sectionLabels.find(([, pattern]) => pattern.test(text));
}

function isAward(text) {
  return competitionAward.test(text) || englishAward.test(text);
}

function inferredField(text, competition) {
  if (describedGoal.test(text) || otherContributor.test(text)) return 'goal';
  const metric = metricChange.exec(text) || englishMetric.exec(text);
  if (metric && !prospective.test(metric.groups.change)) return 'result';
  if (resultLead.test(text) || competition && isAward(text.trim())) return 'result';
  if (contributionLead.test(text) || toolAction.test(text)) return 'contribution';
  return '';
}

function projectBlocks(text, fromPdf, competition) {
  const blocks = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const listed = listMarker.test(line);
    const previous = blocks.at(-1);
    const preceding = previous?.lines.at(-1);
    const canWrap = previous?.listed || fromPdf && (blocks.length > 1 || inferredField(preceding || '', competition) === 'contribution') ||
      preceding && metricContinuation.test(preceding) && metricValue.test(line);
    if (line && !listed && preceding && canWrap && !sentenceEnd.test(preceding) && !labelFor(line, competition) && !inferredField(line, competition)) {
      previous.lines.push(line);
    } else {
      blocks.push({listed, lines: [line.replace(listMarker, '')]});
    }
  }
  return blocks;
}

function statements(text, competition) {
  const chunks = [];
  let start = 0;
  for (const boundary of text.matchAll(/[。！？；;!?，,]|\.(?=\s+[A-Z])/g)) {
    const end = boundary.index + 1;
    if (/[，,]/.test(boundary[0])) {
      const next = text.slice(end, end + 160).trimStart();
      if (!labelFor(next, competition) && !inferredField(next, competition)) continue;
    }
    chunks.push(text.slice(start, end));
    start = end;
  }
  chunks.push(text.slice(start));
  return chunks;
}

function headingColumns(text) {
  const [name, ...columns] = text.replace(titleLabel, '').split(/[|｜]/).map(part => part.trim());
  return {name, awards: columns.filter(isAward), details: columns.filter(part => part && !isAward(part))};
}

export function splitResumeProjectText(text, title = '', fromPdf, competitionType) {
  const enteredHeading = headingColumns(title);
  const competition = competitionType || competitionTitle.test(enteredHeading.name);
  const titleHasAward = competition && enteredHeading.awards.length > 0;
  const fields = {title: titleHasAward ? enteredHeading.name : title, goal: [], contribution: [], result: []};
  if (titleHasAward) {
    fields.result.push(...enteredHeading.awards);
    fields.goal.push(...enteredHeading.details);
  }

  const blocks = projectBlocks(text, fromPdf, competition);
  const first = blocks.findIndex(({lines}) => lines[0]);
  if (first >= 0 && blocks[first].lines.length === 1) {
    const line = blocks[first].lines[0];
    const sourceHeading = headingColumns(line);
    if (competition && sourceHeading.name === fields.title.trim() && sourceHeading.awards.length > 0) {
      fields.result.push(...sourceHeading.awards);
      fields.goal.push(...sourceHeading.details.filter(detail => !fields.goal.includes(detail)));
      blocks.splice(first, 1);
    } else if (line.replace(titleLabel, '').trim() === title.trim()) {
      blocks.splice(first, 1);
    }
  }
  let heading = null;
  for (const {listed, lines} of blocks) {
    const text = joinWrappedLines(lines);
    if (!text) {
      heading = null;
      continue;
    }
    if (listed && !heading?.standalone) heading = null;
    let field = heading?.field || 'goal';
    let content = '';
    for (const statement of statements(text, competition)) {
      const clean = statement.trimStart();
      if (!clean) continue;
      const label = labelFor(clean, competition);
      const value = label ? clean.replace(label[1], '') : statement;
      if (label) heading = {field: label[0], standalone: !value.trim()};
      else if (competition && heading?.field === 'result' && describedGoal.test(clean)) heading = null;
      const nextField = heading?.field || inferredField(clean, competition) || field;
      if (nextField !== field || label) {
        if (content.trim()) fields[field].push(content.trim().replace(/[，,]$/, ''));
        field = nextField;
        content = '';
      }
      content += value;
    }
    if (content.trim()) fields[field].push(content.trim());
  }
  return fields;
}
