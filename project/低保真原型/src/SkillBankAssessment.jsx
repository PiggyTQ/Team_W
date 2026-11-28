import React,{useEffect,useRef,useState} from 'react';
import './skill-bank.css';

const serialized=value=>JSON.stringify(value||{});
const requestId=()=>globalThis.crypto?.randomUUID?.()||'bank-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const complete=(question,value)=>question.type==='fields'
 ?question.fields?.every(field=>typeof value?.[field.id]==='string'&&value[field.id].trim())
 :typeof value==='string'&&value.trim().length>0;

function BankSqlExecution({execution,language}){
 const tx=(z,e)=>language==='en'?e:z;
 const message=execution.error==='READ_QUERY_ONLY'
  ?tx('这里只接受符合本题限制的单条只读查询。请检查额外语句、写操作或受限函数后再核对。','This task accepts one read-only query within its stated limits. Check for extra statements, write operations or restricted functions before trying again.')
  :execution.error==='QUERY_LIMIT'
  ?tx('查询超出本题的执行限制，未取得完整结果。请检查不必要的连接、查询规模和题目限制；这不是生产环境的性能结论。','The query exceeded this task’s execution limits, so a complete result was not obtained. Check unnecessary joins, query size and task limits; this is not a production performance finding.')
  :execution.error==='SQL_EXECUTION_UNAVAILABLE'
  ?tx('查询引擎暂不可用，未取得实际执行结果。请在引擎可用后重新核对；本项暂不能用于判断查询是否正确。','The query engine is unavailable and no execution result was obtained. Check again when the engine is available; this item cannot yet establish whether the query is correct.')
  :tx('查询未能执行完成。请对照题目检查表名、列名和SQL语法，再用新的检验材料复核。','The query did not execute successfully. Check table names, column names and SQL syntax against the task, then verify with new check material.');
 const columns=execution.columns||[],rows=execution.rows||[];
 return <div data-bank-execution>
  <h4>{tx('本次SQL执行记录','SQL execution for this attempt')}</h4>
  {execution.error?<p data-bank-sql-error={execution.error}>{message}</p>:<>
   <p className="skill-small">{tx('执行引擎：','Execution engine: ')}<span data-i18n="off">{execution.engine}</span></p>
   <div className="bank-response" data-i18n="off"><table aria-label={tx('实际查询输出','Actual query output')}><thead><tr>{columns.map((column,index)=><th key={index} scope="col">{column}</th>)}</tr></thead><tbody>{rows.length?rows.map((row,index)=><tr key={index}>{row.map((value,cell)=><td key={cell}>{value===null?'NULL':String(value)}</td>)}</tr>):<tr><td colSpan={Math.max(1,columns.length)}>{tx('查询返回0行','The query returned 0 rows')}</td></tr>}</tbody></table></div>
   {execution.truncated&&<p className="skill-small">{tx('输出已截断，当前记录不是完整查询结果。','The output was truncated; this record is not the complete query result.')}</p>}
  </>}
  <p className="skill-small">{tx('这次执行使用本题的临时数据集，只按约定的输出列、行值与排序要求核对。它不验证生产数据、权限配置或大规模性能。','This run uses the task’s temporary dataset and checks only the required output columns, row values and ordering. It does not verify production data, access configuration or large-scale performance.')}</p>
 </div>;
}

/** The bank API owns attempts and scores. This view never writes mastery or legacy drafts. */
export default function SkillBankAssessment({tree,leaf,language,label,ready,record,onStep,onNext,onPlan,bankApi,live=true,onConfirmedGrowth}){
 const en=language==='en',tx=(z,e)=>en?e:z;
 const [status,setStatus]=useState(null),[attempt,setAttempt]=useState(null),[answers,setAnswers]=useState({}),[question,setQuestion]=useState(0);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[saving,setSaving]=useState('saved'),[error,setError]=useState(null),[conflictDraft,setConflictDraft]=useState(null);
 const epoch=useRef(0),api=useRef(bankApi),current=useRef({}),queue=useRef(Promise.resolve()),queued=useRef(null),confirmed=useRef('{}'),timer=useRef(null),startRequest=useRef(null),growthShown=useRef(new Set()),conflict=useRef(false);
 api.current=bankApi;current.current={attempt,answers,status};
 const facets={interpret:tx('理解材料','Interpret material'),diagnose:tx('判断与排错','Diagnose and decide'),apply:tx('应用方法','Apply the method')};
 const dateText=value=>{const date=new Date(value);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat(en?'en-GB':'zh-CN',{dateStyle:'short',timeStyle:'short'}).format(date):tx('时间未提供','Time unavailable');};
 function accept(next,{preserveInput=false}={}){
  const row=next?.active||null,old=current.current,keep=preserveInput&&!!row&&row.id===old.attempt?.id&&row.status==='active'&&serialized(old.answers)!==confirmed.current;
  setStatus(next);setAttempt(row);
  if(!keep){const saved=row?.answers||{};setAnswers(saved);current.current={attempt:row,answers:saved,status:next};setSaving('saved');}
  else current.current={...old,attempt:row,status:next};
  confirmed.current=serialized(row?.answers);
  queued.current=null;if(row)startRequest.current=null;if(keep)setSaving('pending');
  if(row?.id!==old.attempt?.id)setQuestion(0);
 }
 function failed(cause){if(cause?.code==='SKILL_BANK_CONFLICT'){conflict.current=true;clearTimeout(timer.current);setConflictDraft(JSON.parse(serialized(current.current.answers)));}setError(cause||{code:'NETWORK_ERROR'});}
 function enqueueSave(snapshot=current.current.answers){
  const row=current.current.attempt,hash=serialized(snapshot),generation=epoch.current;
  if(conflict.current)return Promise.reject({code:'SKILL_BANK_CONFLICT'});
  if(!row||row.status!=='active')return queue.current;
  if(queued.current?.attemptId===row.id&&queued.current.hash===hash)return queued.current.promise;
  if(hash===confirmed.current)return queue.current;
  const frozen=JSON.parse(hash);
  setSaving('saving');
  const promise=queue.current.catch(()=>{}).then(async()=>{
   if(generation!==epoch.current)return;
   if(conflict.current)throw {code:'SKILL_BANK_CONFLICT'};
   const next=await api.current.save({attemptId:row.id,answers:frozen,answerRevision:current.current.attempt?.answerRevision});
   if(generation!==epoch.current||current.current.attempt?.id!==row.id)return next;
   confirmed.current=hash;setStatus(next);if(next.active?.id===row.id){setAttempt(next.active);current.current={...current.current,attempt:next.active,status:next};}
   if(serialized(current.current.answers)===hash)setSaving('saved');
   return next;
  }).catch(cause=>{if(generation===epoch.current){setSaving('failed');queued.current=null;failed(cause);}throw cause;});
  queued.current={attemptId:row.id,hash,promise};queue.current=promise;return promise;
 }
 async function flush(){clearTimeout(timer.current);timer.current=null;await enqueueSave();}
 async function load(){
  const generation=epoch.current;setLoading(true);setError(null);
  try{
   await queue.current.catch(()=>{});
   if(!api.current?.load)throw {code:'SERVICE_UNAVAILABLE'};
   const next=await api.current.load({career:tree.id,skill:leaf.id});
   if(generation===epoch.current){accept(next,{preserveInput:!conflict.current});conflict.current=false;}
  }catch(cause){if(generation===epoch.current)failed(cause);}
  finally{if(generation===epoch.current)setLoading(false);}
 }
 useEffect(()=>{
  epoch.current++;queue.current=Promise.resolve();queued.current=null;confirmed.current='{}';startRequest.current=null;conflict.current=false;setConflictDraft(null);
  current.current={attempt:null,answers:{},status:null};setStatus(null);setAttempt(null);setAnswers({});setQuestion(0);load();
  return()=>{clearTimeout(timer.current);epoch.current++;};
 },[tree.id,leaf.id,live]);
 useEffect(()=>{
  clearTimeout(timer.current);
  if(!attempt||attempt.status!=='active'||busy||conflict.current||serialized(answers)===confirmed.current)return;
  timer.current=setTimeout(()=>{enqueueSave().catch(()=>{});},400);
  return()=>clearTimeout(timer.current);
 },[answers,attempt?.id,attempt?.status,attempt?.answerRevision,busy]);
 function change(value){
  if(conflict.current)return;
  const next={...current.current.answers,[attempt.questions[question].id]:value};
  current.current={...current.current,answers:next};setAnswers(next);setSaving('pending');setError(null);
 }
 async function start(mode){
  const generation=epoch.current;if(busy)return;setBusy(true);setError(null);
  if(startRequest.current?.mode!==mode)startRequest.current={mode,id:requestId()};
  try{
   await flush();
   const next=await api.current.start({career:tree.id,skill:leaf.id,mode,requestId:startRequest.current.id});
   if(generation===epoch.current){accept(next);startRequest.current=null;}
  }catch(cause){if(generation===epoch.current)failed(cause);}
  finally{if(generation===epoch.current)setBusy(false);}
 }
 async function submit(event){
  event.preventDefault();const row=current.current.attempt;
  if(busy||!row||!row.questions.every(item=>complete(item,current.current.answers[item.id])))return;
  const generation=epoch.current;setBusy(true);setError(null);
  try{
   await flush();
   const next=await api.current.submit({attemptId:row.id,answers:current.current.answers,answerRevision:current.current.attempt?.answerRevision});
   if(generation===epoch.current){accept(next);if(next.growthAwarded&&!growthShown.current.has(row.id)){growthShown.current.add(row.id);onConfirmedGrowth?.();}}
  }catch(cause){if(generation===epoch.current)failed(cause);}
  finally{if(generation===epoch.current)setBusy(false);}
 }
 async function leave(step){if(busy)return;const generation=epoch.current;setBusy(true);try{await flush();if(generation===epoch.current)onStep(step);}catch(cause){if(generation===epoch.current)failed(cause);}finally{if(generation===epoch.current)setBusy(false);}}
 const row=attempt?.questions?.[question],result=attempt?.result,availability=status?.availability,history=status?.recent?.slice(0,5)||[];
 const sqlUnavailable=result?.questions?.some(item=>item.execution?.error==='SQL_EXECUTION_UNAVAILABLE');
 const learningGaps=result?.questions?.filter(item=>!item.correct&&item.execution?.error!=='SQL_EXECUTION_UNAVAILABLE')||[];
 const bank=status?.bank||leaf.bank,canVerify=availability?.canVerify===true,canStart=ready||!!record?.assessment?.passedAt;
 const displayError=error?.code==='SKILL_BANK_CONFLICT'
  ?tx('另一页面已更新这次检验。本页未保存的原稿保留在下方，请先复制需要的内容，再读取已保存版本进行核对。','Another page updated this attempt. The unsaved responses from this page are retained below. Copy anything you need, then load the saved version to compare.')
  :error?.code==='SKILL_BANK_EXHAUSTED'||error?.code==='BANK_EXHAUSTED'
  ?tx('当前没有足够未见题组成新的检验。您可以复习已见题，复习不新增掌握证据。','There are not enough unseen items for a new check. You can review seen items without adding new mastery evidence.')
  :tx('这次操作尚未确认，当前作答仍保留。请重试保存或核对当前检验状态。','This operation is not confirmed. Your current responses remain here. Retry saving or check the current attempt status.');
 return <section className="assessment-paper bank-assessment" data-assessment-paper data-bank-assessment data-bank-mode={attempt?.mode||'not-started'} data-bank-attempt={attempt?.id||''}>
  <div className="assessment-topline"><span>{tx('新情境检验','New-context check')} · {result?tx('本次结果','Result'):attempt?.status==='active'?(question+1)+' / '+attempt.questions.length:tx('准备开始','Ready to begin')}</span><div><button type="button" disabled={busy} onClick={()=>leave('learn')}>{tx('回到学习','Return to lesson')}</button><button type="button" disabled={busy} onClick={()=>leave('practice')}>{tx('回到练习','Return to practice')}</button></div></div>
  {!live&&<p className="bank-demo-note">{tx('本机演示，非受保护测评。','Local demonstration, not a protected assessment.')}</p>}
  {loading?<p role="status">{tx('正在读取当前检验和已见题记录…','Loading the current check and seen-item record…')}</p>:!status?<div className="assessment-preparation"><h3>{tx('检验暂未读取完成','The check has not loaded')}</h3><button type="button" className="skill-control" onClick={load}>{tx('重新读取检验','Reload the check')}</button></div>:!attempt?<div className="assessment-preparation bank-intro">
   <p className="lesson-kicker">{tx('用新材料验证本课方法','Check this method with new material')}</p><h3>{label(bank?.title||leaf.title)}</h3><p>{label(bank?.scope)}</p>
   <p>{tx('每次覆盖材料理解、判断排错和应用方法。开始后固定本次题目；刷新或切换语言继续同一份作答。','Each check covers interpretation, diagnosis and application. Once started, its questions stay fixed across refreshes and language changes.')}</p>
   {!canStart?<><p>{tx('先保存本课独立任务与复核说明，再开始检验。','Save the independent task and review rationale before starting this check.')}</p><button type="button" className="skill-control skill-primary" onClick={()=>leave('practice')}>{tx('完成练习准备','Prepare your practice')}</button></>:canVerify?<><p className="skill-small">{tx('当前尚可组成的新题组：','New question sets currently available: ')}{availability.remainingForms}</p><button type="button" className="skill-control skill-primary" disabled={busy} data-bank-start onClick={()=>start('verify')}>{busy?tx('正在确认…','Confirming…'):tx('开始新情境检验','Start a new-context check')}</button></>:<><p>{tx('当前未见题不足以组成新的检验。您可以复习已见题；复习结果不会新增掌握证据。','Too few unseen items remain for a new check. You can review seen items; the review will not add new mastery evidence.')}</p><button type="button" className="skill-control" disabled={busy} data-bank-review onClick={()=>start('review')}>{tx('复习已见题','Review seen items')}</button></>}
  </div>:result?<div className="skill-check-result" role="status" data-passed={result.passed} data-bank-result>
   <p className="lesson-kicker">{attempt.mode==='review'?tx('复习结果','Review result'):tx('新情境检验结果','New-context check result')} · {result.correct}/{result.total}</p>
   <h3>{sqlUnavailable?tx('本次仍有任务待核对','Some tasks still need verification'):attempt.mode==='review'?(result.passed?tx('本次复习通过','This review passed'):tx('这些内容还需要复习','These topics need more review')):result.passed?tx('本次新情境检验通过','This new-context check passed'):tx('这些判断还需要补足','These decisions need more work')}</h3>
   <p>{attempt.mode==='review'?tx('本次使用已见题作巩固，不新增独立掌握证据。','This check reused seen items for consolidation and adds no new independent mastery evidence.'):tx('本次记录反映这些新材料中的表现，不代表全面或永久掌握；实际工作还需要项目与执行证据。','This record describes performance on these new materials, not complete or permanent mastery. Workplace ability also needs project and execution evidence.')}</p>
   <ul className="assessment-outcomes">{result.questions.map(item=><li key={item.id} data-correct={item.correct}><span>{item.correct?'✓':'○'}</span>{label(item.label||attempt.questions.find(q=>q.id===item.id)?.objective)}</li>)}</ul>
   {learningGaps.length>0&&<p className="bank-weakness">{tx('建议回到练习补足：','Return to practice for: ')}{[...new Set(learningGaps.map(item=>facets[attempt.questions.find(q=>q.id===item.id)?.facet]).filter(Boolean))].join(' · ')}</p>}
   <details className="assessment-details"><summary>{tx('解析与本次作答','Explanations and this attempt')}</summary><div className="assessment-review">{result.questions.map(item=>{const source=attempt.questions.find(q=>q.id===item.id);return <details key={item.id}><summary>{item.correct?'✓':'○'} {label(item.label||source?.objective)}</summary><p>{label(source?.prompt)}</p><div className="bank-material">{label(source?.material)}</div><p className="skill-small">{tx('我的作答','My response')}</p><pre data-i18n="off" className="bank-response">{typeof answers[item.id]==='object'?Object.entries(answers[item.id]||{}).map(([key,value])=>(label(source?.fields?.find(field=>field.id===key)?.label)||key)+': '+value).join('\n'):answers[item.id]}</pre>{item.execution&&<BankSqlExecution execution={item.execution} language={language}/>}<p>{label(item.explanation)}</p></details>;})}</div></details>
   <div className="skill-study-actions"><button type="button" className="skill-control" disabled={busy} onClick={()=>leave('practice')}>{tx('回到练习巩固','Return to practice')}</button>{result.passed&&onNext&&<button type="button" className="skill-control skill-primary" onClick={onNext}>{tx('继续下一项技能','Continue to the next skill')} →</button>}{canVerify&&<button type="button" className="skill-control" disabled={busy} data-bank-start onClick={()=>start('verify')}>{busy?tx('正在确认…','Confirming…'):tx('开始新的检验','Start another new check')}</button>}<button type="button" className="skill-control" disabled={busy} data-bank-review onClick={()=>start('review')}>{tx('复习已见题','Review seen items')}</button></div>
   {!canVerify&&<p className="skill-small">{tx('当前未见题已不足下一份完整检验。后续复习不会新增掌握证据。','Too few unseen items remain for another complete check. Further review does not add mastery evidence.')}</p>}
  </div>:row?<form className="assessment-question" onSubmit={submit} data-bank-form>
   {attempt.mode==='review'&&<p className="bank-review-note">{tx('本次是已见题复习，不新增掌握证据。','This is a review of seen items and adds no mastery evidence.')}</p>}
   <nav aria-label={tx('检验题目','Check questions')}>{attempt.questions.map((item,index)=><button type="button" key={item.id} disabled={busy} aria-current={question===index?'step':undefined} onClick={()=>setQuestion(index)}>{complete(item,answers[item.id])?'✓':index+1}</button>)}</nav>
   <div className="assessment-prompt-area"><p className="lesson-kicker">{facets[row.facet]}</p><h3 id={'bank-question-'+row.id}>{label(row.prompt)}</h3><div className="bank-material" data-bank-material><h4>{tx('本题材料','Material for this item')}</h4><div>{label(row.material)}</div></div>
    {row.type==='choice'?<fieldset disabled={busy||conflict.current} aria-labelledby={'bank-question-'+row.id}>{row.options.map(option=><label className="skill-choice" key={option.id}><input type="radio" name={attempt.id+'-'+row.id} value={option.id} checked={answers[row.id]===option.id} onChange={()=>change(option.id)} onBlur={()=>flush().catch(()=>{})}/><span>{label(option.text)}</span></label>)}</fieldset>:row.type==='fields'?<div className="bank-fields">{row.fields.map(field=><label key={field.id}>{label(field.label)}<input data-bank-answer={field.id} disabled={busy||conflict.current} type="text" maxLength={400} placeholder={label(field.placeholder)||''} value={answers[row.id]?.[field.id]||''} onChange={event=>change({...current.current.answers[row.id],[field.id]:event.target.value})} onBlur={()=>flush().catch(()=>{})}/></label>)}</div>:<label className="bank-sql-label">{tx('编写只读SQL查询','Write a read-only SQL query')}<textarea data-bank-sql spellCheck={false} disabled={busy||conflict.current} rows={7} maxLength={3000} value={answers[row.id]||''} placeholder="SELECT …" onChange={event=>change(event.target.value)} onBlur={()=>flush().catch(()=>{})}/></label>}
   </div>
   <div className="skill-study-actions"><button type="button" className="skill-control" disabled={!question||busy} onClick={()=>setQuestion(index=>index-1)}>{tx('上一题','Previous')}</button>{question<attempt.questions.length-1?<button type="button" className="skill-control skill-primary" disabled={busy||!complete(row,answers[row.id])} onClick={()=>setQuestion(index=>index+1)}>{tx('下一题','Next')}</button>:<button type="submit" data-bank-submit className="skill-control skill-primary" disabled={busy||!attempt.questions.every(item=>complete(item,answers[item.id]))}>{busy?tx('正在确认提交…','Confirming submission…'):tx('提交本次检验','Submit this check')}</button>}</div>
   <p className="skill-small bank-save-state" role="status" data-bank-save={saving}>{saving==='saved'?tx('本次作答已保存','Responses saved'):saving==='saving'?tx('正在保存作答…','Saving responses…'):saving==='failed'?tx('保存尚未确认，作答保留在当前页面','Save not confirmed; responses remain on this page'):tx('作答有更新，等待保存','Responses changed; awaiting save')}</p>
   <p className="skill-small">{tx('提交前不显示答案。按本题材料和指定格式作答；这些任务只验证已说明的能力范围。','Answers are not shown before submission. Use the supplied material and requested format; these tasks check only the stated scope.')}</p>
  </form>:<p>{tx('当前检验尚未就绪，请重新读取。','The current check is not ready. Reload it.')}</p>}
  {error&&<div className="skill-form-error bank-error" role="alert"><p>{displayError}</p><div className="skill-study-actions">{attempt?.status==='active'&&!conflict.current&&<button type="button" className="skill-control" disabled={busy||loading} onClick={()=>{setError(null);flush().catch(failed);}}>{tx('重试保存作答','Retry saving responses')}</button>}<button type="button" className="skill-control" disabled={busy||loading} onClick={load}>{conflict.current?tx('读取已保存版本','Load the saved version'):tx('核对当前检验状态','Check current attempt status')}</button></div></div>}
  {conflictDraft&&<details className="bank-history" open={conflict.current||undefined}><summary>{tx('本页未保存原稿（可复制）','Unsaved responses from this page (available to copy)')}</summary><pre className="bank-response" data-i18n="off">{JSON.stringify(conflictDraft,null,2)}</pre></details>}
  {!!status?.historicalPass&&<p className="skill-small bank-legacy" data-bank-legacy>{tx('旧版课程通过记录已保留；它与本题库的新情境检验分别记录。','Your earlier course pass is retained and recorded separately from new-context checks in this bank.')}</p>}
  {history.length>0&&<details className="bank-history"><summary>{tx('本技能的最近检验记录','Recent checks for this skill')}</summary><ol>{history.map(item=><li key={item.id}><strong>{item.mode==='review'?tx('已见题复习','Seen-item review'):tx('新情境检验','New-context check')}</strong><span>{item.status==='submitted'?(item.result?.passed?tx('本次通过','Passed this time'):tx('本次未通过','Not passed this time')):tx('作答中','In progress')}{item.result?' · '+item.result.correct+'/'+item.result.total:''}</span><time dateTime={item.submittedAt||item.startedAt}>{dateText(item.submittedAt||item.startedAt)}</time></li>)}</ol></details>}
  <details className="bank-scope"><summary>{tx('检验范围与记录方式','Check scope and records')}</summary><p>{label(bank?.scope)}</p><p>{tx('题目由本站基于所列方法编写合成材料。难度为编审标注，尚非统计校准；本结果不是职业认证。','The site authors synthetic items using the listed methods. Difficulty is an editorial label, not a statistical calibration; this result is not professional certification.')}</p><p>{tx('新情境检验、复习与旧版通过分别保留。本次题目和评分版本固定，换语言不新增一次检验。','New-context checks, reviews and earlier passes are retained separately. The item and scoring versions stay fixed for this attempt; changing language does not create another check.')}</p>{bank?.sources?.length>0&&<ul>{bank.sources.map(source=><li key={source.id||source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.publisher} · {Array.isArray(source.title)?label(source.title):source.title}</a></li>)}</ul>}{onPlan&&<button type="button" className="skill-control" disabled={busy} onClick={onPlan}>{tx('安排后续练习','Schedule further practice')}</button>}</details>
 </section>;
}
