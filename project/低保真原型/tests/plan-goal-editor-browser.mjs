import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from '@playwright/test';
import {KEY,scenarioState} from '../src/model.js';
import {planDateAt,planTimeZone} from '../src/plan-budget.js';
import {blankGoal,emptyStageRecords,newPlanUrl,periodRange,savePeriodGoal,stageStorageKey} from '../src/plan-stage-model.js';

const origin=process.env.CAREER_PREVIEW_ORIGIN||'http://127.0.0.1:5291';
const output=process.env.CAREER_CHECK_OUTPUT;
const browser=await chromium.launch({channel:process.env.CAREER_BROWSER_CHANNEL||'msedge',headless:true});
const key=stageStorageKey('local'),errors=[],results=[];
const scheduler=page=>page.locator('.plan-scheduler');
const panel=page=>scheduler(page).locator('.scheduler-detail');
const editor=page=>panel(page).locator('.scheduler-editor');
const editName=page=>editor(page).locator('input[name=title]');
const schedule=page=>panel(page).getByRole('form',{name:'计划排期表单'});
const read=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);

async function setup(path,{width=1440,language='zh',touch=false,prepare=records=>records}={}){
 const state=scenarioState('PT01'),today=planDateAt(Date.now(),planTimeZone(state));
 const records=prepare(emptyStageRecords(),today);
 const context=await browser.newContext({viewport:{width,height:960},hasTouch:touch,reducedMotion:'reduce'});
 await context.addInitScript(({key,KEY,state,records,language})=>{
  if(!sessionStorage.getItem('scheduler-editor-fixture')){
   sessionStorage.setItem('scheduler-editor-fixture','true');
   localStorage.setItem(KEY,JSON.stringify(state));
   localStorage.setItem(key,JSON.stringify(records));
  }
  localStorage.setItem('career-prototype-language',language);
  localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({enabled:false,neverPrompt:true}));
 },{key,KEY,state,records,language});
 const page=await context.newPage();
 page.setDefaultTimeout(8000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(origin+path);
 await scheduler(page).waitFor();
 return {page,context,records,today};
}

async function capture(locator,name){
 if(output)await locator.screenshot({path:join(output,'actual',name+'.png'),animations:'disabled'});
}

async function verifyEditorLayout(page,{notes,cancel,submit}){
 const form=editor(page),buttons=form.locator('.scheduler-form-actions button');
 assert.equal(await form.locator('select[name=period]').count(),0);
 assert.doesNotMatch(await panel(page).innerText(),/计划周期|保存后可继续安排执行日期和时间|Plan period|Set the execution date and time after saving/);
 const description=form.getByRole('textbox',{name:notes,exact:true});
 assert.equal(await description.count(),1);
 assert.equal(await description.getAttribute('required'),null);
 assert.deepEqual(await buttons.allTextContents(),[cancel,submit]);
 const [formBox,cancelBox,saveBox]=await Promise.all([form.boundingBox(),buttons.nth(0).boundingBox(),buttons.nth(1).boundingBox()]);
 assert.ok(formBox&&cancelBox&&saveBox);
 assert.ok(Math.abs(saveBox.x+saveBox.width-formBox.x-formBox.width)<=1,'save aligns to the right edge of the form');
 assert.ok(cancelBox.x>formBox.x&&cancelBox.x+cancelBox.width<saveBox.x,'buttons stay together on the right in cancel, save order');
 assert.ok(Math.abs(cancelBox.y-saveBox.y)<=1,'both actions share the same row');
}

try{
 if(output)await mkdir(join(output,'actual'),{recursive:true});
 const desktop=await setup('/plan/schedule');
 const page=desktop.page;
 const add=scheduler(page).getByRole('button',{name:'新增计划',exact:true});
 assert.equal(await scheduler(page).getByText('去制定目标 →',{exact:true}).count(),0);
 assert.equal(await editor(page).count(),0);
 await add.click();
 await editor(page).waitFor();
 assert.equal(await editName(page).evaluate(el=>el===document.activeElement),true);
 assert.deepEqual(await read(page),desktop.records);
 await verifyEditorLayout(page,{notes:'计划说明（选填）',cancel:'取消',submit:'保存并加入待排期'});
 await capture(panel(page),'desktop-add-plan');
 await editor(page).getByRole('button',{name:'取消',exact:true}).click();
 assert.equal(await add.evaluate(el=>el===document.activeElement),true);
 assert.deepEqual(await read(page),desktop.records);
 await add.click();
 assert.equal(await editor(page).locator('input[name=due]').inputValue(),periodRange('week',desktop.today).end);
 await editName(page).fill('准备项目交付');
 await editor(page).locator('textarea[name=notes]').fill('整理材料与交付清单');
 await editor(page).locator('button[type=submit]').click();
 await panel(page).getByRole('heading',{name:'准备项目交付',exact:true}).waitFor();
 await panel(page).getByRole('status').getByText('计划已保存，并加入待排期。').waitFor();
 const [created]= (await read(page)).goals;
 assert.equal(created.period,'week');
 assert.equal(created.schedule,undefined);
 assert.equal(new URL(page.url()).searchParams.get('goal'),created.id);
 await page.reload();
 await panel(page).getByRole('heading',{name:created.title,exact:true}).waitFor();
 await schedule(page).getByLabel('执行日期',{exact:true}).fill(desktop.today);
 await schedule(page).getByLabel('执行时间',{exact:true}).fill('13:35');
 await schedule(page).getByRole('button',{name:'确认排期',exact:true}).click();
 await scheduler(page).locator('.scheduler-success').waitFor();
 const [scheduled]=(await read(page)).goals;
 assert.deepEqual(scheduled.schedule,{date:desktop.today,time:'13:35'});
 assert.equal(scheduled.due,created.due);
 await capture(scheduler(page),'desktop-scheduled-plan');
 await scheduler(page).getByRole('link',{name:'查看日历 →'}).click();
 await page.locator(`[data-calendar-goal="${created.id}"]:visible`).first().waitFor();
 results.push({case:'Create in the scheduler, selected plan survives reload, schedule and calendar'});
 await desktop.context.close();

 const legacy=await setup('/plan/goals?add=1&period=year',{prepare:(records,today)=>({
  ...savePeriodGoal(records,'year',today,{...blankGoal('year',today),title:'原有年度计划',milestoneText:'交付材料'}),
  drafts:{'year-goal':{...blankGoal('year',today),title:'旧版未保存计划'}},
 })});
 const old=legacy.page;
 await editor(old).waitFor();
 assert.equal(new URL(old.url()).pathname,'/plan/schedule');
 assert.equal(await editor(old).locator('select[name=period]').count(),0);
 const legacyDue=editor(old).locator('input[name=due]');
 assert.equal(await legacyDue.inputValue(),periodRange('year',legacy.today).end);
 assert.equal(await legacyDue.getAttribute('min'),periodRange('year',legacy.today).start);
 assert.equal(await editName(old).inputValue(),'旧版未保存计划');
 await editor(old).getByRole('button',{name:'取消',exact:true}).click();
 assert.deepEqual(await read(old),legacy.records);
 const [existing]=legacy.records.goals;
 await scheduler(old).locator(`[data-schedule-goal="${existing.id}"] a`).click();
 await panel(old).getByRole('button',{name:'编辑计划',exact:true}).click();
 await verifyEditorLayout(old,{notes:'计划说明（选填）',cancel:'取消',submit:'保存修改'});
 assert.equal(await editor(old).locator('textarea[name=milestoneText]').inputValue(),'交付材料');
 await editName(old).fill('已修改的年度计划');
 await editor(old).locator('input[name=progress]').fill('25');
 await editor(old).getByRole('button',{name:'保存修改',exact:true}).click();
 await panel(old).getByRole('heading',{name:'已修改的年度计划',exact:true}).waitFor();
 const modified=await read(old);
 assert.equal(modified.goals[0].progress,25);
 assert.equal(modified.goals[0].milestones[0].id,existing.milestones[0].id);
 await panel(old).getByRole('button',{name:'删除计划',exact:true}).click();
 await panel(old).getByRole('button',{name:'取消删除',exact:true}).click();
 assert.deepEqual(await read(old),modified);
 await panel(old).getByRole('button',{name:'删除计划',exact:true}).click();
 await panel(old).getByRole('button',{name:'确认删除',exact:true}).click();
 await panel(old).getByText('计划已删除。',{exact:true}).waitFor();
 assert.deepEqual((await read(old)).goals,[]);
 assert.equal((await read(old)).drafts['year-goal'].title,'旧版未保存计划');
 results.push({case:'Legacy goal URL, existing creation draft, persisted plan edit and confirmed deletion'});
 await legacy.context.close();

 const mobile=await setup(newPlanUrl('week'),{width:390,language:'en',touch:true});
 const narrow=mobile.page;
 await editor(narrow).waitFor();
 assert.equal(await panel(narrow).getByRole('heading',{name:'New plan',exact:true}).count(),1);
 assert.deepEqual(await narrow.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]),[390,390]);
 assert.doesNotMatch(await editor(narrow).innerText(),/[\u3400-\u9fff]/);
 await verifyEditorLayout(narrow,{notes:'Plan notes (optional)',cancel:'Cancel',submit:'Save to unscheduled'});
 await capture(panel(narrow),'mobile-en-add-plan');
 await editName(narrow).fill('Practice a design review');
 await editor(narrow).locator('button[type=submit]').tap();
 await panel(narrow).getByRole('heading',{name:'Practice a design review',exact:true}).waitFor();
 const [mobilePlan,...otherPlans]=(await read(narrow)).goals;
 assert.equal(otherPlans.length,0);
 assert.equal(mobilePlan.notes,'');
 results.push({case:'English touch layout and explicit submission'});
 await mobile.context.close();

 assert.deepEqual(errors,[]);
 console.log('PASS inline scheduler creation, legacy links, editing, deletion and calendar.');
}finally{
 if(output)await writeFile(join(output,'browser-results-editor.json'),JSON.stringify({results,errors},null,2)+'\n');
 await browser.close();
}
