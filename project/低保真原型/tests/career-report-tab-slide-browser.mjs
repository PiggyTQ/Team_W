import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
import {KEY,scenarioState} from '../src/model.js';
import {createAssessmentExample} from '../src/assessment-example-model.js';

const origin=process.env.CAREER_PREVIEW_ORIGIN||'http://127.0.0.1:5291';
const output=process.env.CAREER_CHECK_OUTPUT;
const browser=await chromium.launch({channel:process.env.CAREER_BROWSER_CHANNEL||'msedge',headless:true});
const results=[],errors=[];
const ids=['ability-background','interests','recommendations'];
const stage=page=>page.locator('.career-report-body');
const tabs=page=>page.locator('.career-report-module-tabs [role=tab]');
const active=page=>page.getByRole('tabpanel');
const state=page=>page.evaluate(key=>localStorage.getItem(key),KEY);

async function setup({width=1440,language='zh',path='/reports'}={}){
  const context=await browser.newContext({viewport:{width,height:940}});
  const page=await context.newPage();
  const fixture=scenarioState('PT07');
  fixture.preferences.interestAssessment=createAssessmentExample(language).preferences.interestAssessment;
  page.setDefaultTimeout(8000);
  page.on('pageerror',error=>errors.push(error.message));
  await context.addInitScript(({key,fixture,lang})=>{
    if(!sessionStorage.getItem('report-tab-slide-fixture')){
      sessionStorage.setItem('report-tab-slide-fixture','true');
      localStorage.setItem(key,JSON.stringify(fixture));
    }
    localStorage.setItem('career-prototype-language',lang);
    localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({enabled:false,neverPrompt:true}));
  },{key:KEY,fixture,lang:language});
  await page.goto(origin+path);
  await page.locator('.career-report-modules > .notice').waitFor({state:'hidden'});
  await tabs(page).first().waitFor();
  return {context,page};
}

async function sample(page,index,direction,time=115){
  await tabs(page).nth(index).evaluate(button=>button.click());
  const moving=page.locator(`.career-report-body[data-report-tab-slide=${direction}]`);
  await moving.waitFor();
  return moving.evaluate((el,time)=>{
    const animations=el.getAnimations({subtree:true}).filter(animation=>animation.id==='report-tab-slide');
    animations.forEach(animation=>{animation.pause();animation.currentTime=time;});
    const viewport=el.getBoundingClientRect();
    return {
      time,duration:animations[0]?.effect.getTiming().duration,width:viewport.width,
      panes:[...el.querySelectorAll(':scope > [data-report-section]:not([hidden])')].map(pane=>({
        id:pane.dataset.reportSection,x:pane.getBoundingClientRect().left-viewport.left,inert:pane.inert,
      })),
    };
  },time);
}

async function finish(page){
  await stage(page).evaluate(el=>el.getAnimations({subtree:true}).filter(animation=>animation.id==='report-tab-slide').forEach(animation=>animation.finish()));
  await page.locator('.career-report-body[data-report-tab-slide]').waitFor({state:'detached'});
  assert.equal(await active(page).count(),1);
}

async function sampleMode(page,direction){
  const moving=page.locator(`.report-mode-stage[data-report-slide=${direction}]`);
  await moving.waitFor();
  return moving.evaluate(el=>{
    const slides=el.getAnimations({subtree:true}).filter(animation=>animation.id==='report-mode-slide');
    slides.forEach(animation=>{animation.pause();animation.currentTime=115;});
    const left=el.getBoundingClientRect().left;
    const panes=[...el.children].map(pane=>({
      x:pane.getBoundingClientRect().left-left,inert:pane.inert,mode:pane.dataset.reportMode,
    }));
    return {duration:slides[0]?.effect.getTiming().duration,panes};
  });
}

async function finishMode(page){
  await page.locator('.report-mode-stage').evaluate(el=>{
    el.getAnimations({subtree:true}).filter(animation=>animation.id==='report-mode-slide').forEach(animation=>animation.finish());
  });
  await page.locator('.report-mode-stage[data-report-slide]').waitFor({state:'detached'});
  assert.equal(await page.locator('[data-report-mode]').count(),1);
}

async function capture(page,name){
  if(output)await page.screenshot({path:join(output,'actual',name+'.png')});
}

async function geometry(page){
  const result=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,
    main:document.querySelector('#main').clientWidth,content:document.querySelector('#main').scrollWidth}));
  assert.ok(result.document<=result.viewport+1&&result.content<=result.main+1,JSON.stringify(result));
  return result;
}

try{
  if(output)await mkdir(join(output,'actual'),{recursive:true});
  const desktop=await setup();
  const p=desktop.page;
  assert.deepEqual(await tabs(p).allTextContents(),['能力背景','兴趣爱好','综合职业推荐']);
  const before=await state(p);
  const tabArea=await p.locator('.career-report-module-tabs').boundingBox();
  const forward=await sample(p,1,'left');
  assert.equal(forward.duration,320);
  assert.ok(forward.panes[0].x<0&&forward.panes[1].x>0);
  assert.deepEqual(forward.panes.map(pane=>pane.inert),[true,false]);
  assert.deepEqual(await p.locator('.career-report-module-tabs').boundingBox(),tabArea);
  await capture(p,'ability-to-interests-desktop-zh');
  await finish(p);
  const reverse=await sample(p,0,'right');
  assert.ok(reverse.panes[0].x<0&&reverse.panes[1].x>0);
  await capture(p,'interests-to-ability-desktop-zh');
  await finish(p);

  const first=await sample(p,1,'left',78);
  const third=await sample(p,2,'left',0);
  assert.deepEqual(third.panes.map(pane=>pane.id),ids);
  for(const [index,pane] of first.panes.entries())assert.ok(Math.abs(third.panes[index].x-pane.x)<1,JSON.stringify({first,third}));
  assert.ok(Math.abs(third.panes[2].x-third.width)<1);
  await finish(p);
  const direct=await sample(p,0,'right');
  assert.deepEqual(direct.panes.map(pane=>pane.id),[ids[0],ids[2]]);
  await finish(p);
  const disclosure=active(p).locator(':scope > details');
  await disclosure.locator('summary').click();
  await tabs(p).first().focus();
  await p.keyboard.press('ArrowRight');await finish(p);
  assert.equal(await tabs(p).nth(1).evaluate(button=>document.activeElement===button),true);
  await p.keyboard.press('Home');await finish(p);
  assert.equal(await disclosure.evaluate(el=>el.open),true);
  assert.equal(new URL(p.url()).hash,'#ability-background');
  assert.equal(await state(p),before);
  results.push({case:'desktop direction, fixed tab bar, three-way interruption, direct jump, keyboard and disclosure state',forward,reverse,third,geometry:await geometry(p)});

  await p.goto(origin+'/reports?career=frontend#projects');
  const requirements=active(p).locator('#requirements[open]');
  await requirements.waitFor();
  assert.equal(await requirements.locator('select').inputValue(),'frontend');
  await active(p).locator('[data-report-recommendation]').first().waitFor();
  assert.equal(await active(p).locator('details').count(),1);
  assert.equal(await active(p).getByText('建议依据来自站内技能记录与已保存的兴趣结果，适合用来选择下一项职业体验。',{exact:true}).count(),0);
  assert.equal(await stage(p).getAttribute('data-report-tab-slide'),null);
  assert.equal(await active(p).getAttribute('data-report-section'),'recommendations');
  const workspaceModes=p.locator('[data-report-resume-header]');
  const reportLink=workspaceModes.getByRole('link',{name:'职业报告',exact:true});
  const resumeLink=workspaceModes.getByRole('link',{name:'岗位简历',exact:true});
  const switchBox=await workspaceModes.locator('.tabs').boundingBox();
  await resumeLink.evaluate(link=>link.click());
  const reportToResume=await sampleMode(p,'left');
  assert.equal(reportToResume.duration,320);
  assert.deepEqual(reportToResume.panes.map(({mode,inert})=>[mode,inert]),[['report',true],['resume',false]]);
  assert.ok(reportToResume.panes[0].x<0&&reportToResume.panes[1].x>0);
  assert.deepEqual(await workspaceModes.locator('.tabs').boundingBox(),switchBox);
  await capture(p,'report-to-resume-desktop-zh');
  await finishMode(p);
  await p.locator('.my-resume-form').waitFor();
  assert.equal(new URL(p.url()).pathname,'/reports/resume');
  assert.equal(new URL(p.url()).searchParams.get('edit'),'1');
  assert.equal(await resumeLink.getAttribute('aria-current'),'page');
  await p.goBack();
  const resumeToReport=await sampleMode(p,'right');
  assert.deepEqual(resumeToReport.panes.map(({mode,inert})=>[mode,inert]),[['report',false],['resume',true]]);
  assert.ok(resumeToReport.panes[0].x<0&&resumeToReport.panes[1].x>0);
  assert.deepEqual(await workspaceModes.locator('.tabs').boundingBox(),switchBox);
  await capture(p,'resume-to-report-desktop-zh');
  await finishMode(p);
  await requirements.waitFor();
  assert.equal(await reportLink.getAttribute('aria-current'),'page');
  assert.equal(await p.locator('.my-resume-form').count(),0);
  results.push({case:'old details deep link, direct resume editing and browser Back',reportToResume,resumeToReport});
  await desktop.context.close();

  const mobile=await setup({width:390,language:'en',path:'/reports#interests'});
  const n=mobile.page;
  const narrow=await sample(n,2,'left');
  const narrowGeometry=await geometry(n);
  await capture(n,'interests-to-recommendations-mobile-en');
  await n.emulateMedia({reducedMotion:'reduce'});
  await n.locator('.career-report-body[data-report-tab-slide]').waitFor({state:'detached'});
  await tabs(n).first().click();
  assert.equal(await active(n).getAttribute('data-report-section'),ids[0]);
  assert.equal(await stage(n).getAttribute('data-report-tab-slide'),null);
  assert.equal(await stage(n).evaluate(el=>el.getAnimations({subtree:true}).filter(animation=>animation.id==='report-tab-slide').length),0);
  await n.locator('[data-report-resume-header] a[href="/reports/resume?edit=1"]').click();
  await n.locator('.my-resume-form').waitFor();
  assert.equal(await n.locator('.report-mode-stage').getAttribute('data-report-slide'),null);
  assert.equal(await n.locator('[data-report-mode]').count(),1);
  results.push({case:'390 px English and reduced-motion interruption',narrow,geometry:narrowGeometry});
  await mobile.context.close();
  assert.deepEqual(errors,[]);
  console.log('PASS report module and page slides, persistent panels, direct resume entry, old links and reduced motion.');
} finally {
  if(output)await writeFile(join(output,'browser-results.json'),JSON.stringify({results,pageErrors:errors},null,2)+'\n');
  await browser.close();
}
