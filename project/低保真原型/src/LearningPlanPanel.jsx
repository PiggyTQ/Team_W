import React, {useEffect, useId, useRef, useState} from 'react';
import {apiRequest} from './auth-client';
import {authMessage} from './auth-contract';
import {planWeekStart} from './plan-budget';
import {displayPublicText, useLanguage} from './i18n/render';
import './learning-plan.css';

function dateLabel(date, language) {
  return new Intl.DateTimeFormat(language==='en'?'en-GB':'zh-CN',{timeZone:'UTC',month:'long',day:'numeric',weekday:'short'}).format(new Date(`${date}T12:00:00Z`));
}

function ReviewDialog({day, editing, busy, error, approvalCount, fallbackFocus, onClose, onEdit, onRefresh, onConfirm, onReject}) {
  const dialog = useRef(null);
  const previousFocus = useRef(null);
  const titleId = useId();
  const language = useLanguage();
  const tx = (zh,en) => language==='en'?en:zh;
  const [date,setDate] = useState(day.date);
  const [minutes,setMinutes] = useState(day.rows.map(row=>row.minutes));
  useEffect(()=>{
    const node=dialog.current;
    previousFocus.current=document.activeElement;
    node.showModal();
    node.querySelector('h2').focus({preventScroll:true});
    return ()=>{
      node.close();
      const previous=previousFocus.current;
      const focus=previous?.isConnected&&previous!==document.body?previous:fallbackFocus.current;
      focus?.focus({preventScroll:true});
    };
  },[]);
  const change = day.action!=='add';
  const actionLabel = {add:tx('新增','Add'),cancel:tx('取消','Cancel'), 'move-from':tx('从这一天移出','Move from this date'), 'move-to':tx('移入这一天','Move to this date')}[day.action];
  return <dialog className="learning-plan-dialog" ref={dialog} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();if(!busy)onClose();}} data-i18n="off">
    <header><h2 id={titleId} tabIndex={-1}>{tx(`确认 ${dateLabel(day.date,language)}的学习安排`,`Review study on ${dateLabel(day.date,language)}`)}</h2>
      <button className="learning-plan-dismiss" type="button" disabled={busy} onClick={onClose} aria-label={tx('关闭核对弹窗','Close review dialog')}>×</button></header>
    {editing?<form onSubmit={event=>{event.preventDefault();onRefresh({date,minutes:minutes.map(Number)});}}>
      <label>{tx('执行日期','Study date')}<input required type="date" value={date} onChange={event=>setDate(event.target.value)}/></label>
      {day.rows.map((row,index)=><label key={row.id||index}>{row.title} · {tx('预计分钟','Estimated minutes')}<input required type="number" min={5} max={600} step={1} value={minutes[index]} onChange={event=>setMinutes(current=>current.map((item,i)=>i===index?event.target.value:item))}/></label>)}
      <div className="learning-plan-dialog-actions"><button className="primary" disabled={busy} type="submit">{tx('预览修改','Preview changes')}</button><button disabled={busy} type="button" onClick={onEdit}>{tx('返回核对','Back to review')}</button></div>
    </form>:<>
      <div className="learning-plan-dialog-body">
        <ul className="learning-plan-tasks">{day.rows.map((row,index)=><li key={row.id||index}>
          <strong>{row.title}</strong><p>{actionLabel} · {row.minutes} {tx('分钟','min')}{day.otherDate&&` · ${dateLabel(day.otherDate,language)}`}</p>
          {row.href&&<a href={row.href} target="_blank" rel="noreferrer">{tx('查看学习材料','Open study material')}</a>}
          {row.deliverable&&<p><span>{tx('当日产物','Deliverable')}</span> {row.deliverable}</p>}
        </li>)}</ul>
        <dl className="learning-plan-budget">
          <div><dt>{tx('本周预计投入','Weekly allocation')}</dt><dd>{day.weekly.before} → {day.weekly.after} / {day.weekly.capMinutes} {tx('分钟','min')}</dd></div>
          <div><dt>{tx('保存后剩余','Remaining after save')}</dt><dd>{day.weekly.remainingAfter} {tx('分钟','min')}</dd></div>
        </dl>
        {day.otherDate&&<p>{tx(`两个日期均需确认后才保存改期，已确认 ${approvalCount} 天。`,`Both affected dates need confirmation. ${approvalCount} confirmed.`)}</p>}
        {day.blockers.map((row,index)=><p role="status" key={index}>{row.code==='prerequisite'?tx(`请先确认安排「${row.title}」。`,`Confirm the prerequisite “${row.title}” first.`):row.code==='sequence'?tx('改期会打乱前置任务的顺序。请先核对相关任务。','The move would change prerequisite order. Review the related tasks first.'):tx('当前时间额度或任务条件有变化，请调整后再核对。','Review the time allowance or task requirements before confirming.')}</p>)}
      </div>
      <div className="learning-plan-dialog-actions">
        <button className="primary" type="button" disabled={busy||day.blockers.length>0||!!error} onClick={onConfirm}>{tx('确认写入这一天','Confirm this day')}</button>
        {!change&&<button type="button" disabled={busy} onClick={onEdit}>{tx('修改后再核对','Edit and review')}</button>}
        <button type="button" disabled={busy} onClick={onClose}>{tx('稍后','Later')}</button>
        <button type="button" disabled={busy} onClick={onReject}>{tx('拒绝这一天','Decline this day')}</button>
      </div>
    </>}
    {busy&&<p role="status">{tx('正在核对账户计划…','Checking the account plan…')}</p>}
    {error&&<p role="alert">{error}</p>}
    {error&&!editing&&<button type="button" disabled={busy} onClick={()=>onRefresh()}>{tx('重新核对这一天','Review this day again')}</button>}
  </dialog>;
}

export default function LearningPlanPanel({result,question,workspace,link,onGenerate}) {
  const language=useLanguage();
  const tx=(zh,en)=>language==='en'?en:zh;
  const [days,setDays]=useState(result.days||[]);
  const [chosen,setChosen]=useState(null),[editing,setEditing]=useState(false),[busy,setBusy]=useState(false);
  const [states,setStates]=useState({}),[approvals,setApprovals]=useState({}),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [recovery,setRecovery]=useState(null);
  const request=useRef(null),opened=useRef(false),heading=useRef(null);
  const change=result.kind==='change';
  const path='/api/agent/learning-plan/';
  const dayStatus = id => states[id]||'pending';

  async function recheck(day,edit) {
    if(request.current||recovery) return;
    const controller=new AbortController();
    request.current=controller;
    setBusy(true);setError('');setNotice('');
    try {
      const updated=await apiRequest(path+'recheck',{data:{proposal:day.proposal,...(change?{change:true}:{}),...(edit?{edit}:{})},signal:controller.signal});
      if(controller.signal.aborted) return;
      const current=updated.days.find(item=>item.id===day.id);
      if(change&&updated.days.some(item=>days.find(old=>old.id===item.id)?.proposal!==item.proposal)) setApprovals({});
      setDays(currentRows=>currentRows.map(item=>updated.days.find(candidate=>candidate.id===item.id)||item));
      setChosen(current);setEditing(false);
    } catch (failure) {
      if(!controller.signal.aborted)setError(authMessage(failure.code,language));
    } finally {
      if(request.current===controller){request.current=null;setBusy(false);}
    }
  }

  useEffect(()=>{
    if(result.days?.length&&!opened.current){opened.current=true;recheck(result.days[0]);}
    return ()=>{request.current?.abort();request.current=null;opened.current=false;};
  },[result]);

  function saved(receipt,ids) {
    setStates(current=>({...current,...Object.fromEntries(ids.map(id=>[id,'saved']))}));
    setNotice(tx('安排已写入目标计划。','Saved to your plan.'));
    setRecovery(null);setChosen(null);
    return receipt;
  }

  async function confirm() {
    if(busy||!chosen||chosen.blockers.length) return;
    setBusy(true);setError('');
    const confirmation='CONFIRM_LEARNING_DAY';
    const ids=change?days.map(day=>day.id):[chosen.id];
    let submitting=false;
    try {
      let payload={proposal:chosen.proposal,confirmation};
      if(change){
        const item=await apiRequest(path+'acknowledge',{data:payload});
        const acknowledged={...approvals,[chosen.id]:item.approval};
        setApprovals(acknowledged);
        if(Object.keys(acknowledged).length<days.length){
          setNotice(tx('已确认这个日期，请继续核对另一天。','This date is confirmed. Review the other date to save the change.'));
          setChosen(null);return;
        }
        payload={approvals:Object.values(acknowledged),confirmation};
      }
      submitting=true;
      saved(await workspace.command('plan.learning.confirm',payload),ids);
    } catch (failure) {
      if(submitting&&['NETWORK_ERROR','SERVICE_UNAVAILABLE','SESSION_EXPIRED','RATE_LIMITED'].includes(failure.code)) setRecovery(ids);
      setError(authMessage(failure.code,language));
    } finally {setBusy(false);}
  }

  async function recover() {
    setBusy(true);setError('');
    try {
      const receipt=await workspace.retry();
      if(receipt?.type==='plan.learning.confirm') saved(receipt,recovery);
      else setRecovery(null);
    } catch(failure){setError(authMessage(failure.code,language));}
    finally{setBusy(false);}
  }

  function decline() {
    const ids=change?days.map(day=>day.id):[chosen.id];
    setStates(current=>({...current,...Object.fromEntries(ids.map(id=>[id,'declined']))}));
    setApprovals({});setChosen(null);
    setNotice(tx('该安排已拒绝。','The proposal was declined.'));
  }

  const weekGroups=days.reduce((groups,day)=>{
    const week=planWeekStart(day.date);
    return groups.set(week,[...(groups.get(week)||[]),day]);
  },new Map());
  const replan = <button type="button" disabled={busy||!!recovery} onClick={()=>onGenerate(question)}>{tx('重新生成学习计划','Generate a new preview')}</button>;
  const rowLink = (date,label) => link(`/plan?calendarDate=${date}#weekly-actions`,label);
  const clarify = {
    career:tx('你想学习哪个方向或技能？可以再补充目标，比如「一个月学前端，每周 3 小时」。','What skill or direction do you want to learn? For example, “Plan a month of frontend study, three hours per week.”'),
    changeDates:tx('请写出原日期，改期时也请给出目标日期。','Give the original date and, for a move, the new date.'),
    changeTask:tx('这一天有多项任务，请告诉我想调整哪一项。','Several tasks are scheduled. Which one should change?'),
    noTask:tx('这一天没有可调整的学习任务。','No editable task is scheduled on this date.')
  };
  return <div className="learning-plan-thread" data-i18n="off">
    <article className="discussion-user"><div>{question}</div></article>
    <section className="learning-plan-response" data-learning-plan-preview={result.kind==='preview'?'':undefined} data-learning-plan-read={result.kind==='read'?'':undefined} aria-label={tx('学习计划答复','Study plan response')}>
      {result.kind==='clarify'&&<><p>{clarify[result.reason]}</p>{result.tasks?.length>0&&<ul>{result.tasks.map(task=><li key={task.id}>{task.title}</li>)}</ul>}{result.href&&link(result.href,tx('查看目标计划','Open your plan'))}</>}
      {result.kind==='read'&&<>
        <h3>{tx('账户中的最新安排','Latest in your account')}</h3>
        <p>{dateLabel(result.start,language)}{result.end!==result.start&&` – ${dateLabel(result.end,language)}`}</p>
        {result.rows.length?<ul className="learning-plan-tasks">{result.rows.map(row=><li key={row.id}><strong>{link(row.href,row.title)}</strong><p>{dateLabel(row.date,language)}{row.time&&` · ${row.time}`}{row.minutes!=null&&` · ${row.minutes} ${tx('分钟','min')}`}{row.status&&` · ${displayPublicText(row.status)}`}</p></li>)}</ul>:<p>{tx('这个时间范围里还没有已保存的安排。','There are no saved arrangements in this date range.')}</p>}
        {link(result.href,tx('查看目标计划','Open your plan'))}
      </>}
      {['preview','change'].includes(result.kind)&&<>
        <h3 ref={heading} tabIndex={-1}>{change?tx('计划调整预览','Schedule change preview'):tx('学习计划草案','Study plan preview')}</h3>
        {result.start&&<p>{dateLabel(result.start,language)} – {dateLabel(result.end,language)} · {tx(`每周最多 ${result.limitMinutes} 分钟`,`Up to ${result.limitMinutes} min per week`)}</p>}
        {!change&&days.length>0&&<p>{tx(`资料库已匹配 ${new Set(days.flatMap(day=>day.rows.map(row=>row.id))).size} 项可安排资料。`,`The library matched ${new Set(days.flatMap(day=>day.rows.map(row=>row.id))).size} resources for this draft.`)}</p>}
        {result.gaps?.length>0&&<p>{tx('资料待补充','Missing study resources')} · {result.gaps.join('、')}。 {link('/learning?tab='+encodeURIComponent('学习资料库'),tx('查看学习资料库','Open study library'))}</p>}
        {result.unplaced>0&&<p>{tx(`还有 ${result.unplaced} 项暂时放不进本次时间范围。`,`There are ${result.unplaced} more items outside this time allowance.`)}</p>}
        {!days.length&&!result.gaps?.length&&<p>{result.existing?tx('对应学习内容已在账户中。','The matching study items are already in your account.'):tx('该时间范围没有可用于这些资料的时段。','No available study slots fit these resources in this date range.')}</p>}
        {days.length>0&&<p>{tx('逐日核对，确认后才写入目标计划。','Review each date to save it to your plan.')}</p>}
        {[...weekGroups].map(([week,items])=>{
          const summary=result.weeks?.find(row=>row.weekStart===week);
          return <section className="learning-plan-week" key={week}>
            <h4>{tx(`${dateLabel(week,language)}起的一周`,`Week of ${dateLabel(week,language)}`)}</h4>
            {summary&&<p>{tx(`原已安排 ${summary.allocatedMinutes} 分钟 · 草案新增 ${summary.after-summary.before} 分钟`,`${summary.allocatedMinutes} min already scheduled · ${summary.after-summary.before} min proposed`)}</p>}
            <ul>{items.map(day=><li key={day.id} data-learning-plan-date={day.date}>
              <div><strong>{dateLabel(day.date,language)}</strong><span>{day.rows.map(row=>row.title).join(' · ')} · {day.rows.reduce((sum,row)=>sum+row.minutes,0)} {tx('分钟','min')}</span></div>
              {dayStatus(day.id)==='saved'?rowLink(day.date,tx('已写入 · 查看当天','Saved · open date')):dayStatus(day.id)==='declined'?<span>{tx('已拒绝','Declined')}</span>:approvals[day.id]?<span>{tx('已确认，等另一天','Confirmed; awaiting other date')}</span>:<button disabled={busy||!!recovery} type="button" onClick={()=>recheck(day)}>{tx('核对这一天','Review this day')}</button>}
            </li>)}</ul>
          </section>;
        })}
        {notice&&<p role="status">{notice}</p>}
        {error&&!chosen&&<p role="alert">{error}</p>}
        {recovery&&!chosen&&<button type="button" disabled={busy} onClick={recover}>{tx('恢复保存回执','Recover the save receipt')}</button>}
        {busy&&!chosen&&<p role="status">{tx('正在核对账户计划…','Checking the account plan…')}</p>}
        {result.kind==='preview'&&replan}
      </>}
    </section>
    {chosen&&<ReviewDialog key={`${chosen.id}-${editing?'edit':chosen.proposal}`} day={chosen} editing={editing} busy={busy} error={error} approvalCount={Object.keys(approvals).length} fallbackFocus={heading} onEdit={()=>{setEditing(!editing);setError('');}} onClose={()=>{setChosen(null);setError('');}} onReject={decline} onConfirm={confirm} onRefresh={edit=>recovery?recover():recheck(chosen,edit)}/>}
  </div>;
}
