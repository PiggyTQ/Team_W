import dataContent from '../server/skill-bank/content-data.json' with {type:'json'};
import webContent from '../server/skill-bank/content-web.json' with {type:'json'};

export const BANK_BLUEPRINT='core-three-facets-v1';
export const BANK_FACETS=['interpret','diagnose','apply'];
const banks=new Map([...dataContent.skills,...webContent.skills].map(bank=>[bank.career+':'+bank.skill,bank]));
const pair=x=>Array.isArray(x)&&x.length===2&&x.every(v=>typeof v==='string'&&v.trim());
const fail=(code,status=400)=>{throw Object.assign(new Error(code),{code,status});};
const clone=x=>JSON.parse(JSON.stringify(x));
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const norm=x=>String(x).normalize('NFKC').trim();

export function bankFor(career,skill){return banks.get(career+':'+skill);}
export function bankCatalog(){return [...banks.values()];}
export function bankDescriptor(career,skill){const b=bankFor(career,skill);return b?{version:b.bankVersion,title:b.title,scope:b.scope,facets:BANK_FACETS}:null;}
export function validateBankContent(){
 for(const bank of banks.values()){
  if(!pair(bank.title)||!pair(bank.scope)||!bank.sources.length||bank.items.length<8)fail('INVALID_BANK_CONTENT');
  const ids=new Set(),families=new Set(),sources=new Set(bank.sources.map(s=>s.id));
  for(const item of bank.items){
   if(ids.has(item.id)||families.has(item.family)||!BANK_FACETS.includes(item.facet)||item.difficulty!=='core'||item.reviewStatus!=='reviewed'||!Number.isInteger(item.revision)||![item.objective,item.prompt,item.material,item.explanation].every(pair)||!item.sourceIds.length||item.sourceIds.some(id=>!sources.has(id)))fail('INVALID_BANK_ITEM');
   ids.add(item.id);families.add(item.family);
   if(item.type==='choice'){
    if(item.options.length<3||new Set(item.options.map(o=>o.id)).size!==item.options.length||item.options.some(o=>!pair(o.text))||!item.options.some(o=>o.id===item.scoring.answer))fail('INVALID_BANK_CHOICE');
   }else if(item.type==='fields'){
    if(!item.fields.length||item.fields.length>6||item.fields.some(f=>!pair(f.label)||!item.scoring.fields[f.id])||Object.keys(item.scoring.fields).length!==item.fields.length)fail('INVALID_BANK_FIELDS');
   }else if(item.type==='sql'){
    if(!item.scoring.sql?.seed||!item.scoring.sql.query||!Array.isArray(item.scoring.sql.rows))fail('INVALID_BANK_SQL');
   }else fail('INVALID_BANK_TYPE');
  }
  if(BANK_FACETS.some(f=>bank.items.filter(q=>q.facet===f).length<3))fail('INVALID_BANK_COVERAGE');
 }
 return {skills:banks.size,items:[...banks.values()].reduce((n,b)=>n+b.items.length,0)};
}

export function bankAvailability(bank,attempts){
 const seen=new Set(attempts.flatMap(a=>a.questions.map(q=>q.family)));
 const remaining=BANK_FACETS.map(f=>bank.items.filter(q=>q.facet===f&&!seen.has(q.family)).length);
 return {unseen:remaining.reduce((a,b)=>a+b,0),canVerify:remaining.every(Boolean),remainingForms:Math.min(...remaining)};
}
function shuffled(values,random){const a=values.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function createBankAttempt({id,career,skill,mode='verify',attempts=[],now,random=Math.random}){
 const bank=bankFor(career,skill);if(!bank)fail('SKILL_BANK_NOT_FOUND',404);
 if(!['verify','review'].includes(mode))fail('SKILL_BANK_INVALID');
 const available=bankAvailability(bank,attempts);if(mode==='verify'&&!available.canVerify)fail('SKILL_BANK_EXHAUSTED',409);
 const seen=new Set(attempts.flatMap(a=>a.questions.map(q=>q.family)));
 const privateItems=BANK_FACETS.map(f=>{
  let pool=bank.items.filter(q=>q.facet===f&&(mode==='review'?seen.has(q.family):!seen.has(q.family)));
  if(!pool.length)fail('SKILL_BANK_REVIEW_UNAVAILABLE',409);
  if(mode==='review'){const missed=new Set(attempts.flatMap(a=>(a.result?.questions||[]).filter(q=>!q.correct).map(q=>a.questions.find(p=>p.id===q.id)?.itemId)));const weak=pool.filter(q=>missed.has(q.id));if(weak.length)pool=weak;}
  return clone(shuffled(pool,random)[0]);
 });
 const questions=privateItems.map((item,i)=>{
  const {scoring,explanation,reviewStatus,difficulty,revision,sourceIds,...publicItem}=item;
  return {...publicItem,id:'q'+(i+1),itemId:item.id,itemRevision:revision,...(item.options?{options:shuffled(item.options,random)}:{})};
 });
 return {id,career,skill,bankVersion:bank.bankVersion,blueprintVersion:BANK_BLUEPRINT,mode,status:'active',startedAt:now,submittedAt:null,answerRevision:0,questions,answers:{},privateItems,scope:bank.scope,sources:clone(bank.sources)};
}

export function validatedBankAnswers(attempt,answers,complete=false){
 if(!record(answers)||Object.keys(answers).some(k=>!attempt.questions.some(q=>q.id===k)))fail('SKILL_BANK_INVALID');
 const result={};
 for(const q of attempt.questions){
  const value=answers[q.id];
  if(value===undefined){if(complete)fail('SKILL_BANK_INCOMPLETE');continue;}
  if(q.type==='fields'){
   if(!record(value)||Object.keys(value).some(k=>!q.fields.some(f=>f.id===k)))fail('SKILL_BANK_INVALID');
   result[q.id]={};
   for(const field of q.fields){const v=value[field.id];if(v===undefined){if(complete)fail('SKILL_BANK_INCOMPLETE');continue;}if(typeof v!=='string'||v.length>600)fail('SKILL_BANK_INVALID');if(complete&&!v.trim())fail('SKILL_BANK_INCOMPLETE');result[q.id][field.id]=v;}
  }else{
   if(typeof value!=='string'||value.length>(q.type==='sql'?3000:100))fail('SKILL_BANK_INVALID');
   if(complete&&!value.trim())fail('SKILL_BANK_INCOMPLETE');
   if(q.type==='choice'&&value&&!q.options.some(o=>o.id===value))fail('SKILL_BANK_INVALID');result[q.id]=value;
  }
 }
 return result;
}
export function saveBankAnswers(attempt,answers,expectedRevision){
 if(attempt.status!=='active')fail('SKILL_BANK_SUBMITTED',409);
 if(!Number.isInteger(expectedRevision)||expectedRevision<0)fail('SKILL_BANK_INVALID');
 const checked=validatedBankAnswers(attempt,answers);
 if(expectedRevision!==undefined&&expectedRevision!==attempt.answerRevision){if(JSON.stringify(checked)===JSON.stringify(attempt.answers))return attempt;fail('SKILL_BANK_CONFLICT',409);}
 return {...attempt,answers:checked,answerRevision:attempt.answerRevision+1};
}
function matches(value,rule){
 if(Object.hasOwn(rule,'numeric')){const v=String(value).normalize('NFKC').trim();return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)&&Math.abs(Number(v)-rule.numeric)<=(rule.tolerance??0.000001);}
 return rule.accepted?.some(x=>norm(value)===norm(x))??false;
}
function sameSql(actual,expected){
 if(actual.truncated||JSON.stringify(actual.columns)!==JSON.stringify(expected.columns))return false;
 const rows=expected.ordered===false?a=>a.map(r=>JSON.stringify(r)).sort():a=>a.map(r=>JSON.stringify(r));
 return JSON.stringify(rows(actual.rows))===JSON.stringify(rows(expected.rows));
}
export function submitBankAttempt(attempt,answers,now,{runSql}={}){
 if(attempt.status==='submitted')return attempt;
 const values=validatedBankAnswers(attempt,answers,true);
 const questions=attempt.privateItems.map((item,index)=>{
  const id=attempt.questions[index].id,value=values[id];let correct=false,execution;
  if(item.type==='choice')correct=value===item.scoring.answer;
  else if(item.type==='fields')correct=item.fields.every(f=>matches(value[f.id],item.scoring.fields[f.id]));
  else try{if(!runSql)fail('SQL_EXECUTION_UNAVAILABLE');const output=runSql(value,item.scoring.sql);correct=sameSql(output,item.scoring.sql);execution={engine:output.engine,columns:output.columns,rows:output.rows,truncated:!!output.truncated};}catch(e){if((e.code||e.message)==='SQL_EXECUTION_UNAVAILABLE')throw e;execution={error:['READ_QUERY_ONLY','QUERY_LIMIT'].includes(e.code||e.message)?e.code||e.message:'SQL_QUERY_ERROR'};}
  return {id,correct,label:item.objective,facet:item.facet,explanation:item.explanation,...(execution?{execution}:{})};
 });
 const correct=questions.filter(q=>q.correct).length;
 return {...attempt,answers:values,status:'submitted',submittedAt:now,answerRevision:attempt.answerRevision+1,result:{passed:correct===questions.length,correct,total:questions.length,evidence:attempt.mode==='verify'?'new-context':'review',questions,scope:attempt.scope}};
}
export function publicBankAttempt(attempt){if(!attempt)return null;const {privateItems,...safe}=attempt;return clone(safe);}
export function bankStatus(career,skill,attempts=[],historicalPass=false){
 const bank=bankFor(career,skill);if(!bank)fail('SKILL_BANK_NOT_FOUND',404);
 const own=attempts.filter(a=>a.career===career&&a.skill===skill);
 return {bank:{version:bank.bankVersion,title:bank.title,scope:bank.scope,sources:bank.sources},active:publicBankAttempt(own.find(a=>a.status==='active')||own[0]),recent:own.slice(0,5).map(publicBankAttempt),availability:bankAvailability(bank,own),historicalPass:!!historicalPass};
}
validateBankContent();
