import {chromium,expect} from '@playwright/test';
import {KEY,scenarioState} from '../src/model.js';
import {OPERATION_GUIDE_KEY} from '../src/operation-guide-model.js';

const base=process.env.CHEE_TEST_URL||'http://127.0.0.1:5184';
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'/app');
  await page.evaluate(({key,state,guideKey})=>{
    localStorage.setItem(key,JSON.stringify(state));
    localStorage.setItem(guideKey,JSON.stringify({enabled:false,neverPrompt:true,seen:[],active:null}));
    localStorage.setItem('career-prototype-sidebar-companion-v1',JSON.stringify({hidden:true,sleeping:true}));
  },{key:KEY,state:scenarioState('PT04'),guideKey:OPERATION_GUIDE_KEY});
  await page.goto(base+'/app',{waitUntil:'networkidle'});

  const header=page.locator('.app-header');
  const ask=header.getByRole('button',{name:'问 Chee',exact:true});
  const panel=page.getByRole('dialog',{name:'Chee',exact:true});
  await expect(ask).toHaveCount(1);
  await expect(page.locator('#workspace-sidebar .workspace-utilities summary')).toBeVisible();
  await expect(header.locator('.workspace-utilities')).toHaveCount(0);
  const searchBox=await header.getByRole('search').boundingBox();
  const askBox=await ask.boundingBox();
  expect(askBox.y).toBeLessThan(searchBox.y+searchBox.height);
  expect(askBox.x).toBeGreaterThan(searchBox.x+searchBox.width);
  await expect(page.locator('#workspace-sidebar .sidebar-companion')).toHaveCount(0);
  await ask.focus();
  await ask.press('Enter');
  await expect(panel).toBeVisible();
  await expect(ask).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(ask).toBeFocused();

  await page.goto(base+'/careers?career=data&section=work');
  await ask.click();
  await expect(panel.locator('#chee-sidebar-context')).toContainText('数据');
  const prompt=panel.getByRole('button',{name:'用一个例子解释这页的重点',exact:true});
  await prompt.click();
  const composer=panel.locator('textarea');
  await expect(composer).toHaveValue('用一个例子解释这页的重点');
  await expect(composer).toBeFocused();
  await expect(panel.getByRole('log').getByRole('article')).toHaveCount(0);
  const draft='从这个案例的交付物开始。';
  await composer.fill(draft);
  await composer.press('Shift+Enter');
  await expect(composer).toHaveValue(draft+'\n');
  await panel.locator('.chee-sidebar-close').click();
  await expect(ask).toBeFocused();
  await ask.click();
  await expect(composer).toHaveValue(draft+'\n');
  await composer.press('Enter');
  await expect(panel.getByRole('log')).toContainText(draft);
  await composer.fill('请继续讲讲这个案例。');
  await panel.locator('.chee-sidebar-expand').click();
  await expect(page).toHaveURL(/\/assistant(?:[/?#]|$)/);
  await expect(panel).toHaveCount(0);
  await expect(ask).toHaveCount(0);
  await expect(page.locator('#main')).toContainText(draft);
  await expect(page.locator('#main textarea:visible').first()).toHaveValue('请继续讲讲这个案例。');

  await page.evaluate(()=>localStorage.setItem('career-prototype-language','en'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:390,height:700});
  await page.goto(base+'/careers?career=data&section=work');
  const askEnglish=page.getByRole('button',{name:'Ask Chee',exact:true});
  await expect(askEnglish).toHaveCount(1);
  await askEnglish.click();
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(e=>e.matches(':modal'))).toBe(true);
  const rect=await panel.boundingBox();
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.x+rect.width).toBeLessThanOrEqual(391);
  expect(rect.y+rect.height).toBeLessThanOrEqual(701);
  await page.keyboard.press('Escape');
  await expect(askEnglish).toBeFocused();

  await page.setViewportSize({width:320,height:700});
  await page.goto(base+'/assessment');
  await expect(askEnglish).toBeVisible();
  const crumbs=await page.locator('.breadcrumbs').boundingBox();
  expect(crumbs.width).toBeGreaterThan(200);
  expect(await header.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);

  await page.setViewportSize({width:520,height:700});
  await expect(askEnglish).toBeVisible();
  expect(await header.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
  await page.setViewportSize({width:721,height:700});
  const narrowSearch=await header.getByRole('search').boundingBox();
  const narrowAsk=await askEnglish.boundingBox();
  expect(narrowAsk.y).toBeLessThan(narrowSearch.y+narrowSearch.height);
  expect(narrowAsk.x+narrowAsk.width).toBeLessThanOrEqual(721);

  await page.setViewportSize({width:1024,height:768});
  await page.locator('.sidebar-toggle').click();
  await askEnglish.click();
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(e=>e.matches(':modal'))).toBe(false);
  await page.locator('#workspace-sidebar a[href="/plan"]').click();
  await expect(panel).toHaveCount(0);
  await expect(askEnglish).toHaveCount(1);
  await page.goto(base+'/career-map?career=data&view=study&skill=aggregation&step=check');
  await expect(page.locator('.skill-learning[data-study-step="check"]')).toBeVisible();
  await expect(askEnglish).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log('PASS: home and career launchers, retired preferences, focus, source label, shared messages and draft, workspace handoff, mobile English, collapsed sidebar and navigation');
} finally {
  await browser.close();
}
