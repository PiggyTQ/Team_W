import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium, expect} from '@playwright/test';
import {KEY, careers, makeAnalysis, scenarioState} from '../src/model.js';
import {capabilitySkills} from '../src/capability-puzzle-model.js';
import {careerSimulationQuestions} from '../src/career-simulation-model.js';

const origin = process.env.CAREER_PREVIEW_ORIGIN || 'http://127.0.0.1:5184';
const output = process.env.CAREER_CHECK_OUTPUT;
const hubRoute = '/assessment?tab=四维与差距#assessment-analysis';
const simulationRoute = '/assessment/simulation';
const careerIds = careers.map(({id}) => id);
const texts = {
  zh: {picker: '职业选择', title: '能力评估', entry: '开始能力测评', start: '开始评估', check: '确认答案', next: '下一题', previous: '上一题', submit: '提交并查看报告', result: '能力报告', return: '查看更新后的拼图'},
  en: {picker: 'Career selection', title: 'Ability assessment', entry: 'Start ability assessment', start: 'Start assessment', check: 'Check answer', next: 'Next question'},
};

if (output) await mkdir(output, {recursive: true});
const browser = await chromium.launch({channel: process.env.CAREER_BROWSER_CHANNEL || 'msedge', headless: true});
const runtimeErrors = [];

async function newCase(width, language = 'zh') {
  const context = await browser.newContext({viewport: {width, height: width < 700 ? 844 : 1000}, reducedMotion: width === 320 ? 'reduce' : 'no-preference'});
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

function referenceAnswer({type, solution}) {
  return type === 'code' ? solution[0] : solution;
}

async function fillAnswer(simulation, question, value = referenceAnswer(question)) {
  if (question.type === 'single') {
    await simulation.getByRole('radio').nth(value).check();
  } else if (question.type === 'multiple') {
    const options = simulation.getByRole('checkbox');
    for (const index of question.options.keys()) await options.nth(index).setChecked(value.includes(index));
  } else {
    await simulation.getByRole('textbox').fill(String(value));
  }
}

async function confirmAnswer(simulation, copy, correct, score, reduced = false) {
  const live = simulation.locator('.career-sim-live-score');
  const number = live.locator('.career-sim-points');
  await action(simulation, copy.check).click();
  await expect(live).toHaveAttribute('data-feedback', correct ? 'correct' : 'incorrect');
  await expect(live).toHaveAttribute('data-score', String(score));
  await expect(live).toBeInViewport({ratio: 0.8});
  await expect(number).toHaveCSS('animation-name', reduced ? 'none' : correct ? 'career-sim-score-gain' : 'career-sim-score-miss');
  await expect(number).toHaveCSS('color', correct ? 'rgb(34, 99, 67)' : 'rgb(154, 55, 52)');
  await expect(number).toHaveText(String(score));
}

async function checkFlow(width, careerId) {
  const {context, page} = await newCase(width);
  const copy = texts.zh;
  const hub = page.locator('#assessment-analysis');
  const simulation = page.locator('.career-simulation');
  const removedModules = hub.locator('.capability-puzzle-note, .capability-support-row, .hub-material-snapshot, .hub-snapshot-state');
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
    await expect(removedModules).toHaveCount(0);
    await capture(page, hub, `overview-${width}`);
    const before = await readState(page);

    await hub.getByRole('link', {name: copy.entry, exact: true}).click();
    await page.waitForURL(url => url.pathname === simulationRoute);
    await expect(simulation).toHaveAttribute('data-phase', 'setup');
    await expect(simulation.getByRole('heading', {name: copy.title, exact: true})).toBeVisible();
    await expect(page).toHaveTitle(copy.title + ' · chee');
    const simulationPicker = simulation.getByRole('combobox', {name: copy.picker, exact: true});
    await expect(simulationPicker).toHaveValue('data');
    assert.deepEqual(await simulationPicker.locator('option').evaluateAll(options => options.map(({value}) => value)), careerIds);
    await simulationPicker.selectOption(careerId);
    await expect(simulation.getByText('9 道题 · 满分 90 分', {exact: true})).toBeVisible();
    await expect(simulation.locator('.career-sim-formats')).toHaveText('单选题 · 多选题 · 数值填空 · 代码题');
    await checkWidth(page);
    await capture(page, simulation, `setup-${width}`);

    await action(simulation, copy.start).click();
    await expect(simulation).toHaveAttribute('data-phase', 'quiz');
    const live = simulation.locator('.career-sim-live-score');
    const next = action(simulation, copy.next);
    await expect(action(simulation, copy.check)).toBeDisabled();
    await expect(live).toHaveAttribute('data-score', '0');
    assert.ok((await live.boundingBox()).y < (await simulation.locator('.career-sim-question').boundingBox()).y);
    await checkWidth(page);
    if (width === 1440) await capture(page, simulation, 'question-1440');

    await live.locator('.career-sim-live-value').evaluate(element => {
      window.scoreSamples = [];
      new MutationObserver(() => window.scoreSamples.push(Number(element.querySelector('.career-sim-points').textContent)))
        .observe(element, {childList: true, characterData: true, subtree: true});
    });
    const first = questions[0];
    await fillAnswer(simulation, first);
    await confirmAnswer(simulation, copy, true, 10);
    assert.ok((await page.evaluate(() => window.scoreSamples)).some(value => value > 0 && value < 10));
    await capture(page, simulation, 'score-correct-' + width);
    await next.click();
    await action(simulation, copy.previous).click();
    if (first.type === 'code') await expect(simulation.getByRole('textbox')).toHaveValue(referenceAnswer(first));
    else await expect(simulation.getByRole('radio').nth(first.solution)).toBeChecked();
    await fillAnswer(simulation, first, first.type === 'code' ? 'name' : (first.solution + 1) % first.options.length);
    await expect(live).toHaveAttribute('data-score', '10');
    await confirmAnswer(simulation, copy, false, 0);
    await capture(page, simulation, 'score-incorrect-' + width);
    await next.click();
    const inProgress = await readState(page);
    assert.deepEqual(inProgress.preferences.capabilityMastery, before.preferences.capabilityMastery);
    assert.equal(inProgress.assessmentCareer, before.assessmentCareer);

    for (const [index, question] of questions.slice(1).entries()) {
      const last = index === questions.length - 2;
      await expect(simulation.locator('.career-sim-question')).toHaveText(question.prompt);
      if (question.type === 'sql') {
        await capture(page, simulation, 'question-' + width);
        await fillAnswer(simulation, question, "SELECT 'A', 2;");
        await confirmAnswer(simulation, copy, false, index * 10);
      }
      await fillAnswer(simulation, question);
      await confirmAnswer(simulation, copy, true, (index + 1) * 10);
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
        await expect(live).toHaveAttribute('data-score', '80');
        await expect(simulation.getByRole('radio').nth(question.solution)).toBeChecked();
        assert.deepEqual((await readState(page)).preferences.capabilityMastery, before.preferences.capabilityMastery);
      }
      await proceed.click();
    }

    await expect(simulation).toHaveAttribute('data-phase', 'result');
    await expect(simulation.getByRole('heading', {name: copy.result, exact: true})).toBeVisible();
    await expect(simulation.locator('.career-sim-score-number')).toHaveText('80');
    await expect(simulation.getByText('答对 8 / 9 题', {exact: true})).toBeVisible();
    await expect(simulation.locator('.career-sim-groups progress')).toHaveCount(3);
    await expect(simulation.locator('.career-sim-priority')).toContainText(first.skillId);
    const rows = simulation.locator('.career-sim-result-row');
    await expect(rows).toHaveCount(questions.length);
    await expect(simulation.locator('.career-sim-result-row[data-correct=true]')).toHaveCount(questions.length - 1);
    const incorrect = simulation.locator('.career-sim-result-row[data-correct=false]');
    await expect(incorrect).toHaveAttribute('data-skill-id', questions[0].skillId);
    await incorrect.locator('summary').click();
    await expect(incorrect.getByText(questions[0].explanation, {exact: true})).toBeVisible();
    const codeRow = simulation.locator('.career-sim-result-row').nth(questions.findIndex(question => ['code', 'sql'].includes(question.type)));
    if (first.type !== 'code') await codeRow.locator('summary').click();
    await expect(codeRow.locator('dd code')).toHaveCount(2);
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
      for (const key of ['goal', 'claims', 'budget', 'tasks', 'analysis', 'analysisHistory']) assert.deepEqual(after[key], before[key], key);
    };
    await checkPieces();
    await expect(removedModules).toHaveCount(0);
    await capture(page, hub, `updated-${width}`);
    await page.reload();
    await checkPieces();

  } catch (error) {
    if (output) await page.screenshot({path: join(output, `failure-${width}.png`), animations: 'disabled'});
    throw error;
  } finally {
    await context.close();
  }
  console.log('PASS mixed ability assessment, score feedback, report and puzzle update at ' + width + 'px');
}

try {
  await checkFlow(1440, 'ai');
  await checkFlow(390, 'data');

  const {context, page} = await newCase(320, 'en');
  try {
    await page.goto(origin + simulationRoute);
    const simulation = page.locator('.career-simulation');
    await expect(simulation).toHaveAttribute('data-phase', 'setup');
    await expect(simulation.getByRole('heading', {name: texts.en.title, exact: true})).toBeVisible();
    await expect(page).toHaveTitle(texts.en.title + ' · chee');
    await expect(simulation.getByRole('combobox', {name: texts.en.picker, exact: true})).toHaveValue('data');
    assert.doesNotMatch(await simulation.innerText(), /[\u4e00-\u9fff]/u);
    const before = await readState(page);
    await action(simulation, texts.en.start).click();
    await expect(simulation.getByRole('radio')).toHaveCount(4);
    const [first] = careerSimulationQuestions('data', 'en');
    await expect(simulation.getByText(first.prompt, {exact: true})).toBeVisible();
    assert.doesNotMatch(await simulation.innerText(), /[\u4e00-\u9fff]/u);
    await checkWidth(page);
    await fillAnswer(simulation, first);
    await confirmAnswer(simulation, texts.en, true, 10, true);
    await action(simulation, texts.en.next).click();
    await expect(simulation.getByRole('textbox', {name: 'Write a SELECT query'})).toBeVisible();
    await checkWidth(page);
    await action(simulation, 'Back to ability assessment').click();
    const hub = page.locator('#assessment-analysis');
    await expect(hub).toBeVisible();
    await expect(hub.getByRole('link', {name: texts.en.entry, exact: true})).toBeVisible();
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
