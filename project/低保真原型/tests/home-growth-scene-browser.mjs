import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium, expect} from '@playwright/test';

// Run against the local app with npm run dev. Set CAREER_CHECK_OUTPUT to save screenshots.
const origin = process.env.CAREER_PREVIEW_ORIGIN || 'http://127.0.0.1:5184';
const output = process.env.CAREER_CHECK_OUTPUT;
const browser = await chromium.launch({channel: process.env.CAREER_BROWSER_CHANNEL || 'msedge'});
const sceneSelector = '.home-growth-scene';
const phases = ['exploration', 'experience', 'practice', 'report'];
const phaseTitles = {
  zh: ['职业方向探索', '经历整理', '实践项目', '阶段成长报告'],
  en: ['Career exploration', 'Experience review', 'Practice project', 'Progress report'],
};
const cycle = 24000;
const errors = [];

if (output) await mkdir(output, {recursive: true});

async function openHome({width, height, reducedMotion = 'no-preference'}) {
  const context = await browser.newContext({viewport: {width, height}, reducedMotion});
  const page = await context.newPage();
  const mediaRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (request.resourceType() === 'media') mediaRequests.push(new URL(request.url()).pathname);
  });
  await page.goto(origin);
  const scene = page.locator(sceneSelector);
  await expect(scene).toHaveCount(1);
  await expect(scene).toBeVisible();
  return {context, page, scene, mediaRequests};
}

async function inspectFrame(scene, time) {
  return scene.evaluate((stage, {time, phases}) => {
    for (const animation of stage.getAnimations({subtree: true})) {
      if (animation instanceof CSSAnimation) animation.currentTime = time;
    }
    const styles = element => getComputedStyle(element);
    const stageBox = stage.getBoundingClientRect();
    const frames = Object.fromEntries(phases.map(phase => {
      const card = stage.querySelector(`.home-growth-scene__card--${phase}`);
      const style = styles(card);
      const transform = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform);
      const cardBox = card.getBoundingClientRect();
      const inset = Math.min(cardBox.left - stageBox.left, cardBox.top - stageBox.top, stageBox.right - cardBox.right, stageBox.bottom - cardBox.bottom);
      return [phase, {opacity: Number(style.opacity), x: transform.m41, y: transform.m42, inset}];
    }));
    const checks = [...stage.querySelectorAll('.home-growth-scene__checkbox svg')].map(check => Number(styles(check).opacity));
    const progress = stage.querySelector('.home-growth-scene__progress i');
    const progressTransform = getComputedStyle(progress, '::after').transform;
    const tasks = [...stage.querySelectorAll('.home-growth-scene__tasks li')].map(task => Number(styles(task).opacity));
    return {frames, checks, tasks, progress: new DOMMatrixReadOnly(progressTransform === 'none' ? undefined : progressTransform).a};
  }, {time, phases});
}

async function verifyPhaseTitles(scene, language) {
  await expect(scene.locator('.home-growth-scene__card-heading strong')).toHaveText(phaseTitles[language]);
}

async function verifyPhaseFrames(page, scene, screenshot = false) {
  for (const [index, phase] of phases.entries()) {
    const frame = await inspectFrame(scene, index * 6000 + 2000);
    const active = frame.frames[phase];
    assert.ok(active.opacity > 0.9, `${phase} should be visible`);
    assert.ok(active.inset >= -1, `${phase} is clipped by ${-active.inset}px at ${page.viewportSize().width}px`);
    assert.ok(phases.filter(other => other !== phase).every(other => frame.frames[other].opacity < 0.05), `${phase} should be the sole established card`);
    if (screenshot) await takeScreenshot(page, `phase-${index + 1}-${phase}-desktop-zh`);
  }
}

async function verifyLayout(page, scene) {
  const cover = page.locator('.career-cover');
  await expect(cover.getByRole('heading', {level: 1})).toBeVisible();
  await expect(page.getByRole('heading', {level: 1})).toHaveCount(1);
  const desktop = page.viewportSize().width >= 1024;
  const copySelector = desktop ? '.career-cover__copy' : '.hero-import-copy';
  const actionSelector = desktop ? '.career-cover__actions' : '.hero-import-actions';
  const linksSelector = desktop ? '.career-cover__links' : '.hero-feature-strip';
  const layout = await scene.evaluate((stage, copySelector) => {
    const art = stage.getBoundingClientRect();
    const copy = stage.closest('.career-cover').querySelector(copySelector).getBoundingClientRect();
    const separation = Math.max(art.left - copy.right, art.top - copy.bottom);
    return {separation, overflow: document.documentElement.scrollWidth - innerWidth};
  }, copySelector);
  assert.ok(layout.overflow <= 1, `page has horizontal overflow: ${layout.overflow}px`);
  assert.ok(layout.separation >= -1, `copy overlaps artwork by ${-layout.separation}px`);
  const action = cover.locator(`${actionSelector} a`);
  await expect(action).toBeVisible();
  await expect(action).toHaveAttribute('href', desktop ? '#case-study' : '#how');
  await expect(cover.locator(linksSelector)).toBeVisible();
  assert.deepEqual(await cover.locator(`${linksSelector} a`).evaluateAll(links => links.map(link => {
    const {pathname, searchParams} = new URL(link.href);
    return [pathname, searchParams.get('tab')];
  })), [['/careers', desktop ? '比较' : null], ['/assessment', desktop ? '资料经历' : null], ['/learning', null], ['/reports', null]]);
}

async function takeScreenshot(page, name) {
  if (!output) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    const copy = [...document.querySelectorAll('.career-cover__copy, .hero-import-copy')];
    const animations = copy.flatMap(section => section.getAnimations({subtree: true}));
    await Promise.allSettled(animations.filter(animation => animation.playState === 'running' && Number.isFinite(animation.effect.getComputedTiming().endTime)).map(animation => animation.finished));
  });
  await page.screenshot({path: join(output, `${name}.png`)});
}

try {
  const {context, page, scene, mediaRequests} = await openHome({width: 1440, height: 900});
  try {
    await verifyLayout(page, scene);
    await verifyPhaseTitles(scene, 'zh');
    await expect(scene).toHaveAttribute('data-motion', 'playing');
    await expect.poll(() => scene.locator('img').first().evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
    const video = scene.locator('video');
    await expect.poll(() => video.evaluate(media => media.readyState >= 2 && media.videoWidth > 0 && !media.paused)).toBe(true);
    assert.ok(mediaRequests.some(path => /\/home-growth\/work\.(mp4|webm)$/.test(path)));
    assert.equal(await video.evaluate(media => media.muted && media.playsInline && media.loop), true);
    await video.evaluate(async media => {
      const seeked = new Promise(resolve => media.addEventListener('seeked', resolve, {once: true}));
      media.currentTime = media.duration - 0.18;
      await seeked;
    });
    await expect.poll(() => video.evaluate(media => media.currentTime < 1 && !media.paused && media.readyState >= 2)).toBe(true);

    const toggle = scene.getByRole('button');
    await toggle.focus();
    await expect(toggle).toBeFocused();
    await toggle.press('Space');
    await expect(scene).toHaveAttribute('data-motion', 'paused');
    await expect.poll(() => video.evaluate(media => media.paused)).toBe(true);
    await toggle.blur();
    await verifyPhaseFrames(page, scene, true);

    for (const [index, phase] of phases.entries()) {
      const next = phases[(index + 1) % phases.length];
      const previousFrame = await inspectFrame(scene, index * 6000 + 2000);
      const crossing = await inspectFrame(scene, index * 6000 + 5000);
      assert.ok(crossing.frames[next].opacity > 0.05, `${next} should emerge before ${phase} disappears`);
      assert.ok(crossing.frames[phase].opacity > 0.05 && crossing.frames[phase].opacity < previousFrame.frames[phase].opacity, `${phase} should be fading`);
      assert.ok(crossing.frames[phase].y < previousFrame.frames[phase].y, `${phase} should drift upwards`);
    }

    const first = await inspectFrame(scene, 1);
    const last = await inspectFrame(scene, cycle - 1);
    for (const phase of phases) {
      const a = first.frames[phase];
      const b = last.frames[phase];
      assert.ok(Math.abs(a.opacity - b.opacity) < 0.02, `${phase} opacity jumps at the seam`);
      if (a.opacity > 0.05) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1, `${phase} position jumps at the seam`);
    }
    const earlyChecks = await inspectFrame(scene, 5000);
    const lateChecks = await inspectFrame(scene, 8700);
    assert.ok(earlyChecks.checks.some((opacity, index) => lateChecks.checks[index] > opacity), 'experience check marks should change as the phase plays');
    const earlyProgress = await inspectFrame(scene, 11200);
    const lateProgress = await inspectFrame(scene, 14900);
    assert.ok(lateProgress.progress > earlyProgress.progress, 'practice progress should advance');
    assert.ok(earlyProgress.tasks.some((opacity, index) => lateProgress.tasks[index] > opacity), 'practice tasks should reveal progressively');

    await toggle.press('Space');
    await expect(scene).toHaveAttribute('data-motion', 'playing');
    await expect.poll(() => video.evaluate(media => !media.paused)).toBe(true);
    await page.evaluate(() => window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'}));
    await expect(scene).toHaveAttribute('data-motion', 'paused');
    await expect.poll(() => video.evaluate(media => media.paused)).toBe(true);
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await expect(scene).toHaveAttribute('data-motion', 'playing');
    await expect.poll(() => video.evaluate(media => !media.paused)).toBe(true);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {configurable: true, value: true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(scene).toHaveAttribute('data-motion', 'paused');
    await expect.poll(() => video.evaluate(media => media.paused)).toBe(true);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(scene).toHaveAttribute('data-motion', 'playing');

    await page.locator('.career-cover__actions a').press('Enter');
    await page.waitForURL(url => url.hash === '#case-study');
    await expect.poll(() => page.evaluate(() => document.getElementById('case-study').contains(document.activeElement))).toBe(true);
    const cta = page.locator('.career-cover__primary');
    await cta.press('Enter');
    await page.waitForURL(url => url.pathname === '/auth');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('intent')), '/assessment?tab=' + encodeURIComponent('综合评估'));
    console.log('PASS desktop media, four phases, overlapping exits, loop seam, progress, keyboard pause, offscreen and hidden-tab pause, authentication intent');
  } finally {
    await context.close();
  }

  const mobile = await openHome({width: 390, height: 844});
  try {
    const {page, scene} = mobile;
    await verifyLayout(page, scene);
    await expect(scene).toHaveAttribute('data-motion', 'playing');
    const toggle = scene.getByRole('button');
    await toggle.click();
    await expect(scene).toHaveAttribute('data-motion', 'paused');
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await verifyPhaseFrames(page, scene);
    await inspectFrame(scene, 2000);
    await takeScreenshot(page, 'first-screen-mobile-zh');
    const menu = page.locator('.public-mobile-menu');
    const menuSummary = menu.locator('summary');
    await menuSummary.press('Enter');
    await expect(menu).toHaveAttribute('open', '');
    await menuSummary.press('Escape');
    await expect.poll(() => menu.evaluate(details => details.open)).toBe(false);
    await expect(menuSummary).toBeFocused();

    await page.getByRole('button', {name: 'Use English', exact: true}).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
    await verifyLayout(page, scene);
    await verifyPhaseTitles(scene, 'en');
    assert.doesNotMatch(await scene.textContent(), /[\u3400-\u9fff]/);
    await verifyPhaseFrames(page, scene);
    await inspectFrame(scene, 2000);
    await takeScreenshot(page, 'first-screen-mobile-en');

    await page.setViewportSize({width: 1440, height: 900});
    await verifyLayout(page, scene);
    await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
    await takeScreenshot(page, 'first-screen-desktop-en');
    await page.setViewportSize({width: 320, height: 800});
    await verifyLayout(page, scene);
    await verifyPhaseFrames(page, scene);
    await page.locator('.hero-import-actions a').press('Enter');
    await page.waitForURL(url => url.hash === '#how');
    await expect.poll(() => page.evaluate(() => document.getElementById('how').contains(document.activeElement))).toBe(true);
    await page.locator('.hero-import-actions .primary').press('Enter');
    await page.waitForURL(url => url.pathname === '/auth');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('intent')), '/careers');
    console.log('PASS mobile and English layouts, menu keyboard focus, feature routes, workflow anchor focus, authentication intent');
  } finally {
    await mobile.context.close();
  }

  const reduced = await openHome({width: 1440, height: 900, reducedMotion: 'reduce'});
  try {
    const {scene, mediaRequests} = reduced;
    await expect(scene).toHaveAttribute('data-motion', 'static');
    await expect(scene.locator('video')).toHaveCount(0);
    await expect(scene.getByRole('button')).toHaveCount(0);
    await expect.poll(() => scene.locator('img').first().evaluate(image => image.complete && image.naturalWidth > 0)).toBe(true);
    assert.equal(await scene.evaluate(stage => stage.getAnimations({subtree: true}).filter(animation => animation.playState === 'running').length), 0);
    assert.equal(await scene.locator('.home-growth-scene__card--exploration').evaluate(card => Number(getComputedStyle(card).opacity)), 1);
    assert.ok(!mediaRequests.some(path => path.startsWith('/home-growth/')));
    await takeScreenshot(reduced.page, 'first-screen-reduced-motion');
    await reduced.page.emulateMedia({reducedMotion: 'no-preference'});
    await expect(scene).toHaveAttribute('data-motion', 'playing');
    await expect(scene.locator('video')).toHaveAttribute('data-ready', 'true');
    await reduced.page.emulateMedia({reducedMotion: 'reduce'});
    await expect(scene).toHaveAttribute('data-motion', 'static');
    await expect(scene.locator('video')).toHaveCount(0);
    console.log('PASS reduced motion keeps the poster and static exploration without requesting the video');
  } finally {
    await reduced.context.close();
  }

  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
