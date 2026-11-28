import {bankFor,bankStatus,createBankAttempt,saveBankAnswers,submitBankAttempt} from '../shared/skill-bank.js';
import {getSkillTree} from '../server/skill-trees/index.mjs';
import {recordSkillBankAssessment,skillStudyKey,skillRecord} from './skill-tree-model.js';
import {readLearningWork,skillPreparation} from './skill-learning-model.js';
import {currentPracticeEvidence} from './skill-practice-workbook.js';
import {practiceKind} from './skill-practice-tasks.js';
const fail=(code,status=400)=>{throw Object.assign(new Error(code),{code,status});};
function runSql(query,fixture){return new Promise((resolve,reject)=>{
 const worker=new Worker(new URL('./skill-bank-sql-worker.js',import.meta.url),{type:'module'}),timer=setTimeout(()=>{worker.terminate();reject({code:'QUERY_LIMIT'});},3000);
 worker.onmessage=({data})=>{clearTimeout(timer);worker.terminate();data.ok?resolve(data):reject({code:data.code||'SQL_QUERY_ERROR'});};worker.onerror=()=>{clearTimeout(timer);worker.terminate();reject({code:'SQL_EXECUTION_UNAVAILABLE'});};worker.postMessage({query,seed:fixture.seed});
});}
export function createLocalSkillBank({context,owner,key,storage=globalThis.localStorage}){
 let queue=Promise.resolve();
 const loadRows=()=>{try{return JSON.parse(storage.getItem(key)||'[]');}catch{fail('SKILL_BANK_STORAGE');}};
 const persist=rows=>{try{storage.setItem(key,JSON.stringify(rows));}catch{fail('SKILL_BANK_STORAGE');}};
 const leafFor=(career,skill)=>getSkillTree(career)?.branches.flatMap(b=>b.leaves).find(l=>l.id===skill);
 const status=(rows,career,skill)=>{const leaf=leafFor(career,skill),state=context().state,raw=state.skillStudy?.[skillStudyKey(career,leaf)];return bankStatus(career,skill,rows.filter(a=>a.career===career&&a.skill===skill),!!raw?.assessment?.passedAt||(leaf.previousVersions||[]).some(v=>!!state.skillStudy?.[career+':'+skill+':v'+v]?.assessment?.passedAt));};
 const serial=fn=>payload=>{const next=queue.catch(()=>{}).then(()=>fn(payload));queue=next;return next;};
 return {
  load:serial(({career,skill})=>status(loadRows(),career,skill)),
  start:serial(({career,skill,mode='verify',requestId})=>{
   const rows=loadRows(),prior=rows.find(a=>a.requestId===requestId||a.startRequests?.some(r=>r.requestId===requestId));if(prior){const original=prior.startRequests?.find(r=>r.requestId===requestId);if(prior.career!==career||prior.skill!==skill||(original?.mode||prior.mode)!==mode)fail('IDEMPOTENCY_MISMATCH');return status(rows,career,skill);}
   const leaf=leafFor(career,skill);if(!leaf?.bank)fail('SKILL_BANK_NOT_FOUND');const state=context().state,record=skillRecord(state.skillStudy,career,leaf),work=readLearningWork(record?.draft,leaf.version,practiceKind(career+':'+skill));
   if(!record?.assessment?.passedAt&&!skillPreparation(record,work,currentPracticeEvidence(career+':'+skill,work.tasks?.independent)).ready)fail('SKILL_PREPARATION_REQUIRED');
   const active=rows.find(a=>a.career===career&&a.skill===skill&&a.status==='active');
   if(active){active.startRequests=[...(active.startRequests||[]),{requestId,mode}];persist(rows);}
   else{
    const attempt=createBankAttempt({id:crypto.randomUUID(),career,skill,mode,attempts:rows.filter(a=>a.career===career&&a.skill===skill),now:new Date().toISOString(),random:()=>crypto.getRandomValues(new Uint32Array(1))[0]/0x100000000});rows.unshift({...attempt,requestId});persist(rows);
   }
   return status(rows,career,skill);
  }),
  save:serial(({attemptId,answers,answerRevision})=>{const rows=loadRows(),index=rows.findIndex(a=>a.id===attemptId);if(index<0)fail('NOT_FOUND');rows[index]=saveBankAnswers(rows[index],answers,answerRevision);persist(rows);return status(rows,rows[index].career,rows[index].skill);}),
  submit:serial(async({attemptId,answers,answerRevision})=>{
   if(!Number.isInteger(answerRevision)||answerRevision<0)fail('SKILL_BANK_INVALID');
   const rows=loadRows(),index=rows.findIndex(a=>a.id===attemptId);if(index<0)fail('NOT_FOUND');let a=rows[index];if(a.status==='submitted')return status(rows,a.career,a.skill);
   if(answerRevision!==undefined&&a.answerRevision!==answerRevision)fail('SKILL_BANK_CONFLICT');
   const executions=new Map();for(let i=0;i<a.privateItems.length;i++)if(a.privateItems[i].type==='sql'){const id=a.questions[i].id;try{executions.set(answers[id],await runSql(answers[id],a.privateItems[i].scoring.sql));}catch(error){executions.set(answers[id],{error});}}
   a=submitBankAttempt(a,answers,new Date().toISOString(),{runSql:query=>{const result=executions.get(query);if(result.error)throw result.error;return result;}});rows[index]=a;persist(rows);
   const leaf=leafFor(a.career,a.skill),state=context().state,before=skillRecord(state.skillStudy,a.career,leaf),growthAwarded=a.mode==='verify'&&a.result.passed&&!before?.assessment?.passedAt;
   context().update(current=>({...current,skillStudy:recordSkillBankAssessment(current.skillStudy,skillStudyKey(a.career,leaf),a)}));
   return {...status(rows,a.career,a.skill),growthAwarded};
  })
 };
}
