import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {bankCatalog,validateBankContent,createBankAttempt,bankAvailability,publicBankAttempt,submitBankAttempt,saveBankAnswers,bankStatus} from '../shared/skill-bank.js';
import {executeBankSql} from '../server/skill-bank/sql.mjs';
import {createSkillBankStore} from '../server/skill-bank/store.mjs';
import {createBusinessStore} from '../server/business-store.mjs';
import {createBusinessCommands} from '../server/business-commands.mjs';
import {getSkillTree} from '../server/skill-trees/index.mjs';
import {recordSkillBankAssessment,skillRecord,skillProgress,skillStudyKey,normalizeSkillStudy} from '../src/skill-tree-model.js';
import {writeSkillWork} from '../src/skill-learning-model.js';
import {practiceWorksheet,checkWorksheet} from '../src/skill-practice-workbook.js';
import {buildCareerEvidence} from '../src/career-evidence-model.js';
import {captureCareerReportSources} from '../src/career-report-sources.js';
import {fresh} from '../src/model.js';
const now='2026-11-28T04:00:00.000Z';
const newAttempt=(bank,attempts=[],mode='verify')=>createBankAttempt({id:randomUUID(),career:bank.career,skill:bank.skill,mode,now,attempts,random:()=>0.4});
const keyFor=b=>skillStudyKey(b.career,getSkillTree(b.career).branches.flatMap(x=>x.leaves).find(l=>l.id===b.skill));
function correctAnswers(a){return Object.fromEntries(a.privateItems.map((q,i)=>[a.questions[i].id,q.type==='choice'?q.scoring.answer:q.type==='sql'?q.scoring.sql.query:Object.fromEntries(q.fields.map(f=>[f.id,Object.hasOwn(q.scoring.fields[f.id],'numeric')?String(q.scoring.fields[f.id].numeric):q.scoring.fields[f.id].accepted[0]]))]));}

test('pilot covers twelve real skills with 108 reviewed bilingual source-backed items and bounded forms',()=>{
 assert.deepEqual(validateBankContent(),{skills:12,items:108});
 assert.equal(new Set(bankCatalog().map(b=>b.career)).size,10);
 for(const b of bankCatalog()){
  assert.ok(getSkillTree(b.career).branches.some(x=>x.leaves.some(l=>l.id===b.skill&&l.bank.version===b.bankVersion)));
  assert.equal(b.items.length,9);assert.equal(new Set(b.items.map(i=>i.family)).size,9);
  assert.ok(b.sources.every(s=>s.url.startsWith('https://')&&s.reviewedOn==='2026-11-28'));
 }
});
test('three balanced fresh forms never reuse a seen item family and exhausted verification cannot silently repeat',()=>{
 for(const b of bankCatalog()){
  const history=[],seen=new Set();
  for(let i=0;i<3;i++){
   const a=newAttempt(b,history);assert.deepEqual(a.questions.map(q=>q.facet),['interpret','diagnose','apply']);
   for(const q of a.questions){assert.ok(!seen.has(q.family));seen.add(q.family);}
   history.unshift({...a,status:'submitted'});
  }
  assert.equal(seen.size,9);assert.equal(bankAvailability(b,history).canVerify,false);
  assert.throws(()=>newAttempt(b,history),{code:'SKILL_BANK_EXHAUSTED'});
  const review=newAttempt(b,history,'review');assert.ok(review.questions.every(q=>seen.has(q.family)));
 }
});
test('public snapshots have no scoring keys or explanations before submission; submitted snapshots remain immutable',()=>{
 const a=newAttempt(bankCatalog()[0]),safe=publicBankAttempt(a);
 assert.doesNotMatch(JSON.stringify(safe),/"scoring"|"privateItems"|"explanation"|"accepted"|"numeric"/);
 const submitted=submitBankAttempt(a,correctAnswers(a),now);
 assert.equal(submitted.result.passed,true);assert.equal(submitted.result.evidence,'new-context');
 assert.deepEqual(submitBankAttempt(submitted,{forged:'changed'},'later'),submitted);
 assert.equal(bankStatus(a.career,a.skill,[submitted]).active.result.passed,true);
});
test('every item grades its independently authored expected answer and rejects a specific wrong response',()=>{
 for(const bank of bankCatalog())for(const item of bank.items){
  const a=newAttempt(bank);a.privateItems[0]=item;a.questions[0]={...publicBankAttempt({...a,privateItems:[]}).questions[0],id:'q1',type:item.type,options:item.options,fields:item.fields};
  const good=correctAnswers(a),g=submitBankAttempt(a,good,now,{runSql:executeBankSql});assert.equal(g.result.questions[0].correct,true,bank.skill+'/'+item.id);
  good.q1=item.type==='choice'?item.options.find(o=>o.id!==item.scoring.answer).id:item.type==='fields'?Object.fromEntries(item.fields.map(f=>[f.id,'definitely incorrect'])):'SELECT 999 AS wrong';
  assert.equal(submitBankAttempt(a,good,now,{runSql:executeBankSql}).result.questions[0].correct,false,item.id);
 }
});
test('answers are shape checked, case-sensitive, versioned and safely replay a lost identical save',()=>{
 const bank=bankCatalog().find(b=>b.career==='software'),a=newAttempt(bank),answers=correctAnswers(a);
 const s=saveBankAnswers(a,answers,0);assert.equal(s.answerRevision,1);
 assert.deepEqual(saveBankAnswers(s,answers,0),s);
 assert.throws(()=>saveBankAnswers(s,{},0),{code:'SKILL_BANK_CONFLICT'});
 assert.throws(()=>submitBankAttempt(a,{},now),{code:'SKILL_BANK_INCOMPLETE'});
 assert.throws(()=>saveBankAnswers(a,{unknown:'x'},0),{code:'SKILL_BANK_INVALID'});
 assert.throws(()=>saveBankAnswers(a,{}),{code:'SKILL_BANK_INVALID'});
 const item=bank.items.find(q=>JSON.stringify(q.scoring).includes('[Red]'));
 if(item){const z=newAttempt(bank);z.privateItems[0]=item;z.questions[0]={...z.questions[0],type:item.type,fields:item.fields};const v=correctAnswers(z);for(const f of item.fields)if(v.q1[f.id]==='[Red]')v.q1[f.id]='[red]';assert.equal(submitBankAttempt(z,v,now).result.questions[0].correct,false);}
});
test('SQL checks execute bounded read-only queries against isolated input and compare complete output',()=>{
 const b=bankCatalog().find(b=>b.skill==='sql-joins');
 for(const q of b.items.filter(q=>q.type==='sql')){
  const result=executeBankSql(q.scoring.sql.query,q.scoring.sql);assert.deepEqual(result.columns,q.scoring.sql.columns);assert.deepEqual(result.rows,q.scoring.sql.rows);
  assert.throws(()=>executeBankSql('DELETE FROM records',q.scoring.sql),{code:'READ_QUERY_ONLY'});
  assert.throws(()=>executeBankSql('SELECT randomblob(1000000)',q.scoring.sql));
  assert.throws(()=>executeBankSql('SELECT COUNT(*) FROM records a, records b',q.scoring.sql),{code:'READ_QUERY_ONLY'});
  assert.throws(()=>executeBankSql('WITH RECURSIVE x(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM x) SELECT * FROM x',q.scoring.sql),{code:'READ_QUERY_ONLY'});
 }
});
test('durable attempts are owner isolated, idempotent, recoverable and export no private grading data',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);INSERT INTO users VALUES('a'),('b')");
 const store=createSkillBankStore(db),bank=bankCatalog()[0],request={career:bank.career,skill:bank.skill,requestId:randomUUID(),mode:'verify'};
 const a=store.start('a',request),aliasRequest={...request,requestId:randomUUID()};assert.deepEqual(store.start('a',request),a);assert.equal(store.start('a',aliasRequest).id,a.id);
 assert.throws(()=>store.read('b',a.id),{code:'NOT_FOUND'});
 const saved=store.save('a',{attemptId:a.id,answers:correctAnswers(a),answerRevision:0});
 const done=store.submit('a',{attemptId:a.id,answers:saved.answers,answerRevision:1});assert.ok(done.attempt.result.passed);
 assert.equal(store.start('a',aliasRequest).id,a.id);assert.equal(store.list('a',bank.career,bank.skill).length,1);
 assert.throws(()=>store.submit('a',{attemptId:a.id,answers:{}}),{code:'SKILL_BANK_INVALID'});
 assert.equal(store.submit('a',{attemptId:a.id,answers:{},answerRevision:0}).duplicate,true);
 assert.equal(createSkillBankStore(db).status('a',bank.career,bank.skill).active.id,a.id);
 assert.doesNotMatch(JSON.stringify(store.exportData('a')),/"privateItems"|"scoring"/);
 assert.equal(store.exportData('b').length,0);db.prepare("DELETE FROM users WHERE id='a'").run();assert.equal(store.exportData('a').length,0);
});
test('bank projection retains legacy grades and private drafts; review never upgrades evidence or awards another leaf',()=>{
 const b=bankCatalog()[0],a=submitBankAttempt(newAttempt(b),correctAnswers(newAttempt(b)),now),key=keyFor(b);
 const legacy={attempts:2,correct:2,total:3,checkedAt:now,passedAt:now},old={[key]:{read:true,draft:'Original private draft',assessment:legacy}};
 const next=recordSkillBankAssessment(old,key,a);assert.deepEqual(next[key].assessment,legacy);assert.equal(next[key].draft,old[key].draft);assert.equal(next[key].bankAssessment.attempts,1);assert.deepEqual(normalizeSkillStudy(next),next);
 assert.deepEqual(recordSkillBankAssessment(next,key,a),next);
 const review=submitBankAttempt(newAttempt(b,[a],'review'),correctAnswers(newAttempt(b,[a],'review')),now);assert.deepEqual(recordSkillBankAssessment(next,key,review),next);
 assert.ok(skillRecord(next,b.career,getSkillTree(b.career).branches[0].leaves[0]).assessment.passedAt);
});
test('bank commands protect results, gate current practice, block legacy bypass and preserve unrelated business state',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('a'),('b')");const business=createBusinessStore(db),commands=createBusinessCommands({db,business});
 const b=bankCatalog()[0],leaf=getSkillTree(b.career).branches.flatMap(x=>x.leaves).find(l=>l.id===b.skill),key=skillStudyKey(b.career,leaf);
 const call=(type,payload)=>commands.execute('a',{type,payload,mutationId:randomUUID(),baseVersion:business.read('a').revision});
 assert.throws(()=>call('skill.bank.start',{career:b.career,skill:b.skill,requestId:randomUUID()}),{code:'SKILL_PREPARATION_REQUIRED'});
 const before=business.read('a'),packet=practiceWorksheet(b.career+':'+b.skill,'independent'),fields={sheetRev:packet.revision,...Object.fromEntries(packet.steps.map((_,i)=>['answer'+(i+1),'A retained concrete observation with an explicit input and result.']))},task={kind:'text',artifact:'A retained independent artifact with actual observations and an explicit narrow scope.',reflection:'A retained review rationale with untested limits.',fields,check:checkWorksheet(packet,fields),reviewed:true},draft=writeSkillWork({artifact:task.artifact,reflection:task.reflection,tasks:{independent:task}});business.save('a',{state:{...before.state,skillStudy:{[key]:{read:true,draft}}},baseVersion:before.revision,mutationId:randomUUID()});
 assert.throws(()=>call('skill.check',{career:b.career,skill:b.skill,version:leaf.version,answers:{}}),{code:'SKILL_BANK_REQUIRED'});
 const begun=call('skill.bank.start',{career:b.career,skill:b.skill,requestId:randomUUID(),mode:'verify'}),a=commands.bank.read('a',begun.refs.bank.active.id);
 const first=call('skill.bank.submit',{attemptId:a.id,answers:correctAnswers(a),answerRevision:0});assert.equal(first.refs.bank.growthAwarded,true);
 assert.equal(call('skill.bank.submit',{attemptId:a.id,answers:{},answerRevision:0}).refs.bank.growthAwarded,false);
 const state=business.read('a');assert.equal(state.state.skillStudy[key].draft,draft);assert.equal(state.state.skillStudy[key].assessment,undefined);assert.equal(skillProgress(b.career,[leaf],state.state.skillStudy).done,1);
 assert.throws(()=>business.save('a',{state:{...state.state,skillStudy:{[key]:{...state.state.skillStudy[key],bankAssessment:{...state.state.skillStudy[key].bankAssessment,correct:0}}}},baseVersion:state.revision,mutationId:randomUUID()}),{code:'SERVER_RECORD_PROTECTED'});
 commands.purge('a');assert.equal(commands.bank.exportData('a').length,0);
});

test('new-context passes reach existing career evidence and report freshness with the original passing attempt identity',()=>{
 const b=bankCatalog()[0],a=submitBankAttempt(newAttempt(b),correctAnswers(newAttempt(b)),now),key=keyFor(b),empty=fresh();
 const study=recordSkillBankAssessment({},key,a),state={...empty,skillStudy:study};
 const evidence=buildCareerEvidence(state,[]);assert.equal(evidence.passedSkills.length,1);assert.equal(evidence.passedSkills[0].date,'2026-11-28');
 assert.notEqual(captureCareerReportSources(empty).journeySignature,captureCareerReportSources(state).journeySignature);
 const failed={...a,id:randomUUID(),submittedAt:'2026-11-29T04:00:00.000Z',result:{...a.result,passed:false,correct:0}};
 const later={...state,skillStudy:recordSkillBankAssessment(study,key,failed)};
 assert.equal(later.skillStudy[key].bankAssessment.attemptId,failed.id);assert.equal(later.skillStudy[key].bankAssessment.passedAttemptId,a.id);
 assert.equal(captureCareerReportSources(state).journeySignature,captureCareerReportSources(later).journeySignature);
});
