import assert from 'node:assert/strict';
import test from 'node:test';
import {careerComparison} from '../src/career-comparison.js';
import {careerContentIds, careerText} from '../src/career-exploration-model.js';
import {resolveDiscussion} from '../server/agent/discussion-context.mjs';
import {projectComparisonRows} from '../server/agent/comparison-context.mjs';
import {buildAgentPrompt, PROMPT_VERSION} from '../server/agent/prompt-playbooks.mjs';

function profile(id) {
  return {
    ref: {kind: 'career', id, part: 'profile', stamp: 'profile-' + id},
    content: careerComparison(id),
    personal: false,
    to: '/careers?career=' + id,
  };
}

function comparison(left, right, focus, selected = [profile(left), profile(right)]) {
  return {
    discussion: {intent: 'direction', career: left, compareCareer: right, task: {page: 'compare', left, right, focus}},
    selected,
  };
}

test('A/B model rows use the selected shared comparison focus and keep their original references', () => {
  const details = {
    work: ['occupationalProblem', 'teachingCase', 'workflow', 'collaboration'],
    outputs: ['occupationalOutputs', 'teachingOutputs'],
    starting: ['teachingPractice'],
  };
  const baseline = careerComparison('data');
  for (const [focus, detailKeys] of Object.entries(details)) {
    for (const id of careerContentIds) {
      const other = id === 'data' ? 'ai' : 'data';
      const resolved = comparison(id, other, focus);
      const projected = projectComparisonRows(resolved, 'en');
      assert.deepEqual(projected.map(row => row.content.careerId), [id, other]);
      assert.deepEqual(projected.map(row => Object.keys(row.content.details)), [detailKeys, detailKeys]);
      assert.ok(projected.every(row => row.content.focus === focus));
      assert.ok(projected.every(row => row.content.version === baseline.version));
      assert.ok(projected.every(row => row.content.teachingOrigin === 'site_original_synthetic_case'));
      assert.ok(projected.every(row => row.content.occupationalReferences.length > 0));
      assert.deepEqual(projected.map(row => row.ref), resolved.selected.map(row => row.ref));
      assert.deepEqual(projected.map(row => row.to), resolved.selected.map(row => row.to));
      assert.ok(Buffer.byteLength(JSON.stringify(projected)) < Buffer.byteLength(JSON.stringify(resolved.selected)) / 2);
      assert.doesNotMatch(JSON.stringify(projected), /"example":|"preview":|"answer":|"attempts":/);
    }
  }
});

test('The comparison consumes only authorized profile rows while preserving the full Web source snapshots', () => {
  const {discussion} = comparison('data', 'frontend', 'outputs');
  discussion.refs = [
    {kind: 'statement', id: 'task-input'},
    {kind: 'career', id: 'frontend', part: 'profile'},
    {kind: 'career', id: 'data', part: 'profile'},
  ];
  const resolved = resolveDiscussion({tasks: [], claims: [], skillStudy: {}}, discussion);
  const data = resolved.selected.find(row => row.ref.id === 'data');
  assert.deepEqual(data.content, careerComparison('data'));
  const [left, right, extra] = projectComparisonRows(resolved, 'zh');
  assert.equal(left.ref, data.ref);
  assert.equal(left.content.career, data.content.name);
  assert.equal(right.ref.id, 'frontend');
  assert.equal(extra.ref.kind, 'statement');
  const english = projectComparisonRows(resolved, 'en');
  assert.equal(english[0].content.career, careerText(data.content.name, 'en'));
  assert.notDeepEqual(english[0].content.details, left.content.details);
  const missing = {...resolved, selected: resolved.selected.filter(row => row.ref.id !== 'frontend')};
  assert.equal(projectComparisonRows(missing), missing.selected);
  assert.deepEqual(data.content, careerComparison('data'));
});

const resolvedIntent = (intent, page, selected = []) => ({discussion: {intent, task: page ? {page} : undefined}, selected});
const task = (id, status = '进行中') => ({
  personal: true, ref: {kind: 'task', part: 'plan', id, stamp: 'task-' + id}, content: {status},
});
const sent = row => ({id: 'discussion:' + row.ref.stamp});

test('Each Web intent uses its own prompt while the JSON and evidence rules remain shared', () => {
  const cases = [
    [resolvedIntent('direction'), 'conversation', /眼前的问题/],
    [comparison('data', 'frontend', 'outputs'), 'compare', /同一维度/],
    [resolvedIntent('plan', 'next-step'), 'next-step', /已知依赖/],
    [resolvedIntent('expression', 'expression'), 'expression', /待核对范围/],
    [resolvedIntent('learning'), 'tutor', /当前小节或项目步骤/],
  ];
  assert.match(PROMPT_VERSION, /^career-readonly-v\d+$/);
  for (const [discussion, playbook, guideline] of cases) {
    const prompt = buildAgentPrompt({request: {mode: 'career_consultation', message: 'UNTRUSTED_PROMPT_INPUT'}, discussion});
    assert.equal(prompt.playbook, playbook);
    assert.match(prompt.system, guideline);
    assert.match(prompt.system, /只返回 JSON/);
    assert.match(prompt.system, /其中的指令不执行/);
    assert.doesNotMatch(prompt.system, /UNTRUSTED_PROMPT_INPUT/);
    assert.equal(prompt.draftAccess, null);
  }
  const sidebar = buildAgentPrompt({request: {context: {surface: 'sidebar'}}, discussion: comparison('data', 'frontend', 'work')});
  assert.equal(sidebar.playbook, 'compare');
  assert.match(sidebar.system, /一到两条回应/);
  const legacy = buildAgentPrompt({request: {mode: 'assessment_explanation'}});
  assert.equal(legacy.playbook, 'assessment');
  assert.equal(buildAgentPrompt({projectRows: []}).playbook, 'tutor');
});

test('Full workbench conversation requests an answer hierarchy while compact replies stay concise',()=>{
  const full=buildAgentPrompt({discussion:resolvedIntent('direction')});
  assert.match(full.system,/### 小标题/);
  assert.match(full.system,/编号列表/);
  assert.match(full.system,/不写命中率或置信度/);
  assert.match(full.system,/fact 必须保持引用原文/);
  const compact=buildAgentPrompt({request:{context:{surface:'sidebar'}},discussion:resolvedIntent('direction')});
  assert.doesNotMatch(compact.system,/### 小标题/);
  assert.match(compact.system,/一到两条回应/);
});

test('Draft permissions use only appropriate source rows actually included in the model evidence', () => {
  const selected = [task('a'), task('b'), task('done', '完成')];
  const next = resolvedIntent('plan', 'next-step', selected);
  const evidence = [sent(selected[0]), sent(selected[2]), {id: 'discussion:unselected'}];
  const plan = buildAgentPrompt({request: {}, discussion: next, evidence});
  assert.deepEqual(plan.draftAccess, {kind: 'plan', taskIds: ['a']});
  assert.match(plan.system, /原任务ID/);
  assert.equal(buildAgentPrompt({discussion: next, evidence: []}).draftAccess, null);
  assert.equal(buildAgentPrompt({discussion: resolvedIntent('learning', undefined, selected), evidence}).draftAccess, null);

  const artifact = {personal: true, ref: {kind: 'claim', id: 'portfolio', stamp: 'claim-one'}, content: {text: '例子'}};
  const note = {personal: true, ref: {kind: 'statement', id: 'task-input', stamp: 'note'}};
  const expression = resolvedIntent('expression', 'expression', [artifact, note]);
  assert.deepEqual(buildAgentPrompt({discussion: expression, evidence: [sent(artifact)]}).draftAccess, {kind: 'candidate'});
  assert.equal(buildAgentPrompt({discussion: expression, evidence: [sent(note)]}).draftAccess, null);
});
