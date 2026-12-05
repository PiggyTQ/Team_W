import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium, expect} from '@playwright/test';
import {KEY, careers, makeAnalysis, scenarioState} from '../src/model.js';
import {capabilitySkills} from '../src/capability-puzzle-model.js';
import {careerSimulationQuestions, scoreCareerSimulation} from '../src/career-simulation-model.js';

const origin = process.env.CAREER_PREVIEW_ORIGIN || 'http://127.0.0.1:5184';
const output = process.env.CAREER_CHECK_OUTPUT;
const hubRoute = '/assessment?tab=四维与差距#assessment-analysis';
const simulationRoute = '/assessment/simulation';
const careerIds = careers.map(({id}) => id);
const texts = {
  zh: {picker: '职业选择', entry: '模拟评估', start: '开始评估', next: '下一题', previous: '上一题', submit: '提交评估', result: '评估结果', return: '查看更新后的拼图'},
  en: {picker: 'Career selection', start: 'Start assessment'},
};

for (const careerId of careerIds) {
  const expected = capabilitySkills(careerId).map(({id}) => id);
  const zh = careerSimulationQuestions(careerId, 'zh');
  const en = careerSimulationQuestions(careerId, 'en');
  for (const questions of [zh, en]) {
    assert.deepEqual(questions.map(({skillId}) => skillId), expected, careerId);
    for (const {prompt, options, correctIndex, explanation} of questions) {
      assert.equal(new Set(options).size, 4, prompt);
      assert.ok(prompt && explanation && options.every(Boolean), prompt);
      assert.ok(Number.isInteger(correctIndex) && correctIndex >= 0 && correctIndex < options.length, prompt);
    }
  }
  assert.deepEqual(zh.map(({correctIndex}) => correctIndex), en.map(({correctIndex}) => correctIndex));
  assert.equal(scoreCareerSimulation(zh, {}), null);
  const answers = Object.fromEntries(zh.map(({skillId, correctIndex}) => [skillId, correctIndex]));
  assert.equal(scoreCareerSimulation(zh, answers).correctCount, expected.length);
}

if (output) await mkdir(output, {recursive: true});
const browser = await chromium.launch({channel: process.env.CAREER_BROWSER_CHANNEL || 'msedge', headless: true});
const runtimeErrors = [];

async function newCase(width, language = 'zh') {
  const context = await browser.newContext({viewport: {width, height: width < 700 ? 844 : 1000}, reducedMotion: 'reduce'});
  const page = await context.newPage();
  page.on('pageerror', error => runtimeErrors.push(error.message));
  page.setDefaultTimeout(8000);
  const state = scenarioState('PT05');
  state.analysis = makeAnalysis(state);
  state.preferences.capabilityMastery = {SQL: true};
  await page.goto(origin + '/plan');
  await page.evaluate(({key, state, language}) => {
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('career-prototype-language', language);
    localStorage.setItem('career-prototype-operation-guide-v1', JSON.stringify({enabled: false, neverPrompt: true}));
  }, {key: KEY, state, language});
  return {context, page};
}

async function capture(page, locator, name) {
  if (!output) return;
  await page.evaluate(() => document.fonts.ready);
  const viewport = page.viewportSize();
  const bounds = await locator.boundingBox();
  await page.setViewportSize({...viewport, height: Math.max(viewport.height, Math.ceil(bounds.height) + 320)});
  try {
    await locator.screenshot({
      path: join(output, `${name}.png`),
      animations: 'disabled',
      style: '.flow-progress, .skip, .toast, .app-header { visibility: hidden !important; }',
    });
  } finally {
    await page.setViewportSize(viewport);
  }
}

const readState = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
const action = (scope, name) => scope.getByRole('link', {name, exact: true}).or(scope.getByRole('button', {name, exact: true}));
const checkWidth = page => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width + 1);
const piece = (hub, skillId) => hub.locator(`[data-capability-id=${JSON.stringify(skillId)}]`);

async function checkFlow(width) {
  const {context, page} = await newCase(width);
  const copy = texts.zh;
  const hub = page.locator('#assessment-analysis');
  const simulation = page.locator('.career-simulation');
  const materialSnapshot = hub.locator('.hub-material-snapshot');
  const snapshotToggle = materialSnapshot.locator(':scope > summary');
  const closeSnapshot = async () => {
    if (await materialSnapshot.getAttribute('open') !== null) await snapshotToggle.click();
  };
  const careerId = 'frontend';
  const questions = careerSimulationQuestions(careerId, 'zh');
  try {
    await page.goto(origin + hubRoute);
    const picker = hub.getByRole('combobox', {name: copy.picker, exact: true});
    await expect(picker).toHaveValue('data');
    assert.deepEqual(await picker.locator('option').evaluateAll(options => options.map(({value}) => value)), careerIds);
    await expect(hub.getByRole('heading', {name: '能力拼图', exact: true})).toHaveCount(0);
    const selectorBounds = await picker.boundingBox();
    const puzzleBounds = await hub.locator('.capability-board').boundingBox();
    assert.ok(selectorBounds.y + selectorBounds.height <= puzzleBounds.y + 1, 'Career selector is above the puzzle');
    await expect(hub.locator('[data-capability-id]')).toHaveCount(capabilitySkills('data').length);
    await checkWidth(page);
    await closeSnapshot();
    await capture(page, hub, `overview-${width}`);
    const before = await readState(page);

    await action(hub, copy.entry).click();
    assert.equal(new URL(page.url()).pathname, simulationRoute);
    await expect(simulation).toHaveAttribute('data-phase', 'setup');
    const simulationPicker = simulation.getByRole('combobox', {name: copy.picker, exact: true});
    await expect(simulationPicker).toHaveValue('data');
    assert.deepEqual(await simulationPicker.locator('option').evaluateAll(options => options.map(({value}) => value)), careerIds);
    await simulationPicker.selectOption(careerId);
    await checkWidth(page);
    await capture(page, simulation, `setup-${width}`);

    await action(simulation, copy.start).click();
    await expect(simulation).toHaveAttribute('data-phase', 'quiz');
    const radios = simulation.getByRole('radio');
    const next = action(simulation, copy.next);
    await expect(next).toBeDisabled();
    await expect(radios).toHaveCount(4);
    await checkWidth(page);
    await capture(page, simulation, `question-${width}`);

    const firstAnswer = (questions[0].correctIndex + 1) % questions[0].options.length;
    await radios.nth(firstAnswer).check();
    await next.click();
    await action(simulation, copy.previous).click();
    await expect(radios.nth(firstAnswer)).toBeChecked();
    await next.click();
    const inProgress = await readState(page);
    assert.deepEqual(inProgress.preferences.capabilityMastery, before.preferences.capabilityMastery);
    assert.equal(inProgress.assessmentCareer, before.assessmentCareer);

    for (const [index, question] of questions.slice(1).entries()) {
      const last = index === questions.length - 2;
      await expect(simulation.locator('.career-sim-question')).toHaveText(question.prompt);
      await radios.nth(question.correctIndex).check();
      const proceed = action(simulation, last ? copy.submit : copy.next);
      if (last && width === 1440) {
        await page.evaluate(key => {
          const setItem = Storage.prototype.setItem;
          Storage.prototype.setItem = function (name, value) {
            if (name === key) {
              Storage.prototype.setItem = setItem;
              throw new DOMException('Simulated write failure', 'QuotaExceededError');
            }
            return setItem.call(this, name, value);
          };
        }, KEY);
        await proceed.click();
        await expect(simulation.getByRole('alert')).toContainText('评估结果未能保存');
        await expect(simulation).toHaveAttribute('data-phase', 'quiz');
        await expect(radios.nth(question.correctIndex)).toBeChecked();
        assert.deepEqual((await readState(page)).preferences.capabilityMastery, before.preferences.capabilityMastery);
      }
      await proceed.click();
    }

    await expect(simulation).toHaveAttribute('data-phase', 'result');
    await expect(simulation.getByRole('heading', {name: copy.result, exact: true})).toBeVisible();
    const rows = simulation.locator('.career-sim-result-row');
    await expect(rows).toHaveCount(questions.length);
    await expect(simulation.locator('.career-sim-result-row[data-correct=true]')).toHaveCount(questions.length - 1);
    const incorrect = simulation.locator('.career-sim-result-row[data-correct=false]');
    await expect(incorrect).toHaveAttribute('data-skill-id', questions[0].skillId);
    await incorrect.locator('summary').click();
    await expect(incorrect.getByText(questions[0].explanation, {exact: true})).toBeVisible();
    await checkWidth(page);
    await capture(page, simulation, `result-${width}`);

    await action(simulation, copy.return).click();
    await expect(picker).toHaveValue(careerId);
    assert.equal(new URL(page.url()).pathname, '/assessment');
    assert.equal(new URL(page.url()).hash, '#assessment-analysis');
    const checkPieces = async () => {
      for (const [index, {skillId}] of questions.entries()) {
        await expect(piece(hub, skillId)).toHaveAttribute('data-mastered', String(index !== 0));
      }
      const after = await readState(page);
      assert.equal(after.preferences.capabilityMastery.SQL, true);
      assert.equal(after.assessmentCareer, careerId);
      for (const key of ['goal', 'claims', 'budget', 'tasks', 'analysis']) assert.deepEqual(after[key], before[key], key);
    };
    await checkPieces();
    await closeSnapshot();
    await capture(page, hub, `updated-${width}`);
    await page.reload();
    await checkPieces();

    if (width === 1440) {
      await expect(hub.locator('.hub-snapshot-state')).toContainText('另一个职业方向');
      const updateSnapshot = hub.getByRole('button', {name: '显式更新模拟分析', exact: true});
      if (await materialSnapshot.getAttribute('open') === null) await snapshotToggle.click();
      await updateSnapshot.click();
      await expect.poll(async () => (await readState(page)).analysis?.occupation).toBe(careerId);
      assert.ok((await readState(page)).analysisHistory.some(({id}) => id === before.analysis.id));
    }
  } catch (error) {
    if (output) await page.screenshot({path: join(output, `failure-${width}.png`), animations: 'disabled'});
    throw error;
  } finally {
    await context.close();
  }
  console.log(`PASS career simulation and puzzle update at ${width}px`);
}

try {
  await checkFlow(1440);
  await checkFlow(390);

  const {context, page} = await newCase(320, 'en');
  try {
    await page.goto(origin + simulationRoute);
    const simulation = page.locator('.career-simulation');
    await expect(simulation).toHaveAttribute('data-phase', 'setup');
    await expect(simulation.getByRole('combobox', {name: texts.en.picker, exact: true})).toHaveValue('data');
    assert.doesNotMatch(await simulation.innerText(), /[\u4e00-\u9fff]/u);
    const before = await readState(page);
    await action(simulation, texts.en.start).click();
    await expect(simulation.getByRole('radio')).toHaveCount(4);
    const [first] = careerSimulationQuestions('data', 'en');
    await expect(simulation.getByText(first.prompt, {exact: true})).toBeVisible();
    assert.doesNotMatch(await simulation.innerText(), /[\u4e00-\u9fff]/u);
    await checkWidth(page);
    await simulation.getByRole('radio').first().check();
    await action(simulation, 'Back to skills assessment').click();
    await expect(page.locator('#assessment-analysis')).toBeVisible();
    const after = await readState(page);
    assert.deepEqual(after.preferences.capabilityMastery, before.preferences.capabilityMastery);
    assert.equal(after.assessmentCareer, before.assessmentCareer);
    console.log('PASS direct entry, English questions and 320px layout');
  } finally {
    await context.close();
  }
  assert.deepEqual(runtimeErrors, []);
} finally {
  await browser.close();
}
