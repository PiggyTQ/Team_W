import {discussionRoute} from './assistant-task-model';
import React,{useEffect,useId,useRef,useState} from 'react';
import {apiRequest} from './auth-client';
import {authMessage} from './auth-contract';
import {useLanguage,displayPublicText} from './i18n/render';
import {discussionLocalKey} from './discussion-contract';
import {isPlanDate,planWeekStart} from './plan-budget';
import TaskArrangementFields from './TaskArrangementFields';
import {SourceText} from './DiscussionWorkbench';

export default function DiscussionDraftReview({id,state,workspace,link,update}){
 const language=useLanguage(),en=language==='en',tx=(z,e)=>en?e:z;
 const [saved,setSaved]=useState(null),[payload,setPayload]=useState(null),[preview,setPreview]=useState(null),[receipt,setReceipt]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [approvals,setApprovals]=useState([]),[reviewError,setReviewError]=useState('');
 const reviewDialog=useRef(null),reviewHeading=useRef(null),reviewHeadingId=useId();
 const mutation=useRef(null),request=useRef(null),current=useRef(null);current.current=payload;
 const conv=state.conversations.find(c=>c.id===saved?.conversationId),key=conv?.discussion?discussionLocalKey(state,conv.discussion):'';
 useEffect(()=>{const c=new AbortController();apiRequest('/api/agent/discussion-draftGet',{data:{id},signal:c.signal}).then(r=>{setSaved(r);setPayload(prev=>prev||r.payload);setReceipt(r.receipt);setPreview(null);}).catch(e=>{if(!c.signal.aborted)setError(authMessage(e.code,language));});return()=>{c.abort();request.current?.abort();};},[id,key]);
 const requiredDates=preview?.reviewedDateKeys||[];
 const reviewKey=requiredDates.find(date=>!approvals.some(approval=>approval.key===date));
 useEffect(()=>{setApprovals([]);setReviewError('');reviewDialog.current?.close();},[preview?.id]);
 useEffect(()=>{if(reviewDialog.current?.open)reviewHeading.current?.focus();},[reviewKey]);
 const change=next=>{setPayload(next);setPreview(null);setNotice('');};
 async function persist(){const next=payload.kind==='plan'?{...payload,budget:Number(payload.budget),edits:payload.edits.map(e=>({...e,hours:Number(e.hours)}))}:payload;const r=await apiRequest('/api/agent/discussion-draftSave',{data:{id,revision:saved.revision,payload:next},signal:request.current?.signal});setSaved(r);setPayload(r.payload);return r;}
 async function act(previewIt=false){if(busy)return;request.current=new AbortController();setBusy(true);setError('');try{await workspace.flush();const r=await persist();if(previewIt){const p=await apiRequest('/api/agent/discussion-preview',{data:{draftId:id,conversationId:r.conversationId,baseVersion:workspace.current().revision},signal:request.current.signal});mutation.current=crypto.randomUUID();setPreview(p);}else setNotice(tx('草稿已保存，原业务记录尚未改变。','Draft saved. Original business records are unchanged.'));}catch(e){if(!request.current?.signal.aborted)setError(authMessage(e.code,language));}finally{request.current=null;setBusy(false);}}
 async function apply(confirmedDays){
  if(busy||!preview)return;
  setBusy(true);setError('');setReviewError('');
  try{
   const pending=['save-error','expired'].includes(workspace.current().status)?await workspace.retry():null;
   const r=pending?.proposalId===preview.id?pending:await workspace.applyExternal(base=>{
    if(base.revision!==preview.baseVersion)throw {code:'VERSION_CONFLICT'};
    const approval=requiredDates.length?{confirmation:'APPLY_DISCUSSION_DATES',confirmedDays}:{confirmation:'APPLY_DISCUSSION'};
    return apiRequest('/api/agent/discussion-apply',{data:{id:preview.id,baseVersion:preview.baseVersion,mutationId:mutation.current,...approval}});
   });
   reviewDialog.current?.close();setReceipt(r);setPreview(null);
  }catch(e){(requiredDates.length?setReviewError:setError)(authMessage(e.code,language));}finally{setBusy(false);}
 }
 async function reviewDay(){
  if(busy||!preview||!reviewKey)return;
  request.current=new AbortController();setBusy(true);setReviewError('');
  try{
   const approval=await apiRequest('/api/agent/discussion-confirmDay',{data:{id:preview.id,baseVersion:preview.baseVersion,key:reviewKey,confirmation:'CONFIRM_DISCUSSION_DAY'},signal:request.current.signal});
   const next=[...approvals,approval];
   setApprovals(next);
   if(next.length===requiredDates.length)await apply(next);
  }catch(e){if(!request.current?.signal.aborted)setReviewError(authMessage(e.code,language));}finally{request.current=null;setBusy(false);}
 }
 if(!saved||!payload)return <p role="status">{error||tx('正在读取讨论草稿…','Loading discussion draft…')}</p>;
 const locked=!saved.valid||!!receipt;
 const originalDiscussion=link(discussionRoute(conv||{id:saved.conversationId,discussion:saved.context}),tx('返回同一讨论','Return to this discussion'));
 const backToDiscussion=React.cloneElement(originalDiscussion,{onClick:e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)update({conversationId:saved.conversationId});originalDiscussion.props.onClick?.(e);}});
 const reviewDateLabel=reviewKey==='budget'?tx('每周预算','Weekly budget'):reviewKey==='unscheduled'?tx('未排期','Unscheduled'):reviewKey;
 const reviewChanges=reviewKey&&reviewKey!=='budget'?preview.changes.filter(change=>[change.before.due,change.after.due].some(date=>(isPlanDate(date)?date:'unscheduled')===reviewKey)):[];
 const reviewAllocation=reviewKey&&preview.budget.allocations?.find(week=>week.week===planWeekStart(reviewKey));
 return <section className="discussion-business-draft" data-i18n="off" aria-label={tx('讨论草稿','Discussion draft')}><header><div><h2>{payload.kind==='plan'?tx('调整原计划','Adjust the original plan'):tx('核对经历草稿','Review the experience draft')}</h2><p>{saved.suggestion?tx('来自所选讨论建议，编辑后再确认。','From the selected suggestion. Edit before confirming.'):tx('从选中原文手动起草，尚未应用。','Manually drafted from selected sources. Not applied yet.')}</p></div>{backToDiscussion}</header>
  <details><summary>{tx('草稿来源','Draft provenance')}</summary>{saved.suggestion&&<p translate="no">{saved.suggestion}</p>}<ul>{saved.sources.map((s,i)=><li key={i}>{link(s.to,en?(s.labelEn||s.label):s.label)}</li>)}</ul></details>
  {locked&&!receipt&&<p role="alert">{tx('讨论对象或资料已变化。原稿保留供回看，请重新选用资料起草；不会应用到新对象。','The topic or sources changed. This draft remains for reference; select sources and draft again. It cannot apply to another object.')}</p>}
  <fieldset disabled={locked||busy}>
   {payload.kind==='plan'?<><label>{tx('每周预算（小时）','Weekly budget (hours)')}<input aria-label={tx('每周预算（小时）','Weekly budget (hours)')} type="number" min="0.25" max="168" step="0.25" value={payload.budget} onChange={e=>change({...payload,budget:e.target.value})}/></label>{payload.edits.map((edit,i)=><section className="discussion-task-edit" key={edit.taskId}><h3 translate="no">{state.tasks.find(t=>t.id===edit.taskId)?.title||edit.taskId}</h3><TaskArrangementFields draft={edit} change={(field,value)=>change({...payload,edits:payload.edits.map((v,n)=>n===i?{...v,[field]:value}:v)})}/></section>)}</>:<div className="discussion-candidate-fields">{[['title',tx('经历标题','Experience title')],['text',tx('做法、实际结果与局限','Actions, observed results and limits')],['contribution',tx('本人贡献','My contribution')]].map(([field,label])=><label key={field}>{label}<textarea aria-label={label} rows={field==='text'?6:2} value={payload.draft[field]} maxLength={field==='title'?200:6000} onChange={e=>change({...payload,draft:{...payload.draft,[field]:e.target.value}})}/></label>)}</div>}
   <div className="discussion-inline-actions"><button type="button" onClick={()=>act(false)}>{tx('保存可编辑草稿','Save editable draft')}</button><button type="button" className="primary" onClick={()=>act(true)}>{tx('预览本次影响','Preview this change')}</button></div>
  </fieldset>
  {preview&&<section className="discussion-impact" tabIndex={-1} aria-label={tx('影响预览','Impact preview')}><h3>{tx('确认前核对这次改变','Review these changes before confirming')}</h3>{preview.kind==='plan'?<><p>{tx('每周预算','Weekly budget')}: {preview.budget.before} → {preview.budget.after} h · {preview.budget.week||tx('未排期','Unscheduled')} · {tx('安排后投入','Allocation after changes')}: {preview.budget.allocatedAfter} h · {tx('剩余','Remaining')}: {preview.budget.remaining} h</p>{preview.changes.map(c=><article key={c.id}><h4 translate="no">{c.title} · {c.operation==='defer'?tx('延后','Deferred'):tx('修改原任务','Original task modified')}</h4><div className="discussion-before-after">{['before','after'].map(side=><div key={side}><strong>{side==='before'?tx('调整前','Before'):tx('调整后','After')}</strong><p translate="no">{c[side].purpose}</p><p>{c[side].hours} h · {c[side].due||'—'} · {displayPublicText(c[side].status)}</p></div>)}</div></article>)}<details><summary>{tx('保留任务与依赖影响','Retained tasks and dependency impact')}</summary><ul>{preview.retained.map(t=><li key={t.id} translate="no">{t.title}</li>)}</ul>{preview.dependencies.length?preview.dependencies.map(t=><p key={t.id} translate="no">{t.title} · {t.due||'—'} · {displayPublicText(t.status)}</p>):<p>{tx('没有关联任务的依赖受到影响。','No dependent tasks are affected.')}</p>}</details></>:<><SourceText value={preview.candidate} language={language}/><p>{tx('仅新增待确认材料，不建立已完成行动或已掌握技能。','Adds a pending claim only; no completed action or mastered skill is created.')}</p></>}{requiredDates.length?<button className="primary" disabled={busy} type="button" aria-haspopup="dialog" onClick={()=>{reviewDialog.current.showModal();reviewHeading.current?.focus();}}>{tx('逐项核对后保存','Review each change and save')}</button>:<button className="primary" disabled={busy} type="button" onClick={()=>apply()}>{tx('本人确认应用这份草稿','Confirm and apply this draft')}</button>}<button disabled={busy} type="button" onClick={()=>setPreview(null)}>{tx('返回编辑','Back to editing')}</button></section>}
  <dialog ref={reviewDialog} className="discussion-day-approval" aria-labelledby={reviewHeadingId} onCancel={event=>{if(busy)event.preventDefault();}}>
   <h2 id={reviewHeadingId} ref={reviewHeading} tabIndex={-1}>{tx('确认计划调整','Confirm plan change')}{reviewDateLabel&&<> · {reviewDateLabel}</>}</h2>
   {reviewKey&&<p>{approvals.length+1} / {requiredDates.length}</p>}
   {reviewKey==='budget'&&<p>{tx('每周预算','Weekly budget')} {preview.budget.before} → {preview.budget.after} h</p>}
   {reviewAllocation&&<p>{tx('安排后投入','Allocation after changes')} {reviewAllocation.allocated} h · {tx('剩余','Remaining')} {reviewAllocation.remaining} h</p>}
   {reviewChanges.map(change=><article key={change.id}><h3 translate="no">{change.title}</h3><div className="discussion-before-after">{['before','after'].map(side=><div key={side}><strong>{side==='before'?tx('调整前','Before'):tx('调整后','After')}</strong><p translate="no">{change[side].purpose}</p><p>{change[side].due||tx('未排期','Unscheduled')} · {change[side].hours} h · {displayPublicText(change[side].status)}</p></div>)}</div></article>)}
   {reviewError&&<p role="alert">{reviewError}</p>}
   <div className="actions"><button type="button" disabled={busy} onClick={()=>reviewDialog.current.close()}>{tx('稍后核对','Review later')}</button><button type="button" className="primary" disabled={busy} onClick={reviewKey?reviewDay:()=>apply(approvals)}>{busy?tx('正在保存…','Saving…'):!reviewKey?tx('重试保存','Retry save'):approvals.length+1===requiredDates.length?tx('确认并保存调整','Confirm and save changes'):tx('确认这项调整','Confirm this change')}</button></div>
  </dialog>
  {receipt&&<p role="status">{tx('已应用到原业务对象','Applied to the original business object')} · {link(receipt.returnTo,receipt.kind==='candidate'?tx('逐项确认这份经历','Confirm this experience item by item'):tx('查看原任务','View the original tasks'))}</p>}{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
 </section>;
}
