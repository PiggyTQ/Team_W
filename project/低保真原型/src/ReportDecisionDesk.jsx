import React,{useEffect,useMemo,useRef,useState} from 'react';
import {taskCopy} from './native-task-copy.js';
import {buildCareerReport} from './career-report-model';
import {reportIsStale,reportRows} from './alignment-model';
import {savedReportBrief} from './output-workspace-model';
import CareerReportEvidence from './CareerReportEvidence';
import {buildCareerEvidence} from './career-evidence-model';
import {reportInsights} from './report-insights-model';
import {ReportGrowth,ReportRequirements} from './CareerReportPanels';
import {CareerReportAbilityPanel,CareerReportInterestPanel} from './CareerReportAssessmentPanels';
import CareerReportRecommendations from './CareerReportRecommendations';
import ProductIcon from './ProductIcon';
import {useLanguage} from './i18n/render';
import {detailsDisclosureOpen} from './disclosure-motion';
import useHorizontalPaneSlide from './useHorizontalPaneSlide';
import copy from './i18n/report-full-ui.json';
import './career-report.css';
import './career-report-modules.css';

export function ReportSnapshotBrief({report,blocked}){
 if(blocked)return <div className="notice">引用已不可访问，停止展示缓存摘要与正文。请使用有效依据建立新草稿。</div>;
 const entries=report.format==='career-report-v1'?reportRows(report.body).filter(row=>row.title!=='引用与局限').map(row=>({title:row.title,text:row.text.slice(row.text.indexOf('：')+1)})):savedReportBrief(report);
 return <details className="output-snapshot-summary" aria-label="保存报告摘要"><summary>查看这份报告的摘要</summary><dl>{entries.map(row=><div key={row.title}><dt>{row.title}</dt><dd>{row.text}</dd></div>)}</dl></details>;
}

const modules=[
 {id:'ability-background',title:'能力背景',icon:'puzzle',description:'查看已确认的教育与经历、自评记录和测评结果。'},
 {id:'interests',title:'兴趣爱好',icon:'heart',description:'回看你喜欢的工作任务、场景和工作方式。'},
 {id:'recommendations',title:'综合职业推荐',icon:'compass',description:'对照能力记录与兴趣结果，挑选值得进一步探索的职业。'}
];
const moduleIds=modules.map(module=>module.id);
const opensRequirements=()=>['#requirements','#projects'].includes(location.hash);
const moduleFromHash=()=>opensRequirements()?'recommendations':moduleIds.find(id=>location.hash==='#'+id)||moduleIds[0];

export default function ReportDecisionDesk({s,link,accountId,active:reportActive}){
 const language=useLanguage(),t=copy[language];
 const sources=s.reportSources||{status:'loading'};
 const report=useMemo(()=>buildCareerReport(s,{uploads:sources.status==='ready'?sources.uploads:undefined,
  planRecords:sources.planRecords,getSkillTree:sources.getSkillTree}),[s,sources.status,sources.uploads,sources.planRecords,sources.getSkillTree]);
 const evidence=useMemo(()=>buildCareerEvidence(s,report.projects),[s,report]);
 const [{id:active,animate},setSelection]=useState(()=>({id:moduleFromHash(),animate:false}));
 const slide=useHorizontalPaneSlide(active,moduleIds,'report-tab-slide',animate);
 const [target,setTarget]=useState(()=>new URLSearchParams(location.search).get('career'));
 const insights=useMemo(()=>reportInsights(s,report,evidence,target),[s,report,evidence,target]);
 const ready=sources.status==='ready'&&!sources.planError;
 const tabs=useRef({}),requirements=useRef(null);
 const taskTitle=(id,title)=>{
  const task=s.tasks.find(row=>row.id===id);
  return task?.title?.trim()===title?taskCopy(task,'title'):title;
 };
 const choose=(id,focus=false)=>{
  setSelection(current=>id===current.id?current:{id,animate:true});
  history.replaceState(history.state,'',location.pathname+location.search+'#'+id);
  if(focus)tabs.current[id]?.focus();
 };
 const keyboard=(event,index)=>{
  const count=modules.length;
  const next={ArrowRight:(index+1)%count,ArrowLeft:(index+count-1)%count,Home:0,End:count-1}[event.key];
  if(next===undefined)return;
  event.preventDefault();
  choose(modules[next].id,true);
 };
 useEffect(()=>{
  const restoreDetail=()=>{
   if(opensRequirements()&&requirements.current)requirements.current.open=true;
  };
  const restoreRoute=()=>{
   setSelection({id:moduleFromHash(),animate:false});
   setTarget(new URLSearchParams(location.search).get('career'));
   restoreDetail();
  };
  restoreDetail();
  window.addEventListener('hashchange',restoreRoute);
  window.addEventListener('popstate',restoreRoute);
  return()=>{
   window.removeEventListener('hashchange',restoreRoute);
   window.removeEventListener('popstate',restoreRoute);
  };
 },[]);
 const changeTarget=(id,hash=location.hash)=>{
  setTarget(id);
  const url=new URL(location.href);
  url.searchParams.set('career',id);
  url.hash=hash;
  history.replaceState(history.state,'',url);
 };
 const inspect=id=>{
  changeTarget(id,'#requirements');
  const detail=requirements.current;
  const summary=detail.querySelector(':scope > summary');
  if(!detailsDisclosureOpen(detail))summary.click();
  summary.focus();
 };
 const saved=[...s.reports].reverse();
 const common={s,report,evidence,insights,onTarget:changeTarget,taskTitle,t,link};
 return <div className="career-report report-full career-report-modules" aria-label="职业综合报告预览">
  {!ready&&<div className="notice" role={sources.status==='loading'?'status':'alert'}>
   <p>{sources.status==='loading'?'正在汇总项目与目标记录…':sources.planError?'目标记录无法读取，请先回目标计划检查，原记录不会被覆盖。':'项目来源读取失败，请重试后查看综合报告。'}</p>
   {sources.status!=='loading'&&<button onClick={()=>sources.reload?.().catch(()=>{})}>重新读取报告来源</button>}
  </div>}
  <div className="career-report-layout">
   <nav className="career-report-nav career-report-module-tabs" role="tablist" aria-label="职业报告子模块">
    {modules.map(({id,title,icon},index)=><button key={id} type="button" role="tab" id={'report-tab-'+id}
     aria-controls={'career-report-'+id} aria-selected={active===id} tabIndex={active===id?0:-1}
     ref={element=>{tabs.current[id]=element;}} onClick={()=>choose(id)} onKeyDown={event=>keyboard(event,index)}>
     <ProductIcon name={icon} size={22}/><span>{title}</span>
    </button>)}
   </nav>
   <div ref={slide.stage} className="career-report-body horizontal-pane-stage" data-report-tab-slide={slide.direction}
    data-pane-sliding={slide.direction?'':undefined}>
    {modules.map(({id,title,description})=><section key={id} role="tabpanel" tabIndex={active===id?0:-1}
      ref={element=>{slide.panels.current[id]=element;}} className="career-report-section career-report-module"
      aria-labelledby={'report-tab-'+id} hidden={!slide.panes.includes(id)} inert={active!==id} aria-hidden={active!==id||undefined}
      id={'career-report-'+id} data-report-section={id} data-slide-pane="">
     <header><div><h2>{title}</h2><p>{description}</p></div></header>
     {id==='ability-background'&&<>
      <CareerReportAbilityPanel {...{s,evidence,link}}/>
      <details className="career-report-module-detail">
       <summary>实践成果与成长记录</summary>
       <div>
        <CareerReportEvidence {...{evidence,link,ready,taskTitle}}/>
        <ReportGrowth {...common}/>
       </div>
      </details>
     </>}
     {id==='interests'&&<CareerReportInterestPanel {...{s,link,accountId}} active={reportActive&&active===id}/>}
     {id==='recommendations'&&<>
      {sources.status==='ready'&&<CareerReportRecommendations {...{s,insights,evidence,taskTitle,link,choose,inspect}}/>}
      <details id="requirements" className="career-report-module-detail" ref={requirements}>
       <summary>职业要求与核对依据</summary><div><ReportRequirements {...common}/></div>
      </details>
     </>}
    </section>)}
   </div>
  </div>
  {saved.length>0&&<details className="career-report-library" aria-label="已保存的阶段报告"><summary>已保存的报告 <span>{saved.length}</span></summary>{saved.map(item=><article key={item.id}><div><h3>{link('/reports/'+encodeURIComponent(item.id),item.title)}</h3><p>{item.date?.slice(0,10)} · {reportIsStale(s,item)?'依据有变化':'保存快照'}</p></div>{link('/reports/'+encodeURIComponent(item.id),'打开报告 →','button')}</article>)}</details>}
 </div>;
}
