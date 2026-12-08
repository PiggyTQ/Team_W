import React,{useCallback,useEffect,useId,useRef,useState} from 'react';
import {JDTailor} from './CompletionPanels';
import {toggleResumeRelation} from './report-studio-model';
import {resumeReadiness} from './output-workspace-model';
import {resumeFactSection} from './resume-content-model';
import {useLanguage} from './i18n/render';
import ResumeSections,{ResumeContactLine} from './ResumeSections';
import ResumeEvidenceStudio from './ResumeEvidenceStudio';
import {ResumeEducationFields,ResumePersonalFields,ResumeProjectFields} from './ResumeEditorFields';
import DisclosureContent from './DisclosureContent';
import useLazyDisclosure from './useLazyDisclosure';
import './resume-workbench.css';

function ResumeEditorSection({section,title,action,children}){
 const headingId=useId();
 return <section className="resume-editor-section" data-resume-section={section} tabIndex={-1} aria-labelledby={headingId}>
  <header className="resume-editor-heading">
   <h2 id={headingId} translate="no">{title}</h2>
   {action}
  </header>
  {children}
 </section>;
}

function ResumeReadinessList({checks,preview}){
 return <section className="output-resume-check" aria-label="保存前检查">
  <ul>{checks.map(check=><li key={check.id}>
   <div><h4>{check.title}</h4><p>{check.text}</p></div>
   <span className="status-chip">{check.ready?'已记录':check.required?'待处理':'可选补充'}</span>
  </li>)}</ul>
  <button type="button" className="primary" onClick={preview}>核对所选内容并保存 →</button>
 </section>;
}

export default function ResumeWorkbench({s,draft,change,link,preview,initialSection}){
 const data=resumeReadiness(s,draft);
 const {facts,education,profile,job,requirements,relations,expressions}=data;
 const en=useLanguage()==='en';
 const [projectTool,setProjectTool]=useState('list');
 const [inspected,setInspected]=useState('');
 const [checkOpen,setCheckOpen]=useState(false);
 const editor=useRef(null),paper=useRef(null),sourcePanel=useRef(null),returnTrigger=useRef(null);
 const id=useId();
 const graph=useLazyDisclosure();
 const fact=facts.find(item=>item.id===inspected)||facts[0];
 const index=facts.findIndex(item=>item.id===fact?.id);
 const name=draft.name.trim()||profile?.name||'';
 const focusSection=useCallback((section,block='start')=>{
  const card=Array.from(editor.current?.children||[]).find(element=>element.dataset.resumeSection===section);
  card?.scrollIntoView({block});
  card?.focus({preventScroll:true});
 },[]);
 useEffect(()=>{
  if(!initialSection)return;
  const frame=requestAnimationFrame(()=>focusSection(initialSection));
  return()=>cancelAnimationFrame(frame);
 },[initialSection,focusSection]);

 const showPreview=()=>{
  paper.current?.scrollIntoView({block:'start'});
  paper.current?.focus({preventScroll:true});
 };
 const showTailor=event=>{
  returnTrigger.current=event.currentTarget;
  setProjectTool('tailor');
  requestAnimationFrame(()=>focusSection('projects','nearest'));
 };
 const inspect=(claimId,event)=>{
  returnTrigger.current=event?.currentTarget||document.activeElement;
  setInspected(claimId);setProjectTool('source');
  requestAnimationFrame(()=>{
   sourcePanel.current?.scrollIntoView({block:'nearest'});
   sourcePanel.current?.focus({preventScroll:true});
  });
 };
 const showProjectList=()=>{
  setProjectTool('list');
  requestAnimationFrame(()=>{
   const trigger=returnTrigger.current;
   if(trigger?.getClientRects().length&&editor.current?.contains(trigger)){
    trigger.scrollIntoView({block:'nearest'});
    trigger.focus({preventScroll:true});
   }else focusSection('projects','nearest');
  });
 };
 const returnToPreview=()=>{
  const trigger=returnTrigger.current;
  const matching=paper.current?.contains(trigger)&&trigger.closest('[data-claim-id]')?.dataset.claimId===fact?.id;
  const row=[...(paper.current?.querySelectorAll('[data-claim-id]')||[])].find(node=>node.dataset.claimId===fact?.id);
  const target=matching?trigger:row?.querySelector('button');
  if(!target){showPreview();return;}
  target.scrollIntoView({block:'center'});target.focus({preventScroll:true});
 };
 const reorder=(claimId,offset)=>{
  const current=facts.find(item=>item.id===claimId);
  if(!current)return;
  const group=resumeFactSection(current,draft.placements);
  const peers=facts.filter(item=>resumeFactSection(item,draft.placements)===group);
  const next=peers[peers.findIndex(item=>item.id===claimId)+offset];
  if(!next)return;
  const ids=[...draft.claimIds],from=ids.indexOf(claimId),to=ids.indexOf(next.id);
  [ids[from],ids[to]]=[ids[to],ids[from]];change({claimIds:ids});
 };
 const previewFact=claim=>{
  const number=facts.findIndex(item=>item.id===claim.id)+1;
  return <section className="output-resume-experience" data-claim-id={claim.id} key={claim.id}>
   <header>
    <h4><button className="resume-experience-title" type="button"
     aria-label={en?'View source for '+claim.title:'查看这段经历的依据：'+claim.title}
     onClick={event=>inspect(claim.id,event)} translate="no">{claim.title}</button></h4>
    <button className="resume-citation" type="button"
     aria-label={en?'View source '+number+': '+claim.title:'查看依据 '+number+'：'+claim.title}
     onClick={event=>inspect(claim.id,event)}>{en?'Source':'依据'} [{number}]</button>
   </header>
   <p translate="no">{claim.text}</p>
   {claim.contribution&&<p>本人贡献：<span translate="no">{claim.contribution}</span></p>}
  </section>;
 };
 return <section className="output-resume resume-three-sections" aria-label="岗位简历编辑工作台">
  <header className="resume-document-toolbar output-resume-toolbar">
   <div className="output-resume-actions">
    <button type="button" className="output-text-button" onClick={showPreview}>查看成稿 ↓</button>
    <button type="button" data-disclosure-trigger="" aria-expanded={checkOpen} aria-controls={id+'-check'}
     onClick={()=>setCheckOpen(open=>!open)}>保存前检查</button>
    <button type="button" className="primary" onClick={preview}>核对原文与措辞差异</button>
   </div>
  </header>
  <DisclosureContent className="resume-readiness-panel" id={id+'-check'} open={checkOpen}>
   <ResumeReadinessList checks={data.checks} preview={preview}/>
  </DisclosureContent>
  {relations.issue&&<div className="notice resume-invalid-relation">
   <p>{relations.issue}</p>
   <button type="button" onClick={()=>change({tailoring:{jobText:job?.text,rows:{}}})}>清空失效关联并重新编排</button>
  </div>}
  <div className="output-resume-layout">
   <div className="output-resume-editor" ref={editor}>
    <ResumeEditorSection section="profile" title={en?'Personal information':'个人信息'}>
     <ResumePersonalFields s={s} draft={draft} change={change} link={link} job={job}/>
    </ResumeEditorSection>
    <ResumeEditorSection section="education" title={en?'Education':'学历背景'}>
     <ResumeEducationFields s={s} draft={draft} change={change} link={link}/>
    </ResumeEditorSection>
    <ResumeEditorSection section="projects" title={en?'Project experience':'项目经历'}
     action={<button type="button" hidden={projectTool!=='list'} onClick={showTailor}>岗位表达</button>}>
     <div hidden={projectTool!=='list'}>
      <ResumeProjectFields s={s} draft={draft} change={change} link={link} onInspect={inspect} onReorder={reorder}/>
     </div>
     {projectTool==='tailor'&&<section className="output-tailoring" aria-label="岗位要求与材料关联">
      <div className="resume-project-tool-heading"><h3>岗位要求与材料关联</h3><button type="button" onClick={showProjectList}>返回项目经历</button></div>
      <p>{requirements.length?<>岗位原文 {requirements.length} 条 · 已有 {data.linked} 条本人关联</>:'通用简历不要求岗位关联。'}</p>
      {job?<JDTailor job={job} facts={facts} value={draft.tailoring} change={value=>change({tailoring:value})}/>:
       <div className="output-editor-empty"><button type="button" onClick={()=>{setProjectTool('list');focusSection('profile');}}>选择目标岗位</button>{link('/careers?tab=我的机会','整理岗位原文 →')}</div>}
     </section>}
     {projectTool==='source'&&<section className="resume-annotation output-resume-source" aria-label="简历依据批注" ref={sourcePanel} tabIndex={-1}>
      <header><h3>这段经历的依据</h3>{fact&&<span>{index+1} / {facts.length}</span>}</header>
      <div className="output-source-nav">
       <button type="button" onClick={showProjectList}>返回项目经历</button>
       <button type="button" onClick={returnToPreview}>返回成稿中的这段经历 →</button>
      </div>
      {fact&&<>
       {facts.length>1&&<nav className="output-source-nav" aria-label="依据翻阅">
        <button type="button" aria-label="上一项依据" disabled={index<=0} onClick={()=>setInspected(facts[index-1].id)}>上一项</button>
        <button type="button" aria-label="下一项依据" disabled={index>=facts.length-1} onClick={()=>setInspected(facts[index+1].id)}>下一项</button>
       </nav>}
       <h4 translate="no">{fact.title}</h4>
       <dl>
        <dt>经历原文</dt><dd translate="no">{fact.text}</dd>
        <dt>本人贡献</dt><dd>{fact.contribution?<span translate="no">{fact.contribution}</span>:'未说明'}</dd>
        <dt>保留的边界</dt><dd>{fact.aid||'辅助方式未提供'}；本人确认，未独立实核。</dd>
       </dl>
       {job&&<section><h4>对应哪些岗位原文</h4>{requirements.map((requirement,i)=><label className="check" key={i}>
        <input type="checkbox" disabled={!!relations.issue} checked={relations.edges.some(edge=>edge.source===fact.id&&edge.target===String(i))}
         aria-label={en?'Link job requirement '+(i+1)+': '+requirement:'关联岗位要求 '+(i+1)+'：'+requirement}
         onChange={()=>change({tailoring:toggleResumeRelation(s,draft,i,fact.id).tailoring})}/>
        <span translate="no">{requirement}</span>
       </label>)}</section>}
       {link('/assessment?tab=原文确认','回事实源修改 →')}
      </>}
     </section>}
    </ResumeEditorSection>
   </div>
   <section className="output-resume-preview" aria-label="简历成稿预览">
    <h3 className="resume-preview-heading">成稿预览</h3>
    <article className="resume-preview-paper output-resume-paper" ref={paper} tabIndex={-1} aria-label="简历即时结构预览">
     <header>
      <h3>{name?<span translate="no">{name}</span>:'姓名待填写'}</h3>
      <p>求职目标：{job?<span translate="no">{job.title}</span>:draft.target?'原岗位已不可用':'通用简历'}</p>
      <ResumeContactLine profile={profile}/>
     </header>
     <ResumeSections facts={facts} education={education} placements={draft.placements} renderFact={previewFact} onInspect={inspect}/>
     {expressions.some(row=>row.confirmed)&&<section className="output-confirmed-wording">
      <h4>岗位相关表达 · 本人确认</h4>
      {expressions.filter(row=>row.confirmed).map(row=><div key={row.key}>
       <p translate="no">{row.wording}</p><button type="button" onClick={event=>inspect(row.claimIds[0],event)}>查看关联依据</button>
      </div>)}
     </section>}
     {!facts.length&&!education.length&&<div className="output-paper-empty">
      <h4>暂无选入内容</h4>
      <p>从已确认的学历背景或项目经历中选择要写进简历的内容。</p>
      <div className="resume-paper-links">
       <button type="button" onClick={()=>focusSection('education')}>选择学历背景</button>
       <button type="button" onClick={()=>{setProjectTool('list');focusSection('projects');}}>选择项目经历</button>
      </div>
     </div>}
    </article>
   </section>
  </div>
  {job&&<details className="resume-evidence-check output-relation-check" open={graph.open} onToggle={graph.onToggle}>
   <summary>展开依据连线检查<small>{relations.edges.length} 条本人关联</small></summary>
   {graph.present&&<ResumeEvidenceStudio s={s} draft={draft} change={change} link={link} preview={preview} selectedId={fact?.id} onInspect={inspect}/>}
  </details>}
 </section>;
}
