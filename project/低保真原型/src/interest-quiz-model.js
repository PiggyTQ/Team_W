import {
  interestActivities,
  interestActivityLimit,
  interestDimensions,
  interestPathPairs,
  interestQuickPairs,
  interestScenes,
  interestSkills,
  interestWorkStyles,
} from './i18n/interest-quiz-items.js';

export {
  interestActivities,
  interestActivityLimit,
  interestDimensions,
  interestPathPairs,
  interestQuickPairs,
  interestScenes,
  interestSkills,
  interestWorkStyles,
};

const version = 1;
const dimensionIds = Object.keys(interestDimensions);
const activityIds = new Set(interestActivities.map(({id}) => id));
export const interestTaskPairs = [...interestQuickPairs, ...interestPathPairs];

const isIntegerBetween = (value, minimum, maximum) => Number.isInteger(value) && value >= minimum && value <= maximum;
const isWorkStyle = value => isIntegerBetween(value, -2, 2);
const isSkillRating = value => isIntegerBetween(value, 0, 4);
const isPairChoice = value => value === 0 || value === 1;
const isSceneChoice = value => typeof value === 'boolean';
const hasAnswers = (items, answers, isValid) => items.every(({id}) => isValid(answers?.[id]));

function normalizeChoices(items, choices, isValid) {
  return Object.fromEntries(items.flatMap(({id}) => isValid(choices?.[id]) ? [[id, choices[id]]] : []));
}

export function normalizeInterestAnswers(value) {
  const selected = Array.isArray(value?.activityIds) ? value.activityIds : [];
  return {
    activityIds: [...new Set(selected.filter(id => activityIds.has(id)))].slice(0, interestActivityLimit),
    workStyles: normalizeChoices(interestWorkStyles, value?.workStyles, isWorkStyle),
    quickPairs: normalizeChoices(interestQuickPairs, value?.quickPairs, isPairChoice),
    pathPairs: normalizeChoices(interestPathPairs, value?.pathPairs, isPairChoice),
    skills: normalizeChoices(interestSkills, value?.skills, isSkillRating),
    scenes: normalizeChoices(interestScenes, value?.scenes, isSceneChoice),
  };
}

function rankCode(scores) {
  return dimensionIds.filter(id => scores[id] > 0).sort((a, b) => scores[b] - scores[a]).slice(0, 3).join('');
}

export function scoreInterestAssessment(answers) {
  const {activityIds: selected, workStyles, quickPairs, pathPairs, skills, scenes} = answers ?? {};
  if (!Array.isArray(selected) || selected.length !== interestActivityLimit || new Set(selected).size !== selected.length
    || !Array.from(selected).every(id => activityIds.has(id))
    || !hasAnswers(interestWorkStyles, workStyles, isWorkStyle)
    || !hasAnswers(interestQuickPairs, quickPairs, isPairChoice)
    || !hasAnswers(interestPathPairs, pathPairs, isPairChoice)
    || !hasAnswers(interestSkills, skills, isSkillRating)
    || !hasAnswers(interestScenes, scenes, isSceneChoice)) return null;

  const pairChoices = {...quickPairs, ...pathPairs};
  const scores = Object.fromEntries(dimensionIds.map(type => {
    const activities = interestActivities.filter(activity => activity.type === type);
    const pairPrompts = interestTaskPairs.filter(({options}) => options.some(option => option.type === type));
    const scenePrompts = interestScenes.filter(scene => scene.type === type);
    const activityShare = activities.filter(({id}) => selected.includes(id)).length / Math.min(interestActivityLimit, activities.length);
    const pairShare = pairPrompts.filter(({id, options}) => options[pairChoices[id]].type === type).length / pairPrompts.length;
    const sceneShare = scenePrompts.filter(({id}) => scenes[id]).length / scenePrompts.length;
    // Interest combines activity choices, paired tasks, and scenes. Self-ratings and work style are separate.
    return [type, Math.round(40 * activityShare + 40 * pairShare + 20 * sceneShare)];
  }));

  return {
    version,
    code: rankCode(scores),
    scores,
    workStyles: interestWorkStyles.map(({id}) => ({id, value: workStyles[id]})),
    skills: interestSkills.map(({id}) => ({id, rating: skills[id]})),
  };
}

function validSavedItems(items, saved, key, isValid) {
  return Array.isArray(saved) && saved.length === items.length
    && items.every(({id}) => saved.filter(answer => answer?.id === id && isValid(answer[key])).length === 1);
}

export function getInterestAssessmentResult(value) {
  if (value?.version !== version || !dimensionIds.every(id => isIntegerBetween(value.scores?.[id], 0, 100))
    || !value.code || value.code !== rankCode(value.scores)
    || !validSavedItems(interestWorkStyles, value.workStyles, 'value', isWorkStyle)
    || !validSavedItems(interestSkills, value.skills, 'rating', isSkillRating)) return null;
  return value;
}

export function workStyleSummarySource(result) {
  const saved = getInterestAssessmentResult(result);
  if (!saved) return null;
  const choices = interestWorkStyles.map(({id}) => saved.workStyles.find(choice => choice.id === id).value);
  return `work-style-v1:${choices.join(',')}`;
}
