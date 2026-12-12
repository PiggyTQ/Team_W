import {getLanguage} from './i18n/render';
import LocalizedDateInput from './LocalizedDateInput';
import {taskCopy} from './native-task-copy.js';
import React,{useState,useRef,useEffect,useId,useLayoutEffect} from 'react';
import SegmentedControl from './SegmentedControl';
import BudgetCapacity from './BudgetCapacity';
import ControlIcon from './ControlIcon';
import DisclosureContent from './DisclosureContent';
import {taskRoute} from './flow-navigation';
import {applyTaskEdit,stoppedTask} from './task-edit-model';
import {addPlanDays,applyPlanWeekBudget,isPlanDate,planBudgetHours,planDateAt,planTimeZone,planWeekStart} from './plan-budget';
import useWeekDayMotion from './useWeekDayMotion';
import {activePlanTask,planGoalStatus,planTaskStatus,schedulePeriodGoal,taskEditDraft} from './plan-stage-model';
import {authMessage} from './auth-contract';

const weekday=d=>(getLanguage()==='en'?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:['周日','周一','周二','周三','周四','周五','周六'])[new Date(`${d}T00:00:00Z`).getUTCDay()];
const panelIds={day:'schedule-selected-day',undated:'schedule-undated',review:'schedule-overdue'};
const statusLabels={completed:'已完成',progress:'进行中',actions:'待完成',blocked:'受阻'};
const examplesByWeekday=[
 {weekday:0,state:'completed',title:'对照岗位要求'},
 {weekday:1,state:'progress',title:'梳理技能差距'},
 {weekday:3,state:'actions',title:'练习 SQL 分组'},
 {weekday:5,state:'actions',title:'整理简历要点'},
];
const taskCalendarState=task=>task.status==='受阻'&&!task.completed?'blocked':planTaskStatus(task);

function ScheduleTimeBudget({s,date,dayOnly,update,command,precheck}){
 const headingId=useId(),editorId=useId(),trigger=useRef(null),hoursInput=useRef(null);
 const [draft,setDraft]=useState({open:false,hours:'',planVersion:s.planVersion});
 const [saving,setSaving]=useState(false),[error,setError]=useState(''),[receipt,setReceipt]=useState(false);
 const weekStart=planWeekStart(date),weekEnd=addPlanDays(weekStart,6);
 const budgetTitle=dayOnly?'本日时间预算':'本周时间预算';

 useLayoutEffect(()=>{if(draft.open)hoursInput.current?.focus();},[draft.open]);
 const close=()=>{
  setDraft(current=>({...current,open:false}));setError('');
  requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
 };
 const openEditor=()=>{
  if(draft.open){close();return;}
  setReceipt(false);
  setDraft({open:true,hours:String(planBudgetHours(s,date)??0),planVersion:s.planVersion});
 };
 const save=async event=>{
  event.preventDefault();
  if(saving||!draft.open)return;
  const hours=Number(draft.hours);
  if(!draft.hours.trim()||!Number.isFinite(hours)||hours<0||hours>168){
   setError('请输入 0 至 168 小时的周预算。');hoursInput.current?.focus();return;
  }
  const payload={weekStart,hours,planVersion:draft.planVersion};
  setSaving(true);setError('');
  try{
   if(command)await command('plan.budget',payload);
   else update(applyPlanWeekBudget(s,payload));
   close();setReceipt(true);
  }catch(failure){
   setError(failure.code==='BUDGET_EXCEEDED'?'预算低于本周已安排时间，请调高预算或先调整排期。':
    failure.code?authMessage(failure.code,getLanguage()):failure.message);
  }finally{setSaving(false);}
 };

 return <section className="schedule-budget" aria-labelledby={headingId}>
  <h3 id={headingId} className="schedule-budget-heading">{budgetTitle}</h3>
  <BudgetCapacity s={s} date={date} period={dayOnly?'day':'week'} showDetails={false}/>
  <div className="schedule-budget-actions">
   <button type="button" className="primary" onClick={()=>precheck()}><ControlIcon name="file" size={16}/>安排行动</button>
   <button ref={trigger} type="button" className="primary" data-disclosure-trigger="" aria-expanded={draft.open}
    aria-controls={editorId} disabled={saving} onClick={openEditor}><ControlIcon name="edit" size={16}/>编辑预算</button>
  </div>
  <DisclosureContent open={draft.open} id={editorId} className="schedule-budget-editor-motion">
   <form className="schedule-budget-editor" aria-label="编辑本周预算" aria-busy={saving} noValidate onSubmit={save}
    onKeyDown={event=>{if(event.key==='Escape'&&!saving){event.preventDefault();close();}}}>
    <span className="schedule-budget-dates"><time dateTime={weekStart}>{weekStart}</time> — <time dateTime={weekEnd}>{weekEnd}</time></span>
    <label className="field"><span>本周预算（小时）</span><input ref={hoursInput} type="number" required min="0" max="168" step="any"
     value={draft.hours} disabled={saving} aria-invalid={error?true:undefined}
     onChange={event=>{setDraft(current=>({...current,hours:event.target.value}));setError('');}}/></label>
    <div className="schedule-budget-editor-actions">
     <button type="button" disabled={saving} onClick={close}>取消</button>
     <button type="submit" className="primary" disabled={saving}>{saving?'保存中…':'保存预算'}</button>
    </div>
    {error&&<p className="error" role="alert">{error}</p>}
   </form>
  </DisclosureContent>
  {receipt&&<p className="schedule-budget-receipt" role="status">预算已保存。</p>}
 </section>;
}

export default function PlanSchedule({s,update,command,link,open,precheck,records,store,calendarDate}){
 const validDate=isPlanDate(calendarDate)?calendarDate:'',today=planDateAt(Date.now(),planTimeZone(s)),editor=useRef(null),origin=useRef(null),calendar=useRef(null);
 const initialDay=isPlanDate(s.scheduleView?.selectedDay)?s.scheduleView.selectedDay:today;
 const initialAnchor=isPlanDate(s.scheduleView?.anchor)?s.scheduleView.anchor:today;
 const [anchor,setAnchor]=useState(validDate||(s.scheduleView?.dayOnly?initialDay:initialAnchor)),[selectedDay,setDay]=useState(validDate||initialDay),[dayOnly,setDayOnly]=useState(!!validDate||s.scheduleView?.dayOnly||false),[edit,setEdit]=useState(null),[dateDraft,setDateDraft]=useState(''),[timeDraft,setTimeDraft]=useState(''),[goalMessage,setGoalMessage]=useState(''),[error,setError]=useState(''),[tab,setTab]=useState('day');
 const motion=useWeekDayMotion({dayOnly,selectedDay,anchor});
 const [saving,setSaving]=useState(false),[fieldReset,setFieldReset]=useState(0);
 const currentDay=useRef(selectedDay);currentDay.current=selectedDay;
 const view=patch=>{if(patch.anchor)setAnchor(patch.anchor);if(patch.selectedDay)setDay(patch.selectedDay);if(patch.dayOnly!==undefined)setDayOnly(patch.dayOnly);update(prev=>({...prev,scheduleView:{...(prev.scheduleView||{}),...patch}}));};
 const start=planWeekStart(anchor),days=Array.from({length:7},(_,i)=>addPlanDays(start,i));
 const activeTasks=s.tasks.filter(activePlanTask);
 const calendarItems=[
  ...s.tasks.map(task=>({kind:'task',record:task,date:task.due,state:taskCalendarState(task)})).filter(item=>item.state),
  ...(records?.goals||[]).map(goal=>({kind:'goal',record:goal,date:goal.schedule?.date||'',state:planGoalStatus(goal)})),
 ];
 const undated=calendarItems.filter(item=>!item.date&&item.state!=='completed');
 const overdue=activeTasks.filter(t=>t.due&&t.due<today),blocked=activeTasks.filter(t=>t.status==='受阻'&&(!t.due||t.due>=today));
 const weekTasks=calendarItems.filter(item=>days.includes(item.date)),dayTasks=calendarItems.filter(item=>item.date===selectedDay),selected=edit?.kind!=='goal'?s.tasks.find(t=>t.id===edit?.id):null,selectedGoal=edit?.kind==='goal'?records?.goals.find(goal=>goal.id===edit.id):null;
 const english=getLanguage()==='en',scheduledCount=dayOnly?dayTasks.length:weekTasks.length;
 const rangeSummary=english?`${scheduledCount} ${scheduledCount===1?'item':'items'} scheduled ${dayOnly?'for this date':'this week'}`:
  `${dayOnly?'当日':'本周'}已排期 ${scheduledCount} 项`;
 const dailyScheduleTitle=english?`Schedule for ${new Intl.DateTimeFormat('en',{month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(`${selectedDay}T00:00:00Z`))}`:
  `${Number(selectedDay.slice(5,7))} 月 ${Number(selectedDay.slice(8))} 日安排`;
 const examples=!weekTasks.length&&start===planWeekStart(today)?examplesByWeekday.map(example=>({...example,date:days[example.weekday]})):[];
 const dayExample=examples.find(example=>example.date===selectedDay);
 const showDay=(day,event,nextTab='day')=>{
  if(!dayOnly||day!==selectedDay)motion.capture(day,event,{restoreFocus:event?.currentTarget?.classList.contains('schedule-day-more')});
  view({dayOnly:true,selectedDay:day,anchor:day});setTab(nextTab);setEdit(null);setError('');
 };
 const showWeek=event=>{if(!dayOnly)return;motion.capture(selectedDay,event,{restoreFocus:event?.currentTarget?.classList.contains('day-return')});view({dayOnly:false});setEdit(null);setError('');};
 const navigate=(amount,event)=>{const next=addPlanDays(dayOnly?selectedDay:anchor,amount*(dayOnly?1:7));if(dayOnly)showDay(next,event);else{view({anchor:next,selectedDay:addPlanDays(selectedDay,amount*7)});setEdit(null);}};
 const selectTab=(key,focus=false)=>{setTab(key);setEdit(null);setError('');if(focus)requestAnimationFrame(()=>document.getElementById(`schedule-tab-${key}`)?.focus({preventScroll:true}));};
 const closeEditor=()=>{setEdit(null);setError('');requestAnimationFrame(()=>{const target=origin.current;const fallback=motion.frames.current.get(selectedDay)?.querySelector('button');(target?.isConnected&&target.getClientRects().length?target:fallback)?.focus({preventScroll:true});});};
 useEffect(()=>{
  let frame;
  const reveal=hash=>{const key=Object.keys(panelIds).find(key=>'#'+panelIds[key]===hash);if(key){view({dayOnly:true,anchor:currentDay.current});setTab(key);setEdit(null);frame=requestAnimationFrame(()=>{calendar.current?.scrollIntoView({block:'nearest'});document.getElementById(panelIds[key])?.focus({preventScroll:true});});}else if(hash==='#weekly-actions')calendar.current?.scrollIntoView({block:'start'});};
  const onHash=()=>reveal(location.hash),onAnchor=e=>{const href=e.target.closest?.('a[href]')?.getAttribute('href');if(Object.values(panelIds).some(id=>href==='#'+id))reveal(href);};
  onHash();window.addEventListener('hashchange',onHash);document.addEventListener('click',onAnchor);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('hashchange',onHash);document.removeEventListener('click',onAnchor);};
 },[]);
 useEffect(()=>{if(edit)editor.current?.scrollIntoView({block:'nearest'});},[edit]);
 const choose=(t,event)=>{origin.current=event?.currentTarget;if(!dayOnly){showDay(t.due||selectedDay,event);setTab('day');}setGoalMessage('');setEdit({kind:'task',id:t.id,version:t.version||1,due:t.due||'',planVersion:s.planVersion});setDateDraft(t.due||selectedDay);setError('');};
 const save=async e=>{
  e.preventDefault();if(!selected||saving)return;
  if((selected.version||1)!==edit.version||(selected.due||'')!==edit.due){setError('任务版本或日期已变化，请取消后重新选择，未覆盖原记录。');return;}
  setSaving(true);setError('');
  const base={taskVersion:edit.version,planVersion:edit.planVersion},draft={...taskEditDraft(selected),due:dateDraft};
  try{
   if(command)await command('task.edit',{taskId:selected.id,...base,draft,confirmation:'EDIT_TASK'});
   else update(applyTaskEdit(s,selected.id,draft,base));
   closeEditor();
  }catch(error){setError(error.code?authMessage(error.code):error.message);}finally{setSaving(false);}
 };
 const taskCard=(t,state=taskCalendarState(t))=>{
  const time=t.scheduleTime??records?.taskMeta[t.id]?.time;
  return <button key={t.id} data-task-id={t.id} type="button" className="schedule-task" data-status={t.status} data-calendar-state={state} aria-pressed={selected?.id===t.id} onClick={e=>choose(t,e)}><small className="schedule-task-state">{statusLabels[state]}</small><span translate="no">{taskCopy(t,'title')}</span><small className="schedule-task-effort"><ControlIcon name="clock" size={13}/>{t.due&&time?<time>{time} · </time>:null}预计 {t.hours} 小时</small></button>;
 };
 const chooseGoal=(goal,event)=>{origin.current=event?.currentTarget;setGoalMessage('');if(!dayOnly){showDay(goal.schedule?.date||selectedDay,event);setTab('day');}setEdit({kind:'goal',id:goal.id,version:goal.version});setDateDraft(goal.schedule?.date||'');setTimeDraft(goal.schedule?.time||'');setError('');};
 const saveGoal=async e=>{e.preventDefault();if(saving)return;setSaving(true);try{const persisted=await store(prev=>schedulePeriodGoal(prev,edit,{date:dateDraft,time:timeDraft}));setGoalMessage(persisted?'目标安排已更新。':'目标排期已更新，本次改动暂未写入本机。');closeEditor();}catch(e){setError(e.code?authMessage(e.code):e.message);}finally{setSaving(false);}};
 const goalCard=(goal,state)=><button key={goal.id} data-calendar-goal={goal.id} type="button" className="schedule-task" data-calendar-state={state} aria-pressed={selectedGoal?.id===goal.id} onClick={e=>chooseGoal(goal,e)}><small className="schedule-task-state">{statusLabels[state]}</small><span translate="no">{goal.title}</span><small className="schedule-task-effort"><ControlIcon name="clock" size={13}/>{goal.schedule?.time||'时间待定'}</small></button>;
 const card=item=>item.kind==='goal'?goalCard(item.record,item.state):taskCard(item.record,item.state);
 const exampleCard=example=><article className="schedule-task" data-calendar-example data-calendar-state={example.state}><small className="schedule-task-state">{statusLabels[example.state]}</small><span>{example.title}</span></article>;
 const goalEditor=selectedGoal&&<section ref={editor} className="schedule-editor" aria-label="目标日期调整"><header><h3>调整目标安排</h3><button className="schedule-close" aria-label="关闭目标日期调整" onClick={closeEditor}><ControlIcon name="close" size={16}/></button></header><div className="schedule-editor-content"><div><h4 translate="no">{selectedGoal.title}</h4><p className="schedule-selected-meta">截止日期：{selectedGoal.due}</p><p>{command?'目标安排同步到账户，截止日期单独保留。':'目标安排保存在本机，调整计划日期不改变截止日期。'}</p></div><form onSubmit={saveGoal}><label className="field"><span>目标计划日期（可留空）</span><LocalizedDateInput key={selectedGoal.id+':date:'+fieldReset} aria-label="日历目标计划日期" value={dateDraft} onValueChange={setDateDraft}/></label><label className="field"><span>目标计划时间（可选）</span><LocalizedDateInput key={selectedGoal.id+':time:'+fieldReset} aria-label="日历目标计划时间" type="time" value={timeDraft} onValueChange={setTimeDraft}/></label>{error&&<p className="error" role="alert">{error}</p>}<div className="actions"><button type="submit" className="primary" disabled={saving}>保存目标安排</button><button type="button" onClick={closeEditor}>取消改期</button><button type="button" onClick={()=>{setDateDraft('');setTimeDraft('');setFieldReset(count=>count+1);}}>移回未排期</button></div></form></div></section>;
 const taskEditor=selected&&<section ref={editor} className="schedule-editor" aria-label="选中任务日期调整"><header><h3>调整任务日期</h3><button className="schedule-close" aria-label="关闭任务日期调整" onClick={closeEditor}><ControlIcon name="close" size={16}/></button></header><div className="schedule-editor-content"><div><h4 translate="no">{taskCopy(selected,'title')}</h4><p className="schedule-selected-meta">{selected.status} · {selected.association} · 预计 {selected.hours} 小时</p><div className="schedule-detail-links">{link(taskRoute(s,selected),stoppedTask(selected)?'查看暂停原因与恢复入口 →':selected.status==='完成'?'查看任务成果 →':'进入该任务实践 →')}<button onClick={()=>open('taskEdit',{taskId:selected.id})}>编辑完整安排</button><button onClick={()=>open('task',{taskId:selected.id})}>任务详情 / 状态</button></div></div><form onSubmit={save}><label className="field"><span>计划日期（可留空）</span><LocalizedDateInput key={selected.id+':date:'+fieldReset} aria-label="任务计划日期" value={dateDraft} onValueChange={setDateDraft}/></label>{error&&<p className="error" role="alert">{error}</p>}<div className="actions"><button type="submit" className="primary">保存日期变更</button><button type="button" onClick={closeEditor}>取消改期</button><button type="button" onClick={()=>{setDateDraft('');setFieldReset(count=>count+1);}}>移回未排期</button></div></form></div></section>;
 return <section id="weekly-actions" className="task-schedule schedule-workspace" aria-labelledby="schedule-heading">
  <div className="schedule-caption">
   <div><h2 id="schedule-heading">{dayOnly?'本日日程':'本周日程'}</h2>
    <p>{dayOnly?'查看选定日期的安排，切换至周视图可查看全周。':'点击日期展开当天安排，返回本周查看全局。'}</p></div>
   <SegmentedControl as="div" className="calendar-mode-switch" role="group" aria-label="日程显示范围">
    <button type="button" key="week" aria-pressed={!dayOnly} onClick={showWeek}>周</button>
    <button type="button" key="day" aria-pressed={dayOnly} onClick={e=>{if(!dayOnly)showDay(days.includes(selectedDay)?selectedDay:anchor,e);}}>日</button>
   </SegmentedControl>
  </div>
  <div className="schedule-layout">
   <ScheduleTimeBudget key={start} s={s} date={dayOnly?selectedDay:anchor} dayOnly={dayOnly} update={update} command={command} precheck={precheck}/>
   <section ref={calendar} className="calendar-area" aria-label="任务日期日历" onKeyDown={e=>{if(e.key==='Escape'&&dayOnly){e.preventDefault();if(edit)closeEditor();else{showWeek({detail:0});motion.frames.current.get(selectedDay)?.querySelector('button')?.focus({preventScroll:true});}}}}>
    <header className="calendar-toolbar"><div className="calendar-date-nav"><button aria-label={dayOnly?'上一天':'上一周'} onClick={e=>navigate(-1,e)}>←</button><span>{dayOnly?`${selectedDay.slice(0,4)}${getLanguage()==='en'?'':'年'} ${selectedDay.slice(5).replace('-','/')} ${weekday(selectedDay)}`:`${start.slice(0,4)}${getLanguage()==='en'?'':'年'} ${start.slice(5).replace('-','/')} — ${days[6].slice(5).replace('-','/')}`}</span><button aria-label={dayOnly?'下一天':'下一周'} onClick={e=>navigate(1,e)}>→</button><button onClick={e=>{if(dayOnly)showDay(today,e);else{view({anchor:today,selectedDay:today});setEdit(null);}}}>今天</button></div></header>
    <div className="calendar-range-summary"><span>{rangeSummary}</span><span>{(dayOnly?dayExample:examples.length)?'参考日程 · 尚未排期':'按日期安排 · 预计投入另计'}</span></div>
    <div ref={motion.scroller} className="calendar-scroll" data-mode={dayOnly?'day':'week'} role="region" aria-label={dayOnly?'当日安排工作区':'可横向浏览的周日程'} tabIndex={dayOnly?-1:0}>
     <div ref={motion.stage} className={`week-grid calendar-stage ${dayOnly?'is-day':''}`} data-mode={dayOnly?'day':'week'}>
      {days.map(day=>{const dated=weekTasks.filter(item=>item.date===day),example=examples.find(item=>item.date===day);return <section key={day} data-date={day} hidden={dayOnly&&day!==selectedDay} className={`schedule-date-tile ${day===selectedDay?'selected-day':''} ${day===today?'today-column':''}`}>
       <div className="calendar-day-frame" data-motion-date={day} ref={node=>{if(node)motion.frames.current.set(day,node);else motion.frames.current.delete(day);}}><button className="calendar-day" data-button-motion="off" aria-label={`${day} ${weekday(day)}，${dated.length} 项安排${dayOnly?'，返回周视图':''}`} aria-pressed={day===selectedDay} onClick={e=>dayOnly?showWeek(e):showDay(day,e)}><span className="calendar-day-month">{Number(day.slice(5,7))} 月</span><span>{weekday(day)}</span><strong>{day.slice(8)}</strong><small>{day===today?'今天':`${dated.length} 项`}</small></button></div>
       <div className="calendar-day-content">{dated.slice(0,2).map(card)}{example&&exampleCard(example)}{!dated.length&&!example&&<p className="day-empty">暂未安排</p>}{dated.length>2&&<button className="schedule-day-more" onClick={e=>showDay(day,e)}>查看其余 {dated.length-2} 项 →</button>}</div>
       {dayOnly&&<div className="day-rail"><button className="day-return" onClick={showWeek}>← 返回本周</button></div>}
      </section>;})}
      <div className="day-workbench" hidden={!dayOnly} role="region" aria-labelledby="day-workbench-heading">
       <header className="day-workbench-heading"><h3 id="day-workbench-heading">{dailyScheduleTitle}</h3><p>查看已有安排，或从待安排任务中选择。</p></header>
       <SegmentedControl as="div" role="tablist" className="day-task-tabs" aria-label="当日任务分类">{[['day','当日',dayTasks.length],['undated','待安排',undated.length],['review','复查',overdue.length+blocked.length]].map(([key,label,count])=><button key={key} role="tab" id={`schedule-tab-${key}`} className={tab===key?'selected':''} aria-selected={tab===key} aria-controls={panelIds[key]} tabIndex={tab===key?0:-1} onClick={()=>selectTab(key)}>{label}<span>{count}</span></button>)}</SegmentedControl>
       {taskEditor}{goalEditor}{goalMessage&&<p className="day-panel-note" role="status">{goalMessage}</p>}
       <section id="schedule-selected-day" role="tabpanel" aria-labelledby="schedule-tab-day" tabIndex={0} hidden={tab!=='day'} className="day-task-panel"><div className="schedule-task-list">{dayExample&&exampleCard(dayExample)}{dayTasks.length?dayTasks.map(card):<div className="day-panel-empty"><p>{dayExample?'暂无实际安排。':'当天还没有安排。'}</p>{undated.length?<button onClick={()=>selectTab('undated',true)}>从 {undated.length} 项待安排任务中选择 →</button>:<button onClick={()=>precheck()}>安排一次行动 →</button>}</div>}</div></section>
       <section id="schedule-undated" role="tabpanel" aria-labelledby="schedule-tab-undated" tabIndex={0} hidden={tab!=='undated'} className="day-task-panel"><p className="day-panel-note">选择任务后可安排到 {Number(selectedDay.slice(5,7))} 月 {Number(selectedDay.slice(8))} 日，保存后生效。</p><div className="schedule-task-list">{undated.length?undated.map(card):<div className="day-panel-empty"><p>暂无未排期任务。</p><button onClick={()=>precheck()}>安排一次行动 →</button></div>}</div></section>
       <section id="schedule-overdue" role="tabpanel" aria-labelledby="schedule-tab-review" tabIndex={0} hidden={tab!=='review'} className="day-task-panel"><div className="schedule-task-list">{overdue.length>0&&<><p>计划日期已过</p>{overdue.map(task=>taskCard(task))}</>}{blocked.length>0&&<><p>行动受阻，查看任务说明</p>{blocked.map(task=>taskCard(task))}</>}{!overdue.length&&!blocked.length&&<div className="day-panel-empty"><p>暂无已过日期或受阻的活动任务。</p></div>}</div></section>
      </div>
     </div>
    </div>
    {!dayOnly&&<div className="week-task-shortcuts"><span>{weekTasks.length?'选中一天，集中查看和安排任务。':'本周还没有排期，选中一天开始安排。'}</span><button onClick={e=>showDay(selectedDay,e,'undated')}>未排期 {undated.length} 项 →</button><button onClick={e=>showDay(selectedDay,e,'review')}>需复查 {overdue.length+blocked.length} 项 →</button></div>}
   </section>
  </div>
 </section>;
}
