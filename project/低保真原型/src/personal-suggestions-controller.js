import {planBudgetHours,planDateAt,planTimeZone} from './plan-budget.js';

// No polling, provider calls or persistent private browser cache.
const supplementalStoragePrefix = 'career-prototype-supplemental-dismissals-v1:';
const isSupplementalId = id => typeof id === 'string' && /^[a-z][a-z-]{0,79}$/.test(id);

function browserStorage(){
  try{return globalThis.window?.localStorage;}catch{return undefined;}
}

export function personalSignalKey(s){
  const today=planDateAt(Date.now(),planTimeZone(s));
  return JSON.stringify([s.goal,s.budget,planBudgetHours(s,today),s.stage,(s.claims||[]).map(c=>[c.id,c.version,c.status,c.taskId,c.status==='已确认'?[c.text,c.contribution,c.skill,c.withdrawnThrough]:null]),
    (s.education||[]).map(e=>[e.id,e.version,e.status]),(s.tasks||[]).map(t=>[t.id,t.version,t.status,t.completed,t.hours,t.dependsOn,t.attempts?.map(a=>[a.id,a.version,a.result]),t.claimStatus]),(s.reviews||[]).map(r=>[r.id,r.version,r.taskId])]);
}
export function createSuggestionsController({request,onChange,storage=browserStorage()}){
  let owner=null,key=null,loaded=null,loadedData=null,generation=0,controller=null,value={status:'idle',data:null,error:null,supplementalDismissed:[]},pending=null;
  const localDismissals=new Map();
  const supplementalScope=data=>owner&&typeof data?.adviceKey==='string'&&data.adviceKey
    ? supplementalStoragePrefix+JSON.stringify([owner,data.adviceKey])
    : null;
  function readSupplementalDismissals(scope){
    if(!scope)return [];
    const remembered=localDismissals.get(scope)||[];
    try{
      const stored=JSON.parse(storage?.getItem(scope)??'[]');
      if(Array.isArray(stored))return [...new Set([...stored.filter(isSupplementalId),...remembered])];
    }catch{/* Storage can be unavailable. */}
    return remembered;
  }
  const emit=patch=>{
    value={...value,...patch,owner};
    value.supplementalDismissed=readSupplementalDismissals(supplementalScope(value.data));
    onChange(value);
  };
  function reset(next){controller?.abort();controller=null;generation++;owner=next;key=loaded=null;loadedData=null;pending=null;emit({status:'idle',data:null,error:null});}
  async function update(nextOwner,nextKey,ready,{force=false}={}){
    if(nextOwner!==owner)reset(nextOwner);
    key=nextKey;
    if(!owner)return;
    if(!ready){controller?.abort();controller=null;generation++;pending=null;emit({status:'waiting',data:null,error:null});return;}
    if(!force&&loaded===key){emit({status:'ready',data:loadedData,error:null});return;}
    if(!force&&pending===key)return;
    controller?.abort();controller=new AbortController();const current=++generation,actor=owner,basis=key;pending=basis;
    emit({status:'loading',data:force&&loaded===basis?value.data:null,error:null});
    try{
      const data=await request('/api/agent/suggestions',{signal:controller.signal});
      if(current!==generation||actor!==owner)return;
      if(data.providerCalled!==false||data.automaticModelCalls!==false||!Array.isArray(data.suggestions))throw Object.assign(new Error('INVALID_RESPONSE'),{code:'SERVICE_UNAVAILABLE'});
      loaded=basis;loadedData=data;emit({status:'ready',data,error:null});
    }catch(error){if(current===generation)emit({status:'error',data:null,error:error.code||'NETWORK_ERROR'});}
    finally{if(current===generation)pending=null;}
  }
  async function feedback(id,status){
    if(value.status!=='ready'||!value.data)return;
    const actor=owner,current=generation,basis=key,adviceKey=value.data.adviceKey;
    emit({status:'feedback',error:null});
    try{
      await request('/api/agent/suggestions/feedback',{data:{adviceKey,suggestionId:id,status}});
      if(current!==generation||actor!==owner)return;
      loadedData={...value.data,suggestions:value.data.suggestions.map(row=>row.id===id?{...row,status}:row)};emit({status:'ready',data:loadedData});
    }catch(error){if(current===generation){emit({status:'error',data:null,error:error.code||'NETWORK_ERROR'});if(error.code==='AI_CONTEXT_CHANGED')await update(actor,basis,true,{force:true});}}
  }
  function dismissSupplemental(id){
    const scope=supplementalScope(value.data);
    if(!scope||value.status!=='ready'||!isSupplementalId(id)||value.data.suggestions.some(row=>row.id===id))return;
    const ids=[...new Set([...readSupplementalDismissals(scope),id])];
    localDismissals.set(scope,ids);
    try{storage?.setItem(scope,JSON.stringify(ids));}catch{/* Keep the dismissal for this controller. */}
    emit({});
  }
  return {update,feedback,dismissSupplemental,current:()=>value,destroy:()=>reset(null)};
}
