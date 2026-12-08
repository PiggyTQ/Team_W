import React,{useEffect,useId,useRef,useState} from 'react';
import {JDTailor} from './CompletionPanels';
import {toggleResumeRelation} from './report-studio-model';
import {resumeReadiness} from './output-workspace-model';
import {resumeFactSection} from './resume-content-model';
import {useLanguage} from './i18n/render';
import ResumeSections,{ResumeContactLine} from './ResumeSections';
import ResumeEvidenceStudio from './ResumeEvidenceStudio';
import {ResumeEducationFields,ResumePersonalFields,ResumeProjectFields} from './ResumeEditorFields';
import SegmentedControl from './SegmentedControl';
import DisclosureContent from './DisclosureContent';
import ControlIcon from './ControlIcon';
import useLazyDisclosure from './useLazyDisclosure';
import './resume-workbench.css';

const modules=[
 {id:'profile',title:'个人信息',en:'Personal information',icon:'user'},
 {id:'education',title:'学历背景',en:'Education',icon:'graduation'},
 {id:'projects',title:'项目经历',en:'Project experience',icon:'briefcase'},
];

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
 const requested=modules.find(item=>item.id===initialSection)?.id||'profile';
 const [section,setSection]=useState(requested);
 const [projectTool,setProjectTool]=useState('list');
 const [inspected,setInspected]=useState('');
 const [checkOpen,setCheckOpen]=useState(false);
 const [lens,setLens]=useState('presentation');
 const rail=useRef(null),paper=useRef(null),sourcePanel=useRef(null),returnTrigger=useRef(null);
 const id=useId();
 const graph=useLazyDisclosure();
 const fact=facts.find(item=>item.id===inspected)||facts[0];
 const index=facts.findIndex(item=>item.id===fact?.id);
 const name=draft.name.trim()||profile?.name||'';
 const countLabel=count=>en?count+' selected':'已选 '+count+' 项';
 const summaries={
  profile:name?'姓名已填写':'姓名待填写',
  education:countLabel(education.length),
  projects:countLabel(facts.length),
 };

 useEffect(()=>{
  setSection(requested);setProjectTool('list');
 },[requested]);

 const focusEditor=()=>requestAnimationFrame(()=>{
  rail.current?.scrollIntoView({block:'nearest'});
  rail.current?.focus({preventScroll:true});
 });
 const choose=(next,focus=false)=>{
  setSection(next);setProjectTool('list');
  if(focus)focusEditor();
 };
 const showPreview=()=>{
  paper.current?.scrollIntoView({block:'start'});
  paper.current?.focus({preventScroll:true});
 };
 const showTailor=()=>{returnTrigger.current=null;setProjectTool('tailor');focusEditor();};
 const inspect=(claimId,event)=>{
  returnTrigger.current=event?.currentTarget||document.activeElement;
  setInspected(claimId);setSection('projects');setProjectTool('source');
  requestAnimationFrame(()=>{
   sourcePanel.current?.scrollIntoView({block:'nearest'});
   sourcePanel.current?.focus({preventScroll:true});
  });
 };
 const showProjectList=()=>{
  setProjectTool('list');
  requestAnimationFrame(()=>{
   const trigger=returnTrigger.current;
   if(trigger?.getClientRects().length&&rail.current?.contains(trigger))trigger.focus({preventScroll:true});
   else rail.current?.focus({preventScroll:true});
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
   {lens==='evidence'&&<small>材料 v{claim.version} · {claim.aid||'辅助方式未提供'} · 本人确认，未独立实核</small>}
  </section>;
 };
 return <section className="output-resume resume-three-sections" aria-label="岗位简历编辑工作台">
  <header className="resume-document-toolbar output-resume-toolbar">
   <div className="resume-document-origin">
    <small>简历草稿自动保留</small>
    {link('/assessment?tab=当前简历','原稿与当前简历 →')}
   </div>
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
  <SegmentedControl as="div" role="tablist" aria-label="简历内容模块" className="resume-section-tabs">
   {modules.map(module=><button type="button" key={module.id} id={id+'-tab-'+module.id} role="tab"
    className={section===module.id?'selected':undefined} aria-selected={section===module.id}
    tabIndex={section===module.id?0:-1} aria-controls={id+'-panel-'+module.id}
    onClick={()=>choose(module.id)} aria-label={en?module.en:module.title}>
    <ControlIcon name={module.icon} size={23}/>
    <span><strong translate="no">{en?module.en:module.title}</strong><small>{summaries[module.id]}</small></span>
   </button>)}
  </SegmentedControl>
  {relations.issue&&<div className="notice resume-invalid-relation">
   <p>{relations.issue}</p>
   <button type="button" onClick={()=>change({tailoring:{jobText:job?.text,rows:{}}})}>清空失效关联并重新编排</button>
  </div>}
  <div className="output-resume-layout">
   <div className="output-resume-editor" ref={rail} tabIndex={-1} aria-label="简历内容编辑">
    {modules.map(module=><section key={module.id} id={id+'-panel-'+module.id} role="tabpanel"
     data-resume-section={module.id} aria-labelledby={id+'-tab-'+module.id} hidden={section!==module.id}>
     {section===module.id&&<>
      <header className="resume-editor-heading">
       <h2 translate="no">{en?module.en:module.title}</h2>
       {section==='projects'&&projectTool==='list'&&<button type="button" onClick={showTailor}>岗位表达</button>}
      </header>
      {section==='profile'&&<ResumePersonalFields s={s} draft={draft} change={change} link={link} job={job}/>}
      {section==='education'&&<ResumeEducationFields s={s} draft={draft} change={change} link={link}/>}
      {section==='projects'&&<>
       <div hidden={projectTool!=='list'}>
        <ResumeProjectFields s={s} draft={draft} change={change} link={link} onInspect={inspect} onReorder={reorder}/>
       </div>
       {projectTool==='tailor'&&<section className="output-tailoring" aria-label="岗位要求与材料关联">
        <div className="resume-project-tool-heading"><h3>岗位要求与材料关联</h3><button type="button" onClick={showProjectList}>返回项目经历</button></div>
        <p>{requirements.length?<>岗位原文 {requirements.length} 条 · 已有 {data.linked} 条本人关联</>:'通用简历不要求岗位关联。'}</p>
        {job?<JDTailor job={job} facts={facts} value={draft.tailoring} change={value=>change({tailoring:value})}/>:
         <div className="output-editor-empty"><button type="button" onClick={()=>choose('profile',true)}>选择目标岗位</button>{link('/careers?tab=我的机会','整理岗位原文 →')}</div>}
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
      </>}
     </>}
    </section>)}
   </div>
   <section className="output-resume-preview" aria-label="简历成稿预览">
    <div className="output-preview-controls">
     <h3>成稿预览</h3>
     <div role="group" aria-label="简历阅读视角">
      <button type="button" aria-pressed={lens==='presentation'} onClick={()=>setLens('presentation')}>呈现稿</button>
      <button type="button" aria-pressed={lens==='evidence'} onClick={()=>setLens('evidence')}>依据稿</button>
     </div>
    </div>
    <article className="resume-preview-paper output-resume-paper" ref={paper} tabIndex={-1} data-lens={lens} aria-label="简历即时结构预览">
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
       <button type="button" onClick={()=>choose('education',true)}>选择学历背景</button>
       <button type="button" onClick={()=>choose('projects',true)}>选择项目经历</button>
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
