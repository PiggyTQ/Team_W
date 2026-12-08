import React,{useState,useEffect,useId} from 'react';
import {careers} from './model';
import {assessmentCards,assessmentHub,hubSections,hubSectionForTab,assessmentEntryLink,assessmentSectionLink,assessmentExamplePath,careerSimulationPath} from './assessment-hub-model';
import {ProfileEvidenceArchive} from './ProfileInsights';
import InterestAssessmentSummary from './InterestAssessmentSummary';
import {getInterestAssessmentResult} from './interest-quiz-model';
import HomeCapabilityIcon from './HomeCapabilityIcon';
import ProductIcon from './ProductIcon';
import BackgroundEducation from './BackgroundEducation';
import BackgroundAwards from './BackgroundAwards';
import BackgroundFolders from './BackgroundFolders';
import {backgroundProjects} from './background-projects';
import AssessmentRecommendations from './AssessmentRecommendations';
import {assessmentRecommendations} from './assessment-recommendations.js';
import CapabilityPuzzle from './CapabilityPuzzle';
import {setCapabilityMastery} from './capability-puzzle-model';
export default function AssessmentHub({s,tab,hash,update,link,go,reviewReceipt,renderExperience}){
 const data=assessmentHub(s),p=data.profile,target=hubSectionForTab(tab);
 const interest=getInterestAssessmentResult(s.preferences?.interestAssessment);
 const recommendation=assessmentRecommendations(s,{snapshot:data.snapshot,projects:backgroundProjects});
 const {ability}=recommendation;
 const showArchive=target==='profile'&&hash==='#profile-evidence';
 const [jumpRequest,setJumpRequest]=useState(0);
 const assessmentEntryId=useId();
 useEffect(()=>{
  if(!target)return;
  let inner;
  const frame=requestAnimationFrame(()=>{
   inner=requestAnimationFrame(()=>{
    let anchor;
    try{anchor=decodeURIComponent((hash||'').slice(1));}catch{}
    const element=document.getElementById(anchor)||document.getElementById(hubSections[target].id);
    if(!element)return;
    if(!element.hasAttribute('tabindex'))element.tabIndex=-1;
    element.scrollIntoView({block:'start'});
    element.focus({preventScroll:true});
   });
  });
  return()=>{cancelAnimationFrame(frame);cancelAnimationFrame(inner);};
 },[target,hash,jumpRequest]);
 const jump=(key,label,cls)=>{
  const anchor=link(assessmentSectionLink(key),label,cls);
  return React.cloneElement(anchor,{onClick:event=>{
   if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&event.button===0)setJumpRequest(value=>value+1);
   anchor.props.onClick(event);
  }});
 };
 const jumpDetails={
  review:<>{p.pending.length} 项待核对 · {p.facts.length} 项已确认</>,
  profile:interest?<>已完成测评 · {interest.code}</>:'待测评',
  analysis:ability.recordedCount?<>已自评技能 · {ability.recordedCount}</>:ability.ready?'已有可用的能力对照':'待记录技能自评',
  recommendation:recommendation.status==='ready'?'查看推荐职业':'查看评估进度',
 };
 const localLink=(to,label,cls)=>link(assessmentEntryLink(to),label,cls);
 const noExperience=!p.pending.length&&!p.facts.length;
 const assessmentEntry=React.cloneElement(link(careerSimulationPath,<>
  <span className="capability-simulation-icon"><ProductIcon name="clipboard" size={22} accent={false}/></span>
  <span className="capability-simulation-copy">
   <span id={assessmentEntryId}>开始能力测评</span>
   <span id={assessmentEntryId+'-description'} className="capability-simulation-description">用情境题检验技能，提交后更新能力拼图。</span>
  </span>
  <ProductIcon name="arrow" size={18}/>
 </>,'capability-simulation-link'),{
  'aria-labelledby':assessmentEntryId,
  'aria-describedby':assessmentEntryId+'-description',
 });
 return <div className="assessment-hub">
 <section className="hub-next" aria-label="本次优先行动">
  <div className="hub-next-copy">
   <h2>{data.next.title}</h2>
   {noExperience&&<p>完善你的学习、项目和实践经历，获得更准确的职业评估与建议。</p>}
  </div>
  <img className="hub-next-illustration" src="/illustrations/workbench/assessment-empty-desk.webp" width="960" height="284" alt="" decoding="async"/>
  {link(data.next.to,data.next.action,'button primary')}
 </section>
 <nav className="assessment-hub-jumps" aria-label="准备总览区块">
 {assessmentCards.map(({key,icon,title})=>React.cloneElement(jump(key,<>
  <span className="hub-jump-icon" aria-hidden="true"><HomeCapabilityIcon name={icon} size={28}/></span>
  <span>{title}</span><small>{jumpDetails[key]}</small>
 </>),{key}))}
 </nav>
 <section className="hub-section hub-review background-assessment" id="assessment-review" tabIndex={-1} aria-labelledby="hub-review-title">
 <header><h2 id="hub-review-title">背景评估</h2></header>
 <div className="background-profile-column">
  <BackgroundEducation selections={s.educationBackground} records={s.education} link={link}/>
  <BackgroundAwards claims={s.claims} update={update}/>
 </div>
 <BackgroundFolders claims={s.claims} renderExperience={renderExperience} go={go} link={link} routeKey={tab+(hash||'')}/>
 {reviewReceipt}
 </section>
 <section className="hub-section hub-profile" id="assessment-profile" tabIndex={-1} aria-label="爱好评估" data-interest-intro={!interest||undefined}>
 <InterestAssessmentSummary result={interest} link={link}/>
 {showArchive&&<div className="profile-insight"><ProfileEvidenceArchive s={s} link={localLink}/></div>}
 </section>
 <section className="hub-section hub-analysis" id="assessment-analysis" tabIndex={-1} aria-labelledby="hub-analysis-title">
 <CapabilityPuzzle careerId={p.career.id} preferences={s.preferences} onChange={(skill,mastered)=>update(previous=>({...previous,preferences:setCapabilityMastery(previous.preferences,skill,mastered)}))}
  heading={<h2 id="hub-analysis-title">能力评估</h2>}
  assessmentEntry={assessmentEntry}
  careerPicker={<div className="hub-direction"><label className="field"><span>职业选择</span>
   <span className="hub-direction-control"><select value={p.career.id} onChange={e=>update({assessmentCareer:e.target.value,analysisStale:!!s.analysis})}>{careers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></span>
  </label></div>}/>
 </section>
 <AssessmentRecommendations result={recommendation} section={hubSections.recommendation} jump={jump} link={link}
  exampleLink={link(assessmentExamplePath,'查看固定示例','button')}/>
 </div>;
}
