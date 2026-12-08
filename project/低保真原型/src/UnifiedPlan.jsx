import React,{useId,useLayoutEffect,useRef,useState} from 'react';
import PlanSchedule from './PlanSchedule';
import {planDateAt,planTimeZone} from './plan-budget';
import PlanStructureDisclosure from './PlanStructureDisclosure';
import ControlIcon from './ControlIcon';
import ProductIcon from './ProductIcon';
import {PlanCardPattern,PlanContextDecoration} from './PlanDecoration';
import PlanStage from './PlanStage';
import PlanGoalDetail from './PlanGoalDetail';
import PlanGoalEditorPage from './PlanGoalEditorPage';
import PlanSchedulerPage from './PlanSchedulerPage';
import PlanTaskDetail from './PlanTaskDetail';
import PlanLegacyImport from './PlanLegacyImport';
import usePlanStageRecords from './usePlanStageRecords';
import {taskCopy} from './native-task-copy.js';
import {goalPeriods,planStatusGroups,stageTaskGroups} from './plan-stage-model';
import {displayPublicText} from './i18n/render';
import './unified-plan.css';
import './schedule-day.css';

const planStatuses=[
 {id:'actions',label:'待行动',empty:'当前没有待行动任务。'},
 {id:'progress',label:'进行中',empty:'当前没有进行中的任务。'},
 {id:'completed',label:'已完成',empty:'当前没有已完成的任务。'},
];
const previewLimit=3;
// The narrowest point of the leading edge in plan-wave-mask.svg.
const waveFront=303.5/320;

function PlanWaveCard({id,label,count,selected,waveActive,panelId,onSelect,buttonRef}){
 const coverRef=useRef(null),labelRef=useRef(null);
 useLayoutEffect(()=>{
  if(!waveActive)return;
  const cover=coverRef.current,label=labelRef.current;
  let frame;
  const checkCoverage=()=>{
   const {left,width}=cover.getBoundingClientRect();
   if(left+width*waveFront>=label.getBoundingClientRect().right){
    label.dataset.waveCovered='';
   }else{
    frame=requestAnimationFrame(checkCoverage);
   }
  };
  frame=requestAnimationFrame(checkCoverage);
  return ()=>{
   cancelAnimationFrame(frame);
   delete label.dataset.waveCovered;
  };
 },[waveActive]);
 return <li className="plan-summary-row" data-plan-card={id}>
  <button ref={buttonRef} type="button" className="plan-wave-card plan-status-card" data-button-motion="off" data-wave-active={waveActive} onClick={()=>onSelect(id)}
   aria-pressed={selected} aria-controls={panelId} aria-label={`${displayPublicText(label)} ${count} ${displayPublicText('项')}`}>
   <span className="plan-wave-base" aria-hidden="true"><PlanCardPattern tone="blue"/></span>
   <span ref={coverRef} className="plan-wave-cover" aria-hidden="true"><span className="plan-wave-content"><PlanCardPattern tone="yellow"/></span></span>
   <span className="plan-wave-details" aria-hidden="true">
    <span className="plan-wave-label-slot">
     <span ref={labelRef} className="plan-wave-label">{selected&&<ControlIcon name="check" size={16}/>}<span>{label}</span></span>
    </span>
    <span className="plan-summary-count"><strong>{count}</strong><span>项</span></span>
   </span>
  </button>
 </li>;
}

function PlanOverview({groups,show,link}){
 const [{id:selected,activated},setSelection]=useState({id:'actions',activated:false});
 const panelId=useId(),selectedButton=useRef(null);
 const selectStatus=id=>setSelection({id,activated:true});
 const status=planStatuses.find(item=>item.id===selected);
 const {tasks,goals}=groups[selected];
 const hasMore=tasks.length>previewLimit;
 const open=(event,taskId)=>show(selected,event,{
  fallback:selectedButton.current,
  focusSelector:taskId===undefined?undefined:`[data-stage-task="${CSS.escape(taskId)}"] .plan-detail-item-toggle`,
 });
 return <section className="plan-context" aria-labelledby="plan-context-heading">
  <span className="plan-context-illustration" aria-hidden="true">
   <PlanContextDecoration/>
   <ProductIcon name="calendar" size={72}/>
  </span>
  <div className="plan-context-heading"><h2 id="plan-context-heading">我的计划</h2></div>
  <div className="plan-context-explorer">
   <ul className="plan-context-records" aria-label="计划状态">
    {planStatuses.map(item=>{
     const group=groups[item.id],active=item.id===selected;
     return <PlanWaveCard key={item.id} {...item} count={group.tasks.length+group.goals.length}
      selected={active} waveActive={active&&activated} panelId={panelId} onSelect={selectStatus} buttonRef={active?selectedButton:undefined}/>;
    })}
   </ul>
   <section className="plan-context-preview" id={panelId} aria-label={displayPublicText(status.label)}>
    {tasks.length>0?<ul className="plan-preview-list">
     {tasks.slice(0,previewLimit).map(task=><li key={task.id}>
      <button className="plan-preview-task" type="button" data-disclosure-trigger="" onClick={event=>open(event,task.id)}>
       <span translate="no">{taskCopy(task,'title')}</span><ControlIcon name="arrow" size={16}/>
      </button>
     </li>)}
    </ul>:<div className="plan-preview-empty"><p>{status.empty}</p></div>}
    {(goals.length>0||hasMore)&&<div className="plan-preview-footer">
     {goals.length>0&&<button type="button" className="plan-preview-goals" data-disclosure-trigger="" onClick={event=>open(event)}>查看目标</button>}
     {hasMore&&<button type="button" className="plan-preview-more" data-disclosure-trigger="" onClick={event=>open(event)}>查看更多<ControlIcon name="arrow" size={16}/></button>}
    </div>}
   </section>
  </div>
  <nav className="plan-context-next">{link('/plan/schedule','编辑计划','button plan-context-button')}</nav>
 </section>;
}

export default function UnifiedPlan({s,open,link,go,goalEditing=false,goalEditPeriod,goalView,scheduling=false,scheduleGoalId,scheduleTaskId,calendarDate,precheck,startTask,update,command,storageScope='local'}){
 const today=planDateAt(Date.now(),planTimeZone(s)),{records,store,storageStatus,migration}=usePlanStageRecords(storageScope,{command,accountRecords:s.planRecords,tasks:s.tasks});
 const live=!!command;
 if(goalEditing)return <><PlanLegacyImport migration={migration}/><PlanGoalEditorPage {...{s,open,link,today,records,store,storageStatus,live}} period={goalEditPeriod}/></>;
 if(scheduling)return <><PlanLegacyImport migration={migration}/><PlanSchedulerPage {...{s,records,store,storageStatus,update,command,link,precheck}} goalId={scheduleGoalId} taskId={scheduleTaskId}/></>;
 const groups=planStatusGroups(s,records),{review}=stageTaskGroups(s,records,today),reviewIds=new Set(review.map(task=>task.id));
 const back=onBack=>goalView?()=>go('/plan'):onBack;
 const taskView=(id,title,{tasks,goals},reviewTasks=false)=>({id,title,render:(onBack,entry)=><PlanTaskDetail {...{s,today,records,store,storageStatus,update,command,link,tasks,goals,reviewTasks,entry}} onBack={back(onBack)} view={id}/>});
 const views=[
  ...goalPeriods.map(period=>({id:period.id,title:period.title,render:onBack=><PlanGoalDetail {...{today,records,storageStatus,link}} onBack={back(onBack)} period={period.id}/>})),
  ...planStatuses.map(({id,label})=>taskView(id,label,groups[id],id!=='completed'&&groups[id].tasks.some(task=>reviewIds.has(task.id)))),
  taskView('review','待复查',{tasks:review}),
 ];
 const initialView=views.some(view=>view.id===goalView)?goalView:'overview';
 return <div className="unified-plan">
  <PlanLegacyImport migration={migration}/>
  <PlanStage key={initialView} views={views} initialView={initialView}>{show=>
   <PlanOverview {...{groups,show,link}}/>
  }</PlanStage>
  {s.taskDraft&&<div className="plan-draft-strip"><ControlIcon name="file"/><div><strong>有一份未开始的行动草稿</strong><span translate="no">{s.taskDraft.title}</span></div><button onClick={()=>open('precheck',s.taskDraft)}>恢复预检草稿</button></div>}
  <PlanSchedule key={calendarDate||'calendar'} s={s} update={update} command={command} link={link} open={open} precheck={precheck} records={records} store={store} calendarDate={calendarDate}/>
  <PlanStructureDisclosure s={s} update={update} precheck={precheck} startTask={startTask} link={link}/>
 </div>;
}
