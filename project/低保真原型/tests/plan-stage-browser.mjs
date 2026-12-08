import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {KEY,makeTask,scenarioState} from '../src/model.js';
import {blankGoal,emptyStageRecords,periodRange,savePeriodGoal,stageStorageKey} from '../src/plan-stage-model.js';

const origin=process.env.CAREER_PREVIEW_ORIGIN||'http://127.0.0.1:5184',output=process.env.PLAN_STAGE_OUTPUT||'../设计参考与同步/目标计划幕布工作台_20261107',today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
const browser=await chromium.launch({channel:process.env.CAREER_BROWSER_CHANNEL||'msedge',headless:true}),results=[],errors=[];
await mkdir(output+'/实际截图',{recursive:true});
function fixture(language='zh'){
 const s=scenarioState('PT04');s.budget=20;
 const make=(id,title,extra={})=>({...makeTask(s,{title,purpose:language==='en'?'Record a small, observable result.':'留下一个可回看的实际结果。',hours:1,template:'external'}),id,priority:'中',...extra});
 s.tasks=[make('pending',language==='en'?'Read job descriptions':'整理职位工作内容',{priority:'高'}),make('practice',language==='en'?'Small data practice':'完成一次小范围实践',{mode:'S2',template:'quality',due:today}),make('blocked',language==='en'?'Clarify missing materials':'核对缺失的材料',{status:'受阻',due:'2000-01-01',note:language==='en'?'A source is missing.':'缺少一份原始材料。'}),make('finished',language==='en'?'Write a reading note':'记录一次阅读观察',{status:'完成',completed:true,note:language==='en'?'Recorded three observations.':'已整理三点实际观察。',completedAt:new Date().toISOString()}),make('dependent',language==='en'?'Follow-up action':'完成依赖后的下一步',{dependsOn:['pending']})];
 let records=emptyStageRecords();for(const period of ['week','month','year'])for(let i=0;i<3;i++)records=savePeriodGoal(records,period,today,{...blankGoal(period,today),title:language==='en'?`${period} goal ${i+1}`:`${{week:'本周',month:'本月',year:'年度'}[period]}目标 ${i+1}`,priority:i===0?'高':'中',progress:[45,0,100][i],notes:language==='en'?'A personal goal recorded for this period.':'记录清晰的完成条件，逐步推进。',milestoneText:period==='year'?(language==='en'?'First draft\nReview the result':'形成初稿\n完成复盘'):''});
 return{s,records};
}
async function setup({width=1440,language='zh',reducedMotion='no-preference',base=false,storageFailure=false,corrupt=false}={}){
 const context=await browser.newContext({viewport:{width,height:1000},reducedMotion});const page=await context.newPage();page.setDefaultTimeout(9000);page.on('pageerror',e=>errors.push(e.message));
 if(storageFailure)await context.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key.startsWith('career-plan-stage-v1:'))throw new DOMException('Quota','QuotaExceededError');return original.call(this,key,value);};});
 await page.goto(origin,{waitUntil:'networkidle'});const {s,records}=base?{s:scenarioState('PT04'),records:emptyStageRecords()}:fixture(language);
 await page.evaluate(({KEY,s,records,key,language,storageFailure,corrupt})=>{localStorage.setItem(KEY,JSON.stringify(s));localStorage.setItem('career-prototype-language',language);localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({enabled:false,neverPrompt:true}));if(!storageFailure)localStorage.setItem(key,corrupt?'broken original record':JSON.stringify(records));},{KEY,s,records,key:stageStorageKey('local'),language,storageFailure,corrupt});
 await page.goto(origin+'/plan');await page.locator('.plan-stage').waitFor();await page.evaluate(()=>document.fonts.ready);return{context,page};
}
const detail=(page,id)=>page.locator(`[data-stage-detail="${id}"]`);
const stage=(page,id)=>page.locator(`.plan-stage[data-stage-view="${id}"][data-stage-phase="idle"]`);
async function enter(page,id){const c=page.locator(`[data-plan-card="${id}"]>.plan-wave-card`);const r=await c.boundingBox();await c.click({position:{x:r.width-15,y:r.height-12}});await stage(page,id).waitFor();}
async function back(page,id){await detail(page,id).locator('.plan-detail-back').click();await stage(page,'overview').waitFor();}
const read=page=>page.evaluate(KEY=>JSON.parse(localStorage.getItem(KEY)),KEY);
const planEditor=page=>page.locator('.scheduler-form.scheduler-editor');
const openPlanForm=async page=>{await page.getByRole('button',{name:'新增计划',exact:true}).click();await planEditor(page).waitFor();};
const captureStage=async(page,path)=>page.screenshot({path,clip:await page.locator('.plan-stage').boundingBox()});
const geometry=page=>page.evaluate(()=>{const selectors={module:'.plan-stage',header:'.app-header',sidebar:'#workspace-sidebar',heading:'.screen-heading',schedule:'.task-schedule',entry:'.plan-context-next'};return Object.fromEntries(Object.entries(selectors).map(([key,selector])=>{const r=document.querySelector(selector).getBoundingClientRect();return[key,{x:r.x,y:r.y,width:r.width,height:r.height}];}));});
async function check(name,options,run){
 if(process.env.PLAN_STAGE_CASE&&!new RegExp(process.env.PLAN_STAGE_CASE).test(name))return;
 const{context,page}=await setup(options);
 try{const info=await run(page);results.push({name,status:'pass',...info});console.log('PASS '+name);}
 catch(e){results.push({name,status:'fail',error:e.stack});console.error('FAIL '+name,e.message);await page.screenshot({path:output+'/实际截图/失败-'+name+'.png',fullPage:true});}
 finally{await context.close();await writeFile(output+'/页面检查结果.json',JSON.stringify({results,errors},null,2));}
}
try{
 await check('总览布局与计划排期入口',{base:true},async page=>{
  const sizes=await geometry(page);
  assert.equal(await page.locator('.plan-status-card').count(),3);
  const entry=page.locator('.plan-context-next a');
  assert.equal(await entry.getAttribute('href'),'/plan/schedule');
  await entry.click();await page.locator('.plan-scheduler').waitFor();
  await page.getByRole('button',{name:'新增计划',exact:true}).waitFor();
  await page.locator('.scheduler-navigation a').click();await stage(page,'overview').waitFor();
  assert.deepEqual(await geometry(page),sizes);
  await captureStage(page,output+'/实际截图/总览-排期入口.png');
 });
 await check('五视图往返与外部逐帧稳定',{},async page=>{
  const baseline=await geometry(page),url=page.url(),history=await page.evaluate(()=>history.length),scroll=await page.evaluate(()=>({x:scrollX,y:scrollY}));
  await page.evaluate(()=>{const selectors=['.app-header','#workspace-sidebar','.screen-heading','.task-schedule','.plan-context-adjustment','.plan-stage'];const measure=()=>selectors.map(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.x,r.y,r.width,r.height];});window.stageFrameBaseline=JSON.stringify(measure());window.stageFrameChanges=[];window.stageFrames=0;window.stageSampling=true;const sample=()=>{if(!window.stageSampling)return;window.stageFrames++;const root=document.querySelector('.plan-stage');if(JSON.stringify(measure())!==window.stageFrameBaseline)window.stageFrameChanges.push({phase:root.dataset.stagePhase,view:root.dataset.stageView,rects:measure()});requestAnimationFrame(sample);};sample();});
  const headings={week:'我的周目标',month:'我的月目标',year:'我的年度目标',actions:'待行动',review:'待复查'};
  for(const[id,title]of Object.entries(headings)){
   await enter(page,id);assert.equal(await detail(page,id).locator('h2').innerText(),title);assert.equal(await detail(page,id).locator('[data-stage-heading]').evaluate(el=>document.activeElement===el),true);assert.equal(page.url(),url);assert.deepEqual(await geometry(page),baseline);
   await captureStage(page,output+`/实际截图/${id}-详情.png`);await back(page,id);assert.equal(await page.evaluate(id=>document.activeElement?.closest('[data-plan-card]')?.dataset.planCard===id,id),true);assert.equal(page.url(),url);assert.deepEqual(await geometry(page),baseline);
  }
  const samples=await page.evaluate(()=>{window.stageSampling=false;return{frames:window.stageFrames,changes:window.stageFrameChanges};});assert.ok(samples.frames>100);assert.deepEqual(samples.changes,[]);assert.equal(await page.evaluate(()=>history.length),history);assert.deepEqual(await page.evaluate(()=>({x:scrollX,y:scrollY})),scroll);return samples;
 });
 await check('幕布阶段遮挡提起与重复点击',{},async page=>{
  await page.locator('[data-plan-card="week"] button').click();await page.evaluate(()=>{document.querySelector('[data-plan-card="year"] button').click();document.querySelector('[data-plan-card="month"] button').click();});
  await page.waitForFunction(()=>document.querySelector('.plan-stage').dataset.stagePhase==='hold');assert.equal(await page.locator('.plan-stage').getAttribute('data-stage-view'),'overview');
  const clip=await page.locator('.plan-stage').boundingBox(),closed=await page.screenshot({clip,path:output+'/实际截图/幕布-完全合拢.png',animations:'allow'});
  const pixels=await page.evaluate(async data=>{const bitmap=await createImageBitmap(await(await fetch('data:image/png;base64,'+data)).blob()),canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);return[4,Math.floor(bitmap.height/2),bitmap.height-4].map(y=>[...ctx.getImageData(Math.floor(bitmap.width/2),y,1,1).data]);},closed.toString('base64'));for(const rgba of pixels)assert.equal(rgba[3],255,'Closed curtains must remain opaque');
  const coverage=await page.locator('.plan-stage').evaluate(el=>{const a=el.querySelector('[data-curtain=left]').getBoundingClientRect(),b=el.querySelector('[data-curtain=right]').getBoundingClientRect(),r=el.getBoundingClientRect();return {gap:Math.abs(a.right-b.left),height:a.height,stageHeight:r.height};});assert.ok(coverage.gap<=1);assert.equal(coverage.height,coverage.stageHeight);
  await page.waitForFunction(()=>document.querySelector('.plan-stage').dataset.stagePhase==='opening');await page.waitForTimeout(220);
  const motion=await page.locator('.plan-stage').evaluate(el=>{const l=el.querySelector('[data-curtain="left"]'),r=el.querySelector('[data-curtain="right"]'),a=new DOMMatrixReadOnly(getComputedStyle(l).transform),b=new DOMMatrixReadOnly(getComputedStyle(r).transform);return{leftX:a.e,leftY:a.f,rightX:b.e,rightY:b.f,overflow:getComputedStyle(el).overflow,contain:getComputedStyle(el).contain,panelBackground:getComputedStyle(el.querySelector('.plan-curtain-fabric')).backgroundImage,durations:l.getAnimations().map(a=>a.effect.getTiming().duration)};});
  assert.ok(motion.leftY<0&&motion.rightY<0&&motion.leftX<0&&motion.rightX>0);assert.ok(['clip','hidden'].includes(motion.overflow));assert.ok(motion.contain.includes('paint'));assert.ok(motion.panelBackground.includes('avemly-blue-champagne-curtain'));assert.ok(motion.durations.includes(700));
  await page.screenshot({clip,path:output+'/实际截图/幕布-提起打开.png',animations:'allow'});await stage(page,'week').waitFor();await back(page,'week');return{pixels,motion};
 });
 await check('三周期目标只读与本机记录保持',{},async page=>{
  const original=(await read(page)).goal,before=await page.evaluate(key=>localStorage.getItem(key),stageStorageKey('local'));
  for(const period of ['week','month','year']){
   await enter(page,period);const view=detail(page,period);assert.equal(await view.locator('[data-period-goal]').count(),3);assert.equal(await view.locator('form,input,textarea,select').count(),0);assert.equal(await view.getByRole('button',{name:/新增目标|编辑|标记完成/}).count(),0);await view.locator('.plan-detail-item-toggle').first().click();assert.ok((await view.innerText()).includes('记录清晰的完成条件'));if(period==='year')assert.equal(await view.locator('.plan-goal-milestones-readonly li').count(),2);await back(page,period);assert.equal(await page.locator(`[data-plan-card="${period}"] strong`).innerText(),'3');
  }
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),stageStorageKey('local')),before);await page.reload();await stage(page,'overview').waitFor();assert.deepEqual(await page.locator('.plan-goal-periods strong').allTextContents(),['3','3','3']);assert.equal((await read(page)).goal,original);await enter(page,'year');await captureStage(page,output+'/实际截图/年度目标-只读与里程碑.png');
 });
 await check('旧草稿保留且不进入目标查看页',{},async page=>{
  const key=stageStorageKey('local');
  const previous=await page.evaluate(({key,draft})=>{
   const records=JSON.parse(localStorage.getItem(key));records.drafts['week-goal']=draft;
   const raw=JSON.stringify(records);localStorage.setItem(key,raw);return raw;
  },{key,draft:{...blankGoal('week',today),title:'尚未提交的周目标',notes:'保留正在写的内容'}});
  await page.goto(origin+'/plan/schedule?add=1&period=week');await planEditor(page).waitFor();
  assert.equal(await planEditor(page).getByLabel('计划名称',{exact:true}).inputValue(),'尚未提交的周目标');
  assert.equal(await planEditor(page).locator('textarea[name="notes"]').inputValue(),'保留正在写的内容');
  await planEditor(page).getByRole('button',{name:'取消',exact:true}).click();
  await planEditor(page).waitFor({state:'hidden'});
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),previous);
  await page.goto(origin+'/plan?goalView=week');await stage(page,'week').waitFor();
  assert.equal(await detail(page,'week').locator('form,input,textarea,select').count(),0);
  assert.equal(await detail(page,'week').locator('[data-period-goal]').count(),3);
  assert.equal(await detail(page,'week').getByText('尚未提交的周目标',{exact:true}).count(),0);
  await page.goto(origin+'/plan/schedule?add=1&period=week');await planEditor(page).waitFor();
  assert.equal(await planEditor(page).getByLabel('计划名称',{exact:true}).inputValue(),'尚未提交的周目标');
 });
 await check('独立排期同步原任务与日期',{},async page=>{
  assert.equal(await page.locator('[data-plan-card="undated"] strong').innerText(),'8','Six goals plus two actions await scheduling');await page.locator('[data-plan-card="undated"] .plan-wave-card').click();await page.locator('.plan-scheduler').waitFor();assert.equal(await page.locator('[data-schedule-goal]').count(),6);await page.locator('[data-schedule-task="pending"] a').click();const future=periodRange('year',today).end,form=page.getByRole('form',{name:'计划排期表单',exact:true});await form.getByLabel('执行日期',{exact:true}).fill(future);await form.getByLabel('执行时间',{exact:true}).fill('14:30');await form.getByRole('button',{name:'确认排期',exact:true}).click();await page.locator('.scheduler-success').waitFor();const state=await read(page);assert.equal(state.tasks.find(t=>t.id==='pending').due,future);assert.equal(state.tasks.length,5);assert.equal(state.tasks.find(t=>t.id==='pending').title,'整理职位工作内容');await page.locator('.scheduler-navigation a').click();await stage(page,'overview').waitFor();assert.equal(await page.locator('[data-plan-card="undated"] strong').innerText(),'7','Six goals plus one action remain unscheduled');assert.equal(page.url(),origin+'/plan');const records=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),stageStorageKey('local'));assert.equal(records.taskMeta.pending.time,'14:30');
 });
 await check('行动执行完成与S2条件保护',{},async page=>{
  await enter(page,'actions');const view=detail(page,'actions'),dependent=view.locator('[data-stage-task="dependent"]');await dependent.getByRole('button',{name:'开始执行',exact:true}).click();assert.ok((await dependent.getByRole('alert').innerText()).includes('依赖'));assert.equal((await read(page)).tasks.find(t=>t.id==='dependent').status,'待开始');
  const pending=view.locator('[data-stage-task="pending"]');await pending.getByRole('button',{name:'开始执行',exact:true}).click();await pending.getByRole('button',{name:'查看与记录',exact:true}).click();await pending.getByLabel('本次行动内容',{exact:true}).fill('实际整理了三个岗位的工作内容');await pending.getByLabel('本次本人贡献',{exact:true}).fill('本人查阅并整理');await pending.getByRole('button',{name:'保存记录',exact:true}).click();await pending.getByRole('button',{name:'完成任务',exact:true}).click();await pending.waitFor({state:'detached'});assert.equal((await read(page)).tasks.find(t=>t.id==='pending').completed,true);
  const practice=view.locator('[data-stage-task="practice"]');await practice.getByRole('button',{name:'查看与记录',exact:true}).click();await practice.getByRole('button',{name:'完成任务',exact:true}).click();assert.ok((await practice.getByRole('alert').innerText()).includes('完成条件'));assert.equal((await read(page)).tasks.find(t=>t.id==='practice').completed,false);
  await practice.getByLabel('本次行动内容',{exact:true}).fill('实际形成问题清单与限制说明');await practice.getByLabel('本次本人贡献',{exact:true}).fill('本人整理、对照和复查');await practice.getByRole('button',{name:'保存记录',exact:true}).click();await practice.getByRole('button',{name:'提交版本',exact:true}).click();await practice.getByRole('checkbox').check();await practice.getByRole('button',{name:'记录自检',exact:true}).click();await practice.getByRole('button',{name:'完成任务',exact:true}).click();await practice.waitFor({state:'detached'});const t=(await read(page)).tasks.find(t=>t.id==='practice');assert.equal(t.completed,true);assert.equal(t.attempts.length,1);assert.equal(t.attempts[0].result,'自检记录');assert.equal(page.url(),origin+'/plan');
 });
 await check('复查通过与重新调整保留成果',{},async page=>{
  await enter(page,'review');const view=detail(page,'review'),done=view.locator('[data-stage-task="finished"]');await done.getByRole('button',{name:'查看复查内容',exact:true}).click();await done.getByLabel('复查原因分析',{exact:true}).fill('已回看原始记录与实际结果');await done.getByLabel('复查下一步安排',{exact:true}).fill('保留本次观察，下一周继续验证');await done.getByRole('button',{name:'确认通过',exact:true}).click();await done.waitFor({state:'detached'});let state=await read(page);assert.equal(state.tasks.find(t=>t.id==='finished').completed,true);assert.equal(state.reviews.length,1);
  const blocked=view.locator('[data-stage-task="blocked"]');await blocked.getByRole('button',{name:'查看复查内容',exact:true}).click();await blocked.getByRole('button',{name:'重新调整',exact:true}).click();await blocked.getByLabel('模块内计划日期',{exact:true}).fill('2099-01-01');await blocked.getByRole('button',{name:'确认排期',exact:true}).click();await blocked.waitFor({state:'detached'});state=await read(page);assert.equal(state.tasks.find(t=>t.id==='blocked').status,'待开始');assert.equal(state.tasks.find(t=>t.id==='blocked').note,'缺少一份原始材料。');assert.equal(state.tasks.length,5);await back(page,'review');assert.equal(await page.locator('[data-plan-card="review"] strong').innerText(),'0');
 });
 for(const[width,language]of[[1024,'zh'],[1024,'en'],[1920,'zh'],[900,'zh']])await check(`${language}-${width}窗口与内部滚动`,{width,language},async page=>{
  const before=await geometry(page);for(const id of ['year','actions','review']){await enter(page,id);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.deepEqual(await geometry(page),before);const scroll=detail(page,id).locator('.plan-detail-list-scroll');const metrics=await scroll.evaluate(el=>{el.scrollTop=el.scrollHeight;return{height:el.clientHeight,total:el.scrollHeight,top:el.scrollTop};});assert.ok(metrics.height>0);assert.ok(Math.abs(metrics.top-Math.max(0,metrics.total-metrics.height))<=1);assert.equal(await detail(page,id).evaluate(el=>el.scrollWidth>el.clientWidth+1),false);if(id==='year')await captureStage(page,output+`/实际截图/${language}-${width}-年度详情.png`);await back(page,id);}if(language==='en'){await enter(page,'month');assert.equal(await detail(page,'month').locator('h2').innerText(),'My monthly goals');}
 });
 await check('窗口缩放与离开页面取消动画',{},async page=>{
  await page.locator('[data-plan-card="week"] button').click();await page.setViewportSize({width:1024,height:900});await stage(page,'week').waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);const size=await page.locator('.plan-stage').boundingBox();assert.ok(size.width<1024);await back(page,'week');
  await page.locator('[data-plan-card="month"] button').click();await page.locator('#workspace-sidebar a[href="/assessment"]').first().click();await page.locator('.plan-stage').waitFor({state:'detached'});await page.waitForTimeout(750);assert.ok(page.url().includes('/assessment'));
 });
 await check('减少动态效果与运行中切换偏好',{reducedMotion:'reduce'},async page=>{
  const before=await geometry(page);for(const id of ['week','month','year','actions','review']){await enter(page,id);assert.equal(await page.locator('.plan-curtain-panel').first().evaluate(el=>getComputedStyle(el).display),'none');assert.deepEqual(await geometry(page),before);await back(page,id);}await page.emulateMedia({reducedMotion:'no-preference'});await page.locator('[data-plan-card="week"] button').click();await page.emulateMedia({reducedMotion:'reduce'});await stage(page,'week').waitFor();await back(page,'week');
 });
 for(const[flag,options]of[['不可写',{storageFailure:true}],['损坏记录',{corrupt:true}]])await check('本机存储'+flag,options,async page=>{
  await page.goto(origin+'/plan/schedule');await page.locator('.plan-scheduler').waitFor();await openPlanForm(page);
  const key=stageStorageKey('local'),before=await page.evaluate(key=>localStorage.getItem(key),key);
  await planEditor(page).getByLabel('计划名称',{exact:true}).fill('本次临时计划');
  await planEditor(page).getByRole('button',{name:'保存并加入待排期',exact:true}).click();
  await page.locator('[data-schedule-goal]').getByText('本次临时计划',{exact:true}).waitFor();
  await page.locator('.plan-scheduler .plan-detail-error').getByText(/仅在当前页面保留/).waitFor();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before);
 });
}finally{await browser.close();await writeFile(output+'/页面检查结果.json',JSON.stringify({results,errors},null,2));}
assert.deepEqual(errors,[]);assert.ok(results.length>0);assert.ok(results.every(r=>r.status==='pass'),'Some stage cases failed');
