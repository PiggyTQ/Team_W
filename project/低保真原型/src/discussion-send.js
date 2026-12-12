import {AI_CONSENT_VERSION,hasExternalConsent,hasDiscussionExternalConsent,scopeKey} from './agent-contract.js';
import {discussionLocalKey} from './discussion-contract.js';
import {cheeReferenceContext} from './chee-page-context.js';

// The send action covers the typed question and public context. Account records
// require an explicit confirmation of the server-resolved source versions.
export function createDiscussionSender({getCurrent,commit,flush,review,send,onPreparing=()=>{}}) {
 let pending=null;
 const fail=code=>{throw Object.assign(new Error(code),{code});};
 const cancel=()=>{pending?.abort();pending=null;onPreparing(false);};
 async function submit(message,{surface,confirmedBasis,attachments}={}) {
  if(pending)return;
  const operation=new AbortController();pending=operation;onPreparing(true);
  const first=getCurrent(),owner=first.ownerId,id=first.state.conversationId;
  const valid=()=>{
   const c=getCurrent();
   if(operation.signal.aborted)fail('AI_CANCELLED');
   if(c.ownerId!==owner||c.state.conversationId!==id||JSON.stringify(c.context)!==JSON.stringify(first.context))fail('AI_CONTEXT_CHANGED');
   return c;
  };
  try {
   const original=first.state.conversations.find(c=>c.id===id);
   const options={surface,...(attachments?.length?{attachments}:{})};
   if(!original?.discussion)return await send(message,options);
    const general=original.discussion.intent==='direction'&&!original.discussion.task&&!original.discussion.compareCareer
      &&!original.discussion.refs.some(cheeReferenceContext);
   // Keep the source basis of existing replies so their history remains visible.
   if(general&&!original.messages.length&&!original.discussion.publicSearch&&(!hasExternalConsent(first.state)||first.state.aiScope.includes('职业原创知识'))) {
    commit(s=>({...s,conversations:s.conversations.map(c=>c.id===id?{...c,discussion:{...c.discussion,publicSearch:true,externalBasis:undefined,externalGrantId:undefined}}:c)}));
   }
   const prepared=valid(),discussion=prepared.state.conversations.find(c=>c.id===id).discussion;
   const key=discussionLocalKey(prepared.state,discussion);
   await flush();valid();
   const result=await review({conversationId:id,baseVersion:getCurrent().workspaceRevision},{signal:operation.signal});
   const current=valid(),currentDiscussion=current.state.conversations.find(c=>c.id===id).discussion;
   if(discussionLocalKey(current.state,currentDiscussion)!==key)fail('AI_CONTEXT_CHANGED');
   const personal=result.sources.filter(source=>source.personal);
   if(personal.length&&!hasDiscussionExternalConsent(current.state,currentDiscussion,result.basis)&&confirmedBasis!==result.basis) {
    return {confirmation:{basis:result.basis,sources:personal.map(row=>({label:row.label,labelEn:row.labelEn}))}};
   }
   commit(state=>{
    const scoped=hasExternalConsent(state)?state:{...state,aiScope:['职业原创知识'],aiClaimRefs:[]};
    const consent=hasExternalConsent(scoped)?scoped.aiExternalConsent:{version:AI_CONSENT_VERSION,provider:'DeepSeek',accepted:true,scopeKey:scopeKey(scoped),grantId:'send-'+crypto.randomUUID()};
    return {...scoped,aiExternalConsent:consent,conversations:scoped.conversations.map(c=>c.id===id?{...c,discussion:{...c.discussion,externalBasis:result.basis,externalGrantId:consent.grantId}}:c)};
   });
   valid();
   return await send(message,options);
  } finally {if(pending===operation){pending=null;onPreparing(false);}}
 }
 return {send:submit,cancel};
}
