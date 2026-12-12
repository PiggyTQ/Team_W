import {DatabaseSync,constants} from 'node:sqlite';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {BANK_SQL_FUNCTIONS,validateBankSql} from '../../shared/skill-bank-sql.js';
export function executeBankSql(query,fixture){
 validateBankSql(query);
 const child=spawnSync(process.execPath,['--no-warnings','--max-old-space-size=32',fileURLToPath(new URL('./sql-runner.mjs',import.meta.url))],{input:JSON.stringify({query,fixture}),encoding:'utf8',timeout:1500,maxBuffer:256*1024,windowsHide:true});
 if(child.error){const code=child.error.code==='ETIMEDOUT'||child.error.code==='ENOBUFS'?'QUERY_LIMIT':'SQL_EXECUTION_UNAVAILABLE';throw Object.assign(new Error(code),{code});}
 let result;try{result=JSON.parse(child.stdout);}catch{throw Object.assign(new Error('QUERY_LIMIT'),{code:'QUERY_LIMIT'});}
 if(!result.ok)throw Object.assign(new Error(result.code),{code:result.code});return result;
}
export function runBankSqlInMemory(query,fixture){
 const q=validateBankSql(query),db=new DatabaseSync(':memory:');
 try{
  if(typeof db.setAuthorizer!=='function')throw Object.assign(new Error('SQL_EXECUTION_UNAVAILABLE'),{code:'SQL_EXECUTION_UNAVAILABLE'});
  db.exec(fixture.seed);
  const tables=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name));
  db.exec('PRAGMA hard_heap_limit=16777216; PRAGMA query_only=ON');
  db.setAuthorizer((op,a,b)=>op===constants.SQLITE_SELECT||op===constants.SQLITE_READ&&tables.has(a)||op===constants.SQLITE_FUNCTION&&BANK_SQL_FUNCTIONS.has(String(b||a).toLowerCase())?constants.SQLITE_OK:constants.SQLITE_DENY);
  const statement=db.prepare(`SELECT * FROM (${q}) LIMIT 101`),columns=statement.columns().map(c=>c.name),rows=statement.all().map(row=>columns.map(c=>row[c]));
  return {columns,rows:rows.slice(0,100),truncated:rows.length>100,engine:'SQLite (Node '+process.versions.node+')'};
 }finally{db.close();}
}
