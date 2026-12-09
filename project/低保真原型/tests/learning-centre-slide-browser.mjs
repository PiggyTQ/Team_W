import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
import {KEY,scenarioState} from '../src/model.js';
import {AUTH_POLICY} from '../src/auth-contract.js';
import {localBusinessHarness} from './helpers/local-business-harness.mjs';

const origin=process.env.CAREER_PREVIEW_ORIGIN||'http://127.0.0.1:5291';
const output=process.env.CAREER_CHECK_OUTPUT;
const accountBuild=process.env.CAREER_ACCOUNT_BUILD;
const browser=await chromium.launch({channel:process.env.CAREER_BROWSER_CHANNEL||'msedge',headless:true});
const results=[],errors=[];
const tabs=page=>page.locator('.surface-U08 > .tabs > a');
const stage=page=>page.locator('.learning-mode-stage');
const pane=(page,id)=>stage(page).locator(`[data-learning-mode=${id}]`);
const waitIdle=page=>page.locator('.learning-mode-stage[data-learning-slide]').waitFor({state:'detached'});

async function pageAt(route,{width=1440,language='zh',base=origin,fixture=scenarioState('PT05')}={}){
  const context=await browser.newContext({viewport:{width,height:940}});
  await context.addInitScript(({key,fixture,language})=>{
    if(fixture&&!sessionStorage.getItem('learning-slide-seeded')){
      sessionStorage.setItem('learning-slide-seeded','true');
      localStorage.setItem(key,JSON.stringify(fixture));
    }
    localStorage.setItem('career-prototype-language',language);
    localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({enabled:false,neverPrompt:true}));
  },{key:KEY,fixture,language});
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+route);
  return {context,page};
}

async function sample(page,index,direction,time=100){
  await tabs(page).nth(index).evaluate(link=>link.click());
  const moving=page.locator(`.learning-mode-stage[data-learning-slide=${direction}]`);
  await moving.waitFor();
  return moving.evaluate((el,time)=>{
    const animations=el.getAnimations({subtree:true}).filter(animation=>animation.id==='learning-mode-slide');
    for(const animation of animations){animation.pause();animation.currentTime=time;}
    const bounds=el.getBoundingClientRect();
    return {width:bounds.width,duration:animations[0]?.effect.getTiming().duration,
      panes:[...el.querySelectorAll(':scope > [data-learning-mode]')].map(panel=>({
        name:panel.dataset.learningMode,x:panel.getBoundingClientRect().left-bounds.left,inert:panel.inert,
      })),
    };
  },time);
}

async function finish(page){
  await stage(page).evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.id==='learning-mode-slide').forEach(a=>a.finish()));
  await waitIdle(page);
  assert.equal(await stage(page).locator('[data-learning-mode]').count(),1);
}

async function geometry(page){
  const result=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,
    main:document.querySelector('#main').clientWidth,content:document.querySelector('#main').scrollWidth}));
  assert.ok(result.document<=result.viewport+1&&result.content<=result.main+1,JSON.stringify(result));
  return result;
}

async function capture(page,name){
  if(output)await page.screenshot({path:join(output,'actual',name+'.png')});
}

try{
  if(output)await mkdir(join(output,'actual'),{recursive:true});
  const desktop=await pageAt('/learning?career=frontend&level=2');
  const p=desktop.page;
  await stage(p).waitFor();
  assert.equal(await stage(p).getAttribute('data-learning-slide'),null);
  assert.deepEqual(await tabs(p).allTextContents(),['资源中心','我的资源']);
  const menu=await p.locator('.surface-U08 > .tabs').boundingBox();
  const forward=await sample(p,1,'left');
  assert.equal(forward.duration,320);
  assert.ok(forward.panes[0].x<0&&forward.panes[1].x>0);
  assert.deepEqual(forward.panes.map(panel=>panel.inert),[true,false]);
  assert.equal(await pane(p,'centre').locator('#growth-career').inputValue(),'frontend');
  assert.equal(await pane(p,'centre').locator('#growth-stage').inputValue(),'2');
  assert.deepEqual(await p.locator('.surface-U08 > .tabs').boundingBox(),menu);
  await capture(p,'centre-to-resources-desktop-zh');
  const reversal=await sample(p,0,'right',0);
  for(const [index,panel] of forward.panes.entries())assert.ok(Math.abs(reversal.panes[index].x-panel.x)<1,JSON.stringify({forward,reversal}));
  await finish(p);

  await p.goto(origin+'/learning?career=frontend&level=2');
  await tabs(p).nth(1).click();await waitIdle(p);
  await pane(p,'resources').getByRole('button',{name:/平台实践/}).click();
  await p.waitForURL(url=>url.searchParams.get('source')==='practice');
  assert.equal(await stage(p).getAttribute('data-learning-slide'),null);
  await p.goBack();await waitIdle(p);
  assert.equal(await pane(p,'centre').locator('#growth-career').inputValue(),'frontend');
  assert.equal(await pane(p,'centre').locator('#growth-stage').inputValue(),'2');
  await p.goForward();await waitIdle(p);
  assert.equal(new URL(p.url()).searchParams.get('source'),'practice');
  await tabs(p).nth(1).focus();await p.keyboard.press('ArrowLeft');await waitIdle(p);
  assert.equal(await tabs(p).first().evaluate(el=>el===document.activeElement),true);
  const next=await sample(p,1,'left');await finish(p);
  const reverse=await sample(p,0,'right');
  assert.ok(reverse.panes[0].x<0&&reverse.panes[1].x>0);
  await capture(p,'resources-to-centre-desktop-zh');await finish(p);
  assert.equal(next.width,reverse.width);
  results.push({case:'zh desktop direction, stable menu, rapid reversal, filter history and keyboard',forward,reverse,reversal,geometry:await geometry(p)});
  await p.goto(origin+'/learning?tab='+encodeURIComponent('学习资料库'));
  await tabs(p).first().waitFor();
  assert.equal(await stage(p).count(),0);
  await desktop.context.close();

  const opsGoal={...scenarioState('PT05'),goal:'ops'};
  const remembered=await pageAt('/learning',{fixture:opsGoal});
  const r=remembered.page;
  const direction=pane(r,'centre').locator('#growth-career');
  const sidebar=r.locator('#workspace-sidebar');
  await direction.waitFor();
  assert.equal(await direction.inputValue(),'ops');
  await direction.selectOption('frontend');
  await r.waitForURL(url=>url.searchParams.get('career')==='frontend');
  await sidebar.getByRole('link',{name:'职业报告',exact:true}).click();
  await r.waitForURL(url=>url.pathname==='/reports');
  await sidebar.getByRole('link',{name:'学习实践',exact:true}).click();
  await r.waitForURL(url=>url.pathname==='/learning'&&!url.search);
  assert.equal(await direction.inputValue(),'frontend');
  await tabs(r).nth(1).click();await waitIdle(r);
  await tabs(r).first().click();await waitIdle(r);
  assert.equal(await direction.inputValue(),'frontend');
  await r.reload();
  assert.equal(await direction.inputValue(),'frontend');
  await r.goto(origin+'/learning?career=data&level=2');
  assert.equal(await direction.inputValue(),'data');
  await r.goto(origin+'/learning');
  assert.equal(await direction.inputValue(),'frontend');
  await direction.selectOption('all');
  await r.waitForURL(url=>url.searchParams.get('career')==='all');
  await r.goto(origin+'/learning');
  assert.equal(await direction.inputValue(),'all');
  const goal=await r.evaluate(key=>JSON.parse(localStorage.getItem(key)).goal,KEY);
  assert.equal(goal,'ops');
  results.push({case:'project direction survives sidebar return, tabs and reload; explicit links and all directions work'});
  await remembered.context.close();

  const mobile=await pageAt('/learning?tab='+encodeURIComponent('我的资源')+'&source=upload&career=frontend',{width:390,language:'en'});
  await pane(mobile.page,'resources').locator('select').waitFor({state:'attached'});
  assert.equal(await pane(mobile.page,'resources').locator('select').inputValue(),'frontend');
  assert.equal(await stage(mobile.page).getAttribute('data-learning-slide'),null);
  const narrow=await sample(mobile.page,0,'right');
  const dimensions=await geometry(mobile.page);
  await capture(mobile.page,'resources-to-centre-mobile-en');
  await mobile.page.emulateMedia({reducedMotion:'reduce'});
  await waitIdle(mobile.page);
  await tabs(mobile.page).nth(1).click();
  assert.equal(await stage(mobile.page).getAttribute('data-learning-slide'),null);
  assert.equal(await pane(mobile.page,'resources').count(),1);
  results.push({case:'en 390px direct source route, clipping and reduced-motion interruption',narrow,geometry:dimensions});
  await mobile.context.close();

  if(accountBuild){
    const harness=await localBusinessHarness({distDirectory:accountBuild,seedCoursePack:false});
    let release;
    try{
      const {context,page}=await pageAt('/auth',{base:harness.base,fixture:null});
      const status=await page.evaluate(async termsVersion=>{
        const session=await(await fetch('/api/auth/session')).json();
        return(await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrfToken},
          body:JSON.stringify({termsVersion,email:'learning-slide@example.invalid',password:'Temporary Learning Slide 2026!',agree:true})})).status;
      },AUTH_POLICY.termsVersion);
      assert.equal(status,201);
      await page.goto(harness.base+'/learning?tab='+encodeURIComponent('我的资源'));
      await pane(page,'resources').locator('button[aria-controls=resource-project-upload]').click();
      const form=page.locator('#resource-project-upload');
      await form.locator('[name=title]').fill('Learning slide upload fixture');
      await form.locator('[name=description]').fill('Completed sample output');
      await form.locator('[name=contribution]').fill('Created the sample');
      await form.locator('[name=file]').setInputFiles({name:'example.txt',mimeType:'text/plain',buffer:Buffer.from('Sample output')});
      await form.locator('[name=completed]').check();
      let signalSaved,saveTimeout;
      const saved=new Promise((resolve,reject)=>{
        signalSaved=status=>{clearTimeout(saveTimeout);resolve(status);};
        saveTimeout=setTimeout(()=>reject(Error('Upload did not reach the server')),10000);
      });
      const deliver=new Promise(resolve=>{release=resolve;});
      await page.route(url=>url.pathname==='/api/resource-projects',async route=>{
        if(route.request().method()!=='POST')return route.continue();
        const response=await route.fetch();
        signalSaved(response.status());
        await deliver;
        await route.fulfill({response});
      });
      await form.locator('button[type=submit]').click();
      assert.equal(await saved,201);
      await sample(page,0,'right');
      const reply=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/resource-projects'&&r.request().method()==='POST');
      release();await reply;
      await finish(page);
      assert.equal(new URL(page.url()).searchParams.get('tab'),'资源中心');
      await tabs(page).nth(1).click();await waitIdle(page);
      await pane(page,'resources').getByRole('heading',{name:'Learning slide upload fixture',exact:true}).waitFor();
      results.push({case:'isolated account, upload completes after switch and is visible on return'});
      await context.close();
    }finally{release?.();await harness.close();}
  }

  assert.deepEqual(errors,[]);
  console.log('PASS learning slide, remembered project direction, keyboard, old links, reduced motion and optional account upload.');
}finally{
  if(output)await writeFile(join(output,'browser-results.json'),JSON.stringify({results,pageErrors:errors},null,2)+'\n');
  await browser.close();
}
