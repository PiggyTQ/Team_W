import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
import {KEY, scenarioState} from '../src/model.js';
import {createAssessmentExample} from '../src/assessment-example-model.js';

const origin = process.env.CAREER_PREVIEW_ORIGIN || 'http://127.0.0.1:5291';
const output = process.env.CAREER_CHECK_OUTPUT;
const browser = await chromium.launch({channel: process.env.CAREER_BROWSER_CHANNEL || 'msedge', headless: true});
const results = [];
const pageErrors = [];
if (output) await mkdir(join(output, 'actual'), {recursive: true});

async function pageAt(path, {width = 1440, language = 'zh', reducedMotion = 'no-preference', fallback = false, withInterests = false} = {}) {
  const context = await browser.newContext({viewport: {width, height: 920}, reducedMotion, hasTouch: width < 500});
  const state = scenarioState('PT07');
  if (withInterests) state.preferences.interestAssessment = createAssessmentExample(language).preferences.interestAssessment;
  await context.addInitScript(({key, state, language, fallback}) => {
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('career-prototype-language', language);
    localStorage.setItem('career-prototype-operation-guide-v1', JSON.stringify({enabled: false, neverPrompt: true}));
    if (fallback) {
      const supports = CSS.supports.bind(CSS);
      CSS.supports = (...args) => args[0] === 'interpolate-size: allow-keywords' ? false : supports(...args);
    }
  }, {key: KEY, state, language, fallback});
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(origin + path);
  if (fallback) await page.addStyleTag({content: 'details::details-content { block-size: auto !important; transition: none !important; }'});
  return {context, page};
}

async function record(trigger, target) {
  return trigger.evaluate(async (button, selector) => {
    const read = () => Math.round(document.querySelector(selector)?.getBoundingClientRect().height || 0);
    const start = read(), frames = [];
    button.click();
    const endAt = performance.now() + 435;
    while (performance.now() < endAt) {
      await new Promise(requestAnimationFrame);
      frames.push(read());
    }
    return {start, end: read(), frames};
  }, target);
}

async function recordMeasured(trigger, target) {
  return trigger.evaluate(async (button, selector) => {
    const panel = document.querySelector(selector);
    const read = () => Math.round(panel.getBoundingClientRect().height);
    const start = read();
    button.click();
    const animation = panel.getAnimations().find(candidate => candidate.effect.getKeyframes().some(frame => frame.height));
    if (!animation) throw Error('No measured-height animation');
    animation.pause();
    const frames = [45, 90, 135, 180, 220].map(time => {
      animation.currentTime = time;
      return read();
    });
    const finished = animation.finished;
    animation.finish();
    await finished;
    return {start, end: read(), frames};
  }, target);
}

function assertTransition(trace, opening) {
  const {start, end, frames} = trace;
  assert.ok(opening ? end > start + 12 : end < start - 12, JSON.stringify(trace));
  const between = new Set(frames.filter(size => size > Math.min(start, end) + 4 && size < Math.max(start, end) - 4));
  assert.ok(between.size >= 3, JSON.stringify(trace));
  return {start, end, intermediateHeights: between.size};
}

async function noScale(page, trigger) {
  await trigger.hover();
  await page.mouse.down();
  assert.deepEqual(await trigger.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.scale, style.transform, el.getAnimations().some(animation => animation.id === 'button-motion')];
  }), ['none', 'none', false]);
  await page.mouse.up();
}

async function capture(page, name) {
  if (output) await page.screenshot({path: join(output, 'actual', name + '.png'), animations: 'disabled'});
}

try {
  const reportSelector = '#career-report-ability-background > details';
  const native = await pageAt('/reports');
  const summary = native.page.locator(reportSelector + ' > summary');
  await noScale(native.page, summary);
  await native.page.locator(reportSelector + '[open]').waitFor();
  await native.page.waitForFunction(selector => !document.querySelector(selector).getAnimations({subtree: true}).some(animation => animation.playState === 'running'), reportSelector);
  await capture(native.page, 'report-expanded-desktop-zh');
  const reportClose = assertTransition(await record(summary, reportSelector), false);
  const reportOpen = assertTransition(await record(summary, reportSelector), true);
  await summary.focus();
  await native.page.keyboard.press('Space');
  await native.page.locator(reportSelector + ':not([open])').waitFor();
  await native.page.keyboard.press('Enter');
  assert.equal(await summary.evaluate(el => el.parentElement.open && el === document.activeElement), true);
  results.push({case: 'native report, pointer and keyboard', reportOpen, reportClose});
  await native.context.close();

  const interestSelector = '#career-report-interests > details';
  const interests = await pageAt('/reports#interests', {withInterests: true});
  const interestSummary = interests.page.locator(interestSelector + ' > summary');
  await interestSummary.click();
  const interestPanel = interests.page.locator(interestSelector);
  const motion = await interestPanel.evaluate(async details => {
    const height = () => details.getBoundingClientRect().height;
    const animation = () => details.getAnimations().find(item => item.id === 'details-disclosure');
    const opening = animation();
    if (!opening) throw Error('The clicked work-style disclosure did not animate');
    opening.pause();
    opening.currentTime = 0;
    const closed = height();
    opening.currentTime = opening.effect.getTiming().duration / 3;
    const early = height();
    opening.currentTime = opening.effect.getTiming().duration - 1;
    const initialOpen = height();
    opening.currentTime = 140;
    const beforeRetarget = height();
    const lateBody = document.createElement('div');
    lateBody.style.height = '210px';
    details.append(lateBody);
    await Promise.resolve();
    const retargeted = animation();
    if (!retargeted || retargeted === opening) throw Error('Late content did not retarget the opening');
    retargeted.pause();
    retargeted.currentTime = 0;
    const afterRetarget = height();
    retargeted.finish();
    await retargeted.finished;
    const finalOpen = height();

    const summary = details.querySelector('summary');
    summary.click();
    const closing = animation();
    closing.pause();
    closing.currentTime = 135;
    const beforeReverse = height();
    summary.click();
    const reversing = animation();
    reversing.pause();
    reversing.currentTime = 0;
    const afterReverse = height();
    reversing.finish();
    await reversing.finished;
    lateBody.remove();
    return {closed, early, initialOpen, beforeRetarget, afterRetarget, finalOpen, beforeReverse, afterReverse};
  });
  const progress = (motion.early - motion.closed) / (motion.initialOpen - motion.closed);
  assert.ok(progress > .15 && progress < .55, JSON.stringify(motion));
  assert.ok(motion.finalOpen > motion.initialOpen + 180, JSON.stringify(motion));
  assert.ok(Math.abs(motion.beforeRetarget - motion.afterRetarget) <= 2, JSON.stringify(motion));
  assert.ok(Math.abs(motion.beforeReverse - motion.afterReverse) <= 2, JSON.stringify(motion));
  const interestsClose = assertTransition(await record(interestSummary, interestSelector), false);
  const interestsOpen = assertTransition(await record(interestSummary, interestSelector), true);
  await capture(interests.page, 'interest-expanded-desktop-zh');
  results.push({case: 'work-style pointer click, paced tall body, late content and reversal', motion, interestsOpen, interestsClose});
  await interests.context.close();

  const mobileInterests = await pageAt('/reports#interests', {withInterests: true, width: 390, language: 'en'});
  const mobileSummary = mobileInterests.page.locator(interestSelector + ' > summary');
  await mobileSummary.tap();
  await mobileInterests.page.locator(interestSelector + '[data-disclosure-moving]').waitFor();
  await mobileInterests.page.locator(interestSelector + ':not([data-disclosure-moving])[open]').waitFor();
  await mobileSummary.tap();
  await mobileInterests.page.locator(interestSelector + '[data-disclosure-moving]').waitFor();
  await mobileInterests.page.locator(interestSelector + ':not([open])').waitFor();
  assert.deepEqual(await mobileInterests.page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]), [390, 390]);
  results.push({case: 'English 390 px work-style disclosure by touch'});
  await mobileInterests.context.close();

  const settings = await pageAt('/settings', {width: 390, language: 'en'});
  const preferenceSelector = '#settings-preferences-editor';
  const edit = settings.page.locator('button[aria-controls="settings-preferences-editor"]');
  await noScale(settings.page, edit);
  await settings.page.locator(preferenceSelector + ':not([data-disclosure-moving]):not([hidden])').waitFor();
  await capture(settings.page, 'settings-expanded-mobile-en');
  const customClose = assertTransition(await record(edit, preferenceSelector), false);
  const customOpen = assertTransition(await record(edit, preferenceSelector), true);
  const reversal = await edit.evaluate(async el => {
    const panel = document.getElementById(el.getAttribute('aria-controls'));
    async function waitForAnimation(previous) {
      for (let frame = 0; frame < 40; frame++) {
        const animation = panel.getAnimations()[0];
        if (animation && animation !== previous) return animation;
        await new Promise(requestAnimationFrame);
      }
      throw Error('Settings editor animation did not start');
    }
    el.click();
    const closing = await waitForAnimation();
    closing.pause();
    closing.currentTime = 115;
    const before = panel.offsetHeight;
    el.click();
    const opening = await waitForAnimation(closing);
    opening.pause();
    opening.currentTime = 0;
    const after = panel.offsetHeight;
    opening.play();
    return {before, after};
  });
  assert.ok(Math.abs(reversal.before - reversal.after) <= 2, JSON.stringify(reversal));
  const bounds = await settings.page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  assert.ok(bounds[1] <= bounds[0]);
  results.push({case: 'custom settings, both directions and interrupted reversal', customOpen, customClose, reversal, bounds});
  await settings.context.close();

  const faq = await pageAt('/', {width: 390, language: 'en'});
  const expandAll = faq.page.locator('.start-list-toolbar > button');
  const faqSelector = '.usage-single-list > details';
  const faqOpen = assertTransition(await recordMeasured(expandAll, faqSelector), true);
  await faq.page.waitForFunction(selector => !document.querySelector(selector + '[data-disclosure-moving]'), faqSelector);
  assert.equal(await faq.page.locator(faqSelector + '[open]').count(), 3);
  const faqClose = assertTransition(await recordMeasured(expandAll, faqSelector), false);
  await faq.page.waitForFunction(selector => !document.querySelector(selector + '[open]'), faqSelector);
  await faq.page.emulateMedia({reducedMotion: 'reduce'});
  await expandAll.focus();
  await faq.page.keyboard.press('Enter');
  assert.equal(await faq.page.locator(faqSelector + '[open]').count(), 3);
  assert.equal(await faq.page.locator(faqSelector).first().evaluate(el => el.getAnimations({subtree: true}).length), 0);
  results.push({case: 'native bulk FAQ and reduced motion', faqOpen, faqClose});
  await faq.context.close();

  const legacy = await pageAt('/reports', {fallback: true});
  const legacySummary = legacy.page.locator(reportSelector + ' > summary');
  const fallbackOpen = assertTransition(await recordMeasured(legacySummary, reportSelector), true);
  const fallbackClose = assertTransition(await recordMeasured(legacySummary, reportSelector), false);
  assert.equal(await legacySummary.evaluate(el => el.parentElement.open), false);
  results.push({case: 'simulated browser without intrinsic CSS size transitions', fallbackOpen, fallbackClose});
  await legacy.context.close();

  const legacyFaq = await pageAt('/', {fallback: true, width: 390, language: 'en'});
  const legacyExpandAll = legacyFaq.page.locator('.start-list-toolbar > button');
  const fallbackFaqOpen = assertTransition(await recordMeasured(legacyExpandAll, faqSelector), true);
  const fallbackFaqClose = assertTransition(await recordMeasured(legacyExpandAll, faqSelector), false);
  await legacyFaq.page.waitForFunction(selector => !document.querySelector(selector + '[open]'), faqSelector);
  await legacyExpandAll.evaluate(el => { el.click(); el.click(); el.click(); });
  await legacyFaq.page.waitForFunction(selector => {
    const rows = [...document.querySelectorAll(selector)];
    return rows.length === 3 && rows.every(row => row.open && !row.hasAttribute('data-disclosure-moving'));
  }, faqSelector);
  results.push({case: 'legacy fallback for rapid bulk FAQ activation', fallbackFaqOpen, fallbackFaqClose});
  await legacyFaq.context.close();

  assert.deepEqual(pageErrors, []);
  console.log('PASS site disclosure motion (native, custom, bulk, reduced motion and fallback).');
} finally {
  if (output) await writeFile(join(output, 'browser-results.json'), JSON.stringify({results, pageErrors}, null, 2) + '\n');
  await browser.close();
}
