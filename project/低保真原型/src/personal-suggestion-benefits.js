const benefitsById = new Map([
  ['confirm-materials', '让后续的求职表达有据可依'],
  ['explore-goal', '缩小试错范围，找到值得深入的方向'],
  ['collect-evidence', '保留日后展示成长的具体例子'],
  ['budget-full', '让长期进度匹配可投入的时间'],
  ['plan-small-step', '用较小投入判断方向是否值得深耕'],
  ['preview-practice', '提前判断项目能积累哪些能力'],
  ['plan-weekly-time', '让学习和实践保持可持续的节奏'],
  ['explore-interests', '为未来的职业取舍提供个人依据'],
  ['explore-skill-prerequisites', '减少后续学习中反复补基础的时间'],
  ['review-job-requirements', '让技能积累更贴近岗位需要'],
  ['review-career-connections', '看清哪些积累能用到其他岗位'],
  ['review-confirmed-evidence', '为简历和作品集准备可用素材'],
]);

const taskBenefitsByPrefix = [
  ['dependency-', '减少返工，为后续任务打好基础'],
  ['blocked-', '降低同类问题拖延后续任务的风险'],
  ['review-artifact-', '为作品集积累有细节的项目案例'],
  ['reflect-', '把实践变成下次可用的经验'],
];

const defaultBenefit = '为下一步的职业选择和准备提供依据';

export function suggestionBenefit(id) {
  if (typeof id !== 'string') return defaultBenefit;
  return benefitsById.get(id)
    ?? taskBenefitsByPrefix.find(([prefix]) => id.startsWith(prefix))?.[1]
    ?? defaultBenefit;
}
