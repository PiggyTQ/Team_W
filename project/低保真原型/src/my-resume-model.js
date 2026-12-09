import {confirmed} from './model.js';
import {educationFacts} from './completion-model.js';
import {confirmedResumeProfile, resumeFactSection, resumeSkills} from './resume-content-model.js';

const textFields = ['name', 'target', 'phone', 'email', 'portfolio', 'skills', 'languages', 'certifications', 'summary'];
const rowFields = {
  education: ['school', 'dates', 'degree', 'major', 'details'],
  projects: ['title', 'goal', 'contribution', 'result']
};
const languageHeading = /^(?:语言(?:能力|技能|水平|及熟练程度)?|外语(?:能力|水平)?|languages?(?: (?:skills|proficiency))?)$/i;
const roleHeading = /^(?:求职意向|目标岗位|应聘岗位|target role|target position|desired position)$/i;
const joinLines = parts => [...new Set(parts.filter(Boolean))].join('\n');
const sourceRef = (kind, row) => JSON.stringify([kind, row.id || '', row.withdrawnThrough || 0]);
const strings = (value, keys) => Object.fromEntries(keys.map(key => [key, typeof value?.[key] === 'string' ? value[key] : '']));

export function hasMyResumeContent(resume) {
  const hasText = value => typeof value === 'string' && value.trim() !== '';
  return textFields.some(field => hasText(resume[field])) || Object.entries(rowFields).some(([group, keys]) =>
    resume[group].some(row => keys.some(key => hasText(row[key]))));
}

function projectEntry(fact) {
  const text = (fact.text || '').split(/\r?\n/);
  const first = text[0].replace(/^(?:项目名称|project name)\s*[:：]\s*/i, '').trim();
  if (first === fact.title?.trim()) text.shift();
  const parts = {goal: [], contribution: [], result: []};
  const labels = [
    ['goal', /^(?:项目目标|目标|问题|背景|project goal|goal|problem|objective)\s*[:：]\s*/i],
    ['contribution', /^(?:本人贡献|本人负责|职责|方法|my contribution|contributions?|responsibilities|methods?)\s*[:：]\s*/i],
    ['result', /^(?:项目成果|交付成果|成果|结果|进展|deliverables?|results?|outcomes?)\s*[:：]\s*/i]
  ];
  let field = 'goal';
  for (const line of text) {
    const clean = line.trim().replace(/^[•●▪*-]\s*/, '');
    const label = labels.find(([, pattern]) => pattern.test(clean));
    if (label) field = label[0];
    parts[field].push(label ? clean.replace(label[1], '') : line);
  }
  return {
    id: fact.id, title: fact.title || '', goal: parts.goal.join('\n').trim(),
    contribution: joinLines([parts.contribution.join('\n').trim(), fact.contribution]),
    result: joinLines([parts.result.join('\n').trim(), fact.artifactLocation])
  };
}

function templateSources(s, draft, language) {
  const selected = new Map(confirmed(s).map(row => [row.id, row]));
  const facts = draft.claimIds.map(id => selected.get(id)).filter(Boolean);
  const profile = draft.includeProfile ? confirmedResumeProfile(s) : null;
  const job = s.jobs.find(item => item.id === draft.target);
  const en = language === 'en';
  const document = {
    ...strings(profile, ['phone', 'email']),
    portfolio: [profile?.portfolio, profile?.wechat && (en ? 'WeChat: ' : '微信：') + profile.wechat].filter(Boolean).join(' | '),
    name: draft.name.trim() || profile?.name || '', target: job?.title || profile?.targetRole || '',
    skills: '', languages: '', certifications: '', summary: '', education: [], projects: []
  };
  const refs = Object.fromEntries(textFields.map(key => [key, []]));
  if (profile) {
    for (const key of ['name', 'phone', 'email', 'portfolio']) {
      if (document[key] && !(key === 'name' && draft.name.trim())) refs[key].push(sourceRef('profile', profile));
    }
    if (profile.targetRole && !job) refs.target.push(sourceRef('profile', profile));
  }
  refs.target.push(JSON.stringify(['target', job?.id || '']));
  const rows = {education: new Map(), projects: new Map()};
  for (const entry of educationFacts(s)) {
    if (!draft.educationIds.includes(entry.id)) continue;
    const end = entry.ongoing ? (en ? 'Present' : '至今') : entry.end;
    const degree = en ? ({'本科':"Bachelor’s", '硕士':"Master’s", '博士':'Doctorate', '专科':'Associate degree', '其他':'Other'}[entry.degree] || entry.degree) : entry.degree;
    document.education.push({
      id: entry.id, school: entry.school || '', dates: [entry.start, end].filter(Boolean).join(' – '),
      degree: degree || '', major: entry.major || '',
      details: joinLines([entry.courses, entry.gpa && 'GPA '+entry.gpa, entry.ranking && (en ? 'Rank ' : '排名 ')+entry.ranking])
    });
    rows.education.set(entry.id, sourceRef('education', entry));
  }

  const addText = (field, value, id) => {
    if (!value) return;
    document[field] = joinLines([document[field], value]);
    refs[field].push(sourceRef('claim', selected.get(id)));
  };
  for (const skill of resumeSkills(facts)) {
    document.skills = joinLines([document.skills, skill.name]);
    refs.skills.push(...skill.claimIds.map(id => sourceRef('claim', selected.get(id))));
  }
  for (const fact of facts) {
    const section = resumeFactSection(fact, draft.placements);
    if (section === 'skills') addText(languageHeading.test(fact.title?.trim()) ? 'languages' : 'skills', fact.text || fact.title, fact.id);
    else if (section === 'honors') addText('certifications', fact.text || fact.title, fact.id);
    else if (section === 'summary' && roleHeading.test(fact.title?.trim())) {
      if (!job && !document.target) addText('target', fact.text, fact.id);
    } else if (section === 'summary') addText('summary', fact.text || fact.title, fact.id);
    else {
      document.projects.push(projectEntry(fact));
      rows.projects.set(fact.id, sourceRef('claim', fact));
    }
  }
  return {document, refs, rows};
}

export function buildMyResumeDocument(s, draft, language = 'zh') {
  const {document, refs, rows} = templateSources(s, draft, language);
  const edits = draft.templateEdits || {};
  for (const key of textFields) {
    const edit = edits.fields?.[key];
    if (typeof edit?.value === 'string' && Array.isArray(edit.refs) && edit.refs.every(ref => refs[key].includes(ref))) {
      document[key] = edit.value;
    }
  }
  for (const [group, keys] of Object.entries(rowFields)) {
    const changes = new Map((edits[group] || []).map(edit => [edit.id, edit]));
    document[group] = document[group].flatMap(row => {
      const edit = changes.get(row.id);
      if (!edit || edit.ref !== rows[group].get(row.id)) return [row];
      if (edit.removed) return [];
      return [{id: row.id, ...strings({...row, ...edit.values}, keys)}];
    });
    for (const edit of changes.values()) {
      if (edit.ref === '' && edit.id.startsWith('manual-') && !rows[group].has(edit.id) && !edit.removed) {
        document[group].push({id: edit.id, ...strings(edit.values, keys)});
      }
    }
  }
  return document;
}

// Store only the fields the user changed. Source-backed rows disappear when
// their source is deselected or withdrawn, even if their wording was edited.
export function saveMyResumeEdits(s, draft, before, after, language = 'zh') {
  const base = templateSources(s, draft, language);
  const current = buildMyResumeDocument(s, draft, language);
  if (JSON.stringify(before) !== JSON.stringify(current)) throw Error('简历资料已更新，请重新打开编辑。');
  const previous = draft.templateEdits || {};
  const fields = {...previous.fields};
  for (const key of textFields) {
    if (before[key] === after[key]) continue;
    if (after[key] === base.document[key]) delete fields[key];
    else fields[key] = {value: after[key], refs: [...new Set(base.refs[key])]};
  }
  const edits = {fields};
  for (const [group, keys] of Object.entries(rowFields)) {
    const changes = new Map((previous[group] || []).map(edit => [edit.id, edit]));
    const originals = new Map(base.document[group].map(row => [row.id, row]));
    const visible = new Map(before[group].map(row => [row.id, row]));
    const edited = new Map(after[group].map(row => [row.id, row]));
    for (const row of visible.values()) {
      if (edited.has(row.id)) continue;
      if (originals.has(row.id)) changes.set(row.id, {id: row.id, ref: base.rows[group].get(row.id), removed: true});
      else changes.delete(row.id);
    }
    for (const row of edited.values()) {
      if (keys.every(key => row[key] === visible.get(row.id)?.[key])) continue;
      const original = originals.get(row.id);
      if (!original && !row.id.startsWith('manual-')) throw Error('简历资料已更新，请重新打开编辑。');
      const values = Object.fromEntries(keys.filter(key => row[key] !== original?.[key]).map(key => [key, row[key] || '']));
      if (Object.keys(values).length) changes.set(row.id, {id: row.id, ref: base.rows[group].get(row.id) || '', values});
      else changes.delete(row.id);
    }
    edits[group] = [...changes.values()];
  }
  return {templateEdits: edits};
}
