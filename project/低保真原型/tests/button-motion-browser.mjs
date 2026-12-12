import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {KEY, scenarioState} from '../src/model.js';

const origin = process.env.CAREER_PREVIEW_ORIGIN || 'http://127.0.0.1:5191';
const browser = await chromium.launch({channel: process.env.CAREER_BROWSER_CHANNEL || 'chrome'});

async function open(path, options) {
  const page = await browser.newPage(options);
  await page.addInitScript(({key, state}) => {
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('career-prototype-language', 'zh');
    localStorage.setItem('career-prototype-operation-guide-v1', JSON.stringify({enabled: false, neverPrompt: true}));
  }, {key: KEY, state: scenarioState('PT05')});
  await page.goto(origin + path);
  if (path === '/auth') await page.waitForFunction(() => document.activeElement?.id === 'auth-heading');
  return page;
}

function lastScale(control) {
  return control.evaluate(el => el.getAnimations().find(animation => animation.id === 'button-motion')?.effect.getKeyframes().at(-1).scale);
}

try {
  const desktop = await open('/app', {viewport: {width: 1440, height: 900}});
  const alerts = desktop.locator('.workspace-alert-button');
  await alerts.hover();
  assert.equal(await lastScale(alerts), '1.012');
  await desktop.mouse.down();
  assert.equal(await lastScale(alerts), '0.97');
  await desktop.mouse.up();
  const dialog = desktop.locator('dialog[open]');
  await dialog.waitFor();
  await desktop.keyboard.press('Escape');
  await dialog.waitFor({state: 'hidden'});

  const plan = desktop.locator('#workspace-sidebar a[href="/plan"]');
  await plan.hover();
  assert.equal(await lastScale(plan), '1.012');
  await desktop.mouse.move(0, 0);
  assert.equal(await lastScale(plan), '1');
  await desktop.waitForFunction(() => getComputedStyle(document.querySelector('#workspace-sidebar a[href="/plan"]')).scale === 'none');
  await plan.click();
  await desktop.waitForURL('**/plan');
  await desktop.close();

  const report = await open('/reports', {viewport: {width: 1440, height: 900}});
  const summary = report.locator('#career-report-ability-background > details > summary');
  await summary.hover();
  assert.equal(await lastScale(summary), undefined);
  await report.mouse.down();
  assert.equal(await lastScale(summary), undefined);
  assert.equal(await summary.evaluate(el => getComputedStyle(el).transform), 'none');
  await report.mouse.up();
  await report.locator('#career-report-ability-background > details[open]').waitFor();
  await report.close();

  const settings = await open('/settings', {viewport: {width: 390, height: 844}});
  const editPreferences = settings.locator('button[aria-controls="settings-preferences-editor"]');
  await editPreferences.hover();
  assert.equal(await lastScale(editPreferences), undefined);
  await settings.mouse.down();
  assert.equal(await lastScale(editPreferences), undefined);
  assert.equal(await editPreferences.evaluate(el => getComputedStyle(el).transform), 'none');
  await settings.mouse.up();
  await settings.locator('#settings-preferences-editor:not([hidden])').waitFor();
  await settings.close();

  const login = await open('/auth', {viewport: {width: 1100, height: 800}});
  const eye = login.locator('.auth-eye-toggle');
  await eye.focus();
  await login.keyboard.down('Space');
  assert.equal(await lastScale(eye), '0.97');
  assert.equal(await eye.evaluate(el => el.matches(':focus-visible')), true);
  await login.keyboard.up('Space');
  assert.equal(await login.locator('input[name="password"]').getAttribute('type'), 'text');
  const submit = login.locator('.auth-submit');
  await submit.evaluate(el => el.addEventListener('click', () => {el.dataset.testClick = 'yes';}, {once: true}));
  const box = await submit.boundingBox();
  await login.mouse.move(box.x + 1.5, box.y + box.height / 2);
  await login.mouse.down();
  assert.equal(await lastScale(submit), '1.024');
  await submit.evaluate(el => el.getAnimations().find(animation => animation.id === 'button-motion').finished);
  await login.mouse.up();
  assert.equal(await submit.getAttribute('data-test-click'), 'yes');
  await login.close();

  const mobile = await open('/auth', {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
  const mobileEye = mobile.locator('.auth-eye-toggle');
  await mobileEye.evaluate(el => {
    el.addEventListener('pointerdown', () => {
      const animation = el.getAnimations().find(item => item.id === 'button-motion');
      el.dataset.testPressScale = animation?.effect.getKeyframes().at(-1).scale;
    }, {once: true});
  });
  await mobileEye.tap();
  assert.equal(await mobileEye.getAttribute('data-test-press-scale'), '0.97');
  assert.equal(await mobile.locator('input[name="password"]').getAttribute('type'), 'text');
  await mobile.waitForFunction(() => getComputedStyle(document.querySelector('.auth-eye-toggle')).scale === 'none');
  await mobile.close();

  const reduced = await open('/app', {reducedMotion: 'reduce'});
  const reducedAlerts = reduced.locator('.workspace-alert-button');
  await reducedAlerts.hover();
  assert.equal(await lastScale(reducedAlerts), undefined);
  await reduced.mouse.down();
  assert.equal(await lastScale(reducedAlerts), undefined);
  await reduced.mouse.up();
  await reduced.locator('dialog[open]').waitFor();
  await reduced.close();

  const assistant = await open('/assistant', {viewport: {width: 1440, height: 900}});
  const send = assistant.locator('.chat-send');
  assert.equal(await send.isDisabled(), true);
  await send.hover();
  assert.equal(await lastScale(send), undefined);
  await assistant.close();

  console.log('Button motion passed for mouse, keyboard, touch, reduced motion, disabled controls, and both disclosure triggers.');
} finally {
  await browser.close();
}
