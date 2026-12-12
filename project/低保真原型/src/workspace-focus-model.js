import {careers,confirmed} from './model.js';
import {countsTowardPlanBudget,planBudgetAllocations,planBudgetOverage,planDateAt,planMinutes,planTimeZone,planWeekStart,weeklyPlanBudget} from './plan-budget.js';
import {educationFacts} from './completion-model.js';
import {confirmedResumeProfile} from './resume-content-model.js';
export function preparationState(s){
 const career=careers.find(c=>c.id===(s.assessmentCareer||s.goal))||careers[0],facts=confirmed(s);
 return {career,facts,related:facts.filter(c=>c.skill===career.skill),pending:s.claims.filter(c=>['待确认','疑似重复','矛盾'].includes(c.status)),contributions:facts.filter(c=>c.contribution?.trim()),reviews:s.reviews.length,education:educationFacts(s),profile:confirmedResumeProfile(s)};
}
export function previewPlanChange(s,d){
 const budget=Number(d.budget),valid=Number.isFinite(budget)&&budget>0&&budget<=168;
 const completed=planBudgetAllocations({...s,tasks:s.tasks.filter(t=>t.status==='完成')});
 const limit=planMinutes(budget),remaining=new Map();
 for(const [week,minutes] of completed){
  remaining.set(week,Math.max(0,limit-minutes));
 }
 const tasks=s.tasks.map(t=>{
  if(!valid||t.status==='完成'||!countsTowardPlanBudget(t))return t;
  const week=planWeekStart(t.due);
  if(week&&Object.hasOwn(s.weekBudgets??{},week))return t;
  const available=remaining.get(week)??limit,minutes=planMinutes(t.hours);
  if(minutes<=available){remaining.set(week,available-minutes);return t;}
  if(d.policy==='缩小后续任务范围'&&available>0){remaining.set(week,0);return {...t,hours:available/60,standard:`缩范围草稿，待本人复核：${t.standard}`,scopeReview:true};}
  return {...t,status:'延期'};
 });
 const next={...s,budget,tasks},date=planDateAt(Date.now(),planTimeZone(s));
 const before=weeklyPlanBudget(s,date),after=weeklyPlanBudget(next,date);
 return {valid,stale:!!d.stale||d.base!==s.planVersion,overage:valid?planBudgetOverage(s,next):null,
  beforeHours:before.allocatedMinutes/60,afterHours:valid?after.allocatedMinutes/60:null,
  undatedBefore:before.undatedMinutes/60,undatedAfter:valid?after.undatedMinutes/60:null,tasks,
  changes:tasks.filter((t,i)=>t.status!==s.tasks[i].status||t.hours!==s.tasks[i].hours).length};
}
export function applyPlanChange(s,d){
 const result=previewPlanChange(s,d);
 if(result.stale)throw Error('基线已过期，请先重新预览，禁止覆盖新版本。');
 if(!result.valid)throw Error('预算应为 0 至 168 小时之间的正数。');
 if(result.overage)throw Error('已有完成任务占用的预计时间超过新预算，请保留足够的周预算。');
 if(d.goal&&!careers.some(c=>c.id===d.goal))throw Error('请选择有效目标，或保留独立探索。');
 return {...s,budget:Number(d.budget),goal:d.goal||null,tasks:result.tasks,planVersion:s.planVersion+1,scenario:null,proposal:null};
}
