import React from 'react';
import ProductIcon from './ProductIcon';
import {careerReportRecommendations} from './career-report-recommendation';
import {interestDimensions} from './interest-quiz-model';
import {displayPublicText,useLanguage} from './i18n/render';
import copy from './i18n/report-full-ui.json';

const statusText={
 combined:'现有能力记录和兴趣结果共同支持以下探索方向。',
 'ability-only':'以下方向有能力依据。可以再核对实际工作方式。',
 'interest-only':'可以从以下感兴趣的工作任务开始体验，再积累能力依据。',
 separate:'能力记录与兴趣结果指向不同职业，可以分别比较实际工作。',
 insufficient:'补充能力记录或完成兴趣测评后，报告会列出可探索的方向和依据。'
};
const basisText={combined:'能力与兴趣都有依据','ability-only':'基于能力记录','interest-only':'基于兴趣探索'};

function CareerCandidate({candidate,language,taskTitle,link,inspect}){
 const {role,basis,evidence,sources,preference}=candidate;
 const t=copy[language];
 const kinds=[[t.passed,evidence.passed],[t.practiced,evidence.practiced],[t.documented,evidence.documented],
  ['关联项目',evidence.projects],['个人确认经历',evidence.relatedClaims]].filter(([,count])=>count>0);
 const project=sources.projects[0],claim=sources.relatedClaims.find(item=>item.title);
 const projectTitle=project&&(project.source==='upload'?project.title:taskTitle(project.id,project.title));
 return <article className="career-report-candidate" data-report-recommendation={role.id} data-recommendation-basis={basis}>
  <header>
   <ProductIcon name={role.id} size={28}/>
   <div><span className="career-report-candidate-status">{basisText[basis]}</span><h3>{displayPublicText(role.name)}</h3></div>
  </header>
  <dl className="career-report-candidate-basis">
   <div><dt>能力依据</dt><dd>{kinds.length? <>
    <ul className="career-report-candidate-counts">{kinds.map(([label,count])=><li key={label}>{label} <strong>{count}</strong></li>)}</ul>
    {(sources.leaves.length>0||project||claim)&&<ul className="career-report-candidate-sources">
     {sources.leaves.map(leaf=><li key={leaf.id}>{link(leaf.status==='passed'?leaf.checkTo:leaf.to,leaf.title[language==='en'?1:0])}</li>)}
     {project&&<li>{link(project.to,<bdi translate="no">{projectTitle}</bdi>)}</li>}
     {claim&&<li>{link('/assessment?tab=原文确认',<bdi translate="no">{claim.title}</bdi>)}</li>}
    </ul>}
    </>:'该方向暂缺能力依据。'}</dd></div>
   <div><dt>兴趣线索</dt><dd>{preference? <>
    <strong>{preference.dimension} · {interestDimensions[preference.dimension].label[language]}</strong>
    <p>{displayPublicText(preference.task)}</p>
   </>:'该方向暂无已测得的兴趣关联。'}</dd></div>
  </dl>
  <footer className="career-report-candidate-actions">
   {link('/careers?career='+role.id,'查看职业详情','button')}
   <button type="button" data-disclosure-trigger aria-controls="requirements" onClick={()=>inspect(role.id)}>{t.inspect}<ProductIcon name="chevron" size={15}/></button>
  </footer>
 </article>;
}

export default function CareerReportRecommendations({s,insights,evidence,taskTitle,link,choose,inspect}){
 const language=useLanguage();
 const {status,candidates}=careerReportRecommendations(s,insights,evidence);
 return <div data-recommendation-status={status}>
  {insights.intended&&<p className="career-report-saved-goal">{link('/plan','已保存的目标方向')} <strong>{displayPublicText(insights.intended.name)}</strong></p>}
  {candidates.length>0?<>
   <p className="career-report-recommendation-intro">{statusText[status]}</p>
   <div className="career-report-candidates">
    {candidates.map(candidate=><CareerCandidate key={candidate.role.id} {...{candidate,language,taskTitle,link,inspect}}/>)}
   </div>
  </>:<div className="career-report-module-empty">
   <p>{statusText[status]}</p>
   <div className="career-report-candidate-actions">
    <button type="button" onClick={()=>choose('ability-background',true)}>查看能力背景</button>
    <button type="button" onClick={()=>choose('interests',true)}>查看兴趣爱好</button>
   </div>
  </div>}
 </div>;
}
