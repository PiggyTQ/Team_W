import assert from 'node:assert/strict';
import test from 'node:test';
import initSqlJs from 'sql.js';
import {validateBankSql} from '../shared/skill-bank-sql.js';
import {capabilitySkills} from '../src/capability-puzzle-model.js';
import {
  careerQuestionPoints, careerSimulationQuestions, careerSimulationScore,
  gradeCareerAnswer, hasCareerAnswer, scoreCareerSimulation,
} from '../src/career-simulation-model.js';
import {careers} from '../src/model.js';

let engine;
async function runSql(query, seed) {
  const select = validateBankSql(query);
  const SQL = await (engine ??= initSqlJs());
  const db = new SQL.Database();
  try {
    db.exec(seed);
    db.exec('PRAGMA query_only=ON;');
    return {rows: db.exec(select)[0]?.values ?? []};
  } finally {
    db.close();
  }
}

const referenceAnswer = ({type, solution}) =>
  type === 'code' ? solution[0] : type === 'number' ? String(solution) : solution;

test('each career has four question formats, bilingual content, and one question per puzzle skill', async () => {
  for (const {id} of careers) {
    const skills = capabilitySkills(id).map(({id: skillId}) => skillId);
    const zh = careerSimulationQuestions(id, 'zh');
    const en = careerSimulationQuestions(id, 'en');
    assert.deepEqual(zh.map(({skillId}) => skillId), skills, id);
    assert.equal(zh.length, 9, id);
    assert.deepEqual(en.map(({skillId, solution}) => [skillId, solution]), zh.map(({skillId, solution}) => [skillId, solution]), id);
    assert.equal(new Set(zh.map(question => question.type)).size, 4, id);
    for (const questions of [zh, en]) {
      for (const question of questions) {
        assert.ok(question.prompt && question.explanation, question.skillId);
        if (question.options) assert.equal(new Set(question.options).size, 4, question.skillId);
      }
    }
    for (const question of zh) {
      const answer = referenceAnswer(question);
      assert.ok(hasCareerAnswer(question, answer), question.skillId);
      assert.equal(await gradeCareerAnswer(question, answer, runSql), true, question.skillId);
    }
  }
  assert.deepEqual(careerSimulationQuestions('missing-career', 'zh'), []);
});

test('numeric, multiple-select and code grades accept valid formats and require the full answer', async () => {
  const questions = careerSimulationQuestions('ai', 'zh');
  const get = type => questions.find(question => question.type === type);
  assert.equal(await gradeCareerAnswer(get('number'), ' ７５％ '), true);
  assert.equal(await gradeCareerAnswer(get('number'), '0.75'), false);
  assert.equal(await gradeCareerAnswer(get('number'), '75% extra'), false);
  assert.equal(await gradeCareerAnswer(get('multiple'), [3, 1]), true);
  assert.equal(await gradeCareerAnswer(get('multiple'), [1]), false);
  assert.equal(await gradeCareerAnswer(get('multiple'), [1, 2, 3]), false);
  assert.equal(await gradeCareerAnswer(get('multiple'), [1, 1]), null);
  assert.equal(await gradeCareerAnswer(get('code'), 'name.strip() .casefold()'), true);
  assert.equal(await gradeCareerAnswer(get('code'), 'name.strip().CaseFold()'), false);
  assert.equal(await gradeCareerAnswer(get('code'), 'na me.strip().casefold()'), false);
  assert.equal(await gradeCareerAnswer(get('code'), '  '), null);
});

test('SQL checks a second fixture and distinguishes unavailable execution from a wrong answer', async () => {
  const question = careerSimulationQuestions('data', 'en').find(item => item.type === 'sql');
  assert.equal(await gradeCareerAnswer(question, "SELECT 'A', 2;", runSql), false);
  assert.equal(await gradeCareerAnswer(question, 'SELECT customer_id FROM orders;', runSql), false);
  await assert.rejects(gradeCareerAnswer(question, question.solution, () => {
    throw Object.assign(new Error('Worker unavailable'), {code: 'SQL_EXECUTION_UNAVAILABLE'});
  }), {code: 'SQL_EXECUTION_UNAVAILABLE'});
});

test('the report requires all confirmed answers and counts each skill once after edits', () => {
  const questions = careerSimulationQuestions('frontend', 'en');
  const checked = Object.fromEntries(questions.map(question => [
    question.skillId, {answer: referenceAnswer(question), correct: true},
  ]));
  assert.equal(scoreCareerSimulation(questions, {}), null);
  const first = questions[0];
  const wrongAnswer = (first.solution + 1) % first.options.length;
  checked[first.skillId] = {answer: wrongAnswer, correct: false};
  const report = scoreCareerSimulation(questions, checked);
  assert.equal(report.score, (questions.length - 1) * careerQuestionPoints);
  assert.equal(report.maxScore, questions.length * careerQuestionPoints);
  assert.equal(report.correctCount, questions.length - 1);
  assert.equal(report.groups[0].correct, report.groups[0].total - 1);
  assert.deepEqual(report.skills[0], {skillId: first.skillId, level: first.level, answer: wrongAnswer, correct: false});
  checked[first.skillId] = {answer: first.solution, correct: true};
  assert.equal(careerSimulationScore(checked), report.maxScore);
});
