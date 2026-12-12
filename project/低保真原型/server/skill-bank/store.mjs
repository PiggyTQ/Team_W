import {randomUUID,randomInt} from 'node:crypto';
import {bankFor,bankStatus,createBankAttempt,publicBankAttempt,saveBankAnswers,submitBankAttempt} from '../../shared/skill-bank.js';
import {executeBankSql} from './sql.mjs';
const fail=(code,status=400)=>{throw Object.assign(new Error(code),{code,status});};
export function createSkillBankStore(db,{now=Date.now}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS skill_bank_attempts(
  id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  career TEXT NOT NULL,skill TEXT NOT NULL,bank_version TEXT NOT NULL,status TEXT NOT NULL,
  request_id TEXT NOT NULL,created_at INTEGER NOT NULL,snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),
  UNIQUE(user_id,request_id));
  CREATE INDEX IF NOT EXISTS skill_bank_owner_skill ON skill_bank_attempts(user_id,career,skill,created_at DESC);
  CREATE UNIQUE INDEX IF NOT EXISTS skill_bank_one_active ON skill_bank_attempts(user_id,career,skill) WHERE status='active';
  CREATE TABLE IF NOT EXISTS skill_bank_start_requests(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
   request_id TEXT NOT NULL,career TEXT NOT NULL,skill TEXT NOT NULL,mode TEXT NOT NULL,
   attempt_id TEXT NOT NULL REFERENCES skill_bank_attempts(id) ON DELETE CASCADE,PRIMARY KEY(user_id,request_id));`);
 const list=(user,career,skill)=>db.prepare('SELECT snapshot_json FROM skill_bank_attempts WHERE user_id=? AND career=? AND skill=? ORDER BY created_at DESC,rowid DESC').all(user,career,skill).map(r=>JSON.parse(r.snapshot_json));
 const read=(user,id)=>{const r=db.prepare('SELECT snapshot_json FROM skill_bank_attempts WHERE user_id=? AND id=?').get(user,id);if(!r)fail('NOT_FOUND',404);return JSON.parse(r.snapshot_json);};
 const update=(user,a)=>{db.prepare('UPDATE skill_bank_attempts SET status=?,snapshot_json=? WHERE user_id=? AND id=?').run(a.status,JSON.stringify(a),user,a.id);return a;};
 function start(user,{career,skill,mode='verify',requestId}){
  if(!bankFor(career,skill))fail('SKILL_BANK_NOT_FOUND',404);
  if(!['verify','review'].includes(mode))fail('SKILL_BANK_INVALID');
  if(typeof requestId!=='string'||!/^[-a-zA-Z0-9]{16,100}$/.test(requestId))fail('SKILL_BANK_INVALID');
  const previous=db.prepare('SELECT * FROM skill_bank_start_requests WHERE user_id=? AND request_id=?').get(user,requestId);
  if(previous){if(previous.career!==career||previous.skill!==skill||previous.mode!==mode)fail('IDEMPOTENCY_MISMATCH',409);return read(user,previous.attempt_id);}
  const remember=a=>{db.prepare('INSERT INTO skill_bank_start_requests VALUES(?,?,?,?,?,?)').run(user,requestId,career,skill,mode,a.id);return a;};
  const all=list(user,career,skill),active=all.find(a=>a.status==='active');if(active)return remember(active);
  const a=createBankAttempt({id:randomUUID(),career,skill,mode,now:new Date(now()).toISOString(),attempts:all,random:()=>randomInt(0,0x1000000)/0x1000000});
  db.prepare('INSERT INTO skill_bank_attempts VALUES(?,?,?,?,?,?,?,?,?)').run(a.id,user,career,skill,a.bankVersion,a.status,requestId,now(),JSON.stringify(a));return remember(a);
 }
 const save=(user,{attemptId,answers,answerRevision})=>update(user,saveBankAnswers(read(user,attemptId),answers,answerRevision));
 const submit=(user,{attemptId,answers,answerRevision})=>{if(!Number.isInteger(answerRevision)||answerRevision<0)fail('SKILL_BANK_INVALID');const a=read(user,attemptId);if(a.status==='submitted')return {attempt:a,duplicate:true};if(answerRevision!==a.answerRevision)fail('SKILL_BANK_CONFLICT',409);return {attempt:update(user,submitBankAttempt(a,answers,new Date(now()).toISOString(),{runSql:executeBankSql})),duplicate:false};};
 const status=(user,career,skill,historicalPass=false)=>bankStatus(career,skill,list(user,career,skill),historicalPass);
 const exportData=user=>db.prepare('SELECT snapshot_json FROM skill_bank_attempts WHERE user_id=? ORDER BY created_at,rowid').all(user).map(r=>publicBankAttempt(JSON.parse(r.snapshot_json)));
 const purge=user=>{db.prepare('DELETE FROM skill_bank_start_requests WHERE user_id=?').run(user);return db.prepare('DELETE FROM skill_bank_attempts WHERE user_id=?').run(user);};
 return {list,read,start,save,submit,status,exportData,purge};
}
