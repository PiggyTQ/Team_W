import {cheeReferenceContext} from './chee-page-context';
import React,{useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {apiRequest} from './auth-client';
import {authMessage} from './auth-contract';
import {assistantTasks} from './assistant-task-model';
import {useLanguage,displayPublicText} from './i18n/render';
import {careers} from './model';
import {refKey,discussionLocalKey} from './discussion-contract';
import {hasDiscussionExternalConsent,agentMessageAvailable,agentKnowledgeAvailable} from './agent-contract';
import {useAgentKnowledgeDigest} from './agent-knowledge-view';
import AssistantSymbol from './AssistantSymbols';
import DisclosureContent from './DisclosureContent';
import AssistantReply from './AssistantReply';
import CheeWelcome from './CheeWelcome';
import {ChatFileDraft,ChatFileNames,ChatFilePicker} from './ChatAttachments';
import {AssistantDiscussionLayout,DiscussionContext} from './AssistantDiscussionLayout';
import DiscussionAnswerSources,{DiscussionAnswerReferences} from './DiscussionAnswerSources';
import useDiscussionScroll from './useDiscussionScroll';
import './discussion-workbench.css';
import {TaskPreparation,TaskSources} from './AssistantTaskPanels';
import LearningPlanPanel from './LearningPlanPanel';
import {learningQuestionKind} from './learning-plan-question';

export function SourceText({value,language,depth=0,publicText=false}){
 const en=language==='en',tx=(z,e)=>en?e:z;
 publicText=publicText||value?.provenance?.type==='project_original';
 const labels={
  study:tx('当前学习位置','Current learning position'),chapter:tx('小节','Section'),worksheetStep:tx('工作纸步骤','Worksheet step'),
  caseMaterials:tx('案例材料','Case materials'),explanation:tx('要点','Key points'),fault:tx('待核对的做法','Practice issue'),
  inputExcerpts:tx('公开输入摘录','Public input excerpts'),sampleScope:tx('样例范围','Sample scope'),
  file:tx('文件','File'),excerpt:tx('摘录','Excerpt'),
  completed:tx('完成标记','Completion record'),review:tx('本人复核','Personal review'),standard:tx('交付标准','Deliverable standard'),dependsOn:tx('前置任务','Dependencies'),artifact:tx('作答原文','Original attempt'),reflection:tx('复核说明','Review rationale'),contribution:tx('本人贡献','My contribution'),purpose:tx('本次范围','Scope'),hours:tx('预计投入','Estimated hours'),budget:tx('每周预算','Weekly budget'),goal:tx('目标方向','Target career'),due:tx('截止日期','Due date'),status:tx('状态','Status'),note:tx('产物原文','Artifact text'),text:tx('材料原文','Original text'),fields:tx('作答字段','Response fields'),steps:tx('项目步骤','Project steps'),publicHint:tx('本步提示','Step hint'),assignment:tx('本步任务','Step assignment'),reviewGuide:tx('复核标准','Review guide'),unconfirmedContext:tx('现场问答（待核对）','Carried discussion (unconfirmed)'),branches:tx('职业技能分支','Career skill branches'),skills:tx('技能节点','Skill nodes'),title:tx('标题','Title'),lesson:tx('学习内容','Lesson'),ruleCheck:tx('规则检查','Rule check'),selfReview:tx('本人自查','Self-review'),passedAt:tx('首次通过日期','First pass date'),correct:tx('正确项','Correct items'),total:tx('检查项','Checked items'),careerLinks:tx('本人关联的职业任务','Self-reported career task links'),associationType:tx('关联性质','Association type')};
 if(value==='user_confirmed_task_self_report')return <span>{tx('本人确认的任务关联','Self-confirmed task link')}</span>;
 if(value==='published_base_input_excerpt')return <span>{tx('公开基础输入','Published base inputs')}</span>;
 if(value==='published_handoff_input_excerpt')return <span>{tx('公开交接输入','Published handoff inputs')}</span>;
 if(value?.career&&Object.keys(value).every(k=>['career','skill'].includes(k)))return <span>{displayPublicText(careers.find(c=>c.id===value.career)?.name||value.career)}{value.skill&&<> · <a href={'/career-map?career='+encodeURIComponent(value.career)+'&skill='+encodeURIComponent(value.skill)}>{tx('查看关联节点','Open linked node')}</a></>}</span>;
 if(value==null||value==='')return <span>—</span>;
 if(typeof value!=='object')return <span translate="no">{typeof value==='boolean'?(value?tx('是','Yes'):tx('否','No')):publicText?displayPublicText(String(value)):String(value)}</span>;
 if(value.columns&&value.rows)return <div className="discussion-output"><table><thead><tr>{value.columns.map((c,i)=><th key={i}>{c}</th>)}</tr></thead><tbody>{value.rows.slice(0,20).map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v===null?'NULL':String(v)}</td>)}</tr>)}</tbody></table><small>{value.engine}</small></div>;
 if(Array.isArray(value)){if(value.length===2&&value.every(v=>typeof v==='string')&&/[\u3400-\u9fff]/.test(value[0]))return <span>{value[en?1:0]}</span>;return <ul>{value.slice(0,20).map((v,i)=><li key={i}><SourceText value={v} language={language} depth={depth+1} publicText={publicText}/></li>)}</ul>;}
 if(value.zh&&value.en)return <span>{value[en?'en':'zh']}</span>;
 return <dl>{Object.entries(value).filter(([k,v])=>!['id','version','planVersion','courseVersion','template','career','branch','skill','sourceIds','evidenceIds','type','section'].includes(k)&&v!==undefined&&v!==null&&v!==''&&!(typeof v==='object'&&Object.keys(v).length===0)).map(([k,v])=><div key={k}><dt>{labels[k]||k}</dt><dd>{depth<5?<SourceText value={k==='status'?displayPublicText(v):v} language={language} depth={depth+1} publicText={publicText}/>:tx('请打开原资料阅读','Open the original source to read more')}</dd></div>)}</dl>;
}

export default function DiscussionWorkbench({state:s,conv,workspace,user,update,link,open,liveAgent,compact=false,onExpand,onClose,taskPage=null,onTaskObject,onTaskPair,discussionView,onOpenDiscussion,replySurface,showTopicTitle=true,quickPrompts=[],tutorSources,chatFiles}){
 const [sendConfirmation,setSendConfirmation]=useState(null);
 const [learningReply,setLearningReply]=useState(null);
 const [activeReference,setActiveReference]=useState(null);
 const language=useLanguage(),knowledgeDigest=useAgentKnowledgeDigest(),en=language==='en',tx=(z,e)=>en?e:z;
 const d=conv.discussion||{intent:'direction',career:s.goal||'data',refs:[],question:s.aiDraft||''};
 const isSidebar=replySurface==='sidebar';
 const isTutor=Boolean(tutorSources?.length);
 const reading=!!discussionView&&!taskPage&&!compact&&!isSidebar;
 const directChat=(discussionView!==undefined||isSidebar)&&!taskPage&&!compact&&d.intent==='direction'&&!d.task&&!d.compareCareer&&!d.refs.length;
 const [items,setItems]=useState([]),[sourcesOpen,setSourcesOpen]=useState(false),[view,setView]=useState(null),[hints,setHints]=useState(null),[drafts,setDrafts]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[sourceError,setSourceError]=useState(false),[sourceRetry,setSourceRetry]=useState(0);
 const [sourcesLoaded,setSourcesLoaded]=useState(false);
 const req=useRef(null),latest=useRef(null),input=useRef(null),log=useRef(null),catalogScope=useRef('');
 const composerOrigin=useRef(null);
 const {follow:followAnswer,following:followReply}=useDiscussionScroll(log,reading);
 const sourcePanel=useRef(null),sourceTrigger=useRef(null);
 const instanceId=useId(),sourcePanelId='discussion-sources-'+instanceId,questionId='discussion-question-'+instanceId,answerSourcesId='answer-sources-'+instanceId;
 const toggleSources=event=>{
  if(sourcesOpen){setSourcesOpen(false);return;}
  sourceTrigger.current=event.currentTarget;
  setSourcesOpen(true);
  if(discussionView||isSidebar)requestAnimationFrame(()=>sourcePanel.current?.focus());
 };
 const closeSources=()=>{setSourcesOpen(false);sourceTrigger.current?.focus();};
 const key=discussionLocalKey(s,d),catalogKey=discussionLocalKey(s,{...d,task:d.task?{page:d.task.page,object:d.task.object,left:d.task.left,right:d.task.right}:undefined}),draft=d.question||'';
 latest.current={owner:user?.id,id:conv.id,key,catalogKey};
 const patchConv=patch=>update(prev=>({...prev,conversations:prev.conversations.map(c=>c.id===conv.id?{...c,...patch}:c)}));
 useEffect(()=>{patchConv({discussionLanguage:language,...(!conv.discussion?{mode:'职业咨询',discussion:d}:{})});},[language,conv.id]);
 const change=patch=>{setSendConfirmation(null);liveAgent.cancel();req.current?.abort();req.current=null;setBusy(false);setView(null);setHints(null);setError('');patchConv({mode:'职业咨询',discussion:{...d,...patch,externalBasis:undefined,externalGrantId:undefined}});};
 const setDraft=value=>{setNotice('');patchConv({mode:'职业咨询',discussion:{...d,question:value}});};
 useEffect(()=>{
  const controller=new AbortController(),snapshot={owner:user?.id,id:conv.id,catalogKey};req.current?.abort();req.current=null;setView(null);setHints(null);setBusy(false);setError('');const scope=[user?.id,d.career,d.compareCareer].join(':');if(catalogScope.current!==scope){setItems([]);catalogScope.current=scope;}setDrafts([]);setSourceError(false);setSourcesLoaded(false);
  const options={signal:controller.signal};
  const sources=directChat?null:apiRequest('/api/agent/discussion-sources',{...options,data:{discussion:d}});
  Promise.all([sources,apiRequest('/api/agent/discussion-draftList',{...options,data:{conversationId:conv.id}})]).then(([r,h])=>{if(JSON.stringify(snapshot)===JSON.stringify({owner:latest.current.owner,id:latest.current.id,catalogKey:latest.current.catalogKey})){setItems(r?.items||[]);setDrafts(h.items);setSourcesLoaded(true);}}).catch(e=>{if(!controller.signal.aborted&&!directChat){setError(authMessage(e.code,language));setSourceError(true);}});
  return()=>{controller.abort();req.current?.abort();};
 },[user?.id,conv.id,catalogKey,sourceRetry,directChat]);
 useEffect(()=>{if(compact)input.current?.focus({preventScroll:true});},[compact,conv.id]);
 useEffect(()=>{
  if(isSidebar&&!conv.messages.length&&!liveAgent.outgoing){if(log.current)log.current.scrollTop=0;}
  else followAnswer();
 },[followAnswer,conv.messages.length,liveAgent.outgoing?.text,isSidebar]);
 useLayoutEffect(()=>{
  const origin=composerOrigin.current,node=input.current?.closest('form');
  if(!origin||!node||!discussionView)return;
  composerOrigin.current=null;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const target=node.getBoundingClientRect();
  const animation=node.animate([{transform:`translate(${origin.left-target.left}px,${origin.top-target.top}px) scale(${origin.width/target.width},${origin.height/target.height})`},{transform:'none'}],{duration:240,easing:'cubic-bezier(0.77,0,0.175,1)'});
  return()=>animation.cancel();
 },[discussionView]);
 async function run(action,payload={},done=()=>{}){
  if(req.current)return;
  const controller=new AbortController(),snapshot={...latest.current};req.current=controller;setBusy(true);setError('');
  const valid=()=>!controller.signal.aborted&&JSON.stringify(snapshot)===JSON.stringify(latest.current);
  try{await workspace.flush();if(!valid())return;const r=await apiRequest('/api/agent/discussion-'+action,{data:{baseVersion:workspace.current().revision,conversationId:conv.id,...payload},signal:controller.signal});if(valid())await done(r);}
  catch(e){if(valid())setError(authMessage(e.code,language));}
  finally{if(req.current===controller){req.current=null;setBusy(false);}}
 }
 const sourceName=r=>r.ref?.kind==='task'?(s.tasks.find(t=>t.id===r.ref.id)?.title||r.label):en?(r.labelEn||r.label):r.label;
 const partLabel=v=>({plan:tx('计划概要','Plan summary'),output:tx('产物原文','Artifact text'),contribution:tx('本人贡献','My contribution'),context:tx('学习对象','Learning object'),feedback:tx('已公布反馈','Published feedback'),scope:tx('明确范围','Define scope'),evidence:tx('整理证据','Gather evidence'),decision:tx('作出判断','Make a decision'),delivery:tx('交付复盘','Deliver and review'),profile:tx('职业介绍','Career introduction'),text:tx('材料原文','Original text'),legacy:tx('原学习稿','Earlier learning draft')})[v]||v.replace('independent',tx('独立任务','Independent')).replace('guided',tx('跟随任务','Guided')).replace('debug',tx('排查任务','Debug')).replace('-attempt',tx(' · 作答',' · Attempt')).replace('-output',tx(' · 实际输出',' · Executed output')).replace('-review',tx(' · 复核',' · Review'));
 const selected=items.filter(item=>d.refs.some(r=>refKey(r)===refKey(item.ref)));
 const tutorSourceKeys=new Set(tutorSources?.map(refKey));
 const hasTutorSources=!isTutor||sourcesLoaded&&[...tutorSourceKeys].every(key=>selected.some(row=>!row.personal&&refKey(row.ref)===key));
 const invalidRefs=d.refs.some(ref=>items.length&&!items.some(item=>refKey(item.ref)===refKey(ref)&&(!ref.stamp||ref.stamp===item.ref.stamp)));
 const object=selected.find(r=>['skill','project','project-list','resource','task','report','resume'].includes(r.ref.kind));
 const returnTo=view?.returnTo||object?.to||(d.intent==='expression'?'/assessment':'/plan');
 const review=()=>run('review',{},r=>{
  setView(r);
  if(!liveAgent.enabled||hasDiscussionExternalConsent(s,d,r.basis)){
   setSourcesOpen(false);
   requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));
  }
 });
 const createDraft=payload=>run('draftCreate',payload,r=>setDrafts(prev=>[r,...prev.filter(p=>p.id!==r.id)]));
 const messageAvailable=m=>agentMessageAvailable(s,m)&&agentKnowledgeAvailable(m,knowledgeDigest)&&(!m.sourceDiscussionKey||m.sourceDiscussionKey===key||m.sourceDiscussion&&discussionLocalKey(s,m.sourceDiscussion)===key);
 const messages=invalidRefs?[]:conv.messages.filter(messageAvailable),hiddenCount=conv.messages.length-messages.length;
 const referencedMessage=reading&&messages.find(message=>message.id===activeReference?.messageId&&message.role!=='user'&&Array.isArray(message.agentResponse?.citations)&&message.agentResponse.citations.length);
 useEffect(()=>{if(activeReference&&!referencedMessage)setActiveReference(null);},[activeReference,referencedMessage]);
 const stagedFiles=chatFiles?.files||[],sending=busy||liveAgent.pending||!!liveAgent.outgoing;
 const questionReady=!!draft.trim()||liveAgent.enabled&&stagedFiles.length>0;
 const plannerAvailable=!!user&&!compact&&d.intent!=='learning'&&(!taskPage||taskPage==='next-step');
 const learningIntent=plannerAvailable?learningQuestionKind(draft):null;
 const saveNote=m=>update(prev=>({...prev,aiNotes:[...(prev.aiNotes||[]),{...m,id:crypto.randomUUID(),messageId:m.id,conversationId:conv.id,text:m.text,sourceDiscussion:d,sourceDiscussionKey:key,date:new Date().toISOString()}]}));
 async function sendLearning(question,force=false){
  if(!question.trim()||req.current)return;
  const controller=new AbortController(),scope={owner:user?.id,id:conv.id};
  req.current=controller;setBusy(true);setError('');setNotice('');setSendConfirmation(null);
  const valid=()=>!controller.signal.aborted&&scope.owner===latest.current.owner&&scope.id===latest.current.id;
  try{
   const result=await apiRequest('/api/agent/learning-plan/preview',{data:{question,language,force},signal:controller.signal});
   if(valid()&&result.kind!=='unhandled'){
    setLearningReply({result,question,id:crypto.randomUUID()});
    if(stagedFiles.length)setNotice(tx('本次排期使用你输入的问题，附件仍保留在输入框。','This plan uses your typed request. Attachments remain in the composer.'));
    update(prev=>({...prev,conversations:prev.conversations.map(c=>c.id===conv.id&&(c.discussion?.question||'').trim()===question.trim()?{...c,discussion:{...c.discussion,question:''}}:c)}));
    requestAnimationFrame(followAnswer);
   }
  }catch(e){if(valid())setError(authMessage(e.code,language));}
  finally{if(req.current===controller){req.current=null;setBusy(false);}}
 }
 const submit=async(confirmedBasis)=>{
  if(!hasTutorSources||!questionReady||sending||chatFiles?.pending||liveAgent.loading||!workspace.ready||!taskReady||invalidRefs&&!learningIntent)return;
  setError('');
  if(learningIntent&&!confirmedBasis){await sendLearning(draft.trim());return;}
  if(liveAgent.enabled){
   setSendConfirmation(null);
   composerOrigin.current=input.current?.closest('form').getBoundingClientRect();
   followReply.current=true;
   onOpenDiscussion?.();
   const question=draft.trim()?draft:tx('请概述我上传的文件。','Please summarize the files I attached.');
   const attachments=stagedFiles.map(({name,text})=>({name,text}));
   const result=await liveAgent.send(question,{surface:replySurface,confirmedBasis,attachments});
   if(result?.confirmation)setSendConfirmation(result.confirmation);
   else if(result){setSourcesOpen(false);if(stagedFiles.length)chatFiles.removeSent(stagedFiles);}
  }else{setBusy(true);try{await workspace.flush();setNotice(tx('问题已保存，AI 启用后可继续。','Question saved. Continue when AI is available.'));}catch(e){setError(authMessage(e.code,language));}finally{setBusy(false);}}
 };
 const isHome=!learningReply&&!isSidebar&&!taskPage&&!compact&&(discussionView===false||discussionView===undefined&&!conv.messages.length&&!view);
 const activeTaskPage=taskPage||(isSidebar?d.task?.page:null);
 const taskReady=!activeTaskPage||activeTaskPage==='next-step'||activeTaskPage==='compare'&&d.task?.left&&d.task?.right&&d.task.left!==d.task.right||activeTaskPage==='expression'&&!!d.task?.object;
 const defaultTaskTitle=isSidebar?assistantTasks[activeTaskPage]?.title:null;
 const topicTitle=defaultTaskTitle&&defaultTaskTitle[0]===conv.title?defaultTaskTitle[en?1:0]:
  conv.title==='新的职业规划讨论'?tx('这次想理清的事','What we’re working through'):
  isSidebar&&conv.id==='conv-1'&&conv.title==='职业规划讨论'?displayPublicText(conv.title):conv.title;
 const showHeading=showTopicTitle&&(!isSidebar||!['职业规划讨论','新的职业规划讨论'].includes(conv.title));
 const returnLink=object&&!isSidebar;
 const taskProps={s,d,items,tx,en,change,onObject:onTaskObject,onPair:onTaskPair,partLabel,sourceName,link,renderContent:value=><SourceText value={value} language={language}/>};
 const showPart=ref=>ref.part&&!cheeReferenceContext(ref)&&!['project','project-list','resource'].includes(ref.kind);
 const sourcesPanel=!directChat&&<DisclosureContent as="section" open={sourcesOpen} ref={sourcePanel} id={sourcePanelId} className="discussion-sources" tabIndex={discussionView||isSidebar?-1:undefined} aria-label={tx('本次资料','Sources')}>
   <header><h3>{tx('本次资料','Sources for this discussion')}</h3><button type="button" data-disclosure-trigger onClick={closeSources} aria-label={tx('收起资料','Close sources')}><AssistantSymbol name="close"/></button></header>
   <p>{isTutor
    ?tx('本页的站内资料已自动选用。另选个人记录后，发送前会请你确认。','On-site materials for this page are selected automatically. If you add personal records, you will be asked to confirm before sending.')
    :tx('可选附件。公开资料会自动匹配，个人记录发送前会请你确认。','Optional attachments. Public sources are matched automatically; personal records require confirmation before sending.')}</p>
   {!taskPage&&<>
   {['project','project-list','resource','career','skill','task','plan','claim','review','report','resume'].map(kind=>{let rows=items.filter(i=>i.ref.kind===kind);if(compact&&object)rows=rows.filter(i=>i.ref.id===object.ref.id);return rows.length>0&&<details key={kind} open={items.some(row=>row.ref.kind===kind&&tutorSourceKeys.has(refKey(row.ref)))||kind===(object?.ref.kind||'task')}><summary>{({project:tx('项目资料','Project materials'),'project-list':tx('项目目录','Project catalogue'),resource:tx('学习资料','Learning materials'),career:tx('职业依据','Career references'),skill:tx('技能与练习','Skills and attempts'),task:tx('项目与任务','Projects and tasks'),plan:tx('目标与预算','Goal and budget'),claim:tx('本人确认材料','Confirmed materials'),review:tx('复盘','Reviews'),report:tx('报告段落','Report excerpts'),resume:tx('简历原文','Resume text')})[kind]} · {rows.length}</summary><div className="discussion-source-list">{rows.map(item=><label key={refKey(item.ref)}><input type="checkbox" disabled={busy||liveAgent.pending||tutorSourceKeys.has(refKey(item.ref))||d.refs.length>=12&&!d.refs.some(r=>refKey(r)===refKey(item.ref))} checked={d.refs.some(r=>refKey(r)===refKey(item.ref))} onChange={e=>change({refs:e.target.checked?[...d.refs,item.ref]:d.refs.filter(r=>refKey(r)!==refKey(item.ref))})}/><span translate="no">{sourceName(item)}{showPart(item.ref)&&<small>{partLabel(item.ref.part)}</small>}</span></label>)}</div></details>;})}
   </>}{taskPage&&<TaskSources {...taskProps}/>}
   <div className="discussion-inline-actions"><button type="button" disabled={busy||!taskReady} onClick={review}>{tx('预览选中资料','Preview selected sources')}</button></div>
 </DisclosureContent>;
 const draftLinks=drafts.length>0&&<section className="discussion-draft-links"><h3>{tx('这次讨论的草稿','Drafts from this discussion')}</h3>{drafts.map(original=>{const p={...original,valid:original.valid&&discussionLocalKey(s,original.context)===key};return <div key={p.id}><span>{p.payload.kind==='plan'?tx('原计划调整','Original plan adjustment'):tx('经历候选','Experience candidate')} · {p.receipt?tx('已应用','Applied'):p.valid?tx('可编辑，待确认','Editable, pending confirmation'):tx('依据已变化','Sources changed')}</span>{link(p.to,p.receipt?tx('查看应用记录','View receipt'):p.valid?tx('到原业务页编辑与预览','Edit and preview on the original page'):tx('查看保留原稿','View retained draft'))}</div>;})}</section>;
 const onsitePlan=learningIntent||learningReply||activeTaskPage==='next-step'&&plannerAvailable;
 const modelInfo=directChat?tx('由 DeepSeek 回答 · 发送当前问题与本次对话','Answered by DeepSeek · Sends your question and this conversation'):tx('由 DeepSeek 回答 · 发送当前问题与本次对话，个人资料需另行选择。','Answered by DeepSeek · Sends your question and this conversation. Personal records are optional.');
 const serviceStatus=notice||(onsitePlan?tx('学习计划使用站内资料库与当前账户安排。','Study planning uses the on-site library and your account schedule.'):liveAgent.enabled?modelInfo:tx('AI 暂未启用，问题可保留。','AI is unavailable. Your question can be saved.'));
 const feedback=<>
  {isSidebar&&liveAgent.enabled&&!onsitePlan&&!notice
    ? <details className="chee-model-details"><summary aria-label={tx('DeepSeek 数据使用说明','DeepSeek data use')}>DeepSeek</summary><p>{modelInfo}</p></details>
    : <div className="discussion-service" role="status">{serviceStatus}</div>}
  {sourceError&&<button type="button" onClick={()=>setSourceRetry(v=>v+1)}>{tx('重新读取本次资料','Reload discussion sources')}</button>}
  {isTutor&&sourcesLoaded&&!hasTutorSources&&<p role="alert">{tx('本页的站内资料暂不可用，问题仍可保留。','This page’s materials are unavailable. You can still keep your question.')}</p>}
  {(error||liveAgent.error)&&<p role="alert">{error||liveAgent.error}</p>}
 </>;
 const ComposerFrame=reading?'div':React.Fragment;
 const thread=<>
  {sourcesPanel}
  {invalidRefs&&<p role="alert">{tx('资料已修改或撤回，旧回答与草稿已停用。请重新选择资料。','A source changed or was withdrawn. Old responses and drafts are unavailable; reselect sources.')} <button type="button" onClick={()=>change({refs:d.refs.flatMap(ref=>{const row=items.find(i=>refKey(i.ref)===refKey(ref));return row?[row.ref]:[];})})}>{tx('重新核对引用','Review references again')}</button></p>}
  {conv.workbenchDraft&&<details className="discussion-old-context"><summary>{tx('此前未绑定来源的工作稿（仅回看）','Earlier unbound draft (reference only)')}</summary><p>{tx('旧稿未记录可靠来源，不会自动应用；请重新选择资料起草。','This older draft has no reliable source binding. It cannot apply automatically; select sources and draft again.')}</p><SourceText value={conv.workbenchDraft} language={language}/></details>}
  <div className={'discussion-transcript'+(discussionView?' assistant-thread-log':'')} ref={log} role="log" aria-label={tx('当前讨论','Current discussion')} tabIndex={0}>
   {isSidebar&&!conv.messages.length&&!view&&!sending&&!learningReply&&!sourcesOpen&&!sendConfirmation&&!invalidRefs&&taskReady&&
    <CheeWelcome description={isTutor&&hasTutorSources?tx('已关联当前页面的站内资料，可以直接提问。','On-site materials for this page are ready. You can ask directly.'):undefined}
     prompts={hasTutorSources&&workspace.ready&&!liveAgent.loading&&!chatFiles?.pending&&!draft.trim()?quickPrompts:[]} onSelect={text=>{setDraft(text);input.current?.focus({preventScroll:true});}}/>}
   {discussionView&&!isSidebar&&!conv.messages.length&&!view&&!liveAgent.outgoing&&<p className="assistant-thread-empty">{directChat?tx('暂无消息。输入一个问题开始讨论。','No messages yet. Enter a question to begin.'):tx('暂无消息。可以输入问题或先核对本次资料。','No messages yet. Enter a question or review your sources first.')}</p>}
   {hiddenCount>0&&<details className="discussion-old-context"><summary>{tx('旧上下文消息','Earlier context messages')} · {hiddenCount}</summary><p>{tx('依据已变化，保留历史位置但停止展示旧正文。','Sources changed. The history entry remains; its old body is hidden.')}</p></details>}
   {messages.map(message=>{
    if(message.role==='user')return <article key={message.id} className="discussion-user"><div><ChatFileNames names={message.attachmentNames}/><p translate="no">{message.text}</p></div></article>;
    const response=message.agentResponse,citations=Array.isArray(response?.citations)?response.citations:[];
    const origin=response?.meta?.responseOrigin;
    const saved=(s.aiNotes||[]).some(note=>note.messageId===message.id);
    return <article key={message.id} className="discussion-answer" aria-label={tx('AI 回答','AI answer')}>
     <img className="discussion-avatar" src="/illustrations/workbench/ai-laptop.png" alt=""/>
     <div>
      {(message.ruleSource||['retrieval_fallback','insufficient_evidence'].includes(origin))&&<small>{message.ruleSource?tx('此前的站内规则提示','Earlier on-site rule guidance'):origin==='insufficient_evidence'?tx('站内资料缺口','On-site evidence gap'):tx('模型输出未通过校验，以下为站内检索回退','Model output failed validation; on-site retrieval fallback follows')}</small>}
      <AssistantReply text={message.text} statements={response?.statements} reveal={message.id===liveAgent.replyReveal?.messageId?liveAgent.replyReveal:null} onProgress={followAnswer} english={en}/>
      {citations.length>0&&(reading?<DiscussionAnswerReferences response={response} railId={answerSourcesId}
       isOpen={referencedMessage?.id===message.id} activeSourceId={activeReference?.sourceId}
       onOpen={(sourceId,returnFocus)=>setActiveReference(current=>
        current?.messageId===message.id&&sourceId===undefined?null:{messageId:message.id,sourceId,returnFocus})}/>:<details>
        <summary>{tx('本次回答依据','Sources for this response')}</summary>{citations.map(citation=>{
         let value=citation.text;try{value=JSON.parse(value);}catch{}
         return <div key={citation.id}><h4>{citation.sourceTitle}</h4><SourceText value={value} language={language}/>
          {typeof citation.sourceUrl==='string'&&/^\/(?:career-map|careers|learning|plan|assessment|reports)(?:[/?#]|$)/.test(citation.sourceUrl)&&link(citation.sourceUrl,tx('打开来源','Open source'))}</div>;
        })}
       </details>)}
      <div className="discussion-message-actions"><button type="button" disabled={saved} onClick={()=>saveNote(message)}>{saved?tx('已存笔记','Saved as note'):tx('存为本人笔记','Save as personal note')}</button>
       {response?.suggestionRefs?.map(ref=><button type="button" key={ref.id} disabled={busy} onClick={()=>createDraft({suggestionId:ref.id})}>{tx('整理成可编辑草稿','Make an editable draft')}{response.suggestionRefs.length>1?' '+(ref.index+1):''}</button>)}
      </div>
     </div>
    </article>;
   })}
   {liveAgent.outgoing&&<><article className="discussion-user"><ChatFileNames names={liveAgent.outgoing.attachmentNames}/><p translate="no">{liveAgent.outgoing.text}</p></article><article className="discussion-answer assistant-pending-answer">{activeTaskPage!=='compare'&&<img className="discussion-avatar" src="/illustrations/workbench/ai-laptop.png" alt=""/>}<div role="status"><strong>{tx('正在整理回答','Preparing your answer')}</strong><span className="assistant-wait-dots" aria-hidden="true">•••</span></div></article></>}
   {view&&!taskPage&&<details className="discussion-summary-disclosure" open={!messages.length}><summary>{tx('选中资料概况','Selected source summary')}</summary><section className="discussion-summary" aria-label={tx('选中资料概况','Selected source summary')}><h3>{tx('从这次选中的资料看','From the sources you selected')}</h3><h4>{tx('已经有的','What is recorded')}</h4>{view.sources.length?view.sources.map(row=><details key={refKey(row.ref)} open={view.sources.length<=2}><summary translate="no">{sourceName(row)}{showPart(row.ref)?' · '+partLabel(row.ref.part):''}</summary><SourceText value={row.content} language={language}/>{link(row.to,tx('打开来源','Open source'))}</details>):<p>{tx('这次还未选择资料，仍可以提出问题。','No sources selected yet. You can still ask a question.')}</p>}<h4>{tx('还需澄清','What needs clarification')}</h4><p>{d.intent==='expression'&&view.sources.some(r=>r.personal)&&!view.sources.some(r=>r.content.contribution)?tx('本次选中的资料尚未写明本人贡献，可以先补充说明。','The selected sources do not yet state your contribution. You can add it first.'):tx('可以根据已选资料提出更具体的问题。','Use the selected materials to ask a more specific question.')}</p><h4>{tx('可以先尝试','What you can try next')}</h4><div className="discussion-inline-actions">{object&&link(returnTo,compact?tx('回到当前练习','Return to this exercise'):tx('继续原工作','Continue your work'))}{d.intent==='plan'&&<button type="button" disabled={busy||invalidRefs} onClick={()=>createDraft({kind:'plan'})}>{tx('从原任务手动起草调整','Draft an adjustment from original tasks')}</button>}{d.intent==='expression'&&<button type="button" disabled={busy||invalidRefs} onClick={()=>createDraft({kind:'candidate'})}>{tx('从选中原文手动起草经历','Draft an experience from selected text')}</button>}</div></section></details>}
    {learningReply&&<LearningPlanPanel key={learningReply.id} result={learningReply.result} question={learningReply.question} workspace={workspace} link={link} onGenerate={question=>sendLearning(question,true)}/>}
    {taskPage&&taskPage!=='compare'&&!messages.length&&!learningReply&&!liveAgent.outgoing&&<div className="task-discussion-empty"><img src="/illustrations/workbench/ai-laptop.png" alt=""/><h2>{taskPage==='expression'?tx('把实际做过的事，讲清楚','Explain what you actually did'):tx('先从眼前这一步开始','Start with the next step in front of you')}</h2><p>{taskPage==='expression'?tx('先选具体内容，再说做法、结果与局限。','Select specific content, then describe actions, results and limitations.'):plannerAvailable?tx('告诉我想学什么、多久学完和每周能投入多少时间。','Tell me what you want to learn, how long you have and your weekly time budget.'):tx('带上相关原任务，讨论范围与时间的取舍。','Use relevant original tasks to discuss scope and time trade-offs.')}</p></div>}
   {taskPage&&view&&<div className="task-result-actions"><span>{tx('已核对本次资料范围','Source scope reviewed')}</span>{taskPage==='next-step'&&selected.some(r=>r.ref.kind==='task'&&r.ref.part==='plan')&&<button type="button" disabled={busy||invalidRefs} onClick={()=>createDraft({kind:'plan'})}>{tx('从原任务手动起草调整','Draft an adjustment from original tasks')}</button>}{taskPage==='expression'&&selected.some(r=>r.personal&&r.ref.kind!=='statement')&&<button type="button" disabled={busy||invalidRefs} onClick={()=>createDraft({kind:'candidate'})}>{tx('从选中原文手动起草经历','Draft an experience from selected text')}</button>}<small>{tx('在对应页面编辑并确认草稿。','Edit and confirm the draft on its original page.')}</small></div>}
   {hints&&<section className="discussion-step-hints" aria-label={tx('本步提示','Step hint')}><h3>{tx('本步提示','Step hint')}</h3>{hints.statements.map((r,i)=><p key={i}>{r.text}</p>)}<button type="button" disabled={busy||(hints.hintLevel||1)>=3} onClick={()=>run('review',{hintLevel:Math.min(3,(hints.hintLevel||1)+1)},setHints)}>{tx('下一层线索','Next hint level')}</button></section>}
   {!discussionView&&draftLinks}
  </div>
  {sendConfirmation&&<section className="discussion-send-confirmation" role="region" aria-label={tx('确认发送资料','Confirm source sharing')}><strong>{tx('将这些资料发送至 DeepSeek？','Send these sources to DeepSeek?')}</strong><ul>{sendConfirmation.sources.map((row,i)=><li key={i}>{en?(row.labelEn||row.label):row.label}</li>)}</ul><div className="discussion-inline-actions"><button type="button" onClick={()=>submit(sendConfirmation.basis)}>{tx('确认并发送','Confirm and send')}</button><button type="button" onClick={()=>setSendConfirmation(null)}>{tx('取消','Cancel')}</button></div></section>}
  <ComposerFrame {...(reading?{className:'assistant-reading-composer'}:{})}>
  <form className="discussion-composer" onSubmit={e=>{e.preventDefault();submit();}}>
   {isSidebar&&!taskReady&&<p className="discussion-drawer-task-note">{activeTaskPage==='compare'?tx('请先在比较页选定两个职业，再发送问题。','Choose two careers on the comparison page before sending.'):tx('请先在成果表达页选定讨论对象，再发送问题。','Choose an achievement on the discussion page before sending.')}</p>}
   <label className={isSidebar||discussionView&&!reading?'assistant-composer-label':'sr-only'} htmlFor={questionId}>{discussionView?tx('继续讨论','Continue the discussion'):tx('当前问题','Current question')}</label><ChatFileDraft attachments={chatFiles} disabled={sending}/><textarea ref={input} id={questionId} placeholder={compact||isTutor?tx('说说你卡在哪一步…','Where are you getting stuck?'):taskPage==='compare'?tx('想比较这两个方向的哪一点？','What would you like to compare about these two careers?'):tx('说说你现在想理清的事…','What would you like to work through?')} value={liveAgent.outgoing?'':draft} readOnly={!!liveAgent.outgoing} maxLength={4000} rows={reading?1:compact||discussionView||isSidebar?3:4} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();submit();}}}/>
    <div className="discussion-composer-tools"><div className="chat-file-actions"><ChatFilePicker attachments={chatFiles} disabled={sending}/>{!directChat&&<button type="button" onClick={toggleSources} aria-expanded={sourcesOpen} aria-controls={sourcePanelId}><AssistantSymbol name="files" size={20}/>{isTutor?tx('学习资料','Learning materials'):tx('添加资料','Add sources')}{selected.length?' · '+selected.length:''}</button>}{plannerAvailable&&activeTaskPage==='next-step'&&<button type="button" disabled={sending||!workspace.ready||!draft.trim()} onClick={()=>sendLearning(draft,true)}>{tx('生成学习计划','Preview study plan')}</button>}{(compact||isTutor&&tutorSources.some(ref=>ref.kind==='skill'||ref.kind==='task'))&&<button type="button" disabled={busy||invalidRefs||!hasTutorSources} onClick={()=>run('review',{},r=>setHints(r))}>{tx('本步提示','Step hint')}</button>}</div>{sending?<button key="cancel-request" type="button" onClick={()=>{req.current?.abort();req.current=null;setBusy(false);liveAgent.cancel();}}>{tx('取消请求','Cancel request')}</button>:<button key="send-message" type="submit" className="discussion-send" disabled={!hasTutorSources||!questionReady||chatFiles?.pending||invalidRefs&&!learningIntent||!taskReady||liveAgent.loading||!workspace.ready} aria-label={learningIntent?tx('发送学习计划问题','Send study-plan question'):liveAgent.enabled?tx('发送至 DeepSeek','Send to DeepSeek'):tx('保存问题','Save question')} title={learningIntent||liveAgent.enabled?tx('发送问题','Send question'):tx('保存问题','Save question')}><AssistantSymbol name={learningIntent||liveAgent.enabled?'arrowUp':'note'} size={20}/>{discussionView&&(learningIntent||liveAgent.enabled?tx('发送','Send'):tx('保存问题','Save question'))}</button>}</div>
  </form>
  {reading&&feedback}
  </ComposerFrame>
  {isHome&&<><div className="discussion-starters">{[
   ['/assistant/next-step','signpost',tx('梳理我的下一步','Work out my next step'),tx('根据选中资料一起想','Think it through with selected sources')],
   ['/assistant/compare','balance',tx('比较职业方向','Compare career directions'),tx('看清差异与取舍','Understand differences and trade-offs')],
   ['/assistant/expression','edit',tx('整理成果表达','Explain my achievements'),tx('讲清做法和贡献','Describe actions and your contribution')]
  ].map(([to,icon,title,description])=><React.Fragment key={to}>{link(to,<><AssistantSymbol name={icon} size={38}/><span><strong>{title}</strong><small>{description}</small></span></>)}</React.Fragment>)}</div>{!directChat&&<p className="discussion-agency">{tx('资料由你选择，建议由你决定是否采用。','You choose the sources and decide which suggestions to use.')}</p>}</>}

  {!reading&&feedback}
 </>;
 const context=!directChat&&<DiscussionContext status={liveAgent.enabled?'DeepSeek':tx('AI 暂未启用','AI unavailable')}>
  <dl className="assistant-context-facts">
   <div><dt>{tx('计划版本','Plan version')}</dt><dd>v{s.planVersion}</dd></div>
   <div><dt>{tx('选用范围','Selected scope')}</dt><dd>{selected.length?tx(`已选 ${selected.length} 项`,`${selected.length} selected`):!d.publicSearch&&tx('未选资料','No sources selected')}{d.publicSearch&&<>{selected.length?' · ':''}{tx('匹配公开教材','Match public teaching materials')}</>}</dd></div>
  </dl>
  <button className="assistant-context-trigger" type="button" aria-expanded={sourcesOpen} aria-controls={sourcePanelId} onClick={toggleSources}>
   {sourcesOpen?tx('收起资料选择','Close source selection'):tx('选择本次可用资料','Choose discussion sources')}<AssistantSymbol name={sourcesOpen?'chevronDown':'arrow'} size={16}/>
  </button>
  {object&&<div className="assistant-context-return">{link(returnTo,tx('返回原工作页','Return to your work'))}</div>}
 </DiscussionContext>;
 return <div className={'discussion-workbench chat-first'+(compact?' discussion-compact':'')+(isSidebar?' discussion-drawer':'')+(isHome?' discussion-home':'')+(taskPage?' task-workbench task-'+taskPage:'')+(directChat?' discussion-direct':'')} data-i18n="off">
  {discussionView?<AssistantDiscussionLayout context={context} actions={draftLinks} evidence={referencedMessage&&<DiscussionAnswerSources
    key={referencedMessage.id} id={answerSourcesId} response={referencedMessage.agentResponse} activeSourceId={activeReference.sourceId}
    returnFocus={activeReference.returnFocus} onSelect={sourceId=>setActiveReference(previous=>({...previous,sourceId}))}
    onClose={()=>setActiveReference(null)} renderSource={value=><SourceText value={value} language={language}/>} link={link}
   />}>{thread}</AssistantDiscussionLayout>:<>
   {taskPage&&<TaskPreparation {...taskProps}/>}
   <div className={taskPage?'task-conversation':isSidebar?'discussion-drawer-content':undefined}>
    {compact&&<header className="discussion-sidebar-heading"><img src="/illustrations/workbench/ai-laptop.png" alt=""/><div><strong>{tx('芝识分子','Cheese Scholar')}</strong><span>{object?sourceName(object):tx('当前学习','Current learning')}</span></div><button type="button" onClick={onExpand} aria-label={tx('展开同一讨论','Expand this discussion')} title={tx('展开同一讨论','Expand this discussion')}><AssistantSymbol name="external"/></button><button type="button" data-disclosure-trigger onClick={onClose} aria-label={tx('关闭学习侧栏','Close learning sidebar')}><AssistantSymbol name="close"/></button></header>}
    {isHome&&<header className="discussion-welcome"><img src="/illustrations/workbench/ai-laptop.png" alt=""/><h2>{tx('和芝识分子聊聊','Talk it through with Cheese Scholar')}<span className="discussion-welcome-rays" aria-hidden="true"/></h2><p>{tx('从一个问题开始，一起理清方向与下一步。','Start with a question. Find clarity and your next step together.')}</p></header>}
    {!taskPage&&!compact&&!isHome&&(showHeading||returnLink)&&<header className="discussion-topic">{showHeading&&<h2 translate="no">{topicTitle}</h2>}{returnLink&&link(returnTo,tx('返回原工作页','Return to your work'))}</header>}
    {!isSidebar&&!isHome&&!directChat&&<div className="discussion-contextline"><button type="button" onClick={toggleSources} aria-expanded={sourcesOpen} aria-controls={sourcePanelId}><AssistantSymbol name="file" size={16}/>{tx('本次资料','Sources')} · {selected.length}{object?' · '+sourceName(object):''}</button>{compact&&<span>{partLabel(d.practiceMode||'context')}</span>}</div>}
    {thread}
   </div>
  </>}
 </div>;
}
