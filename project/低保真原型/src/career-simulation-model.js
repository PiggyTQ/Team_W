import {capabilitySkills} from './capability-puzzle-model.js';
import {careerSimulationBank} from './i18n/career-simulation-questions.js';
import {careerSimulationExercises} from './i18n/career-simulation-exercises.js';

export const careerQuestionPoints = 10;
export const careerAnswerLimits = {number: 32, code: 600, sql: 3000};

export function careerSimulationQuestions(careerId, language) {
  if (!Object.hasOwn(careerSimulationBank, careerId)) return [];
  const bank = {...careerSimulationBank[careerId], ...careerSimulationExercises[careerId]};
  const ordered = capabilitySkills(careerId);
  if (ordered.some(({id}) => !Object.hasOwn(bank, id))) return [];
  return ordered.map(({id: skillId, level}) => {
    const {zh, en, ...exercise} = bank[skillId];
    return {skillId, level, ...exercise, ...(language === 'en' ? en : zh)};
  });
}

const validOption = (value, options) => Number.isInteger(value) && value >= 0 && value < options.length;

export function hasCareerAnswer(question, answer) {
  if (question.type === 'single') return validOption(answer, question.options);
  if (question.type === 'multiple') return Array.isArray(answer) && answer.length > 0 &&
    new Set(answer).size === answer.length && answer.every(value => validOption(value, question.options));
  return typeof answer === 'string' && answer.trim().length > 0 && answer.length <= careerAnswerLimits[question.type];
}

export function sameCareerAnswer(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right)) return left === right;
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function equivalentNumber(value, solution, unit) {
  const normalized = value.normalize('NFKC').trim();
  const text = unit === '%' ? normalized.replace(/\s*%$/, '') : normalized;
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) && Number(text) === solution;
}

// Compare code tokens so spacing can vary while identifiers, operators, and
// whitespace inside string literals still matter.
function codeTokens(value) {
  return (value.trim().replace(/;$/, '').match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\$\{[a-z_]\w*\}|\$?[a-z_]\w*|\d+(?:\.\d+)?|===|!==|!=|==|<=|>=|&&|\|\||=>|[^\s]/gi) || []).join('\u0000');
}

const unorderedRows = rows => rows.map(row => JSON.stringify(row)).sort();
const queryAnswerErrors = new Set(['READ_QUERY_ONLY', 'QUERY_LIMIT', 'SQL_QUERY_ERROR']);

async function gradeSql(question, answer, execute) {
  for (const fixture of question.fixtures) {
    try {
      const result = await execute(answer, fixture.seed);
      if (result.truncated || !sameCareerAnswer(unorderedRows(result.rows), unorderedRows(fixture.rows))) return false;
    } catch (error) {
      if (queryAnswerErrors.has(error.code)) return false;
      throw error;
    }
  }
  return true;
}

export async function gradeCareerAnswer(question, answer, runSql) {
  if (!hasCareerAnswer(question, answer)) return null;
  switch (question.type) {
    case 'single':
      return answer === question.solution;
    case 'multiple':
      return sameCareerAnswer([...answer].sort(), question.solution);
    case 'number':
      return equivalentNumber(answer, question.solution, question.unit);
    case 'code':
      return question.solution.some(value => codeTokens(value) === codeTokens(answer));
    case 'sql':
      return gradeSql(question, answer, runSql ?? (await import('./run-local-sql.js')).runLocalSql);
  }
  return null;
}

export function careerSimulationScore(checked) {
  return Object.values(checked).filter(({correct}) => correct).length * careerQuestionPoints;
}

export function scoreCareerSimulation(questions, checked) {
  if (!questions.length || !checked || questions.some(question => {
    const record = checked[question.skillId];
    return typeof record?.correct !== 'boolean' || !hasCareerAnswer(question, record.answer);
  })) return null;
  const skills = questions.map(({skillId, level}) => ({skillId, level, ...checked[skillId]}));
  const score = careerSimulationScore(skills);
  const groups = [...new Set(skills.map(({level}) => level))].map(level => {
    const group = skills.filter(skill => skill.level === level);
    return {level, correct: group.filter(({correct}) => correct).length, total: group.length};
  });
  return {
    score,
    maxScore: questions.length * careerQuestionPoints,
    correctCount: score / careerQuestionPoints,
    total: questions.length,
    skills,
    groups,
  };
}
