import React,{useId,useState} from 'react';
import ProductIcon from './ProductIcon';
import DisclosureContent from './DisclosureContent';
import {displayPublicText} from './i18n/render';
import {goalPeriods,updateGoalProgress} from './plan-stage-model';
import {DetailEditor,DetailField,useInlineReveal} from './PlanDetailShared';
import {authMessage} from './auth-contract';

export default function PlanGoalActionItem({goal,records,store,link,expanded,hidden,onToggle,onNotice,readOnly=false}){
 const key='action-goal:'+goal.id,draft=records.drafts[key],[error,setError]=useState(''),formRef=useInlineReveal(!readOnly&&expanded&&!!draft);
 const panelId=useId();
 const setDraft=next=>{setError('');store(prev=>({...prev,drafts:{...prev.drafts,[key]:next}}));};
 const toggle=()=>{if(!readOnly&&!expanded&&!draft)setDraft({version:goal.version,progress:goal.progress});onToggle();};
 const scheduleUrl='/plan/schedule?goal='+encodeURIComponent(goal.id);
 const scheduleLabel=goal.schedule?.date?'调整排期':'去排期';
 const scheduleLink=link?link(scheduleUrl,scheduleLabel,'plan-detail-button'):<a href={scheduleUrl} className="plan-detail-button">{scheduleLabel}</a>;
 const save=async e=>{e.preventDefault();try{
  if(draft.progress==='')throw Error('请填写 0–100 的本人目标进度。');
  const persisted=await store(prev=>{const next=updateGoalProgress(prev,goal.id,Number(draft.progress),draft.version);return{...next,drafts:{...next.drafts,[key]:null}};});
  onToggle();onNotice(persisted?'本人目标进度已保存。':'本人目标进度已更新，本次改动暂未写入本机。');
 }catch(e){setError(e.code?authMessage(e.code):e.message);}};
 return <li className={`plan-detail-item${expanded?' is-editing':''}`} data-stage-goal={goal.id} data-action-goal={goal.id} hidden={hidden}>
  <div className="plan-detail-item-head"><button type="button" className="plan-detail-item-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={toggle}><ProductIcon name="chevronDown" size={15}/><span translate="no">{goal.title}</span></button><span className="plan-detail-pill" data-state={readOnly?'done':'active'}>{readOnly?'已完成':goal.progress>0?'进行中':'待开始'}</span></div>
  <div className="plan-detail-meta"><span>{goalPeriods.find(item=>item.id===goal.period)?.label}</span>{goal.schedule?.date?<><span>计划日期：{goal.schedule.date}</span><span>{goal.schedule.time||displayPublicText('时间待定')}</span></>:<span>未排期</span>}<span>截止日期：{goal.due}</span></div>
  {!expanded&&<div className="plan-goal-card-bottom"><div className="plan-goal-progress"><progress aria-label={`${displayPublicText('本人目标进度')} ${goal.progress}%`} max="100" value={goal.progress}/><span>{goal.progress}%</span></div><div className="plan-detail-actions"><button type="button" className="plan-detail-button" aria-expanded={false} aria-controls={panelId} onClick={toggle}>{readOnly?'查看完成记录':'记录目标进度'}</button>{!readOnly&&scheduleLink}</div></div>}
  <DisclosureContent id={panelId} open={expanded&&(readOnly||!!draft)} ref={formRef} className="plan-task-editor-host">
   {readOnly?<DetailEditor className="plan-completed-editor" title="查看完成记录" subtitle={goal.title} label="查看完成记录" actions={<button type="button" className="plan-detail-button" data-disclosure-trigger="" onClick={onToggle}>返回清单</button>}>
   <p className="plan-detail-note"><strong>本人目标进度</strong> {goal.progress}%</p>
   <p className="plan-detail-note" translate="no">{goal.notes||displayPublicText('尚未填写目标说明。')}</p>
   {goal.milestones.length>0&&<div><h4>关键里程碑</h4><ul className="plan-detail-milestones plan-goal-milestones-readonly">{goal.milestones.map(milestone=><li key={milestone.id}><span className="plan-detail-pill" data-state={milestone.done?'done':'active'}>{milestone.done?'已完成':'未完成'}</span><span translate="no">{milestone.title}</span></li>)}</ul></div>}
  </DetailEditor>:draft&&<DetailEditor title="记录目标进度" subtitle={goal.title} label="目标进度记录" onSubmit={save} error={error&&<div className="plan-detail-error" role="alert">{error}{error.includes('已变化')&&<button type="button" className="plan-detail-button" onClick={()=>setDraft({...draft,version:goal.version})}>保留输入，采用当前版本</button>}</div>} actions={<><button type="submit" className="plan-detail-button is-primary">保存目标进度</button><button type="button" className="plan-detail-button" data-disclosure-trigger="" onClick={onToggle}>返回清单</button></>}>
   <div className="plan-editor-three-fields"><DetailField label="本人目标进度（%）"><input aria-label="本人目标进度" type="number" min="0" max="100" value={draft.progress} onChange={e=>setDraft({...draft,progress:e.target.value})} required/></DetailField></div>
   <p className="plan-detail-note">进度由本人记录，不会改变关联任务的完成状态或核验结果。</p>
   {goal.notes&&<p className="plan-detail-note" translate="no">{goal.notes}</p>}
   <div className="plan-detail-actions">{scheduleLink}</div>
  </DetailEditor>}
  </DisclosureContent>
 </li>;
}
