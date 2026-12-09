import {isResumePhoto} from './resume-photo-model.js';
import {confirmed} from './model.js';
import {capabilityMastery} from './capability-puzzle-model.js';
import {educationBackgroundNotes, educationEntryValue, educationFacts} from './completion-model.js';
import {composeGuidedExperience} from './experience-writing-model.js';
import {confirmedResumeProfile, resumeFactSection} from './resume-content-model.js';
import {splitResumeProjectText} from './resume-project-fields.js';
import english from './i18n/site-complete-en.json' with {type: 'json'};

const textFields = ['name', 'target', 'phone', 'email', 'portfolio', 'skills', 'languages', 'certifications', 'summary'];
const rowFields = {
  education: ['school', 'dates', 'degree', 'major', 'details'],
  projects: ['title', 'goal', 'contribution', 'result']
};
const languageHeading = /^(?:语言(?:能力|技能|水平|及熟练程度)?|外语(?:能力|水平)?|languages?(?: (?:skills|proficiency))?)$/i;
const roleHeading = /^(?:求职意向|目标岗位|应聘岗位|target role|target position|desired position)$/i;
const projectSections = new Set(['projects', 'work', 'campus']);
const masteryRefPrefix = 'mastery:';
const joinLines = parts => [...new Set(parts.filter(Boolean))].join('\n');
const sourceRef = (kind, row) => JSON.stringify([kind, row.id || '', row.withdrawnThrough || 0]);
const strings = (value, keys) => Object.fromEntries(keys.map(key => [key, typeof value?.[key] === 'string' ? value[key] : '']));
const hasText = value => typeof value === 'string' && value.trim() !== '';
const schoolKey = value => (value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const publicLabel = (value, language) => language === 'en' ? english[value] || value : value;

export function hasMyResumeContent(resume) {
  return textFields.some(field => hasText(resume[field])) || Object.entries(rowFields).some(([group, keys]) =>
    resume[group].some(row => keys.some(key => hasText(row[key]))));
}

function projectEntry(fact) {
  const guided = fact.guidedParts;
  if (guided?.action && composeGuidedExperience(guided) === fact.text?.trim()) {
    return {id: fact.id, title: fact.title || '', goal: guided.context || '',
      contribution: joinLines([guided.action, fact.contribution]), result: joinLines([guided.outcome, fact.artifactLocation])};
  }
  const parts = splitResumeProjectText(fact.text || '', fact.title || '', fact.origin === 'PDF 本机提取', fact.type === '竞赛项目');
  return {
    id: fact.id, title: parts.title, goal: parts.goal.join('\n'),
    contribution: joinLines([...parts.contribution, fact.contribution]),
    result: joinLines([...parts.result, fact.artifactLocation])
  };
}

function templateSources(s, draft, language) {
  const confirmedFacts = new Map(confirmed(s).map(row => [row.id, row]));
  const facts = draft.claimIds.map(id => confirmedFacts.get(id)).filter(Boolean);
  const profile = draft.includeProfile ? confirmedResumeProfile(s) : null;
  const job = s.jobs.find(item => item.id === draft.target);
  const en = language === 'en';
  const mastered = Object.entries(capabilityMastery(s.preferences)).filter(([, value]) => value === true).map(([id]) => id);
  const document = {
    ...strings(profile, ['phone', 'email']),
    portfolio: [profile?.portfolio, profile?.wechat && (en ? 'WeChat: ' : '微信：') + profile.wechat].filter(Boolean).join(' | '),
    name: draft.name.trim() || profile?.name || '', target: job?.title || profile?.targetRole || '',
    skills: joinLines(mastered.map(id => publicLabel(id, language))),
    languages: '', certifications: '', summary: '', education: [], projects: []
  };
  const refs = Object.fromEntries(textFields.map(key => [key, []]));
  refs.skills = mastered.map(id => masteryRefPrefix + id);
  if (profile) {
    for (const key of ['name', 'phone', 'email', 'portfolio']) {
      if (document[key] && !(key === 'name' && draft.name.trim())) refs[key].push(sourceRef('profile', profile));
    }
    if (profile.targetRole && !job) refs.target.push(sourceRef('profile', profile));
  }
  refs.target.push(JSON.stringify(['target', job?.id || '']));
  const rows = {education: new Map(), projects: new Map()};
  for (const entry of educationFacts(s)) {
    const end = entry.ongoing ? (en ? 'Present' : '至今') : entry.end;
    const degree = en ? ({'本科':"Bachelor’s", '硕士':"Master’s", '博士':'Doctorate', '专科':'Associate degree', '其他':'Other'}[entry.degree] || entry.degree) : entry.degree;
    document.education.push({
      id: entry.id, school: entry.school || '', dates: [entry.start, end].filter(Boolean).join(' – '),
      degree: degree || '', major: entry.major || '',
      details: joinLines([entry.courses, entry.gpa && 'GPA '+entry.gpa, entry.ranking && (en ? 'Rank ' : '排名 ')+entry.ranking])
    });
    rows.education.set(entry.id, sourceRef('education', entry));
  }
  const schools = new Set((s.education || []).map(entry => schoolKey(entry.school)));
  const background = s.educationBackground || {};
  for (const {id, summary} of educationBackgroundNotes(background)) {
    const school = Object.hasOwn(background, id) ? summary : '';
    if (school && schools.has(schoolKey(school))) continue;
    const noteId = 'education-note-' + id;
    const details = school ? '' : educationEntryValue(background, id, label => publicLabel(label, language));
    document.education.push({id: noteId, school, dates: '', degree: '', major: '', details});
    rows.education.set(noteId, sourceRef('education-note', {id}));
    if (school) schools.add(schoolKey(school));
  }

  // Historical selections still order older projects. Newly confirmed projects follow them.
  const previouslySelected = new Set(draft.claimIds);
  for (const fact of [...facts, ...[...confirmedFacts.values()].filter(row => !previouslySelected.has(row.id))]) {
    if (!projectSections.has(resumeFactSection(fact))) continue;
    document.projects.push(projectEntry(fact));
    rows.projects.set(fact.id, sourceRef('claim', fact));
  }
  const addText = (field, value, id) => {
    if (!value) return;
    document[field] = joinLines([document[field], value]);
    refs[field].push(sourceRef('claim', confirmedFacts.get(id)));
  };
  for (const fact of facts) {
    const section = resumeFactSection(fact);
    if (section === 'skills' && languageHeading.test(fact.title?.trim())) addText('languages', fact.text || fact.title, fact.id);
    else if (/证书|资质/.test(fact.type) && !/荣誉|奖项/.test(fact.type)) addText('certifications', fact.text || fact.title, fact.id);
    else if (section === 'summary' && roleHeading.test(fact.title?.trim())) {
      if (!job && !document.target) addText('target', fact.text, fact.id);
    } else if (section === 'summary') addText('summary', fact.text || fact.title, fact.id);
  }
  return {document, refs, rows};
}

function applySkillsEdit(edit, currentRefs, language) {
  const skillIdFromRef = ref => ref.slice(masteryRefPrefix.length);
  const removed = edit.refs.filter(ref => !currentRefs.includes(ref)).map(skillIdFromRef);
  const added = currentRefs.filter(ref => !edit.refs.includes(ref)).map(skillIdFromRef);
  if (!removed.length && !added.length) return edit.value;
  const staleLabels = new Set(removed.flatMap(id => [id, publicLabel(id, 'en')]));
  const editedLines = edit.value.split(/\r?\n/).filter(line => !staleLabels.has(line.trim()));
  return joinLines([...editedLines, ...added.map(id => publicLabel(id, language))]);
}

export function buildMyResumeDocument(s, draft, language = 'zh') {
  const {document, refs, rows} = templateSources(s, draft, language);
  const edits = draft.templateEdits || {};
  document.photo = isResumePhoto(edits.photo) ? edits.photo : '';
  for (const key of textFields) {
    const edit = edits.fields?.[key];
    if (typeof edit?.value !== 'string' || !Array.isArray(edit.refs)) continue;
    if (key === 'skills' && edit.refs.every(ref => ref.startsWith(masteryRefPrefix))) {
      document.skills = applySkillsEdit(edit, refs.skills, language);
    } else if (edit.refs.every(ref => refs[key].includes(ref))) {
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

export function myResumeSnapshotSources(s, draft, document, language) {
  const {refs} = templateSources(s, draft, language);
  const visibleIds = group => new Set(document[group].filter(row => rowFields[group].some(key => hasText(row[key]))).map(row => row.id));
  const claimIds = visibleIds('projects');
  for (const key of ['target', 'languages', 'certifications', 'summary']) {
    if (!hasText(document[key])) continue;
    for (const ref of refs[key]) {
      const [kind, id] = JSON.parse(ref);
      if (kind === 'claim') claimIds.add(id);
    }
  }
  const educationIds = visibleIds('education');
  const facts = new Map(confirmed(s).map(row => [row.id,row]));
  return {facts: [...claimIds].map(id => facts.get(id)).filter(Boolean),
    education: educationFacts(s).filter(row => educationIds.has(row.id))};
}

// Store only the fields the user changed. Source-backed rows disappear when
// their source is withdrawn, even if their wording was edited.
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
  const photo = Object.hasOwn(after, 'photo') ? after.photo : before.photo || '';
  if (photo !== '') {
    if (!isResumePhoto(photo)) throw Error('简历照片无效，请重新选择图片。');
    edits.photo = photo;
  }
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
