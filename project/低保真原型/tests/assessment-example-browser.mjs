import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium, expect} from '@playwright/test';
import {createAssessmentExample} from '../src/assessment-example-model.js';
import {assessmentRecommendations} from '../src/assessment-recommendations.js';
import {KEY, scenarioState} from '../src/model.js';

const origin = process.env.CAREER_PREVIEW_ORIGIN || 'http://127.0.0.1:5184';
const output = process.env.CAREER_CHECK_OUTPUT;
const personalRoute = '/assessment?tab=综合评估#assessment-recommendations';
const exampleRoute = '/assessment/example';
const marker = '私有经历隔离验证';
const sourceIds = ['assessment-review', 'assessment-profile', 'assessment-analysis'];
const labels = {
  zh: {title: '综合评估示例', back: '返回我的综合评估'},
  en: {title: 'Integrated assessment example', back: 'Back to my integrated assessment'},
};

if (output) await mkdir(output, {recursive: true});
const browser = await chromium.launch({channel: process.env.CAREER_BROWSER_CHANNEL || 'msedge', headless: true});
const pageErrors = [];

const savedRecord = page => page.evaluate(key => localStorage.getItem(key), KEY);
const pageFits = (page, width) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);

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

async function checkExample(width, language) {
  const context = await browser.newContext({viewport: {width, height: width < 700 ? 844 : 1000}, reducedMotion: 'reduce'});
  const page = await context.newPage();
  page.on('pageerror', error => pageErrors.push(error.message));
  const personal = scenarioState('PT05');
  personal.claims[0].title = marker;
  personal.assessmentCareer = 'delivery';
  personal.preferences.capabilityMastery = {Linux: true, SQL: false};
  const fixture = createAssessmentExample(language);
  const expected = assessmentRecommendations(fixture);
  assert.equal(expected.status, 'ready');
  assert.deepEqual(expected.careers.map(({id}) => id), ['data', 'engineering', 'ai']);

  try {
    await page.goto(origin + '/plan');
    await page.evaluate(({key, personal, language}) => {
      localStorage.setItem(key, JSON.stringify(personal));
      localStorage.setItem('career-prototype-language', language);
      localStorage.setItem('career-prototype-operation-guide-v1', JSON.stringify({enabled: false, neverPrompt: true}));
    }, {key: KEY, personal, language});
    await page.goto(origin + personalRoute);
    const personalResults = page.locator('#assessment-recommendations');
    await expect(personalResults.locator('.hub-recommendation-empty')).toBeVisible();
    const rawBefore = await savedRecord(page);
    assert.equal(JSON.parse(rawBefore).claims[0].title, marker);

    if (language === 'zh') {
      await personalResults.getByRole('link', {name: '查看固定示例', exact: true}).click();
    } else {
      await page.goto(origin + exampleRoute);
    }
    await page.waitForURL(`**${exampleRoute}`);

    const example = page.locator('.assessment-example');
    const results = example.locator('#assessment-recommendations');
    const cards = results.locator('.hub-recommendation-card');
    const checkResults = async () => {
      await expect(example.getByRole('heading', {name: labels[language].title, exact: true})).toBeVisible();
      await expect(results.locator('.hub-recommendation-input--complete')).toHaveCount(3);
      await expect(results.locator('.hub-recommendation-empty')).toHaveCount(0);
      await expect(cards).toHaveCount(expected.careers.length);
      const ids = await cards.locator('h4').evaluateAll(headings => headings.map(({id}) => id.replace('assessment-recommendation-', '')));
      assert.deepEqual(ids, expected.careers.map(({id}) => id));
      for (const [index, career] of expected.careers.entries()) {
        await expect(cards.nth(index).locator('a')).toHaveAttribute('href', career.to);
      }
      await expect(example.getByText(marker, {exact: true})).toHaveCount(0);
      assert.equal(await savedRecord(page), rawBefore);
    };

    await checkResults();
    await pageFits(page, width);
    await capture(page, results, `recommendations-${language}-${width}`);
    if (width === 1440) await capture(page, example, `example-${language}-${width}`);

    for (const [index, id] of sourceIds.entries()) {
      const input = results.locator('.hub-recommendation-input').nth(index);
      const section = example.locator(`#${id}`);
      await expect(input).toHaveAttribute('href', `#${id}`);
      await input.click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(section).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe(id);
      await expect(section.locator('input, select, textarea, [contenteditable=true]')).toHaveCount(0);
    }
    for (const claim of fixture.claims) {
      await expect(example.locator('#assessment-review')).toContainText(claim.title);
    }
    await expect(example.locator('#assessment-profile')).toContainText(fixture.preferences.interestAssessment.code);
    const ability = example.locator('#assessment-analysis');
    await expect(ability.locator('.capability-record')).toHaveCount(0);
    for (const [skillId, mastered] of Object.entries(fixture.preferences.capabilityMastery)) {
      await expect(ability.locator(`[data-capability-id=${JSON.stringify(skillId)}]`)).toHaveAttribute('data-mastered', String(mastered));
    }
    await page.reload();
    await checkResults();

    await example.getByRole('link', {name: labels[language].back, exact: true}).click();
    await expect(personalResults.locator('.hub-recommendation-empty')).toBeVisible();
    const back = new URL(page.url());
    assert.equal(back.pathname, '/assessment');
    assert.equal(back.searchParams.get('tab'), '综合评估');
    assert.equal(back.hash, '#assessment-recommendations');
    assert.equal(await savedRecord(page), rawBefore);
    console.log(`PASS fixed assessment example, three sources and isolated return at ${width}px (${language})`);
  } catch (error) {
    if (output) await page.screenshot({path: join(output, `failure-${language}-${width}.png`), animations: 'disabled'});
    throw error;
  } finally {
    await context.close();
  }
}

async function checkInterestDisclosure() {
  const page = await browser.newPage({viewport: {width: 1440, height: 1000}, reducedMotion: 'no-preference'});
  page.on('pageerror', error => pageErrors.push(error.message));
  const state = scenarioState('PT05');
  state.preferences.interestAssessment = createAssessmentExample().preferences.interestAssessment;
  await page.addInitScript(({key, state}) => {
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('career-prototype-language', 'zh');
    localStorage.setItem('career-prototype-operation-guide-v1', JSON.stringify({enabled: false, neverPrompt: true}));
  }, {key: KEY, state});

  try {
    await page.goto(origin + '/assessment?tab=成果档案#assessment-profile');
    const details = page.locator('.interest-summary-details');
    const trigger = details.locator('summary');
    const hasButtonMotion = () => trigger.evaluate(el => el.getAnimations().some(animation => animation.id === 'button-motion'));
    await trigger.hover();
    assert.equal(await trigger.evaluate(el => getComputedStyle(el).scale), 'none');
    assert.equal(await hasButtonMotion(), false);

    const toggleHeights = () => details.evaluate(async el => {
      const samples = [el.offsetHeight];
      el.querySelector('summary').click();
      const start = performance.now();
      do {
        await new Promise(resolve => requestAnimationFrame(resolve));
        samples.push(el.offsetHeight);
      } while (performance.now() - start < 400);
      return samples;
    });
    const opening = await toggleHeights();
    const collapsed = opening[0], expanded = opening.at(-1);
    assert.ok(expanded > collapsed && opening.some(height => height > collapsed && height < expanded));
    await expect(details).toHaveJSProperty('open', true);

    const closing = await toggleHeights();
    assert.equal(closing.at(-1), collapsed);
    assert.ok(closing.some(height => height > collapsed && height < expanded));
    await expect(details).toHaveJSProperty('open', false);

    await trigger.hover();
    await page.mouse.down();
    assert.equal(await hasButtonMotion(), false);
    await page.mouse.up();
    assert.equal(await hasButtonMotion(), false);
    await expect(details).toHaveJSProperty('open', true);

    await page.emulateMedia({reducedMotion: 'reduce'});
    await trigger.press('Space');
    assert.equal(await details.evaluate(el => el.offsetHeight), collapsed);
    await trigger.press('Enter');
    assert.equal(await details.evaluate(el => el.offsetHeight), expanded);
    console.log('PASS work-style disclosure without hover or press scaling, expand, collapse, keyboard and reduced motion');
  } finally {
    await page.close();
  }
}

try {
  await checkExample(1440, 'zh');
  await checkExample(390, 'en');
  await checkInterestDisclosure();
  assert.deepEqual(pageErrors, []);
} finally {
  await browser.close();
}
