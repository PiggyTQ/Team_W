import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getInterestAssessmentResult,
  interestActivities,
  interestActivityLimit,
  interestPathPairs,
  interestQuickPairs,
  interestScenes,
  interestSkills,
  interestWorkStyles,
  normalizeInterestAnswers,
  scoreInterestAssessment,
} from '../src/interest-quiz-model.js';

const responses = (items, select) => Object.fromEntries(items.map(item => [item.id, select(item)]));
const realisticChoice = ({options}) => options[1].type === 'R' ? 1 : 0;

function realisticAnswers() {
  return {
    activityIds: interestActivities.filter(({type}) => type === 'R').slice(0, interestActivityLimit).map(({id}) => id),
    workStyles: responses(interestWorkStyles, () => 0),
    quickPairs: responses(interestQuickPairs, realisticChoice),
    pathPairs: responses(interestPathPairs, realisticChoice),
    skills: responses(interestSkills, () => 0),
    scenes: responses(interestScenes, ({type}) => type === 'R'),
  };
}

test('interest score keeps work style and skill familiarity separate and restores the saved result', () => {
  const answers = realisticAnswers();
  const result = scoreInterestAssessment(answers);
  const edited = scoreInterestAssessment({
    ...answers,
    skills: responses(interestSkills, () => 4),
    workStyles: responses(interestWorkStyles, () => -2),
  });

  assert.equal(result.scores.R, 100);
  assert.equal(result.code[0], 'R');
  assert.deepEqual(edited.scores, result.scores);
  assert.notDeepEqual(edited.skills, result.skills);
  assert.notDeepEqual(edited.workStyles, result.workStyles);
  assert.deepEqual(getInterestAssessmentResult(JSON.parse(JSON.stringify(result))), result);
  assert.equal(getInterestAssessmentResult({...result, code: 'C'}), null);
  assert.equal(getInterestAssessmentResult({...result, version: 2}), null);
});

test('incomplete answers cannot score, and draft normalization preserves neutral and skipped choices', () => {
  const answers = realisticAnswers();
  assert.equal(scoreInterestAssessment({...answers, activityIds: answers.activityIds.slice(0, 2)}), null);
  assert.equal(scoreInterestAssessment({...answers, activityIds: [...answers.activityIds, 'data']}), null);
  assert.equal(scoreInterestAssessment({...answers, scenes: {...answers.scenes, studio: undefined}}), null);

  const normalized = normalizeInterestAnswers({
    ...answers,
    activityIds: [...Array(2), 'unknown', ...answers.activityIds, answers.activityIds[0], 'data'],
    skills: {...answers.skills, invalid: 4, build: '0'},
    scenes: {...answers.scenes, unknown: false},
  });
  assert.deepEqual(normalized.activityIds, answers.activityIds);
  assert.equal(normalized.workStyles.start, 0);
  assert.equal(normalized.skills.troubleshoot, 0);
  assert.equal(normalized.skills.build, undefined);
  assert.equal(normalized.skills.invalid, undefined);
  assert.equal(normalized.scenes.studio, false);
  assert.equal(normalized.scenes.unknown, undefined);
});
