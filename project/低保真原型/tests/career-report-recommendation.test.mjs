import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCareerEvidence} from '../src/career-evidence-model.js';
import {buildCareerReport} from '../src/career-report-model.js';
import {careerReportRecommendations} from '../src/career-report-recommendation.js';
import {interestDimensions, interestSkills, interestWorkStyles} from '../src/interest-quiz-model.js';
import {fresh} from '../src/model.js';
import {reportInsights} from '../src/report-insights-model.js';

const result = code => ({
  version: 1,
  code,
  scores: Object.fromEntries(Object.keys(interestDimensions).map(dimension => [dimension,
    code.includes(dimension) ? 100 - code.indexOf(dimension) * 10 : 0])),
  workStyles: interestWorkStyles.map(({id}) => ({id, value: 0})),
  skills: interestSkills.map(({id}) => ({id, rating: 0})),
});
const recommend = (changes, preferences, uploads = []) => {
  const state = {...fresh(), ...changes, preferences: {...fresh().preferences, ...preferences}};
  const report = buildCareerReport(state, {uploads});
  const evidence = buildCareerEvidence(state, report.projects);
  return careerReportRecommendations(state, reportInsights(state, report, evidence), evidence);
};
const claim = (id, fields) => ({id, status: '已确认', text: 'Documented contribution', ...fields});

test('a quiz alone gives exploratory careers tied to authored work tasks', () => {
  const report = recommend({}, {interestAssessment: result('A')});
  assert.equal(report.status, 'interest-only');
  assert.deepEqual(report.candidates.map(candidate => candidate.role.id), ['frontend']);
  assert.equal(report.candidates[0].basis, 'interest-only');
  assert.equal(report.candidates[0].preference.dimension, 'A');
  assert.equal(report.candidates[0].preference.primary, true);
  assert.ok(report.candidates[0].preference.task);
});

test('an overlapping direction combines checked skills and measured interests', () => {
  const report = recommend({skillStudy: {'frontend:semantic-html:v1': {bankAssessment: {passedAt: '2026-12-08T06:00:00.000Z'}}}},
    {interestAssessment: result('A'), capabilityMastery: {HTML: true}});
  assert.equal(report.status, 'combined');
  assert.deepEqual(report.candidates.map(candidate => candidate.role.id), ['frontend']);
  const [candidate] = report.candidates;
  assert.deepEqual(candidate.evidence, {passed: 1, practiced: 0, documented: 0, projects: 0, relatedClaims: 0});
  assert.equal(candidate.sources.leaves[0].id, 'semantic-html');
  assert.equal(candidate.sources.leaves[0].status, 'passed');
  assert.match(candidate.sources.leaves[0].checkTo, /step=check/);
});

test('distinct interests and supported skills keep both candidate bases visible', () => {
  const report = recommend({claims: [claim('html', {skill: 'HTML'})]}, {interestAssessment: result('E')});
  assert.equal(report.status, 'separate');
  assert.deepEqual(report.candidates.map(candidate => [candidate.role.id, candidate.basis]),
    [['frontend', 'ability-only'], ['delivery', 'interest-only']]);
  assert.equal(report.candidates[0].evidence.documented, 1);
  assert.equal(report.candidates[0].preference, null);
});

test('demo projects, synthetic and pending claims, and puzzle marks do not qualify as background', () => {
  const demoTask = {id: 'demo', template: 'quality', career: 'data', courseVersion: 2, mode: 'S2', status: '完成', completed: true, kind: '演示实践',
    attempts: [{id: 'demo-1', result: '自检记录', practiceSnapshot: {responses: {evidence: {choice: 'source', note: 'Demo sample'}}}}]};
  const pending = claim('pending', {status: '待确认', skill: 'SQL'});
  const synthetic = claim('synthetic', {origin: '合成示例', skill: 'SQL', careerLinks: [{career: 'data'}]});
  const revoked = claim('revoked', {career: 'data', careerLinks: []});
  const report = recommend({tasks: [demoTask], claims: [pending, synthetic, revoked], goal: 'data'},
    {interestAssessment: {...result('I'), code: 'not-valid'}, capabilityMastery: {SQL: true}});
  assert.equal(report.status, 'insufficient');
  assert.deepEqual(report.candidates, []);
});

test('submitted personal practice supports the role independently of demo practice', () => {
  const project = {template: 'quality', career: 'data', courseVersion: 2, mode: 'S2', status: '完成', completed: true,
    attempts: [{id: 'attempt-1', result: '自检记录', practiceSnapshot: {responses: {evidence: {choice: 'source', note: 'Documented treatment'}}}}]};
  const report = recommend({tasks: [{...project, id: 'demo', kind: '演示实践'}, {...project, id: 'own', kind: '离线教学实践'}]},
    {interestAssessment: result('I')});
  const data = report.candidates.find(candidate => candidate.role.id === 'data');
  assert.equal(report.status, 'combined');
  assert.equal(data.evidence.projects, 1);
  assert.ok(data.evidence.practiced > 0);
  assert.ok(data.sources.leaves.some(leaf => leaf.status === 'practiced'));
  assert.deepEqual(data.sources.projects.map(item => item.id), ['own']);
});

test('ability-only candidates preserve links to completed uploads and confirmed career associations', () => {
  const report = recommend({claims: [claim('fact', {title: 'Interface research', careerLinks: [{career: 'frontend'}]})]},
    {}, [{id: 'upload', career: 'frontend', title: 'Working example', description: 'Implemented and tested the interface.', completed: true}]);
  assert.equal(report.status, 'ability-only');
  assert.deepEqual(report.candidates.map(candidate => candidate.role.id), ['frontend']);
  const [candidate] = report.candidates;
  assert.equal(candidate.evidence.documented, 0);
  assert.equal(candidate.evidence.relatedClaims, 1);
  assert.equal(candidate.evidence.projects, 1);
  assert.equal(candidate.sources.projects[0].title, 'Working example');
  assert.equal(candidate.sources.relatedClaims[0].id, 'fact');
});
