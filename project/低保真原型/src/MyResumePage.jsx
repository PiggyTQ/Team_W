import React from 'react';
import MyResumeDocument from './MyResumeDocument';
import {buildMyResumeDocument,saveMyResumeEdits} from './my-resume-model';
import {changeResumeStudioDraft,resumeStudioDraft} from './report-studio-model';
import {resumePreviewPath} from './route-model';
import {useLanguage} from './i18n/render';

export default function MyResumePage({s,update,link,persist}){
 const siteLanguage=useLanguage();
 const draft=resumeStudioDraft(s);
 const language=draft.templateLanguage||siteLanguage;
 const document=buildMyResumeDocument(s,draft,language);
 const changeLanguage=next=>update(previous=>changeResumeStudioDraft(previous,{templateLanguage:next}));
 const save=(edited,original,editLanguage)=>persist(previous=>{
  const currentDraft=resumeStudioDraft(previous);
  const patch=saveMyResumeEdits(previous,currentDraft,original,edited,editLanguage||language);
  return changeResumeStudioDraft(previous,patch);
 });
 return <div className="output-workspace">
  <MyResumeDocument document={document} onSave={save} templateLanguage={language} onLanguageChange={changeLanguage}
   versionLink={link(resumePreviewPath+'?template=1','简历版本管理','button resume-versions-link')}
   importLink={link('/assessment?tab=资料经历&material=import','导入简历资料','button')}/>
 </div>;
}
