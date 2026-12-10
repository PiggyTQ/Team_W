import React,{useEffect,useRef,useState} from 'react';
import LocalizedDateInput from './LocalizedDateInput';
import ControlIcon from './ControlIcon';
import ProductIcon from './ProductIcon';
import {CareerKnowledge} from './CatalogData';
import {StageStorageNote} from './PlanDetailShared';
import {activePlanTask,blankGoal,deletePeriodGoal,editableGoal,goalPeriods,operateStageTask,periodRange,planGoalStatus,planTaskStatus,savePeriodGoal,schedulePeriodGoal,taskEditDraft} from './plan-stage-model';
import {authMessage} from './auth-contract';
import {displayPublicText} from './i18n/render';
import {matchesTaskTitle,taskCopy} from './native-task-copy.js';
import './plan-scheduler.css';

const statusLinkLabels={actions:'查看待行动 →',progress:'查看进行中 →',completed:'查看已完成 →'};
const scheduleStatusLabels={pending:'待排期',scheduled:'已排期',completed:'已完成'};
const itemKey=item=>item?item.kind+':'+item.id:'';
const itemUrl=({kind,id})=>'/plan/schedule?'+kind+'='+encodeURIComponent(id);
const periodLabel=period=>goalPeriods.find(option=>option.id===period)?.label;
const errorText=error=>error.code?authMessage(error.code):error.message;

function PlanEditor({editor,today,busy,error,onChange,onSave,onCancel}){
 const {period,draft}=editor,range=periodRange(period,today);
 const name=useRef(null);
 const change=event=>onChange({[event.target.name]:event.target.value});
 useEffect(()=>{name.current?.focus({preventScroll:true});name.current?.scrollIntoView({block:'nearest'});},[]);
 return <>
  <div className="scheduler-detail-heading"><h2 id="scheduler-editor-title" className="scheduler-title">{draft.id?'编辑计划':'新增计划'}</h2></div>
  <form className="scheduler-form scheduler-editor" aria-labelledby="scheduler-editor-title" onSubmit={onSave}>
   <div className="scheduler-fields scheduler-editor-fields">
    <label className="scheduler-editor-wide"><span>计划名称</span><input ref={name} name="title" value={draft.title} onChange={change} maxLength={160} required disabled={busy}/></label>
    <label><span>优先级</span><select name="priority" value={draft.priority} onChange={change} disabled={busy}>
     {['高','中','低'].map(priority=><option key={priority} value={priority}>{priority}</option>)}
    </select></label>
    <label><span>截止日期</span><LocalizedDateInput name="due" min={range.start} max={range.end} value={draft.due} onValueChange={due=>onChange({due})} required disabled={busy}/></label>
    {draft.id&&<label><span>完成进度（%）</span><input name="progress" type="number" min="0" max="100" value={draft.progress} onChange={change} required disabled={busy}/></label>}
    <label className="scheduler-editor-wide"><span>计划说明（选填）</span><textarea name="notes" value={draft.notes} onChange={change} maxLength={4000} rows={3} disabled={busy}/></label>
    {period==='year'&&<label className="scheduler-editor-wide"><span>关键里程碑（每行一项）</span><textarea name="milestoneText" value={draft.milestoneText} onChange={change} maxLength={4000} rows={3} disabled={busy}/></label>}
   </div>
   {error&&<p className="scheduler-error" role="alert">{error}</p>}
   <div className="scheduler-form-actions">
    <button type="button" onClick={onCancel} disabled={busy}>取消</button>
    <button type="submit" className="scheduler-primary" disabled={busy}>{busy?'正在保存…':draft.id?'保存修改':'保存并加入待排期'}</button>
   </div>
  </form>
 </>;
}

export default function PlanSchedulerPage({s,records,store,storageStatus,update,command,link,go,precheck,today,goalId,taskId,addRequested,requestedPeriod}){
 const items=[...records.goals.map(goal=>({id:goal.id,kind:'goal',record:goal,date:goal.schedule?.date||'',time:goal.schedule?.time||'',active:goal.progress<100})),...s.tasks.filter(activePlanTask).map(task=>({id:task.id,kind:'task',record:task,date:task.due||'',time:task.scheduleTime??records.taskMeta[task.id]?.time??'',active:true}))];
 const requested=goalId?'goal:'+goalId:taskId?'task:'+taskId:'',find=key=>items.find(item=>itemKey(item)===key),initial=find(requested)||items.find(item=>item.active&&!item.date)||items.find(item=>item.active);
 const period=periodLabel(requestedPeriod)?requestedPeriod:'week';
 const [selected,setSelected]=useState(itemKey(initial)),[filter,setFilter]=useState(initial?.date?'scheduled':'pending'),[query,setQuery]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[savedDate,setSavedDate]=useState('');
 const [scheduleReset,setScheduleReset]=useState(0);
 const [editor,setEditor]=useState(null),[planNotice,setPlanNotice]=useState(''),[pendingDelete,setPendingDelete]=useState(null);
 const detail=useRef(null),listPanel=useRef(null),addButton=useRef(null),editButton=useRef(null),deleteButton=useRef(null),internalSelection=useRef(null);
 const newEditor=()=>{
  const blank=blankGoal(period,today),stored=records.drafts[period+'-goal'],range=periodRange(period,today);
  const saved=stored&&!stored.id?{...blank,...stored,due:stored.due>=range.start&&stored.due<=range.end?stored.due:blank.due}:blank;
  return {period,draft:saved};
 };
 useEffect(()=>{const heading=document.querySelector('.screen-heading h1');if(heading&&!addRequested){heading.tabIndex=-1;heading.focus({preventScroll:true});}},[]);
 useEffect(()=>{
  if(internalSelection.current===requested&&!addRequested){internalSelection.current=null;return;}
  internalSelection.current=null;
  setSelected(itemKey(initial));setFilter(initial?.date?'scheduled':'pending');setQuery('');setMessage('');setError('');setPlanNotice('');setPendingDelete(null);
  setEditor(addRequested?newEditor():null);
 },[requested,addRequested,period]);
 const item=find(selected),record=item?.record,draftKey=item?'schedule-'+item.kind+':'+item.id:'',base=item?.kind==='goal'?{version:record.version}:{base:{taskVersion:record?.version||1,planVersion:s.planVersion}},draft=item?(records.drafts[draftKey]||{...base,date:item.date,time:item.time}):null;
 const statusView=item?(item.kind==='goal'?planGoalStatus(record):planTaskStatus(record)):null;
 const scheduleStatus=statusView==='completed'?'completed':item?.date?'scheduled':'pending';
 const manageable=item?.kind==='goal'&&record.periodStart===periodRange(record.period,today).start;
 const pending=items.filter(entry=>entry.active&&!entry.date),scheduled=items.filter(entry=>entry.date),visible=(filter==='pending'?pending:scheduled).filter(entry=>matchesTaskTitle(entry.record,query));
 const clearMessages=()=>{setMessage('');setError('');setPlanNotice('');setPendingDelete(null);};
 const setDraft=patch=>{setError('');setMessage('');setPlanNotice('');store(prev=>({...prev,drafts:{...prev.drafts,[draftKey]:{...draft,...patch}}}));};
 const changeFilter=next=>{setFilter(next);setQuery('');clearMessages();setEditor(null);setSelected(itemKey((next==='pending'?pending:scheduled)[0]));};
 const focusDetail=(always=false)=>requestAnimationFrame(()=>{
  const panel=detail.current,list=listPanel.current;
  if(!panel||!list||!always&&panel.getBoundingClientRect().top<list.getBoundingClientRect().bottom)return;
  panel.focus({preventScroll:true});panel.scrollIntoView({block:'nearest'});
 });
 const selectEntry=(event,entry)=>{
  if(busy){event.preventDefault();return;}
  link(itemUrl(entry),'').props.onClick?.(event);
  if(!event.defaultPrevented)return;
  setSelected(itemKey(entry));clearMessages();setEditor(null);focusDetail();
 };
 const openPlan=goal=>{
  clearMessages();
  if(!goal){setEditor(newEditor());return;}
  const stored=records.drafts[goal.period+'-goal'];
  const draft=stored?.id===goal.id&&stored.version===goal.version?{...editableGoal(goal),...stored}:editableGoal(goal);
  setEditor({period:goal.period,draft});
 };
 const cancelEditor=()=>{
  setEditor(null);setError('');
  const trigger=editor.draft.id?editButton:addButton;
  requestAnimationFrame(()=>trigger.current?.focus());
 };
 const changeEditor=patch=>{
  setError('');
  setEditor(previous=>({...previous,draft:{...previous.draft,...patch}}));
 };
 const savePlan=async event=>{
  event.preventDefault();if(busy)return;
  const {period,draft}=editor,editing=!!draft.id;
  if(!draft.title.trim()){
   setError('请填写计划名称。');
   event.currentTarget.elements.namedItem('title')?.focus();
   return;
  }
  setBusy(true);clearMessages();
  let saved;
  try{
   const persisted=await store(previous=>{
    const next=savePeriodGoal(previous,period,today,draft);
    saved=editing?next.goals.find(goal=>goal.id===draft.id):next.goals.at(-1);
    const oldKey=period+'-goal',oldDraft=previous.drafts[oldKey];
    return oldDraft&&(editing?oldDraft.id===draft.id:!oldDraft.id)?{...next,drafts:{...next.drafts,[oldKey]:null}}:next;
   });
   setEditor(null);
   if(editing){setPlanNotice(persisted?'计划已更新。':'计划已更新，本次改动仅在当前页面保留。');}
   else {
    const entry={kind:'goal',id:saved.id},key=itemKey(entry);
    setSelected(key);setFilter('pending');setQuery('');
    setPlanNotice(persisted?'计划已保存，并加入待排期。':'计划已加入待排期，本次改动仅在当前页面保留。');
    if(go){internalSelection.current=key;go(itemUrl(entry),{preserveScroll:true});}
   }
   focusDetail(true);
  }catch(failure){setError(errorText(failure));}finally{setBusy(false);}
 };
 const remove=async()=>{
  if(busy||!manageable)return;
  setBusy(true);setError('');setMessage('');
  try{
   const persisted=await store(previous=>deletePeriodGoal(previous,record.period,today,pendingDelete));
   const entry=[...(filter==='pending'?pending:scheduled),...(filter==='pending'?scheduled:pending)].find(candidate=>itemKey(candidate)!==selected);
   const key=itemKey(entry);
   setPendingDelete(null);setSelected(key);setFilter(entry?.date?'scheduled':'pending');setQuery('');
   setPlanNotice(persisted?'计划已删除。':'计划已删除，本次改动仅在当前页面保留。');
   if(go&&requested!==key){internalSelection.current=key;go(entry?itemUrl(entry):'/plan/schedule',{preserveScroll:true});}
   focusDetail(true);
  }catch(failure){setError(errorText(failure));}finally{setBusy(false);}
 };
 const saveSchedule=async event=>{event.preventDefault();if(!item||busy)return;setBusy(true);clearMessages();try{
  if(!draft.date)throw Error('请选择执行日期。');
  if(draft.time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(draft.time))throw Error('请选择有效的执行时间。');
  let persisted;
  if(item.kind==='goal')persisted=await store(prev=>schedulePeriodGoal(prev,{id:item.id,version:draft.version},draft));
  else {
   const edit={...taskEditDraft(record),due:draft.date,...(command?{scheduleTime:draft.time}:{})};
   const next=operateStageTask(s,item.id,'schedule',{base:draft.base,draft:edit});
   if(command){
    await command('task.edit',{taskId:item.id,...draft.base,draft:edit,confirmation:'EDIT_TASK'});
    persisted=store(prev=>({...prev,drafts:{...prev.drafts,[draftKey]:null}}));
   }else{
    update(next);
    persisted=store(prev=>({...prev,taskMeta:{...prev.taskMeta,[item.id]:{...prev.taskMeta[item.id],time:draft.time}},drafts:{...prev.drafts,[draftKey]:null}}));
   }
  }
  setFilter('scheduled');setQuery('');setSavedDate(draft.date);
  const savedMessage=statusView==='actions'?'排期已保存，可在待行动和日历中查看。':'排期已保存，可在我的计划和日历中查看。';
  setMessage(persisted?savedMessage:'排期已更新，本次改动仅在当前页面保留。');
 }catch(failure){setError(errorText(failure));}finally{setBusy(false);}};
 return <section className="plan-scheduler" aria-label="计划排期">
  <div className="scheduler-navigation">
   {link('/plan',<><ControlIcon name="arrow" size={16}/>返回目标与行动计划</>)}
   <span className="scheduler-local">{command?'排期同步到账户':'计划与排期保存在本机'}</span>
  </div>
  <StageStorageNote status={storageStatus}/>
  {requested&&!find(requested)&&!editor&&<p className="scheduler-warning" role="status">指定计划已不存在，请从清单中重新选择。</p>}
  <div className="scheduler-layout">
   <aside ref={listPanel} className="scheduler-list-panel" aria-label="计划清单">
    <header className="scheduler-panel-heading"><h2>计划清单</h2><button ref={addButton} type="button" className="scheduler-add" onClick={()=>openPlan()} disabled={busy||!!editor&&!editor.draft.id}><ControlIcon name="plus" size={16}/>新增计划</button></header>
    <div className="scheduler-filters" role="group" aria-label="排期状态"><button type="button" aria-pressed={filter==='pending'} onClick={()=>changeFilter('pending')} disabled={busy}>待排期 <span>{pending.length}</span></button><button type="button" aria-pressed={filter==='scheduled'} onClick={()=>changeFilter('scheduled')} disabled={busy}>{displayPublicText('已排期')}{' '}<span>{scheduled.length}</span></button></div>
    <label className="scheduler-search"><ControlIcon name="search" size={17}/><input aria-label="搜索计划" placeholder="搜索计划名称" value={query} onChange={event=>setQuery(event.target.value)}/></label>
    <ul className="scheduler-list">{visible.map(entry=><li key={itemKey(entry)} data-schedule-goal={entry.kind==='goal'?entry.id:undefined} data-schedule-task={entry.kind==='task'?entry.id:undefined}>
     {React.cloneElement(link(itemUrl(entry),<>
      <span className="scheduler-row-copy">
       <strong translate="no">{taskCopy(entry.record,'title')}</strong>
       <span className="scheduler-row-meta">
        <span>{entry.kind==='goal'?periodLabel(entry.record.period):'行动任务'}</span>
        {entry.record.priority&&entry.record.priority!=='未排序'&&<span>优先级：{entry.record.priority}</span>}
       </span>
      </span>
      <span className="scheduler-row-trailing">
       {entry.date&&<span className="scheduler-row-date"><time dateTime={entry.date}>{entry.date}</time>{entry.time&&<span>{entry.time}</span>}</span>}
       <ControlIcon name="arrow" size={16}/>
      </span>
     </>),{'aria-current':!editor&&selected===itemKey(entry)?'true':undefined,onClick:event=>selectEntry(event,entry)})}
    </li>)}</ul>
    {!visible.length&&<div className="scheduler-empty-list"><ProductIcon name="calendar" size={28}/><p>{query?'没有匹配的计划。':filter==='pending'?'暂时没有待排期计划。':'暂时没有已排期计划。'}</p></div>}
   </aside>
   <section ref={detail} className="scheduler-detail" aria-label="排期详情" tabIndex={-1}>
     {editor?<PlanEditor {...{editor,today,busy,error}} onChange={changeEditor} onSave={savePlan} onCancel={cancelEditor}/>:
      !item?<>
       <header className="scheduler-detail-heading"><h2 className="scheduler-title">排期详情</h2></header>
       <div className="scheduler-empty"><ProductIcon name="calendar" size={36}/><p>选择一项计划开始排期</p></div>
      </>:<>
       <header className="scheduler-detail-heading">
        <h2 className="scheduler-title" translate="no">{taskCopy(record,'title')}</h2>
        <span className="scheduler-status" data-status={scheduleStatus}>{scheduleStatusLabels[scheduleStatus]}</span>
       </header>
       {item.kind==='goal'&&<>
        <dl className="scheduler-plan-facts">
         <div><dt>周期</dt><dd>{periodLabel(record.period)}</dd></div>
         <div><dt>优先级</dt><dd>{record.priority}</dd></div>
         <div><dt>截止日期</dt><dd><time dateTime={record.due}>{record.due}</time></dd></div>
        </dl>
        {record.notes&&<p className="scheduler-plan-notes" translate="no">{record.notes}</p>}
        {manageable&&<div className="scheduler-plan-actions"><button ref={editButton} type="button" onClick={()=>openPlan(record)} disabled={busy}>编辑计划</button><button ref={deleteButton} type="button" onClick={()=>{setError('');setPendingDelete({id:item.id,version:record.version});}} disabled={busy}>删除计划</button></div>}
        {pendingDelete?.id===item.id&&<div className="scheduler-error scheduler-remove" role="group" aria-label="删除计划确认"><p>确认删除这个计划？关联行动会保留，并解除关联。</p><div className="scheduler-plan-actions"><button type="button" autoFocus onClick={remove} disabled={busy}>确认删除</button><button type="button" onClick={()=>{setPendingDelete(null);setError('');deleteButton.current?.focus();}} disabled={busy}>取消删除</button></div></div>}
       </>}
       <form className="scheduler-form scheduler-date-form" aria-label="计划排期表单" onSubmit={saveSchedule}>
        <header className="scheduler-form-heading"><ProductIcon name="calendar" size={20} accent={false}/><h3>执行安排</h3></header>
        <div className="scheduler-fields"><label><span>执行日期</span><LocalizedDateInput key={itemKey(item)+':date:'+scheduleReset} aria-label="执行日期" value={draft.date} onValueChange={date=>setDraft({date})} required disabled={busy}/></label><label><span>执行时间（可选）</span><LocalizedDateInput key={itemKey(item)+':time:'+scheduleReset} aria-label="执行时间" type="time" value={draft.time} onValueChange={time=>setDraft({time})} disabled={busy}/></label></div>
        {error&&<div className="scheduler-error" role="alert">{error}{!pendingDelete&&/版本|已变化/.test(error)&&<button type="button" onClick={()=>setDraft(base)}>保留输入，采用当前版本</button>}</div>}
        <div className="scheduler-form-actions"><button type="button" disabled={busy} onClick={()=>{store(prev=>({...prev,drafts:{...prev.drafts,[draftKey]:null}}));setScheduleReset(count=>count+1);clearMessages();}}>重置输入</button><button type="submit" className="scheduler-primary" disabled={busy}>{busy?'正在保存…':'确认排期'}</button></div>
       </form>
       {message&&<div className="scheduler-success" role="status"><p>{message}</p><nav>{statusView?link('/plan?goalView='+statusView,statusLinkLabels[statusView]):link('/plan','返回目标与行动计划')}{link('/plan?calendarDate='+encodeURIComponent(savedDate)+'#weekly-actions','查看日历 →')}</nav></div>}
      </>}
     {planNotice&&<p className="scheduler-plan-notice" role="status">{planNotice}</p>}
   </section>
  </div>
  <CareerKnowledge career={s.goal||'data'} precheck={precheck} link={link}/>
 </section>;
}
