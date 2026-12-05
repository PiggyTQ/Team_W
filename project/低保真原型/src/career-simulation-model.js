import {capabilitySkills} from './capability-puzzle-model.js';
import {careerSimulationBank} from './i18n/career-simulation-questions.js';

export function careerSimulationQuestions(careerId, language) {
  if (!Object.hasOwn(careerSimulationBank, careerId)) return [];
  const careerQuestions = careerSimulationBank[careerId];
  const skills = capabilitySkills(careerId);
  if (skills.some(({id}) => !Object.hasOwn(careerQuestions, id))) return [];
  return skills.map(({id: skillId}) => {
    const {correctIndex, zh, en} = careerQuestions[skillId];
    const [prompt, options, explanation] = language === 'en' ? en : zh;
    return {skillId, prompt, options, correctIndex, explanation};
  });
}

export function scoreCareerSimulation(questions, answers) {
  if (!questions.length || !answers || questions.some(({skillId, options}) => {
    const answer = answers[skillId];
    return !Number.isInteger(answer) || answer < 0 || answer >= options.length;
  })) return null;

  const skills = questions.map(({skillId, correctIndex}) => {
    const answerIndex = answers[skillId];
    return {skillId, answerIndex, correctIndex, correct: answerIndex === correctIndex};
  });
  return {correctCount: skills.filter(({correct}) => correct).length, total: skills.length, skills};
}
