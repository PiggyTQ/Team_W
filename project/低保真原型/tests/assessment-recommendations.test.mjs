import assert from 'node:assert/strict';
import test from 'node:test';
import {assessmentRecommendations, interestCareerDirections} from '../src/assessment-recommendations.js';
import {backgroundProjects} from '../src/background-projects.js';
import {interestGroups} from '../src/interest-assessment-model.js';
import {interestSkills, interestWorkStyles} from '../src/interest-quiz-model.js';
import {careers, fresh, makeAnalysis} from '../src/model.js';

const claim = (skill, extra = {}) => ({id: 'experience', text: 'Synthetic confirmed experience', status: '已确认', version: 1, skill, ...extra});

function fixture({claims = [claim('JavaScript')], interestType = 'ENFP', capabilityMastery = {JavaScript: true}} = {}) {
  const state = fresh();
  return {...state, claims, preferences: {...state.preferences, interestType, capabilityMastery}};
}

test('shows four distinct career exploration directions per preference and covers the catalog', () => {
  const catalog = new Map(careers.map(career => [career.id, career.name]));
  const seen = new Set();
  for (const group of interestGroups) {
    const directions = interestCareerDirections(group.id);
    assert.equal(directions.length, 4);
    assert.equal(new Set(directions.map(career => career.id)).size, 4);
    for (const career of directions) {
      assert.equal(career.name, catalog.get(career.id));
      seen.add(career.id);
    }
  }
  assert.deepEqual(seen, new Set(catalog.keys()));
});

test('requires three recorded inputs for recommendations', () => {
  for (const state of [fixture({claims: []}), fixture({interestType: 'Unknown'}), fixture({capabilityMastery: {}})]) {
    const result = assessmentRecommendations(state);
    assert.equal(result.status, 'incomplete');
    assert.deepEqual(result.careers, []);
  }
  const state = fixture({claims: [claim('JavaScript', {text: '未知'})]});
  assert.equal(assessmentRecommendations(state).backgroundCount, 0);
});

test('shows an exploration recommendation with five pending projects, one education entry and one unmastered skill', () => {
  const claims = Array.from({length: 5}, (_, index) => claim('SQL', {id: `project-${index}`, status: '待确认'}));
  const state = {...fixture({claims, capabilityMastery: {JavaScript: false}}), educationBackground: {entry1: '本科'}};
  state.preferences.interestAssessment = {
    version: 1, code: 'AES', scores: {A: 90, E: 75, S: 60, I: 20, R: 15, C: 10},
    workStyles: interestWorkStyles.map(({id}) => ({id, value: 0})),
    skills: interestSkills.map(({id}) => ({id, rating: 4})),
  };

  const pending = assessmentRecommendations(state);
  assert.equal(pending.backgroundFilled, true);
  assert.equal(pending.backgroundCount, 0);
  assert.equal(pending.interest.code, 'AES');
  assert.equal(pending.status, 'ready');
  assert.equal(pending.exploratory, true);
  assert.deepEqual(pending.careers.map(career => career.id), ['frontend']);
  assert.deepEqual(pending.careers[0].backgroundSkills, []);
  assert.deepEqual(pending.careers[0].masteredSkills, []);
  assert.deepEqual(pending.careers[0].learningSkills, ['JavaScript']);
  assert.deepEqual(pending.careers[0].preferenceFit, {matched: true, task: '实现组件', dimension: 'A'});
  assert.equal(assessmentRecommendations({...state, educationBackground: {}}).status, 'ready');

  const ready = assessmentRecommendations({...state, claims: [claim('JavaScript'), ...claims.slice(1)]});
  assert.equal(ready.status, 'ready');
  assert.equal(ready.backgroundCount, 1);
  assert.deepEqual(ready.careers.map(career => career.id), ['frontend']);
});

test('recognizes standalone education and respects explicitly cleared legacy fields', () => {
  const state = fixture({claims: []});
  for (const educationBackground of [{entry1: '本科'}, {higherEducation: 'bachelor-studying'}, {master: 'completed'}]) {
    const result = assessmentRecommendations({...state, educationBackground});
    assert.equal(result.backgroundFilled, true);
    assert.equal(result.status, 'ready');
    assert.deepEqual(result.careers.map(career => career.id), ['frontend']);
  }

  const record = {id: 'degree', school: 'Synthetic university', status: '已确认'};
  assert.equal(assessmentRecommendations({...state, education: [record]}).status, 'ready');
  assert.equal(assessmentRecommendations({...state, education: [{...record, status: '已撤回'}]}).backgroundFilled, false);
  assert.equal(assessmentRecommendations({...state, educationBackground: {
    higherEducation: 'bachelor-studying', entry1: '', entry2: '  ', entry3: '未知',
  }}).backgroundFilled, false);
});

test('includes all built-in projects in personal assessment and keeps personal evidence separate', () => {
  const state = fixture({claims: [], capabilityMastery: {JavaScript: false}});
  state.preferences.interestAssessment = {
    version: 1, code: 'AES', scores: {R: 20, I: 16, A: 57, S: 37, E: 57, C: 32},
    workStyles: interestWorkStyles.map(({id}) => ({id, value: 0})),
    skills: interestSkills.map(({id}) => ({id, rating: 3})),
  };
  const original = structuredClone(state);
  const result = assessmentRecommendations(state, {projects: backgroundProjects});
  assert.equal(result.backgroundFilled, true);
  assert.equal(result.backgroundCount, 4);
  assert.equal(result.status, 'ready');
  assert.equal(result.exploratory, true);
  assert.deepEqual(new Set(result.careers.flatMap(career => career.projectTitles)),
    new Set(backgroundProjects.map(project => project.title)));
  assert.ok(result.careers.every(career => career.backgroundCount === 0 && career.masteredSkills.length === 0));
  assert.deepEqual(state, original);
});

test('ignores an unsaved project draft, empty records and inactive experience', () => {
  const claims = ['已拒绝', '已关联重复', '已撤回'].map((status, index) => claim('JavaScript', {id: `inactive-${index}`, status}));
  const state = fixture({claims: [...claims, claim('未知', {status: '待确认', text: '  '})]});
  state.claimDraft.title = '尚未保存的项目';
  assert.equal(assessmentRecommendations(state).backgroundFilled, false);
});

test('uses saved group choices and records a learning status without awarding mastery', () => {
  const state = fixture({interestType: null, capabilityMastery: {JavaScript: false}});
  state.preferences.interestGroup = 'SP';
  const result = assessmentRecommendations(state);
  assert.equal(result.status, 'ready');
  assert.deepEqual(result.careers.map(career => career.id), ['frontend']);
  assert.equal(result.interest.group.id, 'SP');
  assert.equal(result.interest.type, null);
  assert.equal(result.ability.recordedCount, 1);
  assert.equal(result.careers[0].to, '/careers?career=frontend');
  assert.deepEqual(result.careers[0].backgroundSkills, ['JavaScript']);
  assert.deepEqual(result.careers[0].masteredSkills, []);
  assert.deepEqual(result.careers[0].learningSkills, ['JavaScript']);
  assert.deepEqual(result.careers[0].preferenceFit, {matched: true, task: '实现组件'});
});

test('changing the saved preference can reorder the same background and self-assessment', () => {
  const claims = [claim(' sql ')];
  const collaborative = assessmentRecommendations(fixture({claims, capabilityMastery: {SQL: true}}));
  const structured = assessmentRecommendations(fixture({claims, interestType: 'ESTJ', capabilityMastery: {SQL: true}}));
  assert.equal(collaborative.careers[0].id, 'data');
  assert.equal(structured.careers[0].id, 'engineering');
  assert.equal(structured.careers[0].preferenceFit.task, '质量与恢复');
  assert.equal(structured.careers.find(career => career.id === 'data').preferenceFit.task, null);
  assert.deepEqual(new Set(structured.careers.map(item => item.id)), new Set(['data', 'backend', 'engineering']));
});

test('uses the completed RIASEC result for task alignment and keeps ability evidence separate', () => {
  const state = fixture({claims: [claim('SQL')], capabilityMastery: {SQL: true}});
  const saved = {
    version: 1,
    code: 'CIR',
    scores: {R: 30, I: 55, A: 10, S: 20, E: 0, C: 70},
    workStyles: interestWorkStyles.map(({id}) => ({id, value: 0})),
    skills: interestSkills.map(({id}) => ({id, rating: 4})),
  };
  state.preferences.interestAssessment = saved;
  const result = assessmentRecommendations(state);

  assert.equal(result.status, 'ready');
  assert.deepEqual(result.interest, {code: 'CIR'});
  assert.equal(result.careers[0].id, 'engineering');
  assert.deepEqual(result.careers[0].preferenceFit, {matched: true, task: '质量与恢复', dimension: 'C'});
  assert.equal(assessmentRecommendations({...state, claims: []}).status, 'incomplete');
  const noAbility = assessmentRecommendations({...state, preferences: {...state.preferences, capabilityMastery: {}}});
  assert.equal(noAbility.status, 'incomplete');
  assert.equal(noAbility.ability.ready, false);

  state.preferences.interestAssessment = {...saved, version: 2};
  assert.equal(assessmentRecommendations(state).interest.type, 'ENFP');
});

test('uses confirmed untagged experience and keeps textual mentions separate from self-assessed mastery', () => {
  const untagged = claim('未知', {title: '学生会报名页', text: '使用 ＪａｖａＳｃｒｉｐｔ 和 CSS 刷新页面。没有用过 Python。'});
  const pending = claim('SQL', {id: 'draft', status: '待确认', text: 'SQL 数据分析'});
  const result = assessmentRecommendations(fixture({claims: [untagged, pending], interestType: 'ISTP', capabilityMastery: {JavaScript: false}}));
  assert.equal(result.status, 'ready');
  assert.equal(result.exploratory, false);
  assert.deepEqual(result.careers.map(career => career.position), ['前端开发工程师']);
  assert.deepEqual(result.careers[0].backgroundTitles, ['学生会报名页']);
  assert.deepEqual(result.careers[0].backgroundSkills, []);
  assert.deepEqual(result.careers[0].mentionedSkills, ['CSS', 'JavaScript']);
  assert.deepEqual(result.careers[0].masteredSkills, []);
  assert.deepEqual(result.careers[0].learningSkills, ['JavaScript']);
});

test('reads required skill names and aliases without matching substrings or planned work', () => {
  const record = claim('未知', {text: '我用 Java 和 REST API 实现接口。计划学习 JavaScript。'});
  const result = assessmentRecommendations(fixture({claims: [record], interestType: 'INTP', capabilityMastery: {Git: true}}));
  assert.equal(result.careers[0].id, 'backend');
  assert.deepEqual(new Set(result.careers[0].mentionedSkills), new Set(['Java', '接口设计']));
  assert.ok(!result.careers.some(career => career.id === 'frontend'));
});

test('negative self-assessments give a learning direction when positive links are missing', () => {
  const result = assessmentRecommendations(fixture({claims: [claim('未知')], interestType: 'ISTP', capabilityMastery: {JavaScript: false}}));
  assert.equal(result.status, 'ready');
  assert.equal(result.exploratory, true);
  assert.deepEqual(result.careers.map(career => career.id), ['frontend']);
  assert.deepEqual(result.careers[0].masteredSkills, []);
  assert.deepEqual(result.careers[0].learningSkills, ['JavaScript']);
  assert.equal(result.careers[0].backgroundCount, 0);
});

test('ability can change the leading role even when another role has an explicit background link', () => {
  const claims = [claim('日志分析', {careerLinks: [{career: 'security'}]})];
  const old = assessmentRecommendations(fixture({claims, interestType: 'ISTP', capabilityMastery: {Linux: true}}));
  const changed = assessmentRecommendations(fixture({claims, interestType: 'ISTP', capabilityMastery: {HTML: true, CSS: true, JavaScript: true}}));
  assert.equal(old.careers[0].id, 'security');
  assert.equal(changed.careers[0].id, 'frontend');
  assert.deepEqual(changed.careers[0].masteredSkills, ['HTML', 'CSS', 'JavaScript']);
  assert.equal(changed.careers[1].id, 'security');
});

test('honors explicit career links without inferring a skill from the association', () => {
  const state = fixture({claims: [claim('JavaScript', {careerLinks: [{career: 'delivery'}]}),
    claim('Java', {id: 'unconfirmed', status: '待确认'})], capabilityMastery: {JavaScript: true}});
  const result = assessmentRecommendations(state);
  assert.equal(result.backgroundCount, 1);
  assert.deepEqual(result.careers.map(career => career.id), ['delivery', 'frontend']);
  assert.equal(result.careers[0].backgroundCount, 1);
  assert.deepEqual(result.careers[0].backgroundSkills, []);
  assert.deepEqual(result.careers[1].masteredSkills, ['JavaScript']);
});

test('ability can use a current material snapshot and rejects unsupported or revoked references', () => {
  const state = fixture({capabilityMastery: {}});
  state.assessmentCareer = 'frontend';
  state.analysis = makeAnalysis(state);
  const local = assessmentRecommendations(state);
  assert.equal(local.status, 'ready');
  assert.deepEqual(local.careers[0].assessedSkills, ['JavaScript']);
  const rows = [{name: '界面验证', claimRefs: [{id: 'experience', version: 1}]},
    {name: '错误版本', claimRefs: [{id: 'experience', version: 2}]}, {name: '未知关联', claimRefs: []}];
  state.analysis = {...state.analysis, skillRows: rows};
  const server = assessmentRecommendations(state);
  assert.deepEqual(server.careers[0].backgroundSkills, ['JavaScript']);
  assert.deepEqual(server.careers[0].assessedSkills, ['界面验证']);
  assert.deepEqual(server.careers[0].masteredSkills, []);
  for (const changed of [{...state, analysisStale: true}, {...state, assessmentCareer: 'data'},
    {...state, claims: [claim('JavaScript', {version: 2})]}, {...state, adminSource: {status: '已撤回'}}]) {
    const result = assessmentRecommendations(changed);
    assert.equal(result.status, 'incomplete');
    assert.equal(result.ability.ready, false);
    assert.deepEqual(result.careers, []);
  }
});
