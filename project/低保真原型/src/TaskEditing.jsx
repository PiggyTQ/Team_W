import TaskArrangementFields from './TaskArrangementFields';
import React,{useState,useEffect,useRef} from 'react';
import {taskCopy} from './native-task-copy.js';
import SegmentedControl from './SegmentedControl';
import {planBudgetHours,planWeekStart,weeklyPlanBudget} from './plan-budget';
import {taskRoute} from './flow-navigation';
import {agentMessageAvailable,agentKnowledgeAvailable} from './agent-contract';
import {useAgentKnowledgeDigest} from './agent-knowledge-view';
import {stoppedTask,closedTask,validateTaskEdit,applyTaskEdit} from './task-edit-model';
import {authMessage} from './auth-contract';

export function TaskEditor({s,taskId,restore,desiredStatus,update,command,close,tell,link}) {
  const t=s.tasks.find(x=>x.id===taskId);
  const [base,setBase]=useState({taskVersion:t?.version,planVersion:s.planVersion}),[draft,setDraft]=useState(t?{title:t.title,purpose:t.purpose,hours:t.hours,due:t.due||'',deliveryNote:t.deliveryNote||'',status:desiredStatus||(restore?'待开始':t.status)}:{}),[review,setReview]=useState(false),[error,setError]=useState('');
  const previewRef=useRef(null),titleRef=useRef(null),errorRef=useRef(null);
  useEffect(()=>{if(review){previewRef.current?.scrollIntoView({block:"nearest"});previewRef.current?.focus({preventScroll:true});}},[review]);
  useEffect(()=>{if(error){errorRef.current?.scrollIntoView({block:"nearest"});errorRef.current?.focus({preventScroll:true});}},[error]);
  if(!t)return <div><p>任务不存在；已有其他记录保留。</p>{link('/plan','返回计划')}</div>;
  const set=(k,v)=>{setDraft({...draft,[k]:v});setReview(false);setError('');};
  const jobs=s.jobs.filter(j=>j.taskId===t.id);
  const updated={...s,tasks:s.tasks.map(task=>task.id===t.id?{...task,...draft,hours:Number(draft.hours)||0}:task)};
  const affectedWeeks=[...new Set([planWeekStart(t.due),planWeekStart(draft.due)])];
  const budgetChanges=affectedWeeks.map(week=>{
    const before=weeklyPlanBudget(s,week),after=weeklyPlanBudget(updated,week);
    const hours=budget=>Number(((week?budget.allocatedMinutes:budget.undatedMinutes)/60).toFixed(2));
    return <p key={week||'undated'}>{week?<>{week} · 周预算占用</>:'未排期'} {hours(before)} → {hours(after)} / {planBudgetHours(s,week)??'未定'} 小时</p>;
  });
  const options=t.status==='完成'?['完成']:['待开始','进行中','受阻','延期','跳过','取消',...(t.mode==='S1'?['完成']:[])];
  return <div className="task-editor"><p>同一任务 {t.id} · v{t.version||1}。编辑不复制任务；成果、检查、本人候选及岗位引用保留。</p><form onSubmit={e=>{e.preventDefault();const e1=validateTaskEdit(s,t,draft);if(e1){setError(e1);return;}setError('');setReview(true);}}><label className="field"><span>行动标题</span><input ref={titleRef} aria-label="行动标题" value={taskCopy({...t,title:draft.title},'title')} onChange={e=>set('title',e.target.value)} required/></label><p className="task-original-standard">原交付标准：{taskCopy(t,'standard')}。已有任务标准和产物历史保留，不通过编辑安排降低完成要求。</p><label className="field"><span>补充交付物说明（不替换原标准）</span><textarea aria-label="补充交付物说明（不替换原标准）" value={draft.deliveryNote} onChange={e=>set('deliveryNote',e.target.value)}/></label><TaskArrangementFields minHours={0} draft={{...draft,purpose:taskCopy({...t,purpose:draft.purpose},'purpose')}} change={set} statuses={options}/><p>归属：{t.association}。恢复延期、取消或跳过的任务会重新占用总预算；查看已完成记录不再次开始。</p>{error&&<p ref={errorRef} tabIndex={-1} className="error" role="alert">{error}</p>}<div className="actions"><button className="primary" type="submit">预览本次调整</button><button type="button" onClick={close}>取消编辑，返回原页</button></div></form>{review&&<section ref={previewRef} tabIndex={-1} className="task-edit-preview" aria-label="任务调整影响预览"><h3>确认本次调整</h3><p>状态：{t.status} → {draft.status}；预计投入：{t.hours} → {draft.hours} 小时。</p><p>标题：{t.title} → {draft.title}</p><p>范围：{t.purpose} → {draft.purpose}</p><p>日期：{t.due||'—'} → {draft.due||'—'}</p><p>补充交付物：{t.deliveryNote||'—'} → {draft.deliveryNote||'—'}</p>{budgetChanges}<p>关联 {jobs.length} 份本人岗位卡。</p><p>不删除已有尝试和材料；延期、跳过、取消不记为完成。保存后返回原页面，可继续进入同一任务。</p><div className="actions"><button className="primary" onClick={async()=>{try{if(command)await command('task.edit',{taskId:t.id,...base,draft:{...draft,hours:Number(draft.hours)},confirmation:'EDIT_TASK'});else update(applyTaskEdit(s,t.id,draft,base));close();tell('任务安排已保存；各处引用同一任务，已有成果保留。');}catch(e){setError(e.code?authMessage(e.code):e.message);}}}>确认保存调整</button><button onClick={()=>{setReview(false);requestAnimationFrame(()=>titleRef.current?.focus());}}>返回继续编辑</button></div></section>}{error?.includes('版本')&&<button onClick={()=>{setBase({taskVersion:t.version,planVersion:s.planVersion});setReview(false);setError('');}}>按当前基线重新预览</button>}</div>;
}

export function TaskActions({s,task,open,link,startTask}) {
  const t=task;
  return <div className="actions task-object-actions">{stoppedTask(t)?<button className="primary" onClick={()=>open('taskEdit',{taskId:t.id,restore:true})}>编辑并恢复</button>:t.status==='完成'?link(taskRoute(s,t)+(t.mode==='S2'&&s.stage==='S2'?'?tab=完成回执':'&step=record'),'查看成果','button'): <button className="primary" onClick={()=>startTask(t)}>{t.status==='待开始'?'开始实践':'继续实践'}</button>}<button onClick={()=>open('taskEdit',{taskId:t.id})}>编辑安排</button><button onClick={()=>open('task',{taskId:t.id})}>详情 / 变更</button>{closedTask(t)&&link(`/plan?tab=复盘&task=${encodeURIComponent(t.id)}`,'记录复盘','button')}</div>;
}

const groups=[{id:'pending',title:'待安排与待开始',statuses:['待开始'],action:'查看待开始列表 →'},{id:'active',title:'正在做与待反馈',statuses:['进行中','受阻'],action:'查看执行列表 →'},{id:'closed',title:'已记录与暂停',statuses:['完成','延期','跳过','取消'],action:'查看全部记录 →'}];
export function PlanBoard({s,open,link,precheck,startTask,update,confirmAction}) {
  useEffect(()=>{if(location.hash==='#weekly-actions')requestAnimationFrame(()=>document.getElementById('weekly-actions')?.scrollIntoView({block:'start'}));},[]);
  return <><section id="weekly-actions" className="workspace-section"><div className="section-heading"><div><h2>本周行动安排</h2><p>编辑安排、进入实践和查看已有成果分开操作；每列都有入口和下一步。</p></div><button className="primary" onClick={()=>precheck()}>添加外部行动 / 独立探索</button></div><div className="plan-board">{groups.map(g=><section key={g.id} aria-label={g.title}><header><h3>{g.title}</h3><span>{s.tasks.filter(t=>g.statuses.includes(t.status)).length}</span></header><div className="board-column-actions">{g.id==='pending'&&<button onClick={()=>precheck()}>添加待办</button>}{link(`/plan?tab=执行&taskFilter=${g.id}`,g.action)}</div>{s.tasks.filter(t=>g.statuses.includes(t.status)).map(t=><article className="plan-task" key={t.id}><span className="status-chip">{t.status}</span><h3><button className="task-title-button" onClick={()=>open('task',{taskId:t.id})}>{taskCopy(t,'title')}</button></h3><p>{taskCopy(t,'purpose')}</p><div className="plan-delivery"><span>交付物</span><p>{taskCopy(t,'standard')}</p>{t.deliveryNote&&<p>补充：{t.deliveryNote}</p>}</div><div className="task-meta"><span>{t.hours} 小时</span><span>{t.due||'尚未安排日期'}</span><span>{t.association}</span></div><TaskActions s={s} task={t} open={open} link={link} startTask={startTask}/><small>检查：{t.check} · 声明：{t.claimStatus}</small>{link(t.source||'/plan','回来源问题 →')}</article>)}{!s.tasks.some(t=>g.statuses.includes(t.status))&&<div className="board-empty-action"><p>{g.id==='pending'?'还没有待开始行动。':g.id==='active'?'还没有进行中的行动。':'还没有已记录或暂停的行动。'}</p><p>{g.id==='closed'?'做过的成果会保留在这里；下一轮行动仍需预算预检。':'可以手编小行动，或从学习/岗位准备选择；开始前先核对预算。'}</p>{g.id==='pending'?<button onClick={()=>precheck({title:'职业疑问短验证',purpose:s.decision.question||''})}>添加一个小行动</button>:g.id==='active'?link('/plan?tab=执行&taskFilter=pending','选择待开始行动 →'):link('/plan?tab=执行','查看当前任务 →')}</div>}</section>)}</div><div className="next-links">{link('/learning','从学习或项目中选行动 →')}{link('/careers?tab=我的机会','从岗位准备清单进入 →')}{link('/reports','把已发生的过程形成报告 →')}</div></section>{s.taskDraft&&<div className="draft-recovery"><div>未开始的预检草稿：{taskCopy(s.taskDraft,'title')}<small>目的和选择已保留，没有占用任务预算。</small></div><button onClick={()=>open('precheck',s.taskDraft)}>恢复草稿</button><button onClick={()=>confirmAction('放弃这份预检草稿？','只清除尚未创建的行动草稿，已有任务与成果保留。',()=>update({taskDraft:null}))}>放弃草稿</button></div>}</>;
}

export function TaskExecutionList({s,url,link,open,startTask,precheck}) {
  const params=new URL(url,location.origin).searchParams,filter=params.get('taskFilter')||'all',focus=params.get('task'),group=groups.find(g=>g.id===filter),tasks=s.tasks.filter(t=>!group||group.statuses.includes(t.status));
  useEffect(()=>{if(focus)document.getElementById(`task-${focus}`)?.scrollIntoView({block:'center'});},[focus,filter]);
  return <div className="task-execution-list">{s.tasks.length>0&&<SegmentedControl className="task-list-filters" aria-label="任务记录筛选">{[{id:'all',title:'全部任务'},...groups].map(g=>link(`/plan?tab=执行&taskFilter=${g.id}`,g.title,filter===g.id?'button selected':'button'))}</SegmentedControl>}{focus&&!tasks.some(t=>t.id===focus)&&<p className="notice">该任务不在当前筛选内或已不可访问。{link('/plan?tab=执行','返回全部任务')}</p>}{tasks.length?tasks.map(t=><article id={`task-${t.id}`} key={t.id} className={`record ${focus===t.id?'task-focused':''}`}><div className="section-head"><h3>{taskCopy(t,'title')}</h3><span className="status-chip">{t.status}</span></div><p>目的：{taskCopy(t,'purpose')} · {t.hours} 小时 · {t.due||'日期未定'} · {t.association}</p><p>交付物：{taskCopy(t,'standard')}{t.deliveryNote&&`；补充：${t.deliveryNote}`}；检查：{t.check}；声明：{t.claimStatus}</p><TaskActions s={s} task={t} open={open} link={link} startTask={startTask}/>{link(t.source||'/plan','回来源问题 / 节点')}</article>):<div className="empty"><h3>{s.tasks.length?"当前筛选下没有任务":"还没有开始执行的行动"}</h3><p>{s.tasks.length?"原记录仍然保留，可切换其他状态查看。":"先选择一个问题和预期产物，检查每周预算后再开始；已有站外行动也可从上方补录。"}</p><div className="actions"><button onClick={()=>precheck()}>添加一个小行动</button>{s.tasks.length?link("/plan?tab=执行","查看全部任务","button"):link("/learning","先选择学习实践","button primary")}</div></div>}{link('/plan#weekly-actions','返回本周行动安排 →')}</div>;
}

export function ReviewEditor({s,reviewId,update,close,tell}) {
  const r=s.reviews.find(x=>x.id===reviewId),[draft,setDraft]=useState(r?{...r}:{}),[error,setError]=useState('');
  if(!r)return <p>找不到这份复盘，请返回历史列表选择其他记录。</p>;
  const set=(k,v)=>{setDraft({...draft,[k]:v});setError('');};
  return <form className="review-editor" onSubmit={e=>{e.preventDefault();if(!draft.result?.trim()||!draft.reason?.trim()||!draft.next?.trim())return setError('请填写实际结果、原因分析和改进措施后再保存。');if((r.version||1)!==(draft.version||1))return setError('复盘版本已变化，未覆盖原记录；请关闭后重新打开。');update({reviews:s.reviews.map(x=>x.id===r.id?{...x,...draft,version:(x.version||1)+1,history:[...x.history||[],{version:x.version||1,result:x.result,feedback:x.feedback,reason:x.reason,next:x.next,type:x.type,date:x.date}],updatedAt:new Date().toISOString()}:x),analysisStale:!!s.analysis});close();tell('复盘修订已保存，旧版已保留。');}}><p>保存修订后会生成新版本。</p>{[['result','实际结果与贡献'],['feedback','收到的反馈（选填）'],['reason','原因分析'],['next','改进措施']].map(([key,label])=><label className="field" key={key}><span>{label}</span><textarea aria-label={label} value={draft[key]||''} onChange={e=>set(key,e.target.value)} required={key!=='feedback'}/></label>)}{error&&<p className="error" role="alert">{error}</p>}<div className="actions"><button className="primary" type="submit">保存复盘修订</button><button type="button" onClick={close}>取消修订，返回历史</button></div></form>;
}

export function AINoteEditor({s,noteId,update,back,tell}) {
  const digest=useAgentKnowledgeDigest();
  const n=s.aiNotes?.find(x=>x.id===noteId),[text,setText]=useState(n?.text||''),[error,setError]=useState('');
  if(!n||!agentMessageAvailable(s,n)||!agentKnowledgeAvailable(n,digest))return <div><p>这份笔记或引用已不可访问。</p><button onClick={back}>返回本人笔记</button></div>;
  return <form onSubmit={e=>{e.preventDefault();if(!text.trim())return setError('请先填写笔记内容，再保存。');update({aiNotes:s.aiNotes.map(x=>x.id===n.id?{...x,text:text.trim(),sourceText:x.sourceText||x.text,edited:true,version:(x.version||1)+1,history:[...x.history||[],{version:x.version||1,text:x.text}],updatedAt:new Date().toISOString()}:x)});back();tell('本人笔记已修订；原AI回答、任务和确认材料未改变。');}}><p>编辑笔记后会生成新版本。</p><label className="field"><span>本人笔记正文</span><textarea aria-label="本人笔记正文" value={text} onChange={e=>{setText(e.target.value);setError('');}} required/></label>{error&&<p role="alert" className="error">{error}</p>}<div className="actions"><button className="primary" type="submit">保存本人笔记修订</button><button type="button" onClick={back}>取消，返回本人笔记</button></div></form>;
}


