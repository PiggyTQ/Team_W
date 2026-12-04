import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'vite';
import {createAuthServer} from '../server/auth-server.mjs';
import {createAgentService} from '../server/agent/service.mjs';
import {AUTH_POLICY} from '../src/auth-contract.js';
import {planWeekStart} from '../src/plan-budget.js';

const port = Number(process.env.LEARNING_PLAN_BROWSER_PORT || 5204);
const origin = `http://127.0.0.1:${port}`;
const timeZone = 'Asia/Singapore';
const timestamp = Date.parse('2026-12-07T10:00:00+08:00');
const outputDirectory = new URL('../docs/releases/learning-plan-20261204/actual/',import.meta.url);
const databaseDirectory = await mkdtemp(join(tmpdir(),'learning-plan-browser-'));
const database = join(databaseDirectory,'auth.sqlite');
const auth = await createAuthServer({database,origin,now:()=>timestamp,
  agentFactory:business=>createAgentService({business})});
await new Promise(resolve=>auth.listen(0,'127.0.0.1',resolve));
process.env.CAREER_API_PROXY = `http://127.0.0.1:${auth.address().port}`;
process.env.VITE_AUTH_MODE = 'server';
const vite = await createServer({mode:'server',server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});
await mkdir(outputDirectory,{recursive:true});

let browser, page;
const report = {localOnly:true,providerEnabled:false,date:'2026-12-07',timeZone,checks:[],screenshots:[],modelRequests:[],pageErrors:[],passed:false};
const check = value => {report.checks.push(value);console.log(`PASS ${value}`);};
const snapshot = async context => (await (await context.request.get(`${origin}/api/workspace`)).json());
const workbench = `${origin}/assistant/next-step`;
const example = '我想在一个月内学习前端开发基础，每周只有3小时，帮我安排学习计划。';

async function account(name) {
  const context = await browser.newContext({viewport:{width:1440,height:1000},timezoneId:timeZone,reducedMotion:'reduce'});
  await context.addInitScript(()=>localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({enabled:false,neverPrompt:true,active:null,seen:[]})));
  await context.route('**/*',route=>{
    const url = new URL(route.request().url());
    if (url.protocol.startsWith('http')&&url.origin!==origin) return route.abort();
    if (['/api/agent/respond','/api/agent/analyse'].includes(url.pathname)) report.modelRequests.push(url.pathname);
    return route.continue();
  });
  const session = await context.request.get(`${origin}/api/auth/session`);
  const headers = {Origin:origin,'X-CSRF-Token':(await session.json()).csrfToken};
  const credentials = {email:`learning-plan-${name}@example.test`,password:'Synthetic learning plan account passphrase!',agree:true,termsVersion:AUTH_POLICY.termsVersion};
  const register = await context.request.post(`${origin}/api/auth/register`,{headers,data:credentials});
  assert.equal(register.status(),201);
  const registered = await register.json();
  headers['X-CSRF-Token'] = registered.csrfToken;
  const saved = await snapshot(context);
  const seed = await context.request.put(`${origin}/api/workspace`,{headers,data:{actorId:registered.user.id,
    state:{...saved.state,onboard:true,budget:3,goal:'frontend',planTimeZone:timeZone},baseVersion:saved.revision,mutationId:randomUUID()}});
  assert.equal(seed.status(),200,await seed.text());
  const caps = await (await context.request.get(`${origin}/api/system/capabilities`)).json();
  assert.equal(caps.ai,false);
  return {context,headers,id:registered.user.id};
}

async function open(context) {
  const instance = await context.newPage();
  instance.on('pageerror',error=>report.pageErrors.push(error.message));
  instance.setDefaultTimeout(20000);
  await instance.clock.setFixedTime(new Date(timestamp));
  return instance;
}

async function capture(name) {
  await page.evaluate(()=>document.fonts.ready);
  await writeFile(new URL(name,outputDirectory),await page.screenshot({animations:'disabled'}));
  report.screenshots.push(name);
}

function responseFor(path,type) {
  return page.waitForResponse(response=>{
    const request = response.request();
    if (new URL(response.url()).pathname!==path||request.method()!=='POST') return false;
    return !type||request.postDataJSON()?.type===type;
  });
}

async function ask(question) {
  const composer = page.getByRole('textbox',{name:/^(当前问题|继续讨论)$/});
  await composer.fill(question);
  const replied = responseFor('/api/agent/learning-plan/preview');
  await composer.press('Enter');
  const response = await replied;
  const result = await response.json();
  assert.equal(response.status(),200,JSON.stringify(result));
  return result;
}

async function reviewDay(day) {
  const card = page.locator(`[data-learning-plan-date="${day.date}"]`);
  const response = responseFor('/api/agent/learning-plan/recheck');
  await card.getByRole('button',{name:'核对这一天',exact:true}).click();
  const fresh = await response;
  assert.equal(fresh.status(),200,await fresh.text());
  const modal = page.getByRole('dialog',{name:/的学习安排/});
  await modal.waitFor();
  await modal.getByText(day.rows[0].title,{exact:true}).waitFor();
  return modal;
}

async function confirmDay(modal) {
  const commit = responseFor('/api/commands','plan.learning.confirm');
  await modal.getByRole('button',{name:'确认写入这一天',exact:true}).click();
  const response = await commit;
  const receipt = await response.json();
  assert.equal(response.status(),200,JSON.stringify(receipt));
  await modal.waitFor({state:'hidden'});
  return receipt;
}

try {
  await vite.listen();
  browser = await chromium.launch({channel:process.env.CAREER_BROWSER_CHANNEL||'chrome',headless:true});
  const {context} = await account('primary');
  page = await open(context);
  await page.goto(workbench);
  const planned = await ask(example);
  assert.equal(planned.kind,'preview');
  assert.equal(planned.limitMinutes,180);
  assert.equal(planned.days.length,12);
  assert.equal(planned.weeks.length,4);
  assert.equal(planned.unplaced,0);
  assert.deepEqual(planned.gaps,[]);
  assert.ok(planned.weeks.every(week=>week.before===0&&week.after===180));
  assert.equal(planned.days[0].date,'2026-12-08');
  assert.equal(planned.days.at(-1).rows[0].id,'frontend-mini-project');
  assert.equal((await snapshot(context)).state.tasks.length,0);
  await page.locator('[data-learning-plan-preview]').waitFor();
  check('12 day proposals across four weekly budgets, zero tasks before confirmation');

  let modal = page.getByRole('dialog',{name:/的学习安排/});
  await modal.getByRole('button',{name:'确认写入这一天',exact:true}).waitFor();
  await capture('02-confirm-day.png');
  await page.keyboard.press('Escape');
  await modal.waitFor({state:'hidden'});
  assert.equal(await page.getByRole('button',{name:'核对这一天',exact:true}).count(),12);
  await capture('01-preview.png');
  await page.locator(`[data-learning-plan-date="${planned.days.at(-1).date}"]`).scrollIntoViewIfNeeded();
  await capture('01b-later-weeks.png');
  assert.equal((await snapshot(context)).state.tasks.length,0);
  check('closing the day review leaves the account untouched');

  await page.setViewportSize({width:390,height:844});
  modal = await reviewDay(planned.days[0]);
  const geometry = await modal.evaluate(element=>({viewport:innerWidth,page:document.documentElement.scrollWidth,
    modal:element.clientWidth,modalContent:element.scrollWidth,focused:element.contains(document.activeElement)}));
  assert.ok(geometry.page<=geometry.viewport+1&&geometry.modalContent<=geometry.modal+1&&geometry.focused,JSON.stringify(geometry));
  await capture('02b-confirm-day-mobile.png');
  await page.keyboard.press('Escape');
  await modal.waitFor({state:'hidden'});
  await page.setViewportSize({width:1440,height:1000});
  report.mobile = geometry;
  check('the 390px confirmation dialog keeps keyboard focus and fits the viewport');

  for (const [index,day] of planned.days.entries()) {
    modal = await reviewDay(day);
    await confirmDay(modal);
    const tasks = (await snapshot(context)).state.tasks;
    assert.equal(tasks.length,index+1);
    assert.equal(tasks.find(task=>task.learningResource?.id===day.rows[0].id)?.due,day.date);
    if (index===0) await capture('03-one-day-saved.png');
  }
  const beforeEdit = (await snapshot(context)).state.tasks;
  const weeks = new Map();
  for (const task of beforeEdit) {
    const week = planWeekStart(task.due);
    weeks.set(week,(weeks.get(week)||0)+Math.round(task.hours*60));
  }
  assert.deepEqual([...weeks.values()],[180,180,180,180]);
  report.scheduledDates = beforeEdit.map(task=>task.due);
  check('every day required its own popup confirmation and persisted exactly one task');

  const first = beforeEdit.find(task=>task.due==='2026-12-08');
  await page.goto(`${origin}/plan/schedule?task=${encodeURIComponent(first.id)}`);
  const field = page.getByLabel('执行日期',{exact:true});
  await field.waitFor();
  assert.equal(await field.inputValue(),first.due);
  await field.fill('2026-12-09');
  const changed = responseFor('/api/commands','task.edit');
  await page.getByRole('button',{name:'确认排期',exact:true}).click();
  const change = await changed;
  assert.equal(change.status(),200,await change.text());
  await page.getByText('排期已保存，可在待行动和日历中查看。',{exact:true}).waitFor();
  assert.equal((await snapshot(context)).state.tasks.find(task=>task.id===first.id).due,'2026-12-09');
  await capture('04-account-reschedule.png');
  check('manual Wednesday reschedule reached the account database');

  await page.close();
  page = await open(context);
  await page.goto(workbench);
  const wednesday = await ask('我周三要学什么？');
  assert.equal(wednesday.kind,'read');
  assert.deepEqual(wednesday.rows.map(({id,date})=>({id,date})),[{id:first.id,date:'2026-12-09'}]);
  await page.locator('[data-learning-plan-read]').getByText(first.title,{exact:true}).waitFor();
  await capture('05-read-updated-wednesday.png');
  const tuesday = await ask('我周二要学什么？');
  assert.equal(tuesday.kind,'read');
  assert.deepEqual(tuesday.rows,[]);
  check('a new workbench tab retrieves the latest Wednesday schedule and empty Tuesday');

  const other = await account('occupied');
  const occupiedState = await snapshot(other.context);
  const oldTask = await other.context.request.post(`${origin}/api/commands`,{headers:other.headers,data:{type:'task.create',
    baseVersion:occupiedState.revision,mutationId:randomUUID(),payload:{confirmation:'CREATE_TASK',draft:{title:'已有的自主学习',
      template:'external',career:'frontend',purpose:'预先占用一小时学习时间',product:'学习笔记',hours:1,due:'2026-12-07'}}}});
  assert.equal(oldTask.status(),200,await oldTask.text());
  page = await open(other.context);
  await page.goto(workbench);
  const isolated = await ask('我周三要学什么？');
  assert.equal(isolated.kind,'read');
  assert.deepEqual(isolated.rows,[]);
  const occupied = await ask(example);
  const firstWeek = occupied.weeks[0];
  assert.equal(firstWeek.before,60);
  assert.equal(firstWeek.after,180);
  assert.equal(occupied.days.filter(day=>planWeekStart(day.date)==='2026-12-07').length,2);
  modal = page.getByRole('dialog',{name:/的学习安排/});
  await modal.getByRole('button',{name:'拒绝这一天',exact:true}).click();
  await modal.waitFor({state:'hidden'});
  await page.locator(`[data-learning-plan-date="${occupied.days[0].date}"]`).getByText('已拒绝',{exact:true}).waitFor();
  assert.equal((await snapshot(other.context)).state.tasks.length,1);
  check('separate account cannot read the first schedule, its existing work consumes budget, and decline adds nothing');

  const unavailable = await ask('我想在四周内学习 React.js，每周有3小时，请帮我制定学习计划。');
  assert.equal(unavailable.kind,'preview');
  assert.equal(unavailable.days.length,0);
  assert.ok(unavailable.gaps.some(topic=>/^react(?:\.js)?$/iu.test(topic)));
  await page.getByText(/资料待补充/).waitFor();
  await capture('06-resource-gap.png');
  assert.equal((await other.context.request.get(`${origin}/api/admin/status`)).status(),403);
  const roles = new DatabaseSync(database);
  try {roles.prepare('INSERT INTO platform_roles VALUES (?,?)').run(other.id,'reviewer');}
  finally {roles.close();}
  await page.goto(`${origin}/admin/content`);
  const gap = page.locator('[data-learning-gap="frontend:react"]');
  await gap.getByText(/待补充/).waitFor();
  await gap.scrollIntoViewIfNeeded();
  await capture('07-admin-gap-review.png');
  page.once('dialog',dialog=>dialog.accept());
  const closing = responseFor('/api/admin/commands','knowledge.gap.resolve');
  await gap.getByRole('button',{name:'关闭资料缺口',exact:true}).click();
  assert.equal((await closing).status(),200);
  await page.getByText('已处理的资料缺口',{exact:true}).click();
  await gap.getByText(/已关闭缺口/).waitFor();
  check('missing materials appear in the editor review queue without exposing it to students');
  assert.deepEqual(report.modelRequests,[]);
  assert.deepEqual(report.pageErrors,[]);
  report.passed = true;
} catch (error) {
  report.failure = {message:error.message,stack:error.stack};
  if (page && !page.isClosed()) await capture('failure.png').catch(()=>{});
  process.exitCode = 1;
} finally {
  await browser?.close();
  await vite.close();
  await new Promise(resolve=>auth.close(resolve));
  await rm(databaseDirectory,{recursive:true,force:true});
  await writeFile(new URL('browser-results.json',outputDirectory),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}
