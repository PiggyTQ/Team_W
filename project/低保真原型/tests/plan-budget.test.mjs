import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createBusinessStore} from '../server/business-store.mjs';
import {checkStart,fresh,makeTask} from '../src/model.js';
import {applyPlanWeekBudget,planDateAt,planTimeZone,planWeekStart,weeklyPlanBudget} from '../src/plan-budget.js';
import {applyTaskEdit,validateTaskEdit} from '../src/task-edit-model.js';

const task=(id,due,hours,status='待开始')=>({
  ...makeTask(fresh(),{title:id,purpose:'核对学习内容',hours,due}),id,status,completed:status==='完成',
});

test('自然周使用账户时区的本地日期，跨年和跨午夜保持一致',()=>{
  const timestamp=Date.parse('2027-01-03T19:30:00.000Z');
  assert.equal(planDateAt(timestamp,planTimeZone({planTimeZone:'Asia/Singapore'})),'2027-01-04');
  assert.equal(planDateAt(timestamp,planTimeZone({planTimeZone:'America/Los_Angeles'})),'2027-01-03');
  assert.equal(planWeekStart('2027-01-03'),'2026-12-28');
  assert.equal(planWeekStart('2027-01-04'),'2027-01-04');
  assert.equal(planWeekStart('2027-02-29'),null);
});

test('分别累计周内已完成和活动的分钟，并单列未排期工作',()=>{
  const state={...fresh(),budget:1,tasks:[
    task('previous','2026-11-29',1),task('completed','2026-11-30',0.1,'完成'),
    task('scheduled','2026-12-06',0.2),task('next','2026-12-07',1),
    task('skip','2026-12-02',1,'跳过'),task('cancel','2026-12-03',1,'取消'),
    task('defer','2026-12-04',1,'延期'),task('undated','',0.25),task('undated-done','',0.5,'完成'),
  ]};
  assert.deepEqual(weeklyPlanBudget(state,'2026-12-03'),{
    weekStart:'2026-11-30',weekEnd:'2026-12-06',budgetMinutes:60,allocatedMinutes:18,remainingMinutes:42,undatedMinutes:15,
  });
  const next={purpose:'添加学习任务',hours:0.75};
  assert.match(checkStart(state,{...next,due:'2026-12-03'}),/超过/);
  assert.equal(checkStart(state,{...next,due:'2026-12-14'}),'');
  assert.equal(checkStart(state,next),'');
});

test('手工改期核对目的周并维护同一任务的时间字段',()=>{
  const original={...task('original','2026-12-01',1),scheduleTime:'19:00'};
  const state={...fresh(),budget:2,tasks:[original,task('busy','2026-12-08',1.5)]};
  const draft={title:original.title,purpose:original.purpose,hours:1,status:'待开始',due:'2026-12-07'};
  assert.match(validateTaskEdit(state,original,draft),/超过/);
  assert.match(validateTaskEdit(state,original,{...draft,due:'2026-02-30'}),/有效/);
  const next=applyTaskEdit(state,original.id,{...draft,due:'2026-12-14'},{taskVersion:1,planVersion:1});
  assert.equal(next.tasks[0].id,original.id);
  assert.equal(next.tasks[0].scheduleTime,'19:00');
  const unscheduled=applyTaskEdit(next,original.id,{...draft,due:''},{taskVersion:2,planVersion:2});
  assert.equal(unscheduled.tasks[0].scheduleTime,'');
});

test('周预算编辑单独改变目标周，并在新增和改期时使用该周预算',()=>{
  const s={...fresh(),budget:3,tasks:[task('existing','2026-12-07',2),task('movable','2026-12-14',1)]};
  const draft={weekStart:'2026-12-07',hours:2.5,planVersion:s.planVersion};
  const next=applyPlanWeekBudget(s,draft);
  assert.equal(next.budget,3);
  assert.equal(next.planVersion,s.planVersion+1);
  assert.equal(next.tasks,s.tasks);
  assert.equal(weeklyPlanBudget(next,'2026-12-09').budgetMinutes,150);
  assert.equal(weeklyPlanBudget(next,'2026-12-15').budgetMinutes,180);
  assert.match(checkStart(next,{purpose:'新增任务',due:'2026-12-10',hours:1}),/超过每周预算 2.5 小时/);
  assert.equal(checkStart(next,{purpose:'新增任务',due:'2026-12-15',hours:1}),'');
  assert.match(validateTaskEdit(next,s.tasks[1],{...s.tasks[1],due:'2026-12-11'}),/超过本周期预算 2.5 小时/);
  assert.throws(()=>applyPlanWeekBudget(s,{...draft,hours:1}),{code:'BUDGET_EXCEEDED'});
  assert.throws(()=>applyPlanWeekBudget(s,{...draft,weekStart:'2026-12-08'}),{code:'INVALID_REQUEST'});
  assert.throws(()=>applyPlanWeekBudget(s,{...draft,hours:-1}),{code:'INVALID_BUDGET'});
  assert.throws(()=>applyPlanWeekBudget(next,draft),{code:'VERSION_CONFLICT'});
});

test('旧计划周超额与重试可以继续读取和保存，禁止增加受影响周的超额',t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('alice');");
  const store=createBusinessStore(db);
  const save=(state,baseVersion,mutationId=randomUUID())=>store.save('alice',{state,baseVersion,mutationId});
  const state={...fresh(),budget:4,tasks:[task('a','2026-12-01',2,'完成'),task('b','2026-12-02',2),task('c','2026-12-08',2)]};
  save(state,0);
  // Earlier builds excluded completed work when originally saving this plan at three hours.
  db.exec("UPDATE account_workspaces SET settings_json=json_set(settings_json,'$.budget',3) WHERE user_id='alice';");
  const legacy=store.read('alice');
  assert.equal(weeklyPlanBudget(legacy.state,'2026-12-01').remainingMinutes,-60);
  const edit={...legacy.state,tasks:legacy.state.tasks.map(row=>row.id==='b'?{...row,title:'更新名称'}:row)};
  const mutationId=randomUUID();
  assert.equal(save(edit,1,mutationId).revision,2);
  assert.equal(save(edit,1,mutationId).duplicate,true);
  assert.throws(()=>save({...edit,tasks:[...edit.tasks,task('increase','2026-12-02',0.5)]},2),{code:'BUDGET_EXCEEDED'});
  const otherWeek={...edit,tasks:[...edit.tasks,task('new-week','2026-12-14',3)]};
  assert.equal(save(otherWeek,2).revision,3);
  assert.equal(weeklyPlanBudget(store.read('alice').state,'2026-12-14').allocatedMinutes,180);
});
