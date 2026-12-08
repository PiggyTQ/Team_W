import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
import {KEY,scenarioState} from '../src/model.js';
import {newPlanUrl} from '../src/plan-stage-model.js';

const origin=process.env.CAREER_PREVIEW_ORIGIN||'http://127.0.0.1:5291';
const output=process.env.CAREER_CHECK_OUTPUT;
const browser=await chromium.launch({channel:process.env.CAREER_BROWSER_CHANNEL||'msedge',headless:true});
const errors=[];
const results=[];
const idleColor='rgb(237, 240, 242)',activeColor='rgb(255, 226, 154)';
const grid=page=>page.locator('#requirements .report-requirement-branches');
const firstGap=page=>grid(page).locator('a.report-gap-plan').first();
const editor=page=>page.locator('.scheduler-detail .scheduler-editor');

async function start({language='zh',width=1440,hasTouch=false,reducedMotion='no-preference'}={}){
 const context=await browser.newContext({viewport:{width,height:970},hasTouch,reducedMotion});
 const state=scenarioState('PT01');
 state.claims=[{...scenarioState('PT03').claims[0],skill:'SQL'}];
 await context.addInitScript(({key,state,language})=>{
  localStorage.setItem(key,JSON.stringify(state));
  localStorage.setItem('career-prototype-language',language);
  localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({enabled:false,neverPrompt:true}));
 },{key:KEY,state,language});
 const page=await context.newPage();
 page.setDefaultTimeout(8000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(origin+'/reports?career=ai#requirements');
 await firstGap(page).waitFor();
 return {context,page};
}

async function capture(locator,name){
 if(output)await locator.screenshot({path:join(output,'actual',name+'.png'),animations:'disabled'});
}

async function assertNewPlan(page,title){
 await page.waitForURL(url=>url.pathname==='/plan/schedule');
 const form=editor(page);
 await form.waitFor();
 await page.locator('.scheduler-detail').getByRole('heading',{name:title,exact:true}).waitFor();
 const name=form.locator('input[maxlength="160"]');
 assert.equal(await name.inputValue(),'');
 assert.equal(await form.locator('textarea').inputValue(),'');
 assert.equal(await name.evaluate(el=>document.activeElement===el),true);
 assert.equal(await page.locator('[data-schedule-goal]').count(),0);
 return form;
}

try {
 if(output)await mkdir(join(output,'actual'),{recursive:true});
 const desktop=await start();
 const page=desktop.page,gap=firstGap(page);
 const section=grid(page).locator(':scope > section').first();
 assert.equal(await grid(page).locator('.report-gap-plan').count(),13);
 assert.equal(await gap.locator('.report-gap-label').innerText(),'待补充');
 assert.equal(await gap.locator('.report-gap-action').innerText(),'添加到计划');
 assert.equal(await gap.getAttribute('href'),newPlanUrl());
 assert.equal(await gap.evaluate(el=>getComputedStyle(el).backgroundColor),idleColor);
 await capture(grid(page),'desktop-zh-idle');
 await section.scrollIntoViewIfNeeded();
 const size=await gap.evaluate(el=>[el.offsetWidth,el.offsetHeight]);
 await gap.hover();
 const halfway=await gap.evaluate(el=>{
  const transitions=el.getAnimations({subtree:true});
  transitions.forEach(animation=>{animation.pause();animation.currentTime=110;});
  const result={color:getComputedStyle(el).backgroundColor,
   actionOpacity:Number(getComputedStyle(el.querySelector('.report-gap-action')).opacity),
   scale:getComputedStyle(el).scale,transitions:transitions.map(animation=>animation.transitionProperty)};
  transitions.forEach(animation=>animation.finish());
  return result;
 });
 assert.ok(halfway.transitions.includes('background-color')&&halfway.transitions.includes('opacity'),JSON.stringify(halfway));
 assert.ok(halfway.color!==idleColor&&halfway.color!==activeColor&&halfway.actionOpacity>0&&halfway.actionOpacity<1,JSON.stringify(halfway));
 assert.equal(halfway.scale,'none');
 assert.deepEqual(await gap.evaluate(el=>[el.offsetWidth,el.offsetHeight]),size);
 assert.equal(await gap.evaluate(el=>getComputedStyle(el).backgroundColor),activeColor);
 await capture(section,'desktop-zh-hover');
 await gap.click();
 const zhForm=await assertNewPlan(page,'新增计划');
 await capture(zhForm,'desktop-zh-add-plan');
 await zhForm.getByRole('button',{name:'取消',exact:true}).click();
 await zhForm.waitFor({state:'hidden'});
 assert.equal(await page.locator('[data-schedule-goal]').count(),0);
 await page.goBack();
 await gap.waitFor();
 await gap.locator('xpath=preceding-sibling::a').focus();
 await page.keyboard.press('Tab');
 assert.equal(await gap.evaluate(el=>el===document.activeElement&&el.matches(':focus-visible')),true);
 await page.keyboard.press('Enter');
 await assertNewPlan(page,'新增计划');
 await page.goBack();
 await gap.waitFor();
 const role=page.locator('#requirements select');
 await role.selectOption('data');
 const documented=grid(page).locator('.report-status.is-documented');
 assert.equal(await documented.first().innerText(),'材料关联');
 assert.equal(await documented.first().locator('..').locator('.report-gap-plan').count(),0);
 results.push({case:'Desktop Chinese: stable hover crossfade, pointer and keyboard, goal cancellation and recorded skills',size,halfway});
 await desktop.context.close();

 const phone=await start({language:'en',width:390,hasTouch:true,reducedMotion:'reduce'});
 const mobileGap=firstGap(phone.page);
 assert.equal(await mobileGap.locator('.report-gap-label').innerText(),'To develop');
 assert.equal(await mobileGap.locator('.report-gap-action').innerText(),'Add to plan');
 assert.equal(await mobileGap.evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
 assert.ok(await mobileGap.evaluate(el=>el.offsetHeight>=44));
 assert.deepEqual(await phone.page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]),[390,390]);
 await capture(grid(phone.page).locator(':scope > section').first(),'mobile-en-idle');
 await mobileGap.tap();
 const enForm=await assertNewPlan(phone.page,'New plan');
 await capture(enForm,'mobile-en-add-plan');
 results.push({case:'English 390 px touch: reduced motion, direct entry and blank plan name'});
 await phone.context.close();
 assert.deepEqual(errors,[]);
 console.log('PASS report gap labels, hover animation, keyboard and touch goal entry.');
} finally {
 if(output)await writeFile(join(output,'browser-results.json'),JSON.stringify({results,errors},null,2)+'\n');
 await browser.close();
}
