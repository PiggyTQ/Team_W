import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createBusinessStore} from '../server/business-store.mjs';
import {createBusinessCommands} from '../server/business-commands.mjs';
import {createLearningLibrary} from '../server/learning-library.mjs';
import {createLearningPlanner} from '../server/agent/learning-planner.mjs';
import {learningQuestionKind} from '../src/learning-plan-question.js';
import {weeklyPlanBudget} from '../src/plan-budget.js';

const example='我想在一个月内系统学习前端开发基础，每周只有3小时，帮我安排学习计划。';
const confirmation='CONFIRM_LEARNING_DAY';

function fixture(t) {
  const db=new DatabaseSync(':memory:');
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('alice'),('bob')");
  let time=Date.parse('2026-12-07T10:00:00+08:00');
  const now=()=>time;
  const business=createBusinessStore(db,{now});
  const library=createLearningLibrary({db,now});
  const planner=createLearningPlanner({business,library,now});
  const commands=createBusinessCommands({db,business,learningPlanner:planner,now});
  const read=(owner='alice')=>business.read(owner);
  const ask=(question=example,owner='alice')=>planner.preview(owner,{question,language:'zh'});
  const check=(day,edit)=>planner.recheck('alice',{proposal:day.proposal,edit}).days[0];
  const input=(type,payload,owner='alice')=>({type,payload,baseVersion:read(owner).revision,mutationId:randomUUID()});
  const confirm=day=>input('plan.learning.confirm',{proposal:day.proposal,confirmation});
  const run=(command,owner='alice')=>commands.execute(owner,command);
  const addTask=({title='已有计划',due='2026-12-07',hours=1}={})=>run(input('task.create',{draft:{title,purpose:title,hours,due},confirmation:'CREATE_TASK'}));
  t.after(()=>db.close());
  return {read,ask,check,confirm,run,input,addTask,planner,library,business,advance:minutes=>{time+=minutes*60000;}};
}

test('four weeks preview and inspect without writes, then confirm one date with account-bound idempotency',t=>{
  const f=fixture(t);
  const initial=f.read();
  const preview=f.ask();
  assert.deepEqual([preview.start,preview.end,preview.days.length],['2026-12-07','2027-01-06',12]);
  assert.deepEqual(preview.weeks.map(week=>week.after),[180,180,180,180]);
  assert.deepEqual(f.read(),initial);
  assert.throws(()=>f.run(f.confirm(preview.days[0])),{code:'LEARNING_PLAN_CHANGED'});
  const first=f.check(preview.days[0]);
  assert.deepEqual(f.read(),initial);
  assert.throws(()=>f.run(f.confirm(first),'bob'),{code:'NOT_FOUND'});
  const commit=f.confirm(first);
  assert.throws(()=>f.run({...commit,payload:{...commit.payload,confirmation:'approve'}}),{code:'LEARNING_CONFIRMATION_REQUIRED'});
  assert.throws(()=>f.run({...commit,payload:{...commit.payload,proposal:first.proposal.replace(/^./u,first.proposal[0]==='X'?'Y':'X')}}),{code:'LEARNING_CONFIRMATION_REQUIRED'});
  const receipt=f.run(commit);
  assert.deepEqual(receipt.refs.dates,['2026-12-08']);
  assert.equal(f.run(commit).duplicate,true);
  assert.equal(f.read('bob').state.tasks.length,0);
  assert.equal(f.read().state.tasks.length,1);
  assert.throws(()=>f.run(f.confirm(first)),{code:'LEARNING_DAY_ALREADY_SAVED'});
  const source=f.read().state.tasks[0];
  assert.equal(source.learningResource.id,'frontend-html-structure');
  const update=f.read();
  assert.throws(()=>f.business.save('alice',{baseVersion:update.revision,mutationId:randomUUID(),state:{...update.state,tasks:[{...source,due:'2026-12-10'}]}}),{code:'COMMAND_REQUIRED'});
  assert.throws(()=>f.business.save('alice',{baseVersion:update.revision,mutationId:randomUUID(),state:{...update.state,tasks:[]}}),{code:'COMMAND_REQUIRED'});
  const second=f.check(preview.days[1]);
  assert.equal(second.weekly.before,60);
  assert.deepEqual(second.blockers,[]);
});

test('old confirmations reject changed budgets, expired previews and missing prerequisites',t=>{
  const f=fixture(t);
  const preview=f.ask();
  const blocked=f.check(preview.days[1]);
  assert.equal(blocked.blockers[0].code,'prerequisite');
  assert.throws(()=>f.run(f.confirm(blocked)),{code:'LEARNING_PREREQUISITE'});
  const first=f.check(preview.days[0]);
  f.addTask({hours:2.5});
  assert.throws(()=>f.run(f.confirm(first)),{code:'LEARNING_PLAN_CHANGED'});
  assert.equal(f.check(preview.days[0]).blockers[0].code,'budget');
  f.advance(21);
  assert.throws(()=>f.check(first),{code:'LEARNING_PLAN_EXPIRED'});
  assert.equal(f.read().state.tasks.length,1);
});

test('the assistant reads a manual edit, and its own move requires both dates before committing',t=>{
  const f=fixture(t);
  const preview=f.ask();
  const receipt=f.run(f.confirm(f.check(preview.days[0])));
  const task=f.read().state.tasks[0];
  const edit=f.input('task.edit',{taskId:task.id,taskVersion:task.version,planVersion:f.read().state.planVersion,confirmation:'EDIT_TASK',draft:{title:task.title,purpose:task.purpose,hours:task.hours,due:'2026-12-09',scheduleTime:'17:00',status:task.status}});
  f.run(edit);
  assert.equal(f.ask('我周二要学什么？').rows.length,0);
  assert.deepEqual(f.ask('我周三要学什么？').rows.map(row=>[row.id,row.date,row.time]),[[receipt.refs.taskIds[0],'2026-12-09','17:00']]);
  f.advance(3*24*60);
  const move=f.ask('帮我把周三的学习任务挪到周五');
  assert.deepEqual(move.days.map(row=>row.date),['2026-12-09','2026-12-11']);
  const a=f.planner.acknowledge('alice',{proposal:move.days[0].proposal,confirmation}).approval;
  assert.throws(()=>f.run(f.input('plan.learning.confirm',{approvals:[a],confirmation})),{code:'LEARNING_PLAN_CHANGED'});
  assert.equal(f.read().state.tasks[0].due,'2026-12-09');
  const b=f.planner.acknowledge('alice',{proposal:move.days[1].proposal,confirmation}).approval;
  assert.throws(()=>f.run(f.input('plan.learning.confirm',{approvals:[a,a],confirmation})),{code:'LEARNING_PLAN_CHANGED'});
  f.run(f.input('plan.learning.confirm',{approvals:[a,b],confirmation}));
  assert.equal(f.ask('我周五要学什么？').rows[0].date,'2026-12-11');
  assert.equal(weeklyPlanBudget(f.read().state,'2026-12-11').allocatedMinutes,60);
});

test('known gaps retain covered skill tasks and date limits distinguish a deadline from availability',t=>{
  const f=fixture(t);
  f.advance(2*24*60);
  const mixed=f.ask('帮我安排12月31日前学HTML和Vue，每周3小时，只在周二和周四学习。');
  assert.deepEqual([mixed.start,mixed.end],['2026-12-09','2026-12-31']);
  assert.deepEqual(mixed.gaps,['Vue']);
  assert.deepEqual(mixed.days.map(row=>row.date),['2026-12-10','2026-12-15']);
  const start=f.ask('帮我安排从12月14日开始学前端，每周3小时。');
  assert.equal(start.start,'2026-12-14');
  assert.equal(learningQuestionKind('How does a frontend developer work?'),null);
});
