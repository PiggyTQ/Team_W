import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createBusinessStore} from '../server/business-store.mjs';
import {createBusinessCommands} from '../server/business-commands.mjs';

function fixture(t){
 const db=new DatabaseSync(':memory:');db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('alice'),('bob')");
 t.after(()=>db.close());
 const business=createBusinessStore(db),commands=createBusinessCommands({db,business});
 const read=(user='alice')=>business.read(user);
 const run=(type,payload,options={})=>commands.execute('alice',{type,payload,baseVersion:read().revision,mutationId:randomUUID(),...options});
 const change=(changes,baseRecordsRevision=read().state.planRecords?.revision??0)=>run('plan.records',{changes,baseRecordsRevision,confirmation:'SAVE_PLAN_RECORDS'});
 const migrate=legacy=>run('plan.records',{legacy,baseRecordsRevision:read().state.planRecords?.revision??0,confirmation:'IMPORT_PLAN_RECORDS'});
 const task=()=>{
  const result=run('task.create',{draft:{title:'Learn HTML',purpose:'Build a simple document',hours:1},confirmation:'CREATE_TASK'});
  return read().state.tasks.find(item=>item.id===result.refs.taskId);
 };
 const edit=(task,draft,planMetadata)=>run('task.edit',{taskId:task.id,taskVersion:task.version,planVersion:read().state.planVersion,
  draft:{title:task.title,purpose:task.purpose,hours:task.hours,status:task.status,...draft},confirmation:'EDIT_TASK',...(planMetadata?{planMetadata}:{})});
 return {business,commands,read,run,change,migrate,task,edit};
}

const goal={id:'weekly',version:1,period:'week',periodStart:'2026-12-07',due:'2026-12-13',title:'Finish a webpage',priority:'高',progress:0,milestones:[]};

test('period goal and manual date, time and goal link persist atomically, per account',t=>{
 const f=fixture(t),task=f.task();
 f.change({goals:[goal],taskMeta:{}});
 assert.throws(()=>f.change({goals:[],taskMeta:{}},0),{code:'VERSION_CONFLICT'});
 const receipt=f.edit(task,{due:'2026-12-08',scheduleTime:'14:30'},{goalId:goal.id});
 assert.equal(f.commands.get('alice',receipt.id).refs.taskId,task.id);
 assert.throws(()=>f.commands.get('bob',receipt.id),{code:'NOT_FOUND'});
 assert.equal(f.read('bob').state.planRecords,undefined);
 assert.deepEqual(f.read('bob').state.tasks,[]);
 const current=f.read().state;
 assert.equal(current.tasks[0].due,'2026-12-08');
 assert.equal(current.tasks[0].scheduleTime,'14:30');
 assert.equal(current.planRecords.goals[0].title,goal.title);
 assert.equal(current.planRecords.taskMeta[task.id].goalId,goal.id);
 assert.throws(()=>f.edit(task,{due:'2026-12-09',scheduleTime:'10:00'}),{code:'VERSION_CONFLICT'});
 const revision=f.read().revision;
 assert.throws(()=>f.edit(current.tasks[0],{due:'2026-12-09',scheduleTime:'99:00'}),{code:'TASK_PRECHECK_FAILED'});
 assert.equal(f.read().revision,revision);
 assert.throws(()=>f.business.save('alice',{state:{...current,planRecords:{...current.planRecords,goals:[{...goal,title:'Autosave attempt'}]}},baseVersion:revision,mutationId:randomUUID()}),{code:'COMMAND_REQUIRED'});
 assert.throws(()=>f.business.save('alice',{state:{...current,tasks:[{...current.tasks[0],scheduleTime:'15:00'}]},baseVersion:revision,mutationId:randomUUID()}),{code:'COMMAND_REQUIRED'});
 f.edit(current.tasks[0],{due:'2026-12-09'});
 assert.equal(f.read().state.tasks[0].scheduleTime,'14:30','date-only edits preserve the confirmed time');
 f.edit(f.read().state.tasks[0],{due:''});
 assert.equal(f.read().state.tasks[0].scheduleTime,'','unscheduling clears the clock time');
});

test('explicit legacy import keeps the account version and never revives a deleted goal',t=>{
 const f=fixture(t),task=f.task();
 f.change({goals:[{...goal,title:'Current account title'}],taskMeta:{}});
 f.edit(task,{due:'2026-12-08'});
 const second={...goal,id:'other',title:'Local goal'};
 const legacy={goals:[goal,second],taskMeta:{[task.id]:{time:'07:30',goalId:second.id}}};
 assert.deepEqual(f.migrate(legacy).refs.imported,{goals:1,tasks:1,conflicts:1});
 const {state}=f.read();
 assert.equal(state.tasks[0].scheduleTime,'07:30');
 assert.equal(state.planRecords.goals[0].title,'Current account title');
 assert.equal(state.planRecords.taskMeta[task.id].goalId,second.id);
 assert.deepEqual(f.migrate(legacy).refs.imported,{goals:0,tasks:0,conflicts:1});
 f.change({goals:state.planRecords.goals.filter(item=>item.id!==second.id),taskMeta:{}});
 assert.deepEqual(f.migrate(legacy).refs.imported,{goals:0,tasks:0,conflicts:3});
 assert.deepEqual(f.read().state.planRecords.removedGoalIds,[second.id]);
});
