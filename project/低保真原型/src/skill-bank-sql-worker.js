import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import {BANK_SQL_FUNCTIONS,validateBankSql} from '../shared/skill-bank-sql.js';
self.onmessage=async({data})=>{
 let db;
 try{
  const query=validateBankSql(data.query);
  for(const match of query.matchAll(/\b([a-z_][a-z0-9_]*)\s*\(/gi))if(!BANK_SQL_FUNCTIONS.has(match[1].toLowerCase())&&!['in','not','exists','as','select','from','join','on','and','or','case','cast'].includes(match[1].toLowerCase()))throw {code:'READ_QUERY_ONLY'};
  const SQL=await initSqlJs({locateFile:()=>wasmUrl}).catch(()=>{throw {code:'SQL_EXECUTION_UNAVAILABLE'};});
  db=new SQL.Database();db.exec(data.seed);db.exec('PRAGMA hard_heap_limit=16777216; PRAGMA query_only=ON;');
  const output=db.exec(`SELECT * FROM (${query}) LIMIT 101`)[0];if(!output)throw {code:'SQL_QUERY_ERROR'};
  self.postMessage({ok:true,columns:output.columns,rows:output.values.slice(0,100),truncated:output.values.length>100,engine:'SQLite '+db.exec('SELECT sqlite_version()')[0].values[0][0]});
 }catch(error){self.postMessage({ok:false,code:error.code||'SQL_QUERY_ERROR'});}finally{db?.close();}
};
