import React,{useEffect,useState} from 'react';
import {apiRequest} from './auth-client';
import {useLanguage} from './i18n/render';
export default function AdminConsole(){
 const en=useLanguage()==='en',[data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[pack,setPack]=useState(''),[receipt,setReceipt]=useState(null),[operations,setOperations]=useState(null);
 async function load(){try{setData(await apiRequest('/api/admin/status'));setError('');}catch(e){setError(e.code);}}
 useEffect(()=>{let active=true;apiRequest('/api/admin/status').then(x=>{if(active)setData(x);}).catch(e=>{if(active)setError(e.code);});return()=>{active=false;};},[]);
 async function command(type,payload){if(busy)return;setBusy(true);setError('');try{const input={type,payload,mutationId:crypto.randomUUID()};pending.current=input;setReceipt(await apiRequest('/api/admin/commands',{data:input}));pending.current=null;await load();}catch(e){if(!['NETWORK_ERROR','SERVICE_UNAVAILABLE','SESSION_EXPIRED','RATE_LIMITED'].includes(e.code))pending.current=null;setError(e.code||'NETWORK_ERROR');}finally{setBusy(false);}}
 const pending=React.useRef(null);
 async function retry(){if(!pending.current)return;setBusy(true);try{setReceipt(await apiRequest('/api/admin/commands',{data:pending.current}));pending.current=null;setError('');await load();}catch(e){setError(e.code);}finally{setBusy(false);}}
 if(error==='ADMIN_FORBIDDEN')return <section className="workbench-panel" data-platform-admin data-i18n="off"><h1>{en?'Administration is not enabled for this account':'此账户未开通管理权限'}</h1><p>{en?'Contact your administrator for access.':'请联系管理员开通权限。'}</p></section>;
 return <section className="workbench-panel" data-platform-admin data-i18n="off"><h1>{en?'Content administration':'内容管理与发布'}</h1>{error&&<p role="alert">{en?'The operation failed; existing records are preserved.':'操作未完成，已有记录保留。'} {error} {pending.current?<button disabled={busy} onClick={retry}>{en?'Retry the same operation':'重试原操作'}</button>:<button onClick={load}>{en?'Reload':'重新读取'}</button>}</p>}{receipt&&<p role="status">{en?'Server receipt':'服务器回执'}：{receipt.type} · {receipt.id}{receipt.revision!=null&&` · v${receipt.revision}`}</p>}
 {!data&&!error&&<p role="status">{en?'Loading…':'正在读取…'}</p>}
 {data&&<><p>{en?'Assigned roles':'已分配职责'}：{data.roles.join(', ')}</p><h2>{en?'Career knowledge versions':'职业知识版本'}</h2><p>{en?'Review source accuracy, permitted use and limitations before publishing.':'发布前应核对来源准确性、允许用途与局限。'}</p>
 {data.roles.includes('editor')&&<details><summary>{en?'Submit a knowledge package draft':'提交知识包草稿'}</summary><form onSubmit={e=>{e.preventDefault();try{command('knowledge.draft',{pack:JSON.parse(pack)});}catch{setError('INVALID_JSON');}}}><label>{en?'Public knowledge package JSON':'公共知识包 JSON'}<textarea value={pack} onChange={e=>setPack(e.target.value)} maxLength={600000} rows={8}/></label><button disabled={busy||!!pending.current} type="submit">{en?'Validate and save draft':'校验并保存草稿'}</button></form></details>}
 <ul>{data.knowledge.map(k=><li key={k.id}><p>{k.id} · v{k.revision} · {k.status}{data.head?.pack_id===k.id?' · '+(data.head.withdrawn?(en?'withdrawn':'已撤回'):(en?'active':'当前使用')):''}</p>{[['knowledge.review','draft','reviewer','REVIEW_KNOWLEDGE',en?'Confirm review':'确认来源与用途审核'],['knowledge.publish','reviewed','publisher','PUBLISH_KNOWLEDGE',en?'Publish reviewed version':'发布已审核版本'],['knowledge.withdraw','published','publisher','WITHDRAW_KNOWLEDGE',en?'Withdraw this version':'撤回此版本']].filter(([,status,role])=>status===k.status&&data.roles.includes(role)).map(([type,,,confirmation,label])=><button key={type} disabled={busy||!!pending.current} onClick={()=>{if(window.confirm(label+'？'))command(type,{id:k.id,revision:k.revision,confirmation});}}>{label}</button>)}</li>)}</ul>
 {data.learningGaps&&<LearningGaps rows={data.learningGaps} canClose={data.roles.includes('reviewer')} disabled={busy||!!pending.current} en={en}
   onClose={id=>command('knowledge.gap.resolve',{id,confirmation:'CLOSE_LEARNING_GAP'})}/>}
 <h2>{en?'Published courses':'课程发布状态'}</h2><ul>{data.courses.map(c=><li key={c.id}><p>{c.title} · v{c.content_version} · {c.status}</p>{data.roles.includes('publisher')&&<button disabled={busy||!!pending.current} onClick={()=>{const status=c.status==='published'?'retired':'published';if(window.confirm(en?'Change course availability? Existing task versions are preserved.':'更改课程开放状态？已有任务版本保留。'))command('course.status',{id:c.id,revision:c.adminRevision,contentVersion:c.content_version,status,confirmation:'CHANGE_COURSE_STATUS'});}}>{c.status==='published'?(en?'Retire course':'停止新增使用'):(en?'Publish existing content':'发布已有内容')}</button>}</li>)}</ul>
 <details><summary>{en?'Recent audit records':'近期操作审计'}</summary><ul>{data.audit.map(a=><li key={a.id}>{a.action} · {a.object_id} · {new Date(a.created_at).toLocaleString(en?'en-US':'zh-CN')}</li>)}</ul></details>{data.roles.includes('operator')&&<details><summary>{en?'Runtime operations':'运行状态'}</summary><button onClick={async()=>{try{setOperations(await apiRequest('/api/admin/operations'));}catch(e){setError(e.code);}}}>{en?'Read current metrics':'读取当前运行统计'}</button>{operations&&<pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(operations,null,2)}</pre>}</details>}</>}
 </section>;
}

function LearningGaps({rows,canClose,disabled,en,onClose}){
 const tx=(zh,english)=>en?english:zh;
 const open=rows.filter(row=>row.status==='open'),processed=rows.filter(row=>row.status!=='open');
 const label={open:tx('待补充','Needs material'),covered:tx('已由发布资料覆盖','Covered by published resources'),closed:tx('已关闭缺口','Closed')};
 const list=items=><ul>{items.map(row=><li key={row.id} data-learning-gap={row.id}>
  <p>{row.career} / <strong>{row.skill}</strong> · {label[row.status]} · {row.reports} {tx('次检索','reports')}</p>
  {canClose&&row.status==='open'&&<button type="button" disabled={disabled} onClick={()=>{
   if(window.confirm(tx('确认关闭此资料缺口？','Close this learning resource gap?')))onClose(row.id);
  }}>{tx('关闭资料缺口','Close gap')}</button>}
 </li>)}</ul>;
 return <section aria-labelledby="learning-gaps-title"><h2 id="learning-gaps-title">{tx('学习资料缺口','Learning resource gaps')}</h2>
  {open.length?list(open):<p>{tx('暂无待补充的资料缺口。','There are no open learning resource gaps.')}</p>}
  {processed.length>0&&<details><summary>{tx('已处理的资料缺口','Processed learning resource gaps')}</summary>{list(processed)}</details>}
 </section>;
}
