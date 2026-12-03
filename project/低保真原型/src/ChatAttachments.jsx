import React,{useLayoutEffect,useRef} from 'react';
import AssistantSymbol from './AssistantSymbols';
import {useLanguage} from './i18n/render';
import {CHAT_FILE_ACCEPT} from './chat-attachments-contract';
import './chat-attachments.css';

const details=['PDF、TXT、Markdown、CSV、JSON · 最多 3 份 · 每份 10 MB','PDF, TXT, Markdown, CSV, JSON · Up to 3 files · 10 MB each'];
const issues={
  limit:['一次最多添加 3 个文件。','Attach up to 3 files at a time.'],
  size:['文件超过 10 MB。','This file exceeds 10 MB.'],
  empty:['没有可读取的文字。','No readable text found.'],
  type:['格式不受支持。','This file type is unsupported.'],
  read:['无法读取。请使用可复制文字的 PDF 或文本文件。','Could not read this file. Try a searchable PDF or a text file.'],
};

export function ChatFilePicker({attachments,disabled=false}) {
  const ref=useRef(null),en=useLanguage()==='en';
  if(!attachments)return null;
  return <>
    <input ref={ref} className="chat-file-input" type="file" hidden multiple accept={CHAT_FILE_ACCEPT}
      onChange={event=>{void attachments.add(event.currentTarget.files);event.currentTarget.value='';}}/>
    <button type="button" className="chat-file-picker" disabled={disabled||attachments.pending}
      title={details[en?1:0]} onClick={()=>ref.current.click()}><AssistantSymbol name="attachment" size={20}/>{en?'Upload files':'上传文件'}</button>
  </>;
}

export function ChatFileDraft({attachments,disabled=false,demo=false}) {
  const en=useLanguage()==='en';
  if(!attachments||!attachments.files.length&&!attachments.pending&&!attachments.issues.length)return null;
  return <div className="chat-file-draft" data-i18n="off">
    {attachments.files.length>0&&<>
      <ul aria-label={en?'Files ready to send':'待发送的文件'}>{attachments.files.map(file=><li key={file.id}>
        <AssistantSymbol name="file" size={18}/><span title={file.name} translate="no">{file.name}</span>
        {file.truncated&&<small>{en?'First 4,000 characters':'前 4,000 字符'}</small>}
        <button type="button" disabled={disabled||attachments.pending} aria-label={(en?'Remove ':'移除 ')+file.name}
          onClick={()=>attachments.removeSent([file])}><AssistantSymbol name="close" size={16}/></button>
      </li>)}</ul>
      <small>{demo?(en?'Files stay in this browser during the demo.':'演示中的文件只在当前浏览器读取。'):
        (en?'Sending shares the extracted text with DeepSeek for this reply.':'发送时会把提取的文字交给 DeepSeek，用于本轮回答。')}</small>
    </>}
    {attachments.pending&&<div role="status">{en?'Reading files…':'正在读取文件…'}</div>}
    {attachments.issues.length>0&&<ul className="chat-file-errors" role="alert">{attachments.issues.map(({name,code},index)=>
      <li key={index}>{name&&<bdi translate="no">{name}</bdi>}{(issues[code]||issues.read)[en?1:0]}</li>)}</ul>}
  </div>;
}

export function ChatFileNames({names}) {
  const en=useLanguage()==='en';
  if(!Array.isArray(names)||!names.length)return null;
  return <ul className="chat-file-names" aria-label={en?'Attached files':'随消息发送的文件'} data-i18n="off">
    {names.map((name,index)=><li key={index}><AssistantSymbol name="file" size={14}/><span translate="no">{name}</span></li>)}
  </ul>;
}

export function ChatFileDropOverlay({workspaceRef}) {
  const ref=useRef(null),en=useLanguage()==='en';
  useLayoutEffect(()=>{
    const node=ref.current;
    const region=workspaceRef?.current??node.closest('dialog');
    if(!region)return;
    const header=workspaceRef?document.querySelector('.app-header'):null;
    const sidebar=workspaceRef?document.getElementById('workspace-sidebar'):null;
    const place=()=>{
      const bounds=region.getBoundingClientRect();
      const {clientWidth,clientHeight}=document.documentElement;
      const top=Math.max(0,bounds.top,header?.getBoundingClientRect().bottom??0);
      const left=Math.max(0,bounds.left,sidebar?.getBoundingClientRect().right??0);
      const right=Math.max(0,clientWidth-bounds.right);
      const bottom=Math.max(0,clientHeight-bounds.bottom);
      node.style.inset=`${top}px ${right}px ${bottom}px ${left}px`;
    };
    place();
    node.showPopover?.();
    const observer=new ResizeObserver(place);
    for(const element of [region,header,sidebar])if(element)observer.observe(element);
    window.addEventListener('resize',place);
    window.addEventListener('scroll',place,true);
    return()=>{
      window.removeEventListener('resize',place);
      window.removeEventListener('scroll',place,true);
      observer.disconnect();
      node.hidePopover?.();
    };
  },[workspaceRef]);
  return <div ref={ref} popover="manual" className="chat-file-drop">
    <div className="chat-file-drop-frame"/>
    <div className="chat-file-drop-label" role="status">
      <span className="chat-file-drop-icon"><AssistantSymbol name="attachment" size={30}/></span>
      <strong>{en?'Drop files to attach':'松手即可添加文件'}</strong>
      <small>{details[en?1:0]}</small>
    </div>
  </div>;
}
