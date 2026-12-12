import {addClaim, fresh} from './model.js';
import {educationFacts, saveEducation} from './completion-model.js';
import {composeGuidedExperience,experienceTypes} from './experience-writing-model.js';
import {saveResumeProfile} from './resume-content-model.js';
import {resumeSegments, sameResumeSource, storeResumeImport} from './resume-import-model.js';

export const contactFields = {name:'简历姓名', targetRole:'求职意向', email:'联系邮箱', phone:'联系电话', city:'所在城市', portfolio:'作品链接', wechat:'微信号'};
export const educationFields = {school:'学校', major:'专业', degree:'学历', start:'入学时间', end:'结束时间'};
export const educationDegrees = ['专科', '本科', '硕士', '博士', '其他'];
export const RESUME_REVIEW_VERSION = 3;
export const educationDetailFields = {courses:'相关课程（可选）', gpa:'GPA原值（可选）', ranking:'排名原值（可选）'};
const year = '(?:19|20)\\d{2}';
const date = /((?:19|20)\d{2})[.年/\- ](0?[1-9]|1[0-2])(?:月|\b)/g;
const entryPeriod = /(?:19|20)\d{2}(?:[./年-]\d{1,2})?\s*(?:[-–—~至到])\s*(?:(?:19|20)\d{2}(?:[./年-]\d{1,2})?|至今|present|current)\s*$/i;
const schoolName = /大学|学院|学校|University|College|Institute of Technology/i;
const itemMarker = /^\s*(?:\d{1,2}[.)、]|[一二三四五六七八九十]+、)\s*/;
const detailLine = /^(?:[-•▪*]|(?:项目)?(?:背景|内容|描述|职责|成果|技术栈|本人贡献)\s*[:：]|(?:description|responsibilities|contribution)\s*:)/i;
const roleLine = /^(?:团队成员|项目成员|实验室成员|负责人|项目负责人|组长|队长|实习生|研究助理|team member|project lead|research assistant|intern)$/i;
const trailingRole = new RegExp('\\s+'+roleLine.source.slice(1),'i');
const explicitTitle = /^(?:项目名称|公司名称|机构名称|project name|company)\s*[:：]\s*/i;
const numberedDetail = /^(?:负责|参与|独立|协助|使用|通过|完成|搭建|实现|设计了|开发了|组织了|优化了|撰写|基于|(?:built|wrote|led|used|developed|created|implemented)\b)/i;
export const competitionTitle = /(?:竞赛|大赛|比赛|联赛|挑战赛|设计赛|创新赛|创意赛|\bcontest|\bcompetition|\bhackathon)$/i;
const degreePatterns = [/博士|\bph\.?d\.?\b|doctorate/i, /硕士|\bmaster\b/i, /本科|学士|\bbachelor\b/i, /专科|\bassociate\b/i];
const bulletMarker = /^\s*[•●◉▪·*-]\s+|^\s*[•●◉▪·]\s*/;
const awardName = /奖|荣誉|\b(?:award|honou?r|scholarship|prize|medal|place)\b/i;

function readLabel(text, labels) {
  return text.match(new RegExp(`(?:^|[\\n|｜;；])[ \\t•●◉▪·-]*(?:${labels.source})[ \\t]*[:：][ \\t]*([^\\n|｜;；]+)`, 'i'))?.[1]?.trim() || '';
}

function readContact(text) {
  // A PDF can place several labelled contact fields in a single text run.
  text = text.replace(/[ \t]+(?=(?:姓名|Name|联系邮箱|电子邮箱|邮箱|E-?mail|联系电话|手机|电话|Phone|Mobile|微信(?:号|ID)?|WeChat(?: ID)?|个人主页|作品链接|作品集|Portfolio|Website|求职意向|目标岗位|应聘岗位|Target Role|所在城市|城市|City|Location)\s*[:：])/gi, '\n');
  const email = text.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0] || '';
  const wechat = readLabel(text, /微信(?:号|ID)?|WeChat(?: ID)?/) ||
    text.match(/(?:^|[\n|｜])[ \t]*(?:微信号|WeChat ID)[ \t]+([^\s|｜;；]+)/i)?.[1] || '';
  const labelledPhone = readLabel(text, /联系电话|手机|电话|Phone|Mobile/);
  const phoneLine = labelledPhone ||
    text.split('\n').find(line => email && line.includes(email))?.replace(email, '') || '';
  const number = phoneLine.match(/(?:\+\d{1,3}[ .-]*)?(?:\(\d{2,4}\)|\d{2,4})(?:[ .()-]*\d){5,12}/)?.[0];
  const phone = (labelledPhone && !/@|https?:\/\//i.test(labelledPhone) ? labelledPhone : number) ||
    text.replace(wechat,'').match(/(?:\+?86[ -]?)?1[3-9]\d{9}\b/)?.[0] || '';
  const portfolioLabel = readLabel(text, /作品链接|作品集|个人主页|Portfolio|Website/);
  const portfolio = (portfolioLabel || text).match(/https?:\/\/[^\s|｜;；，,<>（）]+/i)?.[0] || '';
  const [first='', ...lines] = text.split('\n').map(line=>line.trim()).filter(Boolean);
  const compactName=first.replace(/\s+/g,'');
  const chineseName=/^[\p{Script=Han}·]{2,4}$/u.test(compactName)&&!/简历|求职|个人|概况|资料/.test(compactName);
  const englishName=/^[A-Z][a-z'-]+(?: [A-Z][a-z'-]+){1,3}$/.test(first)&&!/resume|curriculum vitae/i.test(first);
  const nextLineHasContact = [email,phone,wechat].some(value=>value&&lines.slice(0,2).some(line=>line.includes(value)));
  const academicHeader=chineseName&&(email||phone)&&schoolName.test(lines[0]||'');
  const inferredName=academicHeader||(nextLineHasContact&&(chineseName||englishName))?(chineseName?compactName:first):'';
  return {name:readLabel(text, /姓名|Name/) || inferredName,
    email, phone, city:readLabel(text, /所在城市|城市|City|Location/), portfolio, wechat, targetRole:readTargetRole(text)};
}

function readTargetRole(text) {
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean);
  for (const [index, line] of lines.entries()) {
    const match = line.match(/^(?:求职意向|目标岗位|应聘岗位|target role|target position|desired position)(?:\s*[:：]\s*|[ \t]+|$)(.*)$/i);
    if (!match) continue;
    const role = (match[1] || lines[index+1] || '').split(/\s*[|｜]\s*/)[0].trim();
    if (role && !/@|^(?:\+?\d|phone\b|email\b|wechat\b|电话|邮箱|微信)/i.test(role)) return role;
  }
  return '';
}
function groupedLines(text, startsEntry) {
  const groups = [];
  let lines = [];
  for (const line of text.split('\n')) {
    if (startsEntry(line.trim(), lines) && lines.some(value => value.trim())) {
      groups.push(lines.join('\n').trim());
      lines = [];
    }
    lines.push(line);
  }
  if (lines.some(value => value.trim())) groups.push(lines.join('\n').trim());
  return groups;
}

function readEducation(text) {
  const first = text.split('\n').find(line => schoolName.test(line))?.trim() || '';
  const firstInstitution = first.split(/[|｜\t]|\s{2,}/)[0]?.split(new RegExp(`\\s+${year}`))[0]?.trim() || '';
  const school = readLabel(text, /学校|院校|School|University/) ||
    firstInstitution.replace(/(大学)\s+[^\s]+(?:学院|学部|系)$/,'$1');
  const degree = degreePatterns.findIndex(pattern => pattern.test(text));
  const dates = Array.from(text.matchAll(date), match => match[1] + '-' + match[2].padStart(2,'0'));
  const columns = first.split(/[|｜\t]/).map(value=>value.trim());
  const majorColumn = columns.length>2 ? columns.slice(1).find(value=>value&&!degreePatterns.some(pattern=>pattern.test(value))&&!new RegExp(year).test(value)) : '';
  const lines = text.split('\n').filter(line=>line.trim());
  const courseLine = lines.findIndex(line=>readLabel(line,/主修课程|相关课程|课程|(?:Relevant )?Coursework/));
  const courseLines = courseLine < 0 ? [] : [readLabel(lines[courseLine],/主修课程|相关课程|课程|(?:Relevant )?Coursework/)];
  for (const line of lines.slice(courseLine < 0 ? lines.length : courseLine+1)) {
    if (bulletMarker.test(line) || /[:：]/.test(line)) break;
    courseLines.push(line.trim());
  }
  return {school, major:readLabel(text, /专业|Major/) || majorColumn || '', degree:['博士','硕士','本科','专科'][degree] || '',
    start:dates[0] || '', end:dates[1] || '', ongoing:/在读|至今|\bpresent\b/i.test(text),
    gpa:readLabel(text,/累计绩点|平均绩点|绩点|GPA/), ranking:readLabel(text,/综合测评排名|综测排名|专业排名|排名|Ranking/),
    courses:joinWrappedLines(courseLines)};
}

export function joinWrappedLines(lines) {
  return lines.reduce((text,line)=>{
    const joinsChinese=/[\p{Script=Han}、，。；：！？（【《]$/u.test(text)&&/^[\p{Script=Han}、，。；：！？）】》]/u.test(line);
    return text+(!text||joinsChinese?'':' ')+line;
  },'');
}

export function reflowPdfExperience(text) {
  const paragraphs=[];
  let paragraph=[];
  let previous='';
  for(const [index,raw] of text.split('\n').entries()){
    const line=raw.trim();
    const startsParagraph=index<=1||!line||roleLine.test(line)||roleLine.test(previous)||
      entryPeriod.test(line)||entryPeriod.test(previous)||bulletMarker.test(line)||
      itemMarker.test(line)||detailLine.test(line);
    if(startsParagraph&&paragraph.length){
      paragraphs.push(joinWrappedLines(paragraph));
      paragraph=[];
    }
    if(line)paragraph.push(line);
    else paragraphs.push('');
    previous=line;
  }
  if(paragraph.length)paragraphs.push(joinWrappedLines(paragraph));
  return paragraphs.join('\n');
}

function awardEntries(text) {
  const lines = text.split('\n').map(line=>line.trim()).filter(Boolean);
  const marked = line=>bulletMarker.test(line)||itemMarker.test(line);
  const hasMarkers = lines.some(marked);
  const grouped = groupedLines(lines.join('\n'), line=>marked(line)||!hasMarkers&&line.length>1&&awardName.test(line));
  return grouped.map(source=>{
    const [first,...rest] = source.split('\n');
    return {title:joinWrappedLines([first.replace(bulletMarker,'').replace(itemMarker,'').trim(),...rest]),source};
  }).filter(row=>awardName.test(row.title));
}
function hasEntryMetadata(value) {
  return roleLine.test(value)||/(?:等奖|优胜奖|优秀奖|金奖|银奖|铜奖)$/.test(value)||entryPeriod.test(value);
}

function entryTitle(line) {
  const label=line.replace(itemMarker,'').replace(explicitTitle,'').trim();
  const columns=label.split(/\s*[|｜]\s*| {2,}/);
  return columns.length>1&&columns.slice(1).every(hasEntryMetadata)?columns[0]:label.replace(trailingRole,'');
}

function looksLikeTitle(line) {
  return line&&line.length<=100&&!detailLine.test(line)&&!roleLine.test(line)&&!/[。！？!?；;]$/.test(line);
}

function experienceEntries(text) {
  const lines=text.split('\n').map(line=>line.trim()).filter(Boolean);
  const headings=[];
  const numberedSection=itemMarker.test(lines[0]||'');
  for(const [index,line] of lines.entries()){
    if(!looksLikeTitle(line))continue;
    const label=entryTitle(line);
    const columns=line.split(/\s*[|｜]\s*/);
    const metadata=columns.length>1&&columns.slice(1).some(hasEntryMetadata);
    const numbered=numberedSection&&itemMarker.test(line)&&!numberedDetail.test(label);
    if(label&&(explicitTitle.test(line)||metadata||entryPeriod.test(line)||roleLine.test(lines[index+1]||'')||numbered)){
      headings.push(index);
    }
  }
  const first=lines[0]||'';
  if(headings[0]!==0&&looksLikeTitle(first)&&!numberedDetail.test(first)&&(!headings.length||headings[0]>1)){
    headings.unshift(0);
  }
  return headings.map((start,index)=>({title:entryTitle(lines[start]),text:lines.slice(start,headings[index+1]).join('\n')}));
}

function resumeReviewSupplements(segments) {
  return segments.filter(segment => ['skills','languages','certifications','summary'].includes(segment.kind))
    .map(segment => ({key:'section-'+segment.key,title:segment.title,type:segment.type,text:segment.text,selected:false}));
}

export function prepareResumeReview(text) {
  const segments = resumeSegments(text);
  const contact = readContact(segments.filter(segment => ['contact','unclassified'].includes(segment.kind)).map(segment => segment.text).join('\n'));
  const education = segments.filter(segment => segment.kind === 'education').flatMap(segment => groupedLines(segment.text,
    (line, lines) => schoolName.test(line) && !detailLine.test(line) && lines.some(value => schoolName.test(value)&&!detailLine.test(value))))
    .map((source, index) => ({key:`education-${index}`, ...readEducation(source), source, selected:false}));
  const claims = segments.filter(segment => segment.kind==='experience').flatMap(segment =>
    experienceEntries(segment.text).map((entry,index)=>({
      key:`${segment.key}-${index}`,...entry,
      type:segment.type==='课程项目'&&competitionTitle.test(entry.title)?'竞赛项目':segment.type,
      contribution:'',selected:false
    })));
  const awards = segments.filter(segment=>segment.kind==='awards').flatMap(segment=>awardEntries(segment.text)
    .map((row,index)=>({key:'award-'+segment.key+'-'+index,...row,selected:false})));
  const supplements = resumeReviewSupplements(segments);
  return {version:RESUME_REVIEW_VERSION, contact, education, awards, claims, supplements};
}

function bounded(value, max = 500) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.length > max) throw Error('请检查本次填写的内容和长度。');
  return value.trim();
}

function readFields(values, fields) {
  return Object.fromEntries(Object.keys(fields).map(key => [key,bounded(values?.[key])]));
}

function candidateFrom(draft) {
  const candidate = {title:bounded(draft?.title,160), text:bounded(draft?.text,120000), type:draft?.type,
    contribution:bounded(draft?.contribution,120000), skill:bounded(draft?.skill) || '未知', aid:bounded(draft?.aid) || '未说明'};
  if (!candidate.title || !candidate.text || !experienceTypes.includes(candidate.type)) throw Error('请填写经历标题、正文并选择经历类型。');
  if (draft.guidedParts) {
    const parts = Object.fromEntries(['context','action','outcome'].map(key=>[key,bounded(draft.guidedParts[key],120000)]));
    if (parts.action && composeGuidedExperience(parts) === candidate.text) candidate.guidedParts = parts;
  }
  return candidate;
}

function sameCandidate(row, candidate) {
  return row.title === candidate.title && row.text === candidate.text && row.type === candidate.type &&
    (row.contribution || '') === candidate.contribution && (row.skill || '未知') === candidate.skill;
}

function addReviewedClaims(state, entries, {confirm, record, originalIds = []}) {
  let next = state;
  const claimIds = [], reusedClaimIds = [];
  for (const entry of entries) {
    const candidate = candidateFrom(entry);
    const key = bounded(entry.key,80);
    const existing = next.claims.find(row => sameCandidate(row,candidate) &&
      (record ? row.importFingerprint === record.fingerprint || originalIds.includes(row.id) : row.origin === '手填'));
    if (existing) {
      if (confirm && existing.status === '待确认') {
        next = {...next, claims:next.claims.map(row => row.id===existing.id ? {...row, status:'已确认', version:row.version+1} : row)};
        claimIds.push(existing.id);
      } else if (!claimIds.includes(existing.id)) reusedClaimIds.push(existing.id);
      continue;
    }
    const source = record ? {origin:record.source === 'PDF 本机提取' ? record.source : '本人粘贴的简历文字',
      importId:record.id, importFingerprint:record.fingerprint, importSegment:key, sourceFile:record.fileName} : {};
    next = addClaim(next,{...candidate,...source});
    const created = next.claims.at(-1);
    if (confirm) created.status = '已确认';
    claimIds.push(created.id);
  }
  if (confirm && claimIds.length) next = {...next, profileVersion:next.profileVersion+1, analysisStale:!!next.analysis, proposal:null};
  return {next, claimIds, reusedClaimIds};
}

export function saveReviewedMaterials(s, payload) {
  if (payload?.mode === 'manual') {
    if (!['confirm','pending'].includes(payload.action)) throw Error('请确认本次保存方式。');
    const {next, claimIds, reusedClaimIds} = addReviewedClaims(s,[payload.claim],{confirm:payload.action==='confirm'});
    return {state:{...next,claimDraft:{...fresh().claimDraft,skill:'未知'}}, refs:{claimIds,reusedClaimIds}};
  }
  if (payload?.mode !== 'import' || !['confirm','archive'].includes(payload.action) || !payload.source) throw Error('请确认本次保存方式。');
  const {source} = payload;
  const text = bounded(source.text,120000), fileName = bounded(source.fileName);
  const target = bounded(source.target,120);
  const fingerprint = bounded(source.fingerprint,100);
  const prior = (s.resumeImports || []).find(row => sameResumeSource(row,{text,fileName,target,fingerprint}));
  let next = storeResumeImport(s,{text,fileName,target, title:bounded(source.title,160) || '简历原稿',
    pageCount:Number.isInteger(source.pageCount)&&source.pageCount>0&&source.pageCount<=50 ? source.pageCount : null,
    fingerprint:prior?.fingerprint || fingerprint, existingId:prior?.id});
  const record = next.resumeImports.at(-1);
  const refs = {importId:record.id, contactFields:[], educationIds:[], reusedEducationIds:[], claimIds:[], reusedClaimIds:[]};
  if (payload.action === 'confirm') {
    const education = payload.education || [], claims = payload.claims || [], awards = payload.awards || [];
    if ([education,claims,awards].some(rows=>!Array.isArray(rows)||rows.length>100)) throw Error('一次最多保存 100 条同类记录。');
    if (!payload.contact && !education.length && !claims.length && !awards.length) throw Error('请选择要写入档案的资料或经历。');
    if (payload.contact) {
      const values = readFields(payload.contact,contactFields);
      if (!Object.values(values).some(Boolean)) throw Error('至少填写一项联系资料；未知字段可以留空。');
      const priorContact = s.resumeProfile;
      const version = payload.contact.version;
      if ((priorContact?.version ?? null)!==(version ?? null)) throw Error('联系方式版本已变化，请重新打开。');
      const activeContact = priorContact?.status==='已确认'?priorContact:null;
      refs.contactFields = Object.keys(values).filter(key => values[key] && values[key] !== activeContact?.[key]);
      const merged = {...Object.fromEntries(Object.keys(values).map(key => [key, values[key] || activeContact?.[key] || ''])), version,confirmed:true};
      if (refs.contactFields.length || priorContact?.status !== '已确认') {
        next = saveResumeProfile(next,merged);
        if (!refs.contactFields.length) refs.contactFields = Object.keys(values).filter(key => !!values[key]);
      }
    }
    for (const entry of education) {
      const values = {...readFields(entry,educationFields),ongoing:entry?.ongoing===true};
      if (!values.school || (values.degree && !educationDegrees.includes(values.degree)) ||
          [values.start,values.end].some(value => value && !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(value))) throw Error('请检查学校、学历和就读时间。');
      if (values.ongoing) values.end = '';
      const existing = educationFacts(next).find(row => Object.keys(values).every(key => (row[key] || '')===(values[key] || '')));
      const details = readFields(entry,educationDetailFields);
      const newDetails = Object.fromEntries(Object.entries(details).filter(([key,value])=>value&&!existing?.[key]));
      if (existing&&!Object.keys(newDetails).length) refs.reusedEducationIds.push(existing.id);
      else {
        next = saveEducation(next,{...values,...existing,...newDetails,confirmed:true});
        refs.educationIds.push(existing?.id||next.education.at(-1).id);
      }
    }
    const awardClaims = awards.map(entry=>{
      const title = bounded(entry?.title,160);
      return {key:entry?.key,title,text:title,type:'荣誉奖项'};
    });
    const result = addReviewedClaims(next,[...claims,...awardClaims],{confirm:true,record,originalIds:prior?.candidateIds});
    next = result.next;
    refs.claimIds = result.claimIds;
    refs.reusedClaimIds = result.reusedClaimIds;
    const candidateIds = [...new Set([...record.candidateIds,...refs.claimIds,...refs.reusedClaimIds])];
    next = {...next,resumeImports:next.resumeImports.map(row => row.id===record.id ? {...row,candidateIds} : row)};
  }
  return {state:{...next,resumeImportDraft:null},refs};
}
