import React,{useEffect,useRef,useState} from 'react';
import {uid} from './model';
import {resumeUnavailable} from './completion-model';
import {createResumeVersion,resumeReadiness,savedResumeTitle} from './output-workspace-model';
import {resumeStudioDraft,reviseResumeStudio} from './report-studio-model';
import {myResumePath,resumeEditorPath} from './route-model';
import {useLanguage} from './i18n/render';
import {buildMyResumeDocument} from './my-resume-model';
import {MyResumePaper} from './MyResumeDocument';
import ResumeSections,{ResumeContactLine} from './ResumeSections';
import ControlIcon from './ControlIcon';
import './resume-workbench.css';

export default function ResumePreviewPage({s,update,link,open,go,tell,initialClaim,templateMode}){
 const draft=resumeStudioDraft(s);
 const siteLanguage=useLanguage();
 const templateLanguage=draft.templateLanguage||siteLanguage;
 const templateSnapshot=templateMode?buildMyResumeDocument(s,draft,templateLanguage):null;
 const {facts,education,profile,job,expressions}=resumeReadiness(s,draft);
 const name=draft.name.trim()||profile?.name||'';
 const [error,setError]=useState(''),[saved,setSaved]=useState(false);
 const heading=useRef(null),paper=useRef(null);
 useEffect(()=>{
  const row=Array.from(paper.current?.querySelectorAll('[data-claim-id]')||[])
   .find(element=>element.dataset.claimId===initialClaim);
  if(row){row.scrollIntoView({block:'center'});row.querySelector('a')?.focus({preventScroll:true});}
  else heading.current?.focus({preventScroll:true});
 },[initialClaim]);

 const save=()=>{
  if(saved)return;
  try{
   const version=createResumeVersion(s,draft,{id:uid('resume'),date:new Date().toISOString().slice(0,10),templateSnapshot,templateLanguage});
   update(previous=>({...previous,resumes:[...previous.resumes,version]}));
   setSaved(true);
   setError('');
   tell('简历版本已保存，可预览打印；没有自动投递。');
  }catch(failure){setError(failure.message);}
 };
 const sourcePath=id=>resumeEditorPath+'&resumeSection=projects&resumeClaim='+encodeURIComponent(id);
 const previewFact=(claim)=><section className="output-resume-experience" data-claim-id={claim.id} key={claim.id}>
  <header>
   <h4 translate="no">{claim.title}</h4>
   {link(sourcePath(claim.id),<>依据 [{facts.indexOf(claim)+1}]<span className="sr-only" translate="no"> · {claim.title}</span></>,'resume-citation')}
  </header>
  <p translate="no">{claim.text}</p>
  {claim.contribution&&<p>本人贡献：<span translate="no">{claim.contribution}</span></p>}
 </section>;
 const confirmedExpressions=expressions.filter(row=>row.confirmed);
 const revise=version=>{
  update(previous=>reviseResumeStudio(previous,version));
  go(version.templateSnapshot?myResumePath:resumeEditorPath);
 };
 return <div className="output-workspace">
  <section className="output-resume resume-three-sections resume-preview-page" aria-labelledby="resume-preview-title">
   <header className="resume-preview-page-heading">
    <h1 id="resume-preview-title" ref={heading} tabIndex={-1}>{templateMode?'简历版本管理':'成稿预览'}</h1>
    <div className="resume-preview-page-actions">
     {link(templateMode?myResumePath:resumeEditorPath,'返回简历编辑','button')}
     <button type="button" className="primary" disabled={saved} onClick={save}>{saved?'简历版本已保存':'保存简历版本'}</button>
    </div>
   </header>
   {error&&<p className="notice" role="alert">{error}</p>}
   {templateMode?<MyResumePaper document={templateSnapshot} language={templateLanguage}/>:<article className="resume-preview-paper output-resume-paper" ref={paper} aria-label="简历即时结构预览">
    <header>
     <h3>{name?<span translate="no">{name}</span>:'姓名待填写'}</h3>
     <p>求职目标：{job?<span translate="no">{job.title}</span>:draft.target?'原岗位已不可用':'通用简历'}</p>
     <ResumeContactLine profile={profile}/>
    </header>
    <ResumeSections facts={facts} education={education} placements={draft.placements} renderFact={previewFact}/>
    {confirmedExpressions.length>0&&<section className="output-confirmed-wording">
     <h4>岗位相关表达 · 本人确认</h4>
     {confirmedExpressions.map(row=><div key={row.key}>
      <p translate="no">{row.wording}</p>{link(sourcePath(row.claimIds[0]),'查看关联依据')}
     </div>)}
    </section>}
    {!facts.length&&!education.length&&<div className="output-paper-empty">
     <h4>暂无选入内容</h4>
     <p>从已确认的学历背景或项目经历中选择要写进简历的内容。</p>
     <div className="resume-paper-links">
      {link(resumeEditorPath+'&resumeSection=education','选择学历背景','button')}
      {link(resumeEditorPath+'&resumeSection=projects','选择项目经历','button')}
     </div>
    </div>}
   </article>}
   <details className="workspace-section resume-history">
    <summary>已保存的简历版本</summary>
    <div className="resume-history-content">
     <p>{link('/assessment?tab=当前简历','按目标查看和选择当前简历 →')}</p>
     {s.resumes.length ? s.resumes.map(version=><article className="report-directory-row" key={version.id}>
      <ControlIcon name="file"/>
      <div className="resume-history-record">
       <h3>{savedResumeTitle(version)} · v{version.version}</h3>
       <p>{version.target ? version.jobSnapshot?.title||s.jobs.find(j=>j.id===version.target)?.title||'原岗位已不可用' : '通用简历'} · 本人资料 v{version.profileVersion}</p>
      </div>
      <div className="resume-history-actions">
       {resumeUnavailable(s,version) ? <span className="status-chip">依据已撤回，请重建</span> :
        <button type="button" onClick={()=>open('resumeExport',{resumeId:version.id})}>查看 / 打印为 PDF（模拟输出）</button>}
       <button type="button" onClick={()=>revise(version)}>基于此版本修订</button>
      </div>
     </article>) : <p className="muted">尚未保存简历版本。</p>}
    </div>
   </details>
  </section>
 </div>;
}
