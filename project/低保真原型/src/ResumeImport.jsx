import React,{useEffect,useRef,useState} from 'react';
import {validateResumeFile} from './resume-import-model.js';
import {extractResumePdf} from './pdf-resume.js';
import {prepareResumeReview} from './material-review-model.js';
import ResumeMaterialReview from './ResumeMaterialReview';

export default function ResumeImport({s,update,onCommit}){
  const draft=s.resumeImportDraft||{};
  const [file,setFile]=useState(null), [busy,setBusy]=useState(false);
  const [status,setStatus]=useState(''), [error,setError]=useState('');
  const abort=useRef(null), sequence=useRef(0);
  useEffect(()=>()=>{sequence.current++;abort.current?.abort();},[]);
  const patch=value=>update(state=>({...state,resumeImportDraft:{...state.resumeImportDraft,...value}}));
  const structure=text=>({review:prepareResumeReview(text),segmentedText:text,segments:null});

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
      patch({...result,...structure(result.text),target:draft.target||'',existingId:null});
      setStatus('');
    }catch(failure){
      if(token!==sequence.current)return;
      setError(failure.name==='AbortError'?'提取已停止，可能超时。可重试或粘贴文字。':failure.message);
      setStatus('');
    }finally{
      clearTimeout(timeout);
      if(token===sequence.current)setBusy(false);
    }
  }

  function organize(){
    setError('');
    if(!draft.text?.trim())return;
    try{patch(structure(draft.text));setStatus('');}
    catch(failure){setError(failure.message);}
  }

  async function commit(payload){
    await onCommit(payload);
    setFile(null);
    setStatus('');
  }

  return <ResumeMaterialReview draft={draft} s={s} patch={patch} commit={commit} file={file} busy={busy} status={status}
    error={error} setError={setError} clearStatus={()=>setStatus('')} setFile={setFile} extract={extract} cancel={cancel} organize={organize}/>;
}
