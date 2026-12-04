import {useEffect,useRef,useState} from 'react';
import {accountStageDraftsKey,emptyStageRecords,readStageRecords,stageStorageKey} from './plan-stage-model.js';
import {emptyAccountPlanRecords,mergeLegacyAccountPlan,readLegacyAccountPlan} from './account-plan-records.js';

function persist(storage,key,value){
 try{storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}

export default function usePlanStageRecords(scope,{command,accountRecords,tasks=[]}={}){
 const key=stageStorageKey(scope),initial=useRef();
 if(!initial.current){try{initial.current={records:readStageRecords(localStorage.getItem(key)),status:'saved'};}catch{initial.current={records:emptyStageRecords(),status:'unreadable'};}}
 const draftKey=accountStageDraftsKey(scope),live=!!command;
 const [localRecords,setRecords]=useState(initial.current.records),[storageStatus,setStorageStatus]=useState(initial.current.status);
 const [drafts,setDrafts]=useState(()=>{
  if(!command)return {};
  try{const raw=localStorage.getItem(draftKey);return raw===null?initial.current.records.drafts:readStageRecords(raw).drafts;}catch{return {};}
 });
 const remote=accountRecords??emptyAccountPlanRecords(),records=command?{...remote,drafts}:localRecords;
 const current=useRef(records),blocked=useRef(initial.current.status==='unreadable'),busy=useRef(false);
 current.current=records;
 useEffect(()=>{
  const changed=e=>{
   if(live&&e.key===draftKey){try{setDrafts(readStageRecords(e.newValue).drafts);}catch{/* keep current input */}return;}
   if(e.key!==key)return;
   try{const next=readStageRecords(e.newValue);if(!live)current.current=next;setRecords(next);blocked.current=false;setStorageStatus('saved');}
   catch{blocked.current=true;setStorageStatus('unreadable');}
  };
  window.addEventListener('storage',changed);
  return()=>window.removeEventListener('storage',changed);
 },[live,key,draftKey]);
 function storeDrafts(next){
  current.current={...current.current,drafts:next};setDrafts(next);
  persist(localStorage,draftKey,{...emptyStageRecords(),drafts:next});
 }
 async function send(payload){
  if(busy.current)throw Object.assign(new Error('AI_BUSY'),{code:'AI_BUSY'});
  busy.current=true;
  try{return await command('plan.records',{...payload,baseRecordsRevision:remote.revision});}
  finally{busy.current=false;}
 }
 const store=change=>{
  const previous=current.current,next=typeof change==='function'?change(previous):change;
  if(command){
   if(next.goals===previous.goals&&next.taskMeta===previous.taskMeta){if(next.drafts!==previous.drafts)storeDrafts(next.drafts);return true;}
   return send({confirmation:'SAVE_PLAN_RECORDS',changes:{goals:next.goals,taskMeta:next.taskMeta}}).then(()=>{
    if(next.drafts!==previous.drafts){
     const pending={...current.current.drafts};
     for(const name of Object.keys(next.drafts))if(next.drafts[name]!==previous.drafts[name]&&pending[name]===previous.drafts[name])pending[name]=next.drafts[name];
     storeDrafts(pending);
    }
    return true;
   });
  }
  current.current=next;setRecords(next);
  if(blocked.current){setStorageStatus('unreadable');return false;}
  const saved=persist(localStorage,key,next);setStorageStatus(saved?'saved':'temporary');return saved;
 };
 let migration=live&&storageStatus==='unreadable'?{invalid:true}:null;
 if(command&&(localRecords.goals.length||Object.keys(localRecords.taskMeta).length)){
  try{
   const legacy=readLegacyAccountPlan(localRecords),{counts}=mergeLegacyAccountPlan(remote,legacy,tasks);
   if(counts.goals||counts.tasks||counts.conflicts)migration={...counts,run:async()=>(await send({confirmation:'IMPORT_PLAN_RECORDS',legacy})).refs.imported};
  }catch{migration={invalid:true};}
 }
 return{records,store,storageStatus:command?'saved':storageStatus,migration};
}
