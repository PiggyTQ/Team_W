import {useEffect,useRef,useState} from 'react';
import {CHAT_FILE_COUNT,cleanChatFilename} from './chat-attachments-contract';
import {importChatFile} from './chat-file-import';

const empty={key:null,files:[],issues:[],pending:false};

export function useChatAttachments({owner,conversationId,surface,blocked}) {
  const key=owner&&conversationId?JSON.stringify([owner,conversationId]):null;
  const [draft,setDraft]=useState(empty),[dragging,setDragging]=useState(false);
  const active=useRef(null),latest=useRef(null);
  const visible=draft.key===key?draft:empty;
  latest.current={key,visible,surface,blocked};

  useEffect(()=>{
    setDraft(previous=>previous.key===key?previous:empty);
    return()=>{active.current?.abort();active.current=null;};
  },[key]);

  async function add(input) {
    const current=latest.current;
    if(!current.key||current.blocked||active.current)return;
    const incoming=Array.from(input||[]);
    if(!incoming.length)return;
    const room=CHAT_FILE_COUNT-current.visible.files.length;
    const issues=incoming.length>room?[{code:'limit'}]:[];
    const files=[...current.visible.files];
    const controller=new AbortController();
    active.current=controller;
    setDraft({key:current.key,files:[...files],issues:[...issues],pending:true});
    try {
      for(const file of incoming.slice(0,room)){
        try{files.push(await importChatFile(file,controller.signal));}
        catch(error){
          if(controller.signal.aborted)return;
          issues.push({name:cleanChatFilename(file.name),code:error.code||'read'});
        }
      }
      if(!controller.signal.aborted&&latest.current.key===current.key)setDraft({key:current.key,files,issues,pending:false});
    }finally{
      if(active.current===controller)active.current=null;
    }
  }

  useEffect(()=>{
    if(!surface||!key)return;
    let depth=0;
    const accepted=event=>{
      if(!Array.from(event.dataTransfer?.types||[]).includes('Files'))return false;
      const dialogs=[...document.querySelectorAll('dialog:modal')];
      if (surface !== 'sidebar') return dialogs.length === 0;
      const panel = event.target?.closest?.('#chee-quick-panel');
      return Boolean(panel && (dialogs.length === 0 || (dialogs.length === 1 && dialogs[0] === panel)));
    };
    const reset=()=>{depth=0;setDragging(false);};
    const enter=event=>{
      if(!accepted(event))return;
      event.preventDefault();
      depth++;
      if(!latest.current.blocked&&!active.current)setDragging(true);
    };
    const over=event=>{
      if(!accepted(event))return;
      event.preventDefault();
      const canDrop=!latest.current.blocked&&!active.current;
      event.dataTransfer.dropEffect=canDrop?'copy':'none';
      if(canDrop)setDragging(true);
    };
    const leave=event=>{
      if(!depth&&!accepted(event))return;
      depth=Math.max(0,depth-1);
      if(!depth||event.target===document.documentElement&&!event.relatedTarget)reset();
    };
    const drop=event=>{
      if(!accepted(event)){reset();return;}
      event.preventDefault();
      reset();
      void add(event.dataTransfer.files);
    };
    const cancel=event=>{
      if(event.key!=='Escape'||!depth)return;
      event.preventDefault();
      reset();
    };
    const handlers={dragenter:enter,dragover:over,dragleave:leave,drop,dragend:reset,blur:reset,keydown:cancel};
    for(const [type,handler] of Object.entries(handlers))window.addEventListener(type,handler,true);
    return()=>{
      for(const [type,handler] of Object.entries(handlers))window.removeEventListener(type,handler,true);
      reset();
    };
  },[surface,key]);

  const removeSent=sent=>setDraft(previous=>previous.key!==key?previous:{...previous,files:previous.files.filter(row=>!sent.some(file=>file.id===row.id)),issues:[]});
  return {...visible,dragging:!!surface&&dragging,add,removeSent};
}
