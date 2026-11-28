import fs from 'node:fs';
import {runBankSqlInMemory} from './sql.mjs';
try{
 const {query,fixture}=JSON.parse(fs.readFileSync(0,'utf8'));
 process.stdout.write(JSON.stringify({ok:true,...runBankSqlInMemory(query,fixture)}));
}catch(error){process.stdout.write(JSON.stringify({ok:false,code:['READ_QUERY_ONLY','QUERY_LIMIT','SQL_EXECUTION_UNAVAILABLE'].includes(error.code)?error.code:/memory|heap/i.test(error.message||'')?'QUERY_LIMIT':'SQL_QUERY_ERROR'}));}
