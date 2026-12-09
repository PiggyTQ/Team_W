import React,{useCallback,useEffect,useId,useRef,useState} from 'react';
import {JDTailor} from './CompletionPanels';
import {toggleResumeRelation} from './report-studio-model';
import {resumeReadiness} from './output-workspace-model';
import {resumeFactSection} from './resume-content-model';
import {useLanguage} from './i18n/render';
import {resumePreviewPath} from './route-model';
import ResumeEvidenceStudio from './ResumeEvidenceStudio';
import {ResumeEducationFields,ResumePersonalFields,ResumeProjectFields} from './ResumeEditorFields';
import useLazyDisclosure from './useLazyDisclosure';
import './resume-workbench.css';

export function ResumeMaterialOptions({s,draft,change,link,initialClaim}){
 const disclosure=useLazyDisclosure(Boolean(initialClaim));
 const details=useRef(null);
 const hasClaim=Boolean(initialClaim)&&draft.claimIds.includes(initialClaim);
 useEffect(()=>{
  if(initialClaim&&details.current)details.current.open=true;
 },[initialClaim]);
 return <details ref={details} className="resume-material-options" open={disclosure.open} onToggle={disclosure.onToggle}>
  <summary>简历资料与岗位匹配</summary>
  {disclosure.present&&<>
   <div className="resume-material-options-actions">
    {link(resumePreviewPath,'查看岗位定向稿')}
   </div>
   {initialClaim&&!hasClaim&&<p className="notice" role="status">这段简历依据已不可用。</p>}
   <ResumeWorkbench s={s} draft={draft} change={change} link={link}
    initialSection={initialClaim?'projects':undefined} initialClaim={hasClaim?initialClaim:undefined}/>
  </>}
 </details>;
}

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

export default function ResumeWorkbench({s,draft,change,link,initialSection,initialClaim}){
 const data=resumeReadiness(s,draft);
 const {facts,job,requirements,relations}=data;
 const en=useLanguage()==='en';
 const requestedFact=facts.some(item=>item.id===initialClaim)?initialClaim:'';
 const [projectTool,setProjectTool]=useState(requestedFact?'source':'list');
 const [inspected,setInspected]=useState(requestedFact);
 const editor=useRef(null),sourcePanel=useRef(null),returnTrigger=useRef(null);
 const graph=useLazyDisclosure();
 const fact=facts.find(item=>item.id===inspected)||facts[0];
 const index=facts.findIndex(item=>item.id===fact?.id);
 const focusSection=useCallback((section,block='start')=>{
  const card=Array.from(editor.current?.children||[]).find(element=>element.dataset.resumeSection===section);
  card?.scrollIntoView({block});
  card?.focus({preventScroll:true});
 },[]);
 useEffect(()=>{
  if(!initialSection)return;
  if(requestedFact){setInspected(requestedFact);setProjectTool('source');}
  const frame=requestAnimationFrame(()=>{
   if(requestedFact&&sourcePanel.current){
    sourcePanel.current.scrollIntoView({block:'nearest'});
    sourcePanel.current.focus({preventScroll:true});
   }else focusSection(initialSection);
  });
  return()=>cancelAnimationFrame(frame);
 },[initialSection,requestedFact,focusSection]);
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
 return <section className="output-resume resume-three-sections resume-workspace-shell resume-edit-page" aria-label="岗位简历编辑工作台">
  {relations.issue&&<div className="notice resume-invalid-relation">
   <p>{relations.issue}</p>
   <button type="button" onClick={()=>change({tailoring:{jobText:job?.text,rows:{}}})}>清空失效关联并重新编排</button>
  </div>}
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
       {fact&&link(resumePreviewPath+'?resumeClaim='+encodeURIComponent(fact.id),'返回成稿中的这段经历 →','button')}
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
  {job&&<details className="resume-evidence-check output-relation-check" open={graph.open} onToggle={graph.onToggle}>
   <summary>展开依据连线检查<small>{relations.edges.length} 条本人关联</small></summary>
   {graph.present&&<ResumeEvidenceStudio s={s} draft={draft} change={change} link={link} selectedId={fact?.id} onInspect={inspect}/>}
  </details>}
 </section>;
}
