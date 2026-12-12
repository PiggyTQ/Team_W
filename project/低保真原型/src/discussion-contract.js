// Discussion metadata stores object identities, never private source bodies or URLs.
export const DISCUSSION_INTENTS=['direction','learning','plan','expression'];
export const SOURCE_KINDS=['career','skill','task','claim','plan','report','resume','review','statement','project','project-list','resource'];
export function normalizeDiscussion(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['intent','career','compareCareer','refs','externalBasis','externalGrantId','publicSearch','question','hintLevel','contextNote','returnStep','practiceMode','tutor','task'].includes(k)))throw new TypeError('Invalid discussion');
 const id=v=>typeof v==='string'&&/^[a-zA-Z0-9:_-]{1,160}$/.test(v);
 if(!DISCUSSION_INTENTS.includes(value.intent)||!id(value.career)||!Array.isArray(value.refs)||value.refs.length>12)throw new TypeError('Invalid discussion');
 if(value.compareCareer!==undefined&&!id(value.compareCareer))throw new TypeError('Invalid discussion');
 if(value.returnStep!==undefined&&!['learn','practice','check'].includes(value.returnStep)||value.practiceMode!==undefined&&!['guided','debug','independent'].includes(value.practiceMode))throw new TypeError('Invalid learning stage');
 if(value.externalGrantId!==undefined&&(typeof value.externalGrantId!=='string'||!/^[-a-zA-Z0-9]{12,120}$/.test(value.externalGrantId)))throw new TypeError('Invalid discussion authorization');
 if(value.publicSearch!==undefined&&typeof value.publicSearch!=='boolean')throw new TypeError('Invalid public search choice');
 if(value.tutor!==undefined){
  const tutor=value.tutor;
  if(!tutor||typeof tutor!=='object'||Array.isArray(tutor)||Object.keys(tutor).some(k=>!['skillId','section','worksheetStep'].includes(k))||
   value.intent!=='learning'||!['learn','practice'].includes(value.returnStep)||!id(tutor.skillId)||!tutor.skillId.startsWith(value.career+':')||
   value.returnStep==='learn'&&!['concept','method','examples','mistakes','sources'].includes(tutor.section)||value.returnStep==='practice'&&tutor.section!==undefined||
   tutor.worksheetStep!==undefined&&(!Number.isInteger(tutor.worksheetStep)||tutor.worksheetStep<1||tutor.worksheetStep>12))throw new TypeError('Invalid tutor position');
 }
 if(value.task!==undefined){
  const t=value.task;
  if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).some(k=>!['page','goal','time','focus','purpose','note','object','left','right'].includes(k))||!['next-step','compare','expression'].includes(t.page)||value.intent!==({'next-step':'plan',compare:'direction',expression:'expression'})[t.page])throw new TypeError('Invalid task context');
  for(const k of ['goal','left','right'])if(t[k]!==undefined&&(typeof t[k]!=='string'||t[k]!==''&&!id(t[k])))throw new TypeError('Invalid task career');
  for(const [k,max]of [['time',160],['note',2000]])if(t[k]!==undefined&&(typeof t[k]!=='string'||t[k].length>max))throw new TypeError('Invalid temporary statement');
  if(t.focus!==undefined&&!['work','outputs','starting'].includes(t.focus)||t.purpose!==undefined&&!['review','resume','interview'].includes(t.purpose))throw new TypeError('Invalid task purpose');
  if(t.object!==undefined&&(!t.object||Object.keys(t.object).some(k=>!['kind','id'].includes(k))||!['task','claim','skill','review','report','resume'].includes(t.object.kind)||!id(t.object.id)))throw new TypeError('Invalid task object');
 }
 const refs=value.refs.map(r=>{
  if(!r||Object.keys(r).some(k=>!['kind','id','part','stamp'].includes(k))||!SOURCE_KINDS.includes(r.kind)||!id(r.id)||r.part!==undefined&&!id(r.part)||r.stamp!==undefined&&!/^[a-f0-9]{64}$/.test(r.stamp))throw new TypeError('Invalid source');
  return {...r};
 });
 if(new Set(refs.map(refKey)).size!==refs.length||value.externalBasis!==undefined&&!/^[a-f0-9]{64}$/.test(value.externalBasis)||value.question!==undefined&&(typeof value.question!=='string'||value.question.length>4000)||value.hintLevel!==undefined&&![1,2,3].includes(value.hintLevel)||value.contextNote!==undefined&&(typeof value.contextNote!=='string'||value.contextNote.length>4000))throw new TypeError('Invalid discussion');
 const {publicSearch,...context}=value;
 return {...context,refs,...(publicSearch&&acceptsPublicSearch(context)?{publicSearch:true}:{})};
}
const acceptsPublicSearch=d=>d.intent==='direction'&&!d.task&&!d.compareCareer;
export const refKey=r=>[r.kind,r.id,r.part||''].join('/');
export function discussionLocalKey(state,d,legacySkillRecord=false){
 const selected=d.refs.map(ref=>{
  if(ref.kind==='skill'){
   if(ref.part==='context'&&!legacySkillRecord)return [];
   return Object.entries(state.skillStudy||{}).filter(([key])=>key.startsWith(ref.id+':v'));
  }
  if(ref.kind==='task')return state.tasks.find(task=>task.id===ref.id);
  if(ref.kind==='claim')return state.claims.find(claim=>claim.id===ref.id);
  if(ref.kind==='plan')return {goal:state.goal,budget:state.budget,planVersion:state.planVersion};
  if(['project','project-list','resource'].includes(ref.kind))return ref.id;
  const items=state[ref.kind==='report'?'reports':ref.kind==='resume'?'resumes':'reviews']||[];
  return items.find(item=>item.id===ref.id)||ref.id;
 });
 const text=JSON.stringify({intent:d.intent,career:d.career,compareCareer:d.compareCareer,returnStep:d.returnStep,practiceMode:d.practiceMode,tutor:d.tutor,publicSearch:d.publicSearch,contextNote:d.contextNote,task:d.task,refs:d.refs,selected});
 let hash=2166136261;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
 return (hash>>>0).toString(16);
}
export function matchesDiscussionKey(state,d,key){
 return key===discussionLocalKey(state,d)||d.refs.some(ref=>ref.kind==='skill'&&ref.part==='context')
   &&key===discussionLocalKey(state,d,true);
}
const learningPageRef=ref=>['project','project-list','resource'].includes(ref.kind)||ref.kind==='skill'&&ref.part==='context';

export function matchesLearningDiscussion(conversation,context){
 const prior=conversation?.discussion;
 if(!prior||conversation.archived||prior.intent!=='learning'||context?.intent!=='learning'||!context.refs.length
   ||context.returnStep==='check'||prior.career!==context.career||prior.returnStep!==context.returnStep
   ||prior.practiceMode!==context.practiceMode||prior.tutor?.skillId!==context.tutor?.skillId
   ||prior.tutor?.section!==context.tutor?.section||prior.tutor?.worksheetStep!==context.tutor?.worksheetStep
   ||prior.contextNote!==context.contextNote)return false;
 const expected=context.refs.filter(learningPageRef).map(refKey),actual=prior.refs.filter(learningPageRef).map(refKey);
 return actual.length===expected.length&&expected.every((key,i)=>key===actual[i])
   &&context.refs.every(ref=>prior.refs.some(row=>refKey(row)===refKey(ref)));
}

export function startDiscussion(state,discussion,question='',title=''){
 const context=normalizeDiscussion({...discussion,...(question?{question}:{})});
 if(context.intent==='learning'){
  if(context.returnStep==='check')return state;
  const existing=state.conversations.find(c=>matchesLearningDiscussion(c,context));
  const draft=question||existing?.discussion.question||context.question||'';
  const item=existing?{...existing,discussion:{...existing.discussion,question:draft}}:
    {id:'conv-'+crypto.randomUUID(),title:title||'新的职业规划讨论',mode:'职业咨询',messages:[],discussion:{...context,question:draft}};
  // Preserve verifiably current replies from before public skill context was
  // separated from the learner's worksheet. Private refs keep their full key.
  if(existing&&context.refs.some(ref=>ref.kind==='skill'&&ref.part==='context')){
   item.messages=existing.messages.map(message=>{
    const source=message.sourceDiscussion;
    if(!source||!message.sourceDiscussionKey)return message;
    const key=discussionLocalKey(state,source);
    return message.sourceDiscussionKey!==key&&message.sourceDiscussionKey===discussionLocalKey(state,source,true)
      ?{...message,sourceDiscussionKey:key}:message;
   });
  }
  const previous=state.conversations.map(c=>c.id===item.id?item:c.id===state.conversationId&&c.discussion?.question===undefined?{...c,draft:state.aiDraft}:c);
  return {...state,conversations:existing?previous:[...previous,item],conversationId:item.id,aiDraft:draft,proposal:null};
 }
 const existing=state.conversations.find(c=>!c.archived&&c.discussion&&c.discussion.intent===context.intent&&c.discussion.task?.page===context.task?.page&&c.discussion.career===context.career&&c.discussion.compareCareer===context.compareCareer&&context.refs.length>0&&context.refs.every(r=>c.discussion.refs.some(old=>refKey(old)===refKey(r))));
 const retainedSearch=discussion.publicSearch===undefined&&existing?.discussion.publicSearch&&acceptsPublicSearch(context);
 const item=existing?{...existing,discussion:{...context,...(retainedSearch?{publicSearch:true}:{}),question:question||existing.discussion.question}}:{id:'conv-'+crypto.randomUUID(),title:'新的职业规划讨论',mode:'职业咨询',messages:[],discussion:context};
 return {...state,conversations:existing?state.conversations.map(c=>c.id===existing.id?item:c):[...state.conversations,item],conversationId:item.id,aiDraft:question||state.aiDraft,proposal:null};
}
