import React,{useRef,useState} from 'react';
import MyResumeDocument,{MyResumeForm} from './MyResumeDocument';
import {buildMyResumeDocument,hasMyResumeContent,saveMyResumeEdits} from './my-resume-model';
import {changeResumeStudioDraft,resumeStudioDraft} from './report-studio-model';
import {myResumePath,resumePreviewPath} from './route-model';
import {useLanguage} from './i18n/render';
import english from './i18n/my-resume-en.json';

const resumeImportPath='/assessment?tab=资料经历&material=import';

function useResumeTemplate(s,persist){
 const siteLanguage=useLanguage();
 const draft=resumeStudioDraft(s);
 const templateLanguage=draft.templateLanguage||siteLanguage;
 const document=buildMyResumeDocument(s,draft,templateLanguage);
 const onSave=(edited,original,editLanguage)=>persist(previous=>{
  const currentDraft=resumeStudioDraft(previous);
  const patch=saveMyResumeEdits(previous,currentDraft,original,edited,editLanguage||templateLanguage);
  return changeResumeStudioDraft(previous,patch);
 });
 return {document,onSave,templateLanguage};
}

function ResumePdfDownload({resume,language,download}){
 const siteLanguage=useLanguage();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const running=useRef(false);
 const label=text=>siteLanguage==='en'?english[text]:text;
 const hasContent=hasMyResumeContent(resume);
 const errorMessage=error==='empty'&&!hasContent?'请先填写简历内容再下载。':
  error==='failed'?'简历 PDF 生成失败，请重试。':'';

 async function downloadPdf(){
  if(running.current)return;
  if(!hasContent){
   setError('empty');
   return;
  }
  running.current=true;
  setBusy(true);
  setError('');
  try{
   const {createResumePdf}=await import('./resume-pdf-export.js');
   const pdf=await createResumePdf(resume,language);
   const basename=language==='en'?english['我的简历']:'我的简历';
   download(basename+'.pdf',pdf,'application/pdf');
  }catch{
   setError('failed');
  }finally{
   running.current=false;
   setBusy(false);
  }
 }

 return <div className="resume-download-panel">
  <button className="primary resume-pdf-download" type="button" disabled={busy} onClick={downloadPdf} translate="no">
   {label(busy?'正在生成 PDF…':'下载我的简历')}
  </button>
  {errorMessage&&<p className="resume-download-error" role="alert" translate="no">{label(errorMessage)}</p>}
 </div>;
}

export function ResumeDraftForm({s,link,persist,download,initialSection,children}){
 const template=useResumeTemplate(s,persist);
 return <div className="my-resume-page resume-tab-form">
  <div className="resume-tab-form-actions">
   {link(myResumePath,'查看简历','my-resume-link')}
   {link(resumeImportPath,'导入简历资料','button resume-template-import')}
  </div>
  <MyResumeForm {...template} initialSection={initialSection}
   renderAfterForm={(resume,language)=><ResumePdfDownload resume={resume} language={language} download={download}/>}/>
  {children}
 </div>;
}

export default function MyResumePage({s,update,link,persist}){
 const template=useResumeTemplate(s,persist);
 const changeLanguage=next=>update(previous=>changeResumeStudioDraft(previous,{templateLanguage:next}));
 return <div className="output-workspace">
  <MyResumeDocument {...template} onLanguageChange={changeLanguage}
   versionLink={link(resumePreviewPath+'?template=1','简历版本管理','button resume-versions-link')}
   importLink={link(resumeImportPath,'导入简历资料','button')}/>
 </div>;
}
