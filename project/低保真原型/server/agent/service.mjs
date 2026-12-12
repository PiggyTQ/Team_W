import {validDiscussionDraft} from './discussion-drafts.mjs';
import {createHash} from 'node:crypto';
import {resolveDiscussion,recentDiscussion} from './discussion-context.mjs';
import {projectComparisonRows} from './comparison-context.mjs';
import {buildAgentPrompt,PROMPT_VERSION} from './prompt-playbooks.mjs';
import {readFileSync} from 'node:fs';
import {careers} from '../../src/model.js';
import {planDateAt,planTimeZone,weeklyPlanBudget} from '../../src/plan-budget.js';
import {businessError} from '../business-store.mjs';
import {createReviewedKnowledge} from './knowledge.mjs';
import {reviewedLibrary} from './library.mjs';
import {createDeepSeekClient} from './deepseek.mjs';
import {createBudgetLedger} from './budget.mjs';
import {buildResumeRewrite,validateResumeRewrite} from './resume-rewrite.mjs';
import {AI_CONSENT_VERSION,scopeKey,hasDiscussionExternalConsent,hasExternalConsent,agentMessageAvailable,agentKnowledgeAvailable} from '../../src/agent-contract.js';
import {guidedTask,PRACTICE_STEPS} from '../../src/practice-project-model.js';
import {validChatAttachments} from '../../src/chat-attachments-contract.js';

export {PROMPT_VERSION};
export const MODES=Object.freeze(['career_consultation','assessment_explanation','plan_simulation']);
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const plain=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const text=(value,max=2000)=>typeof value==='string'?value.slice(0,max):'';
const fail=(code,status=400)=>{throw businessError(code,status);};
const exactKeys=(value,keys)=>plain(value)&&Object.keys(value).every(k=>keys.includes(k));
const stringList=(value,max=10)=>Array.isArray(value)&&value.length<=max&&value.every(x=>typeof x==='string'&&x.length>0&&x.length<=1200);

export function validateAgentRequest(input) {
  if(!exactKeys(input,['mode','message','baseVersion','scope','context','conversationId','practice','attachments']))fail('AI_INVALID_REQUEST');
  if(!MODES.includes(input.mode)||typeof input.message!=='string'||!input.message.trim()||input.message.length>4000)fail('AI_INVALID_REQUEST');
  if(!Number.isInteger(input.baseVersion)||input.baseVersion<0)fail('AI_INVALID_REQUEST');
  if(!exactKeys(input.scope,['confirmedClaims','currentPlan','claimRefs'])||['confirmedClaims','currentPlan'].some(k=>typeof input.scope[k]!=='boolean'))fail('AI_SCOPE_REJECTED',403);
  const refs=input.scope.claimRefs;
  if(refs!==undefined&&(!Array.isArray(refs)||refs.length>12||refs.some(r=>!exactKeys(r,['id','version'])||typeof r.id!=='string'||!r.id||r.id.length>120||!Number.isInteger(r.version)||r.version<1)))fail('AI_SCOPE_REJECTED',403);
  if(input.scope.confirmedClaims&&(!refs?.length||new Set(refs.map(r=>r.id)).size!==refs.length)||!input.scope.confirmedClaims&&refs?.length)fail('AI_SCOPE_REJECTED',403);
  if(!exactKeys(input.context,['workspace','career','surface'])||typeof input.context.workspace!=='string'||!/^U(0[3-9]|1[01])$/.test(input.context.workspace)||!careers.some(c=>c.id===input.context.career)||input.context.surface!==undefined&&input.context.surface!=='sidebar')fail('AI_INVALID_REQUEST');
  if(input.conversationId!==undefined&&(typeof input.conversationId!=='string'||input.conversationId.length>120))fail('AI_INVALID_REQUEST');
  if(input.attachments!==undefined&&(!input.conversationId||input.practice!==undefined||
    input.context.workspace!=='U11'&&input.context.surface!=='sidebar'||!validChatAttachments(input.attachments)))fail('AI_INVALID_REQUEST');
  if(input.mode==='assessment_explanation'&&!input.scope.confirmedClaims||input.mode==='plan_simulation'&&!input.scope.currentPlan)fail('AI_SCOPE_REJECTED',403);
  if(input.practice!==undefined){
    const practice=input.practice;
    if(!exactKeys(practice,['taskId','step','language'])||typeof practice.taskId!=='string'||!/^[-a-zA-Z0-9]{1,120}$/.test(practice.taskId)||
      !PRACTICE_STEPS.includes(practice.step)||!['zh','en'].includes(practice.language)||input.context.workspace!=='U08'||
      input.mode!=='career_consultation'||input.scope.confirmedClaims||input.scope.currentPlan||input.conversationId!==undefined)fail('AI_INVALID_REQUEST');
  }
  return input;
}

// Rebuild fields explicitly: workspace PUT can contain client-authored verification flags.
// Nothing in that snapshot is accepted as independent assessment or model-role history.
function currentWeekPlan(state,timestamp){
  const {weekStart,budgetMinutes,allocatedMinutes,undatedMinutes,remainingMinutes}=weeklyPlanBudget(state,planDateAt(timestamp,planTimeZone(state)));
  return {weekStart,budgetHours:budgetMinutes/60,usedHours:allocatedMinutes/60,remainingHours:remainingMinutes/60,undatedHours:undatedMinutes/60};
}

export function buildReadTools(saved,request,timestamp=Date.now()) {
  const {state}=saved,evidence=[],trace=[];
  if(request.scope.confirmedClaims) {
    if(state.authorized!==true||!state.aiScope.includes('本人确认片段'))fail('AI_SCOPE_REJECTED',403);
    const selected=request.scope.claimRefs||[];
    const claims=selected.map(ref=>{
      const claim=state.claims.find(c=>c.id===ref.id&&c.version===ref.version&&c.status==='已确认');
      if(!claim||!state.aiClaimRefs?.some(r=>r.id===ref.id&&r.version===ref.version))fail('AI_SCOPE_REJECTED',403);
      return claim;
    }).map(c=>({
      id:c.id,version:c.version,title:text(c.title,160),text:text(c.text),skill:text(c.skill,160),
      evidenceLevel:'user_confirmed_unverified',independentlyVerified:false
    }));
    for(const c of claims)evidence.push({id:`claim:${c.id}:${hash(c).slice(0,16)}`,sourceType:'user_confirmed_unverified',text:JSON.stringify(c),workspaceRevision:saved.revision});
    trace.push({tool:'get_confirmed_profile',count:claims.length});
  }
  if(request.scope.currentPlan) {
    if(!state.aiScope.includes('当前目标与计划'))fail('AI_SCOPE_REJECTED',403);
    const tasks=state.tasks.slice(0,30).map(t=>({id:text(t.id,120),title:text(t.title,160),hours:Number(t.hours),date:text(t.due,10),status:text(t.status,40),dependsOn:(t.dependsOn||[]).slice(0,30).map(id=>text(id,120))}));
    const plan={goal:careers.some(c=>c.id===state.goal)?state.goal:null,planVersion:state.planVersion,...currentWeekPlan(state,timestamp),tasks,
      basis:'用户保存的预计投入和任务状态，不代表实际耗时或独立完成核验'};
    evidence.push({id:`plan:${saved.revision}:${hash(plan).slice(0,16)}`,sourceType:'saved_plan_estimates',text:JSON.stringify(plan),workspaceRevision:saved.revision});
    trace.push({tool:'get_plan_and_budget',count:tasks.length});
  }
  return {evidence,trace};
}

export function agentBasisKey(saved,request,courseLibrary=null,knowledgeDigest=null,discussion,timestamp=Date.now(),learningLibrary=null) {
  const {state}=saved;
  // Workspace revision includes transient drafts/messages. Hash only the data
  // actually disclosed by this request; still reject stale revisions at entry.
  const tools=buildReadTools(saved,request,timestamp);
  const consent=state.aiExternalConsent;
  return hash({scope:scopeKey(state),externalConsent:hasExternalConsent(state),
    consent:consent?{version:consent.version,provider:consent.provider,accepted:consent.accepted,scopeKey:consent.scopeKey,grantId:consent.grantId,acceptedAt:consent.acceptedAt}:null,
    selectedScope:request.scope,evidence:tools.evidence.map(({sourceType,text})=>({sourceType,text})),
    practice:request.practice?practiceBasis(saved.state,request):null,
    conversation:request.conversationId===undefined?null:(()=>{
      const c=state.conversations.find(c=>c.id===request.conversationId);
      const resolved=c?.discussion&&(discussion||resolveDiscussion(state,c.discussion,courseLibrary,learningLibrary));
      return {id:request.conversationId,exists:!!c,...(resolved?{
        basis:resolved.basis,authorizedBasis:c.discussion.externalBasis,grant:c.discussion.externalGrantId,
        ...(resolved.discussion.intent==='plan'&&resolved.selected.some(row=>row.ref.kind==='plan'&&row.ref.id==='current')?{planBudget:currentWeekPlan(state,timestamp)}:{}),
        history:recentDiscussion(state,c,resolved.basis,knowledgeDigest)
      }:{history:(c?.messages||[]).slice(-6).map(m=>({role:m.role,text:m.text}))})};
    })()
  });
}

function practiceBasis(state,request){
  const task=state.tasks.find(row=>row.id===request.practice.taskId);
  if(!guidedTask(task)||task.career!==request.context.career||task.completed||
    ['延期','跳过','取消'].includes(task.status))fail('NOT_FOUND',404);
  return {template:task.template,version:task.courseVersion,packHash:task.courseRef?.packHash,status:task.status};
}

function practiceEvidence(business,saved,request){
  if(!request.practice)return null;
  const {template,version}=practiceBasis(saved.state,request);
  const project=business.courseLibrary.course(template,version).project;
  const step=project?.steps.find(row=>row.id===request.practice.step);
  if(!step)fail('NOT_FOUND',404);
  const locale=request.practice.language;
  return step.sourceIds.map(id=>{
    const source=project.sources.find(row=>row.id===id);
    const text=locale==='en'
      ? `${project.title.en} · ${step.title.en}\nTask: ${step.assignment.en}\nReview: ${step.check.en}\nReading: ${source.use.en}`
      : `${project.title.zh} · ${step.title.zh}\n本步任务：${step.assignment.zh}\n自查要点：${step.check.zh}\n阅读用途：${source.use.zh}`;
    return {id:`practice:${template}:v${version}:${step.id}:${id}`,sourceType:'approved_knowledge',
      text,sourceId:id,sourceVersion:'v'+version,sourceTitle:source.title,sourceUrl:source.url};
  });
}

export function scopedContextSignals(rows){
  const claims=rows.filter(r=>r.sourceType==='user_confirmed_unverified').map(r=>JSON.parse(r.text));
  const planRow=rows.find(r=>r.sourceType==='saved_plan_estimates'),plan=planRow?JSON.parse(planRow.text):null;
  return {basis:'current_explicitly_authorized_scope_only',selectedMaterialCount:claims.length,selectedSkills:[...new Set(claims.map(c=>c.skill).filter(Boolean))],
    ...(plan?{goal:plan.goal,weekStart:plan.weekStart,budgetHours:plan.budgetHours,remainingHours:plan.remainingHours,undatedHours:plan.undatedHours,activeTaskCount:plan.tasks.filter(t=>!['完成','取消','跳过','延期'].includes(t.status)).length}:{}),
    fullProfileRead:false,historyRead:false,independentVerification:false};
}
function boundEvidence(rows,request,selectedPlan){
  const included=[];let bytes=2;
  let recentDiscussion=request.recentDiscussion||[];
  const content=evidence=>JSON.stringify({mode:request.mode,context:request.context,message:request.message,recentDiscussion,hintLevel:request.hintLevel||1,discussionIntent:request.discussionIntent||null,learningStage:request.learningStage||null,practiceMode:request.practiceMode||null,responseLanguage:request.responseLanguage||'zh',contextSignals:{...scopedContextSignals(evidence),...(selectedPlan&&evidence.some(row=>row.id===selectedPlan.id)?{selectedPlan:selectedPlan.budget}:{})},evidence,
    ...(request.attachments?{uploadedFiles:request.attachments}:{}),
    ...(request.practice?{practiceStep:request.practice.step,responseLanguage:request.practice.language}:{})});
  const fits=value=>value.length<=36000&&Buffer.byteLength(value,'utf8')<=70000;
  if(request.attachments){
    while(recentDiscussion.length&&!fits(content([])))recentDiscussion=recentDiscussion.slice(1);
    if(!fits(content([])))fail('AI_INVALID_REQUEST');
  }
  for(const row of rows){
    const size=Buffer.byteLength(JSON.stringify(row),'utf8')+1,candidate=content([...included,row]);
    if(bytes+size<=45000&&fits(candidate)){included.push(row);bytes+=size;}
  }
  return {included,omitted:rows.length-included.length,content:content(included)};
}

export function validateAgentOutput(output,evidence) {
  if(!exactKeys(output,['statements','limitations'])||!Array.isArray(output.statements)||!output.statements.length||output.statements.length>10||!stringList(output.limitations,8))fail('AI_INVALID_RESPONSE',502);
  const ids=new Set(evidence.map(e=>e.id));
  const personal=evidence.filter(e=>e.sourceType==='user_confirmed_unverified').flatMap(e=>{try{return [JSON.parse(e.text).text];}catch{return [];}}).filter(t=>typeof t==='string');
  for(const row of output.statements){
    if(!exactKeys(row,['kind','text','evidenceIds','draft'])||row.draft!==undefined&&(row.kind!=='suggestion'||!validDiscussionDraft(row.draft))||!['fact','suggestion','question'].includes(row.kind)||typeof row.text!=='string'||!row.text.trim()||row.text.length>1800||!Array.isArray(row.evidenceIds)||row.evidenceIds.length>8||row.evidenceIds.some(id=>typeof id!=='string'||!ids.has(id)))fail('AI_INVALID_RESPONSE',502);
    if(row.kind==='fact'&&!row.evidenceIds.length)fail('AI_INVALID_RESPONSE',502);
    // Bounded provenance regression guard. A synthetic test label or a course's
    // synthetic example must not become a new property of the user's experience.
    if(row.kind!=='fact'&&personal.length&&/(?:自述|经历|个人贡献).{0,60}(?:限定为|改写为|表述为|写成|写为)/u.test(row.text)){
      const quoted=[...row.text.matchAll(/[“「]([^”」]+)[”」]/gu)].map(m=>m[1]);
      for(const q of quoted)for(const qualifier of ['合成日志','生产事故','独立完成','精通','已掌握','熟练掌握'])if(q.includes(qualifier)&&!personal.some(t=>t.includes(qualifier)))fail('AI_UNSUPPORTED_FACT',502);
    }
    // MVP facts are extractive quotations. A valid ID alone does not justify
    // upgrading "recorded/attempted" into "completed/mastered".
    if(row.kind==='fact'){
      const supports=row.evidenceIds.map(id=>evidence.find(e=>e.id===id)).filter(Boolean);
      const quoted=supports.length>0&&supports.every(source=>{
        let original='';
        if(source.sourceType==='approved_knowledge')original=source.text;
        if(source.sourceType==='user_confirmed_unverified')try{original=JSON.parse(source.text).text;}catch{}
        return typeof original==='string'&&original.includes(row.text);
      });
      if(!quoted)fail('AI_UNSUPPORTED_FACT',502);
    }
  }
  return {statements:output.statements.map(({kind,text,evidenceIds,draft})=>({kind,text,evidenceIds:[...new Set(evidenceIds)],...(draft?{draft}:{})})),limitations:[...output.limitations]};
}

export function createAgentService({business,provider=null,knowledge=createReviewedKnowledge(),enabled=false,configurationError=null,now=Date.now,maxConcurrent=2,allowedUserIds=null}={}) {
  let active=0;const users=new Set();
  const allowed=allowedUserIds===null?null:new Set(allowedUserIds);
  function capabilities(userId){return {enabled:enabled&&!!provider&&(allowed===null||allowed.has(userId)),accessMode:allowed===null?'all':'allowlist',modes:MODES,readOnly:true,promptVersion:PROMPT_VERSION,retrievalVersion:'public-fts5-v2',knowledgePolicy:'approved_agent_advice_only',market:'CN',language:'zh',externalConsentVersion:AI_CONSENT_VERSION,conversationHistory:true,proposals:false,...(configurationError?{configurationError}:{} ),...(!enabled||!provider?{unavailableReason:configurationError||'AI_NOT_CONFIGURED'}:allowed!==null&&!allowed.has(userId)?{unavailableReason:'AI_ACCESS_DENIED'}:{})};}
  function requireProvider(userId) {
    if(!enabled||!provider)fail('AI_NOT_CONFIGURED',503);
    if(allowed!==null&&!allowed.has(userId))fail('AI_ACCESS_DENIED',403);
  }
  function acquireProviderSlot(userId) {
    if(active>=maxConcurrent||users.has(userId))fail('AI_BUSY',429);
    active++;users.add(userId);
    return ()=>{active--;users.delete(userId);};
  }
  async function summarizeWorkStyle(userId,messages) {
    requireProvider(userId);
    const release=acquireProviderSlot(userId);
    try {return await provider.respond({messages});}
    finally {release();}
  }
  async function rewriteResume(userId,input,{stillAuthorized=()=>true,signal}={}) {
    const {text,messages}=buildResumeRewrite(input);
    requireProvider(userId);
    if(signal?.aborted)fail('AI_CANCELLED',499);
    if(!stillAuthorized())fail('SESSION_EXPIRED',401);
    const release=acquireProviderSlot(userId);
    try {
      const response=await provider.respond({messages,signal});
      if(signal?.aborted)fail('AI_CANCELLED',499);
      if(!stillAuthorized())fail('SESSION_EXPIRED',401);
      return validateResumeRewrite(response?.output,text);
    }finally{release();}
  }
  async function respond(userId,input,{stillAuthorized=()=>true,signal}={}) {
    const request={...validateAgentRequest(input)};
    requireProvider(userId);
    if(signal?.aborted)fail('AI_CANCELLED',499);
    if(!stillAuthorized())fail('SESSION_EXPIRED',401);
    const saved=business.read(userId);
    if(saved.revision!==request.baseVersion)throw businessError('VERSION_CONFLICT',409,{currentVersion:saved.revision});
    if(request.conversationId!==undefined&&!saved.state.conversations.some(c=>c.id===request.conversationId))fail('NOT_FOUND',404);
    if(!hasExternalConsent(saved.state))fail('AI_CONSENT_REQUIRED',403);
    const release=acquireProviderSlot(userId);
    const start=now();
    try {
      const snapshot=knowledge.snapshot();
      const projectRows=practiceEvidence(business,saved,request);
      const conversation=saved.state.conversations.find(c=>c.id===request.conversationId);
      const discussion=conversation?.discussion?resolveDiscussion(saved.state,conversation.discussion,business.courseLibrary,business.learningLibrary):null;
      if(discussion&&!hasDiscussionExternalConsent(saved.state,conversation.discussion,discussion.basis))fail('AI_CONSENT_REQUIRED',403);
      const timestamp=now();
      const basis=agentBasisKey(saved,request,business.courseLibrary,snapshot.digest,discussion,timestamp,business.learningLibrary);
      const searchForTopic=discussion?.discussion.publicSearch===true;
      const permittedPublic=saved.state.aiScope.includes('职业原创知识');
      if(searchForTopic&&!permittedPublic)fail('AI_SCOPE_REJECTED',403);
      request.responseLanguage=conversation?.discussionLanguage==='en'?'en':'zh';
      const searchParams={query:request.message,career:request.context.career,market:'CN',language:request.responseLanguage,limit:5};
      const chunks=projectRows||!permittedPublic||discussion&&!searchForTopic?[]:searchForTopic&&knowledge.searchPublic
        ?knowledge.searchPublic(snapshot,{...searchParams,career:discussion.discussion.intent==='direction'&&!discussion.discussion.task&&!discussion.discussion.compareCareer?'*':discussion.discussion.career})
        :knowledge.search(snapshot,searchParams);
      const publicRows=chunks.map(c=>({id:`knowledge:${c.id}`,sourceType:'approved_knowledge',text:c.text,sourceId:c.sourceId,
        sourceVersion:c.sourceVersion,sourceTitle:c.sourceTitle,reviewedBy:c.reviewedBy,reviewedAt:c.reviewedAt,
        span:{start:c.start,end:c.end},sha256:c.sha256,...(c.sourceUrl?{sourceUrl:c.sourceUrl}:{})}));
      const tools=buildReadTools(saved,request,timestamp);
      request.recentDiscussion=discussion?recentDiscussion(saved.state,conversation,discussion.basis,snapshot.digest):
        (conversation?.messages||[]).filter(m=>m.provider==='deepseek'&&agentMessageAvailable(saved.state,m)&&agentKnowledgeAvailable(m,snapshot.digest)&&(!m.sourceContext||m.sourceContext.career===request.context.career&&m.sourceContext.workspace===request.context.workspace)).slice(-6).map(m=>({kind:m.role==='user'?'user_question':'unconfirmed_advice',text:text(m.text,1800)}));
      request.hintLevel=discussion?.discussion.hintLevel||1;request.discussionIntent=discussion?.discussion.intent;request.learningStage=discussion?.discussion.returnStep;request.practiceMode=discussion?.discussion.practiceMode;
      const discussionRows=discussion?projectComparisonRows(discussion,request.responseLanguage).map(row=>({
        id:'discussion:'+row.ref.stamp,sourceType:row.personal?'selected_discussion_record':'approved_knowledge',
        sourceTitle:request.responseLanguage==='en'&&row.labelEn?row.labelEn:row.label,
        text:JSON.stringify(row.content),...(row.to?{sourceUrl:row.to}:{}),
        ...(row.content?.version?{sourceVersion:String(row.content.version)}:{})
      })):null;
      const planRef=discussion?.discussion.intent==='plan'&&discussion.selected.find(row=>row.ref.kind==='plan'&&row.ref.id==='current');
      const selectedPlan=planRef?{id:'discussion:'+planRef.ref.stamp,budget:{
        ...currentWeekPlan(saved.state,timestamp),basis:'server_calculated'
      }}:null;
      const bounded=boundEvidence(projectRows||[...(discussionRows||tools.evidence),...publicRows],request,selectedPlan);
      const evidence=bounded.included;
      const retrievedSent=evidence.filter(row=>row.id.startsWith('knowledge:'));
      const {system,playbook,draftAccess}=buildAgentPrompt({request,discussion,projectRows,evidence});
      const trace=projectRows?[{tool:'get_published_practice_step',count:evidence.length}]:[
        {tool:'search_reviewed_occupations',count:retrievedSent.length,retrieved:chunks.length},...(discussion?[]:tools.trace)
      ];
      let result,meta={providerCalled:false,responseOrigin:'insufficient_evidence'};
      if(!evidence.length&&!discussion&&!request.attachments){
        const en=request.responseLanguage==='en';
        result={statements:[{kind:'question',text:en?'No approved material matched. Which skill or task would you like to clarify?':'没有匹配到已批准资料。你想了解哪项技能或具体任务？',evidenceIds:[]}],
          limitations:[en?'This source-gap message was generated locally.':'这条资料缺口提示由站内规则生成。']};
      } else {
        if(signal?.aborted)fail('AI_CANCELLED',499);
        if(!stillAuthorized())fail('SESSION_EXPIRED',401);
        const latest=business.read(userId);
        if(!hasExternalConsent(latest.state))fail('AI_CONSENT_REQUIRED',403);
        if(agentBasisKey(latest,request,business.courseLibrary,snapshot.digest,undefined,now(),business.learningLibrary)!==basis)fail('AI_CONTEXT_CHANGED',409);
        let response,rejected;
        try{
          response=await provider.respond({signal,messages:[{role:'system',content:system},{role:'user',content:bounded.content}]});
          result=validateAgentOutput(response.output,evidence);
        }catch(error){
          if(!['AI_INVALID_RESPONSE','AI_UNSUPPORTED_FACT'].includes(error?.code))throw error;
          // A deterministic public-source floor, never a fabricated personal analysis.
          // Do not relax the validator, expose rejected model text or retry a paid call.
          const publicRows=evidence.filter(e=>e.sourceType==='approved_knowledge'&&e.text.length<=1800).slice(0,2);
          if(!publicRows.length)throw error;
          rejected=error.code;
          result=validateAgentOutput({statements:[...publicRows.map(e=>({kind:'fact',text:e.text,evidenceIds:[e.id]})),{kind:'question',text:'模型返回未通过校验。以上为站内获准资料原文；你的个人能力与具体方案仍需另外核对。',evidenceIds:[]}],limitations:['这是系统检索原文回退，不是有效的模型分析；未自动重试付费调用，未修改业务状态。']},evidence);
        }
        meta={providerCalled:true,configuredModel:provider.configuredModel,providerActualModel:response?.providerActualModel,usage:response?.usage,...(response?.budget?{budget:response.budget}:{}),...(rejected?{responseOrigin:'retrieval_fallback',validationRejected:rejected}:{responseOrigin:'model'})};
      }
      // A late response may not survive logout, account deletion, material withdrawal or knowledge revocation.
      if(signal?.aborted)fail('AI_CANCELLED',499);
      if(!stillAuthorized())fail('SESSION_EXPIRED',401);
      let currentBasis;
      try{currentBasis=agentBasisKey(business.read(userId),request,business.courseLibrary,snapshot.digest,undefined,now(),business.learningLibrary);}catch{fail('AI_CONTEXT_CHANGED',409);}
      if(currentBasis!==basis||knowledge.snapshot().digest!==snapshot.digest)fail('AI_CONTEXT_CHANGED',409);
      const draftAllowed=draft=>!!draftAccess&&draft.kind===draftAccess.kind&&
        (draft.kind!=='plan'||draft.edits.every(edit=>draftAccess.taskIds.includes(edit.taskId)));
      const safeDrafts=result.statements.map(({draft,...row})=>draft&&draftAllowed(draft)?{...row,draft}:row);
      const suggestionRefs=discussion&&business.issueDiscussionSuggestions?
        business.issueDiscussionSuggestions(userId,conversation.id,{...result,statements:safeDrafts}):[];
      result={...result,statements:safeDrafts.map(({draft,...row})=>row)};
      const used=new Set(result.statements.flatMap(r=>r.evidenceIds));
      return {schemaVersion:1,mode:request.mode,baseVersion:saved.revision,knowledgeVersion:snapshot.version,knowledgeDigest:snapshot.digest,promptVersion:PROMPT_VERSION,readOnly:true,
        ...result,...(suggestionRefs.length?{suggestionRefs}:{}),...(discussion?{discussionBasis:discussion.basis}:{}),citations:evidence.filter(e=>used.has(e.id)),tools:trace,scope:{...request.scope},
        limitations:[...result.limitations,...(bounded.omitted?['部分证据因上下文上限未送入模型，本次结论仅覆盖已返回范围。']:[]),...(projectRows?[]:['材料原文最多取每项前2000字符，任务最多30项；不代表全部材料与任务。','引用ID与原文范围已校验；语义支持性仍需人工核对。','仅使用同主题近期问答；历史建议仍是未确认文本，未自动应用业务变更。'])],
        meta:{...meta,playbook,knowledgeUsed:meta.providerCalled&&retrievedSent.length>0,evidence:{retrievedCount:chunks.length,retrievedSentCount:meta.providerCalled?retrievedSent.length:0,sentIds:meta.providerCalled?evidence.map(row=>row.id):[],citedIds:[...used]},durationMs:Math.max(0,now()-start)}};
    }finally{release();}
  }
  return {capabilities,respond,summarizeWorkStyle,rewriteResume,close:()=>provider?.close?.()};
}

export function agentFromEnvironment(business,env=process.env) {
  if(env.AI_ENABLED!=='1')return createAgentService({business});
  if(!env.DEEPSEEK_API_KEY||!env.DEEPSEEK_MODEL)return createAgentService({business});
  let provider,budget,allowedUserIds;
  try{
    const options={apiKey:env.DEEPSEEK_API_KEY,model:env.DEEPSEEK_MODEL,timeoutMs:10000,maxTokens:1600};
    createDeepSeekClient(options); // Validate credentials' format before creating a ledger.
    const access=env.AI_ACCESS_MODE||'allowlist';
    if(!['allowlist','all'].includes(access)||String(env.AI_ALLOWED_USER_IDS||'').length>12000)throw {code:'AI_CONFIG_INVALID'};
    allowedUserIds=access==='all'?null:String(env.AI_ALLOWED_USER_IDS||'').split(',').map(s=>s.trim()).filter(Boolean);
    if(allowedUserIds?.some(id=>!/^[-a-zA-Z0-9]{1,120}$/.test(id))||allowedUserIds?.length>100)throw {code:'AI_CONFIG_INVALID'};
    if(!env.AI_BUDGET_DATABASE||!env.AI_BUDGET_CNY||!env.AI_BUDGET_ID||env.DEEPSEEK_MODEL!=='deepseek-flash')throw {code:'AI_BUDGET_CONFIG_INVALID'};
    budget=createBudgetLedger({database:env.AI_BUDGET_DATABASE,limitCny:env.AI_BUDGET_CNY,budgetId:env.AI_BUDGET_ID});
    provider=createDeepSeekClient({...options,budget});
  }catch(error){budget?.close();return createAgentService({business,configurationError:error?.code?.startsWith('AI_BUDGET_')?'AI_BUDGET_CONFIG_INVALID':'AI_CONFIG_INVALID'});}
  const knowledge=reviewedLibrary(business.guidancePack||env.AI_REVIEWED_KNOWLEDGE_FILE||undefined);
  return createAgentService({business,provider,knowledge,enabled:true,allowedUserIds});
}
