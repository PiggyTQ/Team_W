import {
  baselineLearningResources, LEARNING_LIBRARY_VERSION, searchLearningResources,
} from '../shared/learning-library.mjs';
import {getSkillTree} from './skill-trees/index.mjs';

const resourceId = value => typeof value === 'string' && /^[a-z][a-z0-9-]{1,79}$/.test(value);
const text = (value, max) => typeof value === 'string' && Boolean(value.trim()) && value.length <= max;
const bilingual = (value, max) => value && text(value.zh, max) && text(value.en, max);
const arrayOf = (array, test, max) => Array.isArray(array) && array.length <= max && array.every(test) && new Set(array).size === array.length;
const courses = new Set(['data','ai','security','ops','frontend','backend','engineering','testing','software','delivery']);
const frontendTopics = new Set(['angular','react','svelte','typescript','vue']);
const normalized = value => typeof value === 'string' && value.length <= 80 ? value.normalize('NFKC').trim().toLowerCase() : '';

function publicGap(careerInput, skillInput) {
  const career = normalized(careerInput);
  const given = normalized(skillInput);
  const skill = given.replace(/^(react|vue)\.js$/u,'$1');
  if (!courses.has(career) || !resourceId(skill)) return null;
  const knownSkill = getSkillTree(career)?.branches.some(branch => branch.leaves.some(leaf => leaf.id === skill));
  if (skill !== career && !knownSkill && !(career === 'frontend' && frontendTopics.has(skill))
    && !baselineLearningResources.some(row => row.career === career && row.skillIds.includes(skill))) return null;
  return {id:`${career}:${skill}`,career,skill};
}

function coversGap(items, {career,skill}) {
  return items.some(row => row.career === career && (row.kind === 'lesson' || row.kind === 'project') &&
    (skill === career || row.skillIds.includes(skill) || row.aliases?.some(alias => normalized(alias) === skill)));
}

function safeLink(value) {
  if (!text(value, 600) || /[\s\\]/u.test(value)) return false;
  if (/^\/(career-map|learning)(?:[/?#]|$)/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function publishedSource(source) {
  return source?.status === 'published' && source.reviewStatus === 'approved'
    && Array.isArray(source.purposes) && source.purposes.includes('agent_advice');
}

function resourceValid(row, sourceIds) {
  return row && resourceId(row.id) && Number.isSafeInteger(row.version) && row.version > 0 && courses.has(row.career)
    && ['lesson','project','reference'].includes(row.kind) && Number.isInteger(row.minutes) && row.minutes >= 5 && row.minutes <= 480
    && arrayOf(row.skillIds, resourceId, 16) && row.skillIds.length > 0 && arrayOf(row.prerequisites, resourceId, 16)
    && arrayOf(row.aliases || [], value => text(value, 80), 24) && bilingual(row.title, 160) && bilingual(row.summary, 460)
    && bilingual(row.deliverable, 460) && safeLink(row.href) && text(row.source?.label, 100) && safeLink(row.source.href)
    && /^(zh|en|multi)$/.test(row.source.language) && sourceIds.has(row.sourceId);
}

function baselineWithChanges(items, withdrawnIds) {
  const rows = new Map(baselineLearningResources.map(row => [row.id, row]));
  for (const row of items) rows.set(row.id, row);
  for (const id of withdrawnIds) rows.delete(id);
  return rows;
}

function dependencyCheck(rows) {
  const known = new Map();
  function check(row) {
    if (known.has(row.id)) return known.get(row.id);
    known.set(row.id, false);
    const valid = row.prerequisites.every(id => rows.has(id) && check(rows.get(id)));
    known.set(row.id, valid);
    return valid;
  }
  return check;
}

export function validLearningLibrary(pack) {
  const catalog = pack?.learningLibrary;
  if (catalog === undefined) return true;
  if (!catalog || typeof catalog !== 'object') return false;
  const {items, withdrawnIds = []} = catalog;
  const sources = new Set((pack.sources || []).filter(publishedSource).map(source => source.id));
  if (!Array.isArray(items) || items.length > 300 || !arrayOf(withdrawnIds, resourceId, 300)
    || items.some(row => !resourceValid(row, sources) || withdrawnIds.includes(row.id))
    || new Set(items.map(row => row.id)).size !== items.length) return false;
  const baseline = new Map(baselineLearningResources.map(row => [row.id, row]));
  if (items.some(row => baseline.has(row.id) && (row.version <= baseline.get(row.id).version || row.career !== baseline.get(row.id).career))) return false;
  const rows = baselineWithChanges(items, withdrawnIds);
  return items.every(dependencyCheck(rows));
}

function publishedSkillLessons(pack) {
  const lessons = new Map();
  for (const source of pack?.sources || []) {
    const origin = source.origin;
    if (!publishedSource(source) || origin?.collection !== 'public_skill_lessons' || !['zh','en'].includes(origin.language)
      || !courses.has(origin.career) || !resourceId(origin.skill) || !safeLink(source.sourceUrl)
      || !text(source.title, 160) || !text(source.content, 460)) continue;
    const id = `skill-guide-${origin.career}-${origin.skill}`;
    const row = lessons.get(id) || {
      id, version:origin.lessonVersion, career:origin.career, kind:'reference', skillIds:[origin.skill], prerequisites:[],
      minutes:null, aliases:[], title:{}, summary:{}, deliverable:{zh:'',en:''}, href:source.sourceUrl,
      source:{label:'Chee',href:source.sourceUrl,language:'multi'},
    };
    row.title[origin.language] = source.title;
    row.summary[origin.language] = source.content;
    const chunk = (pack.chunks || []).find(candidate => candidate.sourceId === source.id);
    row.aliases.push(...(Array.isArray(chunk?.aliases) ? chunk.aliases.filter(alias => text(alias, 80)) : []));
    lessons.set(id, row);
  }
  return [...lessons.values()].filter(row => row.title.zh && row.title.en);
}

export function createLearningLibrary({loadPack = () => null, db, now = Date.now} = {}) {
  db?.exec(`CREATE TABLE IF NOT EXISTS learning_resource_gaps (
    id TEXT PRIMARY KEY, career TEXT NOT NULL, skill TEXT NOT NULL, reports INTEGER NOT NULL,
    first_seen_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL, closed_at INTEGER
  )`);
  const report = db?.prepare(`INSERT INTO learning_resource_gaps VALUES (?,?,?,1,?,?,NULL)
    ON CONFLICT(id) DO UPDATE SET reports=reports+1,last_seen_at=excluded.last_seen_at WHERE closed_at IS NULL`);
  const close = db?.prepare('UPDATE learning_resource_gaps SET closed_at=? WHERE id=? AND closed_at IS NULL');
  const findGap = db?.prepare('SELECT * FROM learning_resource_gaps WHERE id=?');
  const list = db?.prepare('SELECT * FROM learning_resource_gaps ORDER BY closed_at IS NOT NULL,last_seen_at DESC,id');

  function snapshot() {
    const pack = loadPack();
    const managed = validLearningLibrary(pack) ? pack?.learningLibrary : null;
    const rows = baselineWithChanges(managed?.items || [], managed?.withdrawnIds || []);
    for (const row of publishedSkillLessons(pack)) {
      if (!rows.has(row.id) && !managed?.withdrawnIds?.includes(row.id)) rows.set(row.id, row);
    }
    const items = [...rows.values()].filter(dependencyCheck(rows));
    const version = pack?.version ? `${LEARNING_LIBRARY_VERSION}+${pack.version}` : LEARNING_LIBRARY_VERSION;
    return {items, version};
  }

  return {
    search(filters) {
      const {items, version} = snapshot();
      return searchLearningResources(items, filters, version);
    },
    getResource(id) {
      return snapshot().items.find(row => row.id === id) || null;
    },
    getResources(ids) {
      const selected = new Set(ids);
      return new Map(snapshot().items.filter(row => selected.has(row.id)).map(row => [row.id, row]));
    },
    reportGap({career,skill} = {}) {
      const gap = publicGap(career,skill);
      if (!gap || !report || coversGap(snapshot().items,gap)) return null;
      const at = now();
      report.run(gap.id,gap.career,gap.skill,at,at);
      return gap.id;
    },
    listGaps() {
      if (!list) return [];
      const {items} = snapshot();
      return list.all().map(row => ({id:row.id, career:row.career, skill:row.skill, reports:row.reports,
        firstSeenAt:row.first_seen_at, lastSeenAt:row.last_seen_at, closedAt:row.closed_at,
        status:row.closed_at !== null ? 'closed' : coversGap(items,row) ? 'covered' : 'open'}));
    },
    resolveGap(id) {
      if (typeof id !== 'string' || !findGap?.get(id)) return null;
      close.run(now(),id);
      return {id,status:'closed'};
    },
  };
}
