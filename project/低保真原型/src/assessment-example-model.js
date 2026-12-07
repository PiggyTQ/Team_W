import {assessmentExampleCopy} from './i18n/assessment-example-copy.js';
import {interestScenes, scoreInterestAssessment} from './interest-quiz-model.js';
import {fresh} from './model.js';

const exampleCareer = 'data';

const exampleInterestAnswers = {
  activityIds: ['data', 'experiment', 'check'],
  workStyles: {
    start: 1, setting: -1, scope: -2, feedback: 1, structure: 1,
    rhythm: 0, evidence: 2, ownership: -1, learning: 1, outcome: 1,
  },
  quickPairs: {festival: 1, class: 1, library: 1},
  pathPairs: {
    mobility: 1, museum: 1, market: 1, workshop: 1, service: 0, community: 0,
    launch: 0, journal: 0, volunteers: 1, 'festival-stage': 1, interns: 1, quality: 1,
  },
  skills: {
    build: 2, troubleshoot: 3, analysis: 4, research: 4, visual: 2, writing: 3,
    explain: 2, listen: 2, lead: 2, present: 3, plan: 3, verify: 4,
  },
  scenes: Object.fromEntries(interestScenes.map(({id, type}) =>
    [id, type === 'I' || type === 'C' || id === 'maker']
  )),
};

const exampleCapabilityMastery = {
  表格处理: true,
  SQL: true,
  描述统计: true,
  指标口径: true,
  数据质量: true,
  图表表达: true,
  实验设计: false,
  数据建模: false,
  领域分析: false,
};

export function createAssessmentExample(language = 'zh') {
  const state = fresh();
  const copy = language === 'en' ? assessmentExampleCopy.en : assessmentExampleCopy.zh;
  const commonClaim = {status: '已确认', origin: '合成示例', version: 1, aid: '无'};
  const claims = [
    {
      ...commonClaim,
      ...copy.registration,
      id: 'sample-campus-registration',
      type: '校园经历',
      careerLinks: [{career: exampleCareer}],
      skill: 'SQL',
      skills: ['表格处理', 'SQL', '数据质量', '图表表达'],
    },
    {
      ...commonClaim,
      ...copy.survey,
      id: 'sample-course-survey',
      type: '课程项目',
      careerLinks: [{career: exampleCareer}],
      skill: '描述统计',
      skills: ['描述统计', '指标口径'],
    },
  ];
  return {
    ...state,
    assessmentCareer: exampleCareer,
    claims,
    preferences: {
      ...state.preferences,
      interestAssessment: scoreInterestAssessment(exampleInterestAnswers),
      capabilityMastery: {...exampleCapabilityMastery},
    },
  };
}
