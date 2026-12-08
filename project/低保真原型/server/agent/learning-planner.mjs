import {createHash, createHmac, randomBytes, randomUUID, timingSafeEqual} from 'node:crypto';
import {businessError} from '../business-error.mjs';
import {careers, makeTask} from '../../src/model.js';
import {learningLibraryRoute} from '../../shared/learning-library.mjs';
import {applyTaskEdit, validateTaskEdit} from '../../src/task-edit-model.js';
import {learningQuestionKind, learningRequest} from '../../src/learning-plan-question.js';
import {addPlanDays, isPlanDate, planBudgetHours, planBudgetOverage, planDateAt, planMinutes, planTimeZone, planWeekStart, weeklyPlanBudget} from '../../src/plan-budget.js';

const PREVIEW_LIFETIME = 20 * 60_000;
const released = new Set(['取消','跳过','延期']);
const weekdayNames = ['一','二','三','四','五','六','日','天','monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
const weekdayIndexes = [0,1,2,3,4,5,6,6,0,1,2,3,4,5,6];
const datePattern = /\d{4}-\d{2}-\d{2}|\d{1,2}月\d{1,2}[日号]?|今天|明天|后天|昨天|tomorrow|today|yesterday|(?:(上|下|本|这)周|(?:周|星期))([一二三四五六日天])|(?:(next|last|this)\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)/giu;
const error = (code, status = 400) => { throw businessError(code, status); };
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('base64url');
const dueLink = date => `/plan?calendarDate=${date}#weekly-actions`;
const guideLink = item => learningLibraryRoute({resource:item.id});
const activeResource = task => task.learningResource?.id && !released.has(task.status);

function resolveDate(match, today, future = false) {
  const week = planWeekStart(today);
  const [value, cnWeek, cnDay, enWeek, enDay] = match;
  if (/^\d{4}-/u.test(value)) return value;
  const month = value.match(/^(\d{1,2})月(\d{1,2})/u);
  if (month) {
    const suffix = month.slice(1).map(part => part.padStart(2,'0')).join('-');
    const date = `${today.slice(0,4)}-${suffix}`;
    return future && date < today ? `${Number(today.slice(0,4))+1}-${suffix}` : date;
  }
  const relative = {今天:0, 明天:1, 后天:2, 昨天:-1, today:0, tomorrow:1, yesterday:-1}[value.toLowerCase()];
  if (relative !== undefined) return addPlanDays(today, relative);
  const index = weekdayIndexes[weekdayNames.indexOf((cnDay||enDay).toLowerCase())];
  const anchor = cnWeek || enWeek?.toLowerCase();
  const offset = ['下','next'].includes(anchor) ? 7 : ['上','last'].includes(anchor) ? -7 : 0;
  const date = addPlanDays(week, offset + index);
  return future && !anchor && date < today ? addPlanDays(date, 7) : date;
}

function dateRange(question, today) {
  const dates = [...question.matchAll(datePattern)].map(match=>resolveDate(match,today));
  if (dates.length && !dates.every(isPlanDate)) error('LEARNING_DATE_INVALID');
  if (dates.length > 1) return [dates[0], dates[1]].sort();
  if (dates.length) return [dates[0], dates[0]];
  const offset = /下周|next week/iu.test(question) ? 7 : /上周|last week/iu.test(question) ? -7 : 0;
  const week = addPlanDays(planWeekStart(today),offset);
  return [week,addPlanDays(week,6)];
}

function planningWindow(question,today,duration) {
  const matches=[...question.matchAll(datePattern)];
  const before=match=>question.slice(0,match.index).slice(-32);
  const after=match=>question.slice(match.index+match[0].length);
  const starting=matches.find(match=>/(?:从|自|starting\s+(?:on\s+)?|begin(?:ning)?\s+on\s+)\s*$/iu.test(before(match)) || /^\s*(?:开始|起步|起算)/u.test(after(match)));
  const deadline=matches.find(match=>/(?:截止(?:到)?|截至|最晚|到|直到|\bby|\buntil|\bthrough)\s*$/iu.test(before(match)) || /^\s*(?:之前|前|为止|截止)/u.test(after(match)));
  const nextWeek=/下周|\bnext week\b/iu.test(question);
  const currentWeek=/本周|这周|\bthis week\b/iu.test(question);
  const start=starting?resolveDate(starting,today,true):nextWeek&&!deadline?addPlanDays(planWeekStart(today),7):today;
  const end=deadline?resolveDate(deadline,today,true):duration?endOfPeriod(start,duration):nextWeek||currentWeek?addPlanDays(planWeekStart(start),6):endOfPeriod(start,null);
  if(!isPlanDate(start)||!isPlanDate(end)||start<today||end<start) error('LEARNING_DATE_INVALID');
  if(end>addPlanDays(start,92)) error('LEARNING_DURATION_INVALID');
  return [start,end];
}

function endOfPeriod(start, duration) {
  if (!duration) return addPlanDays(start,27);
  const {count,unit} = duration;
  if (!Number.isSafeInteger(count) || count < 1 || count > {month:3,week:12,day:84}[unit]) error('LEARNING_DURATION_INVALID');
  if (unit !== 'month') return addPlanDays(start, count * (unit==='week'?7:1)-1);
  const date = new Date(`${start.slice(0,7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth()+count);
  const monthEnd = new Date(date);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth()+1,0);
  date.setUTCDate(Math.min(Number(start.slice(8)),monthEnd.getUTCDate()));
  return addPlanDays(date.toISOString().slice(0,10),-1);
}

function requestedDays(question) {
  const availability = question.match(/(?:只(?:在|能|有)|仅(?:在|能)|只有|available (?:only )?on|only on)([^。！!？?，,;；]+)/iu)?.[1];
  return availability ? [...new Set([...availability.matchAll(datePattern)].flatMap(match => {
    const i = weekdayNames.indexOf((match[2] || match[4] || '').toLowerCase());
    return i<0 ? [] : [weekdayIndexes[i]];
  }))] : [];
}

function scheduleDates(from, to, preferred) {
  const dates = [];
  for (let day = from; day <= to; day = addPlanDays(day,1)) {
    const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay()+6)%7;
    if ((preferred.length ? preferred : [1,3,5]).includes(weekday)) dates.push(day);
  }
  if (dates.length || preferred.length) return dates;
  for (let day = from; day <= to; day = addPlanDays(day,1)) dates.push(day);
  return dates;
}

function wholeBudget(state,date,limit) {
  const budget = weeklyPlanBudget(state,date);
  const capMinutes = Math.min(budget.budgetMinutes,limit.extra?(limit.weekCaps?.[budget.weekStart]??budget.budgetMinutes):limit.minutes??Infinity);
  const remainingMinutes = Math.max(0,capMinutes-budget.allocatedMinutes);
  return {...budget,capMinutes,remainingMinutes};
}

function brief(item, language) {
  return {id:item.id,version:item.version,title:item.title[language],purpose:item.summary[language],deliverable:item.deliverable[language],href:guideLink(item)};
}

function taskRow(task) {
  return {id:task.id,title:task.title,date:task.due,time:task.scheduleTime||null,minutes:planMinutes(task.hours),status:task.status,href:dueLink(task.due)};
}

function plannedBudget(state,date,limit,changeMinutes) {
  const before = wholeBudget(state,date,limit);
  return {...before,before:before.allocatedMinutes,after:before.allocatedMinutes+changeMinutes,remainingAfter:Math.max(0,before.capMinutes-before.allocatedMinutes-changeMinutes)};
}

function normalizeQuestion(input) {
  if (typeof input.question !== 'string' || !input.question.trim() || input.question.length > 1500 || !['zh','en'].includes(input.language)) error('INVALID_REQUEST');
  return input.question.normalize('NFKC').trim();
}

export function createLearningPlanner({business, library, now = Date.now, key = randomBytes(32)} = {}) {
  const sign = value => createHmac('sha256',key).update(value).digest();

  function token(payload) {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${body}.${sign(body).toString('base64url')}`;
  }

  function decode(owner, signed, kind, expiry = true) {
    if (typeof signed !== 'string' || !/^[A-Za-z0-9_-]{1,12000}\.[A-Za-z0-9_-]{43}$/u.test(signed)) error('LEARNING_CONFIRMATION_REQUIRED');
    const [body,raw] = signed.split('.');
    const signature = Buffer.from(raw,'base64url');
    const expected = sign(body);
    if (signature.length !== expected.length || !timingSafeEqual(signature,expected)) error('LEARNING_CONFIRMATION_REQUIRED');
    const payload = JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
    if (payload.owner !== owner || payload.kind !== kind) error('NOT_FOUND',404);
    if (expiry && payload.expires <= now()) error('LEARNING_PLAN_EXPIRED',409);
    return payload;
  }

  function resourcesFor(rows) {
    return rows.map(row => {
      const item = library.getResource(row.id);
      if (!item || item.version !== row.version) error('LEARNING_RESOURCE_CHANGED',409);
      return item;
    });
  }

  function basis(state, date, group) {
    const week = planWeekStart(date);
    const tasks = state.tasks.filter(task => planWeekStart(task.due)===week || group.includes(task.id) || group.includes(task.learningResource?.id));
    return digest([planTimeZone(state),state.goal,state.budget,tasks.map(task=>[task.id,task.due,task.hours,task.status,task.learningResource?.id,task.learningResource?.version,group.includes(task.id)?task.version:null])]);
  }

  function prepare(owner, state, proposal, overrides = {}) {
    if (!overrides || typeof overrides!=='object' || Array.isArray(overrides) || Object.keys(overrides).some(key=>!['date','minutes'].includes(key))) error('INVALID_REQUEST');
    const {language, limit, from, to, id} = proposal;
    if (state.tasks.some(task => task.learningPlanDay === id)) error('LEARNING_DAY_ALREADY_SAVED',409);
    const date = overrides.date ?? proposal.date;
    const today = planDateAt(now(),planTimeZone(state));
    if (!isPlanDate(date) || date < today || date < from || date > to) error('LEARNING_DATE_INVALID');
    const items = resourcesFor(proposal.rows);
    const rows = proposal.rows.map((row,i) => ({...row,minutes:overrides.minutes?.[i]??row.minutes}));
    if (overrides.minutes!==undefined && (!Array.isArray(overrides.minutes) || overrides.minutes.length!==rows.length) ||
        rows.some(row=>!Number.isInteger(row.minutes)||row.minutes<5||row.minutes>600)) error('INVALID_TASK_HOURS');
    const active = new Map(state.tasks.filter(activeResource).map(task=>[task.learningResource.id,task]));
    if (rows.some(row=>active.has(row.id))) error('DUPLICATE_TASK',409);
    const earlier = new Set();
    const missing = [];
    for (const item of items) {
      for (const previous of item.prerequisites||[]) {
        const task = active.get(previous);
        if (!earlier.has(previous) && (!task || !task.completed && (!task.due || task.due>date))) missing.push(previous);
      }
      earlier.add(item.id);
    }
    const total = rows.reduce((sum,row)=>sum+row.minutes,0);
    const weekly = plannedBudget(state,date,limit,total);
    const blockers = [...new Set(missing)].map(resourceId=>({code:'prerequisite',title:library.getResource(resourceId)?.title[language]||resourceId}));
    if (total>weekly.remainingMinutes) blockers.push({code:'budget'});
    const group = [...new Set(items.flatMap(item=>[item.id,...item.prerequisites||[]]))];
    const current = {...proposal,rows,date,basis:basis(state,date,group)};
    return {id,date,action:'add',rows:items.map((item,i)=>({...brief(item,language),minutes:rows[i].minutes})),weekly,blockers,proposal:token({...current,owner,kind:'day'})};
  }

  function readPlan(state,question,today,periodRecords) {
    const [start,end] = dateRange(question,today);
    const rows = state.tasks.filter(task=>isPlanDate(task.due)&&task.due>=start&&task.due<=end&&!released.has(task.status)).map(taskRow);
    const goals = (periodRecords?.goals||[]).filter(goal=>goal.schedule?.date>=start&&goal.schedule.date<=end).map(goal=>({id:goal.id,title:goal.title,date:goal.schedule.date,time:goal.schedule.time||null,href:dueLink(goal.schedule.date)}));
    return {kind:'read',start,end,rows:[...rows,...goals].sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||'')),weekly:weeklyPlanBudget(state,start),href:dueLink(start)};
  }

  function prepareChange(owner,state,proposal) {
    const task = state.tasks.find(row=>row.id===proposal.taskId);
    if (!task || task.completed || released.has(task.status)) error('LEARNING_PLAN_CHANGED',409);
    const {action, date, target, language} = proposal;
    if (task.due!==date || target && target<planDateAt(now(),planTimeZone(state))) error('LEARNING_PLAN_CHANGED',409);
    const dates = target ? [date,target] : [date];
    const estimate = planMinutes(task.hours);
    const draft = {title:task.title,purpose:task.purpose,hours:task.hours,due:target||date,deliveryNote:task.deliveryNote||'',status:action==='cancel'?'取消':task.status};
    const dependents = state.tasks.filter(row=>!row.completed&&!released.has(row.status)&&row.dependsOn.includes(task.id));
    const dependencies = state.tasks.filter(row=>task.dependsOn.includes(row.id));
    const sequence = target&&(dependents.some(row=>row.due&&row.due<target)||dependencies.some(row=>!row.completed&&(!row.due||row.due>target)));
    const blockers = validateTaskEdit(state,task,draft)?[{code:'budget'}]:sequence?[{code:'sequence'}]:[];
    const group = [task.id,...dependents.map(row=>row.id),...dependencies.map(row=>row.id)];
    const snapshot = dates.map(day=>basis(state,day,group));
    const beforeAfter = target && planWeekStart(date)===planWeekStart(target) ? [0,0] : [-estimate,estimate];
    const opens = dates.map((day,i)=>({
      id:`${proposal.id}-${i}`, date:day, action:action==='cancel'?'cancel':i===0?'move-from':'move-to', otherDate:dates[1-i],
      rows:[{title:task.title,minutes:estimate,deliverable:task.standard}],
      weekly:plannedBudget(state,day,{},beforeAfter[i]), blockers,
      proposal:token({...proposal,kind:'change',owner,snapshot,part:i})
    }));
    return {kind:'change',language,days:opens,dates,draft,snapshot,task};
  }

  function preview(owner, input) {
    const question = normalizeQuestion(input);
    const kind = learningQuestionKind(question,input.force===true);
    if (!kind) return {kind:'unhandled'};
    const {state} = business.read(owner),today = planDateAt(now(),planTimeZone(state));
    if (kind==='read') return readPlan(state,question,today,state.planRecords);
    if (kind==='change') {
      const cancel = /取消|cancel/iu.test(question);
      const [sourceDay,targetDay]=[...question.matchAll(datePattern)];
      const date=sourceDay&&resolveDate(sourceDay,today);
      const target=targetDay&&resolveDate(targetDay,today,true);
      if (!isPlanDate(date) || !cancel && (!isPlanDate(target)||date===target||target<today)) return {kind:'clarify',reason:'changeDates'};
      const candidates = state.tasks.filter(task=>task.due===date&&!task.completed&&!released.has(task.status));
      const task = candidates.find(task=>question.includes(task.title)) || (candidates.length===1?candidates[0]:null);
      if (!task) return {kind:'clarify',reason:candidates.length?'changeTask':'noTask',tasks:candidates.map(taskRow),href:dueLink(date)};
      const result = prepareChange(owner,state,{id:randomUUID(),action:cancel?'cancel':'move',taskId:task.id,date,target:cancel?null:target,language:input.language,expires:now()+PREVIEW_LIFETIME});
      return {kind:'change',days:result.days};
    }
    const request = learningRequest(question,state.goal);
    if (!careers.some(career=>career.id===request.career)) return {kind:'clarify',reason:'career'};
    if (request.minutes!==null && (!Number.isInteger(request.minutes)||request.minutes<1||request.minutes>10080)) error('LEARNING_DURATION_INVALID');
    const language = input.language;
    const [start,end]=planningWindow(question,today,request.duration);
    const limit = {minutes:request.minutes,extra:request.extra&&request.minutes!==null};
    if(limit.extra)limit.weekCaps={};
    let maxBudgetMinutes=0;
    for(let week=planWeekStart(start);week<=end;week=addPlanDays(week,7)){
      maxBudgetMinutes=Math.max(maxBudgetMinutes,planMinutes(planBudgetHours(state,week)));
      if(limit.extra)limit.weekCaps[week]=weeklyPlanBudget(state,week).allocatedMinutes+limit.minutes;
    }
    const limitMinutes = Math.min(maxBudgetMinutes,request.extra?Infinity:request.minutes??Infinity);
    const search = library.search({career:request.career});
    const existing = new Set(state.tasks.filter(activeResource).map(task=>task.learningResource.id));
    const lesson = item => item.kind==='lesson'||item.kind==='project';
    const course = search.items.filter(lesson);
    const covers = (item,skill) => item.skillIds.some(id=>id===skill||id.startsWith(`${skill}-`));
    const technologyMatches=request.technology?library.search({q:request.technology,career:request.career}).items.filter(lesson):[];
    const technologyIds=new Set(technologyMatches.map(item=>item.id));
    const selection=course.filter(item=>technologyIds.has(item.id)||!request.topics.length&&!request.technology||
      (item.kind==='lesson'||request.project)&&request.topics.some(skill=>covers(item,skill)));
    selection.push(...technologyMatches.filter(item=>!selection.some(row=>row.id===item.id)));
    const gaps=request.topics.filter(skill=>!selection.some(item=>covers(item,skill)));
    if(request.technology&&!technologyMatches.length)gaps.push(request.technology);
    if (!selection.length && !gaps.length) gaps.push(request.career);
    for (const skill of gaps) library.reportGap({career:request.career,skill});
    const wanted = new Set(selection.map(item=>item.id));
    for (const item of [...course].reverse()) if(wanted.has(item.id)) for (const prev of item.prerequisites||[]) wanted.add(prev);
    const resources = [...course,...selection.filter(item=>!course.some(row=>row.id===item.id))].filter(item=>wanted.has(item.id)&&!existing.has(item.id));
    const weekSpend = new Map(), days = [];
    const preferred = requestedDays(question);
    const author = {owner,kind:'day',language,limit,from:start,to:end,expires:now()+PREVIEW_LIFETIME};
    let next = 0;
    for (const date of scheduleDates(start,end,preferred)) {
      const item = resources[next];
      if (!item) break;
      const week = planWeekStart(date), spent = weekSpend.get(week)||0;
      const weekly = wholeBudget(state,date,limit);
      if (spent+item.minutes>weekly.remainingMinutes) continue;
      const row = {id:item.id,version:item.version,minutes:item.minutes};
      const id = randomUUID();
      days.push({id,date,action:'add',rows:[{...brief(item,language),minutes:item.minutes}],proposal:token({...author,id,date,rows:[row]})});
      weekSpend.set(week,spent+item.minutes);
      next++;
    }
    return {kind:'preview',start,end,days,gaps,preferred,limitMinutes,unplaced:resources.length-next,existing:selection.length-resources.filter(item=>selection.some(row=>row.id===item.id)).length,
      weeks:[...weekSpend].map(([date,minutes])=>plannedBudget(state,date,limit,minutes)),
      referenceCount:search.items.filter(item=>!lesson(item)).length};
  }

  function recheck(owner, input) {
    const state = business.read(owner).state;
    if (input.change===true) {
      const result = prepareChange(owner,state,decode(owner,input.proposal,'change'));
      return {days:result.days};
    }
    return {days:[prepare(owner,state,decode(owner,input.proposal,'day'),input.edit)]};
  }

  function acknowledge(owner,input) {
    if (input.confirmation!=='CONFIRM_LEARNING_DAY') error('LEARNING_CONFIRMATION_REQUIRED');
    const payload=decode(owner,input.proposal,'change');
    const state=business.read(owner).state;
    const current=prepareChange(owner,state,payload);
    if (digest(payload.snapshot)!==digest(current.snapshot)||current.days[payload.part].blockers.length) error('LEARNING_PLAN_CHANGED',409);
    return {approval:token({...payload,kind:'approval'}),part:payload.part};
  }

  function applyChange(owner,state,input,authority) {
    if (input.proposal || !Array.isArray(input.approvals) || input.approvals.length<1 || input.approvals.length>2) error('LEARNING_CONFIRMATION_REQUIRED');
    const approvals=input.approvals.map(value=>decode(owner,value,'approval'));
    const [first]=approvals;
    const current=prepareChange(owner,state,first);
    if (approvals.length!==current.dates.length || new Set(approvals.map(value=>value.part)).size!==current.dates.length ||
        approvals.some(value=>value.id!==first.id||digest(value.snapshot)!==digest(current.snapshot)) || current.days.some(day=>day.blockers.length)) error('LEARNING_PLAN_CHANGED',409);
    const task = current.task;
    const next=applyTaskEdit(state,task.id,current.draft,{taskVersion:task.version,planVersion:state.planVersion});
    if (planBudgetOverage(state,next)) error('BUDGET_EXCEEDED',409);
    return {next,refs:{dates:current.dates,taskIds:[task.id],action:first.action,confirmedAt:authority.createdAt}};
  }

  function apply(owner,state,input,authority) {
    if (input.confirmation!=='CONFIRM_LEARNING_DAY') error('LEARNING_CONFIRMATION_REQUIRED');
    if (input.approvals) return applyChange(owner,state,input,authority);
    const payload=decode(owner,input.proposal,'day');
    const preview=prepare(owner,state,payload);
    const renewed=decode(owner,preview.proposal,'day');
    if (!payload.basis||payload.basis!==renewed.basis) error('LEARNING_PLAN_CHANGED',409);
    if (preview.blockers.some(row=>row.code==='prerequisite')) error('LEARNING_PREREQUISITE',409);
    if (preview.blockers.length) error('BUDGET_EXCEEDED',409);
    const assigned=new Map(state.tasks.filter(activeResource).map(task=>[task.learningResource.id,task.id]));
    const tasks=resourcesFor(payload.rows).map((item,i)=>{
      const row=preview.rows[i];
      const task={...makeTask(state,{title:row.title,purpose:row.purpose,product:row.deliverable,template:'external',career:item.career,due:payload.date,hours:row.minutes/60,source:row.href,association:state.goal===item.career?'主计划':'独立探索'}),
        id:randomUUID(),owner,authority,learningResource:{id:item.id,version:item.version},learningPlanDay:payload.id,dependsOn:(item.prerequisites||[]).map(id=>assigned.get(id))};
      assigned.set(item.id,task.id);
      return task;
    });
    const next={...state,tasks:[...state.tasks,...tasks],planVersion:state.planVersion+1,proposal:null};
    if (planBudgetOverage(state,next)) error('BUDGET_EXCEEDED',409);
    return {next,refs:{dates:[payload.date],taskIds:tasks.map(task=>task.id),action:'add',dayId:payload.id,confirmedAt:authority.createdAt}};
  }

  return {preview,recheck,acknowledge,apply};
}
