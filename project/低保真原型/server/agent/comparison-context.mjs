import {comparisonMode} from '../../src/assistant-career-comparison-model.js';
import {careerText} from '../../src/career-exploration-model.js';

const records = value => Array.isArray(value) ? value : [];
const localText = (value, language, max = 220) => typeof value === 'string' && value.trim()
  ? Array.from(careerText(value, language)).slice(0, max).join('')
  : null;
const localizedFields = (value, keys, language, max) => Object.fromEntries(
  keys.map(key => [key, localText(value?.[key], language, max)]),
);
const localizedList = (value, language, count) =>
  records(value).slice(0, count).map(item => localText(item, language)).filter(Boolean);

function workDetails(role, language) {
  return {
    occupationalProblem: localText(role.occupation?.problem, language),
    teachingCase: {
      ...localizedFields(role.case, ['title', 'question', 'input', 'review'], language),
      decisions: localizedList(role.case?.decisions, language, 2),
    },
    workflow: records(role.workflow).slice(0, 4).map(
      item => localizedFields(item, ['title', 'description', 'output'], language, 150),
    ),
    collaboration: records(role.collaboration).slice(0, 3).map(
      item => localizedFields(item, ['role', 'exchange'], language, 150),
    ),
  };
}

function outputDetails(role, language) {
  return {
    occupationalOutputs: localText(role.occupation?.outputs, language),
    teachingOutputs: records(role.deliverables).slice(0, 3).map(item => ({
      ...localizedFields(item, ['title', 'description', 'audience', 'use'], language, 150),
      checks: localizedList(item?.checks, language, 3),
    })),
  };
}

function startingDetails(role, language) {
  const practice = role.practice;
  return {
    teachingPractice: {
      ...localizedFields(practice, ['title', 'input', 'deliverable'], language),
      materials: records(practice?.materials).slice(0, 4).map(item => localText(item?.title, language)).filter(Boolean),
      steps: localizedList(practice?.steps, language, 4),
      checks: localizedList(practice?.checks, language, 4),
    },
  };
}

const detailsForFocus = {work: workDetails, outputs: outputDetails, starting: startingDetails};

function projectProfile(row, focus, language) {
  const role = row.content;
  const referenceIds = new Set(records(role.occupation?.sourceIds));
  const content = {
    careerId: row.ref.id,
    career: localText(role.name || role.title, language, 120),
    focus,
    version: role.provenance?.version || role.version || null,
    occupationalScope: localText(role.occupation?.boundary || role.provenance?.referenceNote, language),
    teachingOrigin: 'site_original_synthetic_case',
    occupationalReferences: records(role.sourceRecords)
      .filter(reference => referenceIds.has(reference.id) && reference.status === 'read_relevant_sections')
      .slice(0, 4)
      .map(reference => ({
        id: reference.id,
        version: reference.version,
        ...localizedFields(reference, ['title', 'publisher', 'region', 'coverage'], language, 120),
      })),
    details: detailsForFocus[focus](role, language),
  };
  return {...row, content};
}

/**
 * Project only the two explicitly selected public profiles for a comparison.
 * Full profiles remain available in the source picker and keep their original
 * authorization stamps. Both projected profiles precede supplementary evidence
 * so the outbound size limit gives the pair equal priority.
 */
export function projectComparisonRows(resolved, language = 'zh') {
  const selected = resolved?.selected || [];
  const discussion = resolved?.discussion;
  if (discussion?.intent !== 'direction') return selected;
  const left = discussion.task?.left || discussion.career;
  const right = discussion.task?.right || discussion.compareCareer;
  if (!left || !right || left === right) return selected;
  const profiles = [left, right].map(id => selected.find(row =>
    row.ref.kind === 'career' && row.ref.part === 'profile' && row.ref.id === id
      && row.personal === false && row.content && (!row.content.id || row.content.id === id),
  ));
  if (profiles.some(profile => !profile)) return selected;
  const focus = comparisonMode(discussion.task?.focus);
  return [
    ...profiles.map(row => projectProfile(row, focus, language)),
    ...selected.filter(row => !profiles.includes(row)),
  ];
}
