import {useState} from 'react';
import {authMessage} from './auth-contract';

export default function PlanLegacyImport({migration}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[receipt,setReceipt]=useState(null);
 if(!migration&&!receipt)return null;
 const run=async()=>{
  if(busy)return;
  setBusy(true);setError('');
  try{setReceipt(await migration.run());}catch(error){setError(error.code?authMessage(error.code):error.message);}
  finally{setBusy(false);}
 };
 return <aside className="notice" aria-label="旧计划导入">
  {migration?.invalid&&<p>旧计划记录无法读取，已保留本机原记录。</p>}
  {migration&&!migration.invalid&&<>
   <p>本机旧计划可导入账户。可迁移的目标 <strong>{migration.goals}</strong> 项，任务排期或关联 <strong>{migration.tasks}</strong> 项。</p>
   {!!migration.conflicts&&<p>已有版本不同或无法匹配的记录 <strong>{migration.conflicts}</strong> 项，保留本机和账户两份记录供核对。</p>}
   {!!(migration.goals||migration.tasks)&&<button type="button" disabled={busy} onClick={run}>{busy?'正在导入…':'确认导入可迁移记录'}</button>}
  </>}
  {error&&<p role="alert">{error}</p>}
  {receipt&&<p role="status">旧计划已导入账户。已导入目标 <strong>{receipt.goals}</strong> 项，任务排期或关联 <strong>{receipt.tasks}</strong> 项。</p>}
 </aside>;
}
