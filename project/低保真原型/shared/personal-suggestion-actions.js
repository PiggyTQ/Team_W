import {careers, confirmed as confirmedClaims} from '../src/model.js';

export function isActiveSuggestionTask(task) {
  return !['完成', '取消', '跳过', '延期'].includes(task.status);
}

export function supplementalActionSuggestions({goal, claims = [], tasks = []}) {
  const suggestions = [];
  const add = (id, reason, action, refs = []) => {
    suggestions.push({id, kind: 'rule_suggestion', reason, action, refs, independentlyVerified: false});
  };
  const confirmed = confirmedClaims({claims});
  const knownGoal = careers.some(career => career.id === goal);
  const skillRoute = '/career-map?view=overview' + (knownGoal ? '&career=' + encodeURIComponent(goal) : '');

  add('preview-practice', '先看一个项目的步骤和交付要求，再决定是否开始。', {route: '/learning', label: '预览一次小实践'});
  if (!tasks.some(isActiveSuggestionTask)) {
    add('plan-weekly-time', '先盘点每周能投入的时间，再安排学习或实践。', {route: '/plan?tab=计划总览', label: '规划本周行动'});
  }
  add('explore-interests', '从喜欢的活动和工作方式入手，记录自己的偏好。', {route: '/assessment?tab=成果档案#assessment-profile', label: '梳理职业兴趣'});
  add('explore-skill-prerequisites', '从技能地图查看先修关系，安排学习顺序。', {route: skillRoute, label: '查看技能先修'});
  add('review-job-requirements', '查看岗位用到的技能和常见交付，选一项作为准备重点。', {route: '/careers?tab=企业与岗位', label: '研究岗位要求'});
  add('review-career-connections', '并排查看不同职业的工作任务和交付要求。', {route: '/careers?tab=比较', label: '对照职业工作'});
  if (confirmed.length) {
    add('review-confirmed-evidence', '从已确认的经历和作品中选出可复用的材料。', {route: '/assessment?tab=成果档案#profile-evidence', label: '核对现有成果'},
      confirmed.map(claim => ({kind: 'claim', id: claim.id, version: claim.version || 1})));
  }
  return suggestions;
}
