import test from 'node:test';
import assert from 'node:assert/strict';
import {scenarioState,makeTask} from '../src/model.js';
import {preparationState,previewPlanChange,applyPlanChange} from '../src/workspace-focus-model.js';
import {normalizeWorkspaceRoute} from '../src/route-model.js';
test('收敛页签保留旧链接、对象和筛选参数，不丢失返回信息',()=>{for(const [path,tab,target,param,value]of [['/careers','薪酬参考','企业与岗位','focus','salary'],['/plan','方案调整','计划总览','adjust','1'],['/settings','资料与隐私',null,'section','records'],['/settings','资料授权',null,'section','authorization'],['/settings','导出与删除',null,'section','data'],['/settings','反馈状态',null,'section','feedback']]){const r=normalizeWorkspaceRoute(path+'?tab='+tab+'&job=original&q=keep#anchor'),u=new URL(r.to,'http://local');assert.equal(r.invalidTab,false);assert.equal(u.searchParams.get('tab'),target);assert.equal(u.searchParams.get(param),value);assert.equal(u.searchParams.get('job'),'original');assert.equal(u.searchParams.get('q'),'keep');assert.equal(u.hash,'#anchor');}});
test('准备清单只统计本人确认事实，不把候选或自述当能力',()=>{let s=scenarioState('PT01');let p=preparationState(s);assert.equal(p.facts.length,0);assert.equal(p.related.length,0);assert.equal(p.profile,null);s=scenarioState('PT05');s.claims.push({...s.claims[0],id:'pending',status:'待确认'});s.assessmentCareer='ops';p=preparationState(s);assert.equal(p.career.id,'ops');assert.equal(p.facts.length,2);assert.equal(p.pending.length,1);assert.equal(p.related.length,0);assert.equal(p.contributions.length,2);});
test('预算预览与应用使用同一投影，取消预览不改原任务或产物',()=>{const s=scenarioState('PT05');s.tasks.push({...makeTask(s,{title:'第二项',hours:2,purpose:'确认范围'}),id:'second'});s.tasks[0].attempts=[{id:'work',text:'保留产物'}];const before=structuredClone(s),draft={base:s.planVersion,budget:3,goal:s.goal,policy:'缩小后续任务范围'},p=previewPlanChange(s,draft);assert.deepEqual(s,before);assert.equal(p.tasks[1].hours,1);assert.equal(p.tasks[1].scopeReview,true);const next=applyPlanChange(s,draft);assert.deepEqual(next.tasks,p.tasks);assert.deepEqual(next.tasks[0].attempts,before.tasks[0].attempts);assert.deepEqual(next.claims,s.claims);assert.equal(next.planVersion,s.planVersion+1);assert.equal(next.scenario,null);});
test('延期方案保留已完成及停止任务，旧基线和非法预算不能覆盖计划',()=>{const s=scenarioState('PT05');s.tasks.push({...s.tasks[0],id:'done',status:'完成',completed:true},{...s.tasks[0],id:'paused',status:'延期'});const draft={base:s.planVersion,budget:1,goal:s.goal,policy:'延后超额任务'};const next=applyPlanChange(s,draft);assert.equal(next.tasks[0].status,'延期');assert.deepEqual(next.tasks[1],s.tasks[1]);assert.deepEqual(next.tasks[2],s.tasks[2]);assert.throws(()=>applyPlanChange(s,{...draft,base:0}),/基线已过期/);assert.throws(()=>applyPlanChange(s,{...draft,budget:0}),/预算/);assert.throws(()=>applyPlanChange(s,{...draft,budget:Infinity}),/预算/);assert.throws(()=>applyPlanChange(s,{...draft,goal:'missing'}),/有效目标/);});
test('调整默认预算不延后已单独设定周预算的任务',()=>{
 const s=scenarioState('PT05');
 s.weekBudgets={'2026-12-07':2};
 s.tasks=[{...s.tasks[0],due:'2026-12-08'},{...s.tasks[0],id:'neighbor',due:'2026-12-15'}];
 const next=applyPlanChange(s,{base:s.planVersion,budget:1,goal:s.goal,policy:'延后超额任务'});
 assert.deepEqual(next.tasks[0],s.tasks[0]);
 assert.equal(next.tasks[1].status,'延期');
 assert.deepEqual(next.weekBudgets,s.weekBudgets);
});
