import React,{useEffect,useRef,useState} from 'react';
import {validateResumeFile} from './resume-import-model.js';
import {extractResumePdf} from './pdf-resume.js';
import {prepareResumeReview,RESUME_REVIEW_VERSION} from './material-review-model.js';
import {apiRequest,SERVER_AUTH} from './auth-client';
import {authMessage} from './auth-contract';
import ResumeMaterialReview from './ResumeMaterialReview';

export async function structureResumeDraft(text,signal){
  let review;
  if(SERVER_AUTH){
    try{
      ({review}=await apiRequest('/api/materials/resume-review',{data:{text},signal}));
    }catch(error){
      throw new Error(authMessage(error.code==='NOT_FOUND'?'MATERIAL_SERVICE_OUTDATED':error.code));
    }
    if(review?.version!==RESUME_REVIEW_VERSION)throw new Error(authMessage('MATERIAL_SERVICE_OUTDATED'));
    if (!review.supplements) {
      const local = prepareResumeReview(text);
      const contact = {...review.contact};
      for (const [key,value] of Object.entries(local.contact)) {
        if (!Object.hasOwn(contact,key)) continue;
        if (!contact[key] || (key==='phone' && /@|https?:\/\//i.test(contact.phone))) contact[key] = value;
      }
      review = {...review,contact,supplements:local.supplements};
    }
  }else review=prepareResumeReview(text);
  return {review,segmentedText:text,segments:null};
}

export default function ResumeImport({s,update,onCommit}){
  const draft=s.resumeImportDraft||{};
  const [file,setFile]=useState(null), [busy,setBusy]=useState(false);
  const [status,setStatus]=useState(''), [error,setError]=useState('');
  const abort=useRef(null), sequence=useRef(0);
  useEffect(()=>()=>{sequence.current++;abort.current?.abort();},[]);
  const patch=value=>update(state=>({...state,resumeImportDraft:{...state.resumeImportDraft,...value}}));

  const cancel=()=>{
    sequence.current++;
    abort.current?.abort();
    setBusy(false);
    setStatus('提取已取消，可重新选择文件或继续整理已保留的文字。');
  };

  async function extract(){
    setError('');
    try{validateResumeFile(file);}catch(failure){setError(failure.message);return;}
    const token=++sequence.current, controller=new AbortController();
    abort.current?.abort();
    abort.current=controller;
    setBusy(true);
    setStatus('正在读取 PDF…');
    const timeout=setTimeout(()=>controller.abort(),45000);
    try{
      const result=await extractResumePdf(file,controller.signal,message=>{if(token===sequence.current)setStatus(message);});
      if(token!==sequence.current)return;
      patch({...result,review:null,segments:null,segmentedText:null,target:draft.target||'',existingId:null});
      const structured=await structureResumeDraft(result.text,controller.signal);
      if(token!==sequence.current)return;
      patch(structured);
      setStatus('');
    }catch(failure){
      if(token!==sequence.current)return;
      setError(controller.signal.aborted||failure.name==='AbortError'?'提取已停止，可能超时。可重试或粘贴文字。':failure.message);
      setStatus('');
    }finally{
      clearTimeout(timeout);
      if(token===sequence.current)setBusy(false);
    }
  }

  async function organize(){
    setError('');
    if(busy||!draft.text?.trim())return;
    const token=++sequence.current, controller=new AbortController();
    abort.current=controller;
    setBusy(true);
    try{
      const structured=await structureResumeDraft(draft.text,controller.signal);
      if(token===sequence.current)patch(structured);
    }catch(failure){if(token===sequence.current)setError(failure.message);}
    finally{if(token===sequence.current){setBusy(false);setStatus('');}}
  }

  async function commit(payload){
    await onCommit(payload);
    setFile(null);
    setStatus('');
  }

  return <ResumeMaterialReview draft={draft} s={s} patch={patch} commit={commit} file={file} busy={busy} status={status}
    error={error} setError={setError} clearStatus={()=>setStatus('')} setFile={setFile} extract={extract} cancel={cancel} organize={organize}/>;
}
