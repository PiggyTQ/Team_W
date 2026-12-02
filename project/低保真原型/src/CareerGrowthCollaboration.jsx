import React,{useEffect,useId,useRef,useState} from 'react';
import {useLanguage} from './i18n/render';
import ProductIcon from './ProductIcon';
import {careerGrowthCase} from './career-growth-collaboration';
import './career-growth-collaboration.css';

export default function CareerGrowthCollaboration({role}){
 const language=useLanguage(),tx=(z,e)=>language==='en'?e:z,content=careerGrowthCase(role.id,language);
 const [selected,setSelected]=useState(0),id=useId(),tabs=useRef([]);
 useEffect(()=>setSelected(0),[role.id]);
 if(!content)return null;
 const stage=content.stages[selected]||content.stages[0];
 function keys(event,index){
  const next=event.key==='ArrowRight'?(index+1)%3:event.key==='ArrowLeft'?(index+2)%3:event.key==='Home'?0:event.key==='End'?2:null;
  if(next===null)return;event.preventDefault();event.stopPropagation();setSelected(next);tabs.current[next]?.focus();
 }
 return <section className="career-reading-section career-growth-case" id="career-growth" tabIndex={-1} data-growth-career={role.id}>
  <header className="career-chapter-head"><span className="career-chapter-symbol"><ProductIcon name="collaboration" size={29}/></span><div><h2>{content.caseTitle}</h2><p>{content.caseContext}</p></div></header>
  <div className="growth-responsibility-tabs" role="tablist" aria-label={tx('责任范围','Responsibilities')}>{content.stages.map((s,i)=><button type="button" role="tab" key={i} id={id+'-tab-'+i} aria-selected={selected===i} aria-controls={id+'-stage'} tabIndex={selected===i?0:-1} ref={el=>tabs.current[i]=el} onClick={()=>setSelected(i)} onKeyDown={event=>keys(event,i)}><span aria-hidden="true">{String(i+1).padStart(2,'0')}</span><strong>{s.title}</strong></button>)}</div>
  <section className="growth-scope-paper" id={id+'-stage'} role="tabpanel" aria-labelledby={id+'-tab-'+selected} tabIndex={0} data-growth-stage={selected}>
   <div className="growth-current-work"><h3>{stage.title}</h3><p>{stage.task}</p></div>
   <section className="growth-artifact-paper"><header><ProductIcon name="file" size={22}/><h4>{stage.artifact.title}</h4><small>{tx('合成产物片段','Synthetic deliverable excerpt')}</small></header><blockquote>{stage.artifact.excerpt}</blockquote></section>
   <dl className="growth-decision-evidence"><div><dt><ProductIcon name="compass" size={20}/>{tx('决策与复核','Decision and review')}</dt><dd>{stage.authority}</dd></div><div><dt><ProductIcon name="check" size={20}/>{tx('所需证据','Required evidence')}</dt><dd>{stage.evidence}</dd></div></dl>
  </section>
  <p className="growth-scope-note">{tx('责任范围为案例设定。','Responsibilities in this case are illustrative.')}</p>
  <section className="growth-handoff-paper"><header><span className="growth-section-icon"><ProductIcon name="collaboration" size={25}/></span><div><h3>{content.handoff.title}</h3></div></header><div className="growth-handoff-input"><h4>{tx('输入','Input')}</h4><p>{content.handoff.input}</p></div>
   <ol className="growth-handoff-steps">{content.handoff.steps.map((s,i)=><li key={i}><div className="growth-handoff-actor"><span>{i+1}</span><h4>{s.actor}</h4></div><div><p>{s.action}</p><div className="growth-handoff-output"><span>{tx('交接内容','Handoff items')}</span><p>{s.output}</p></div></div></li>)}</ol>
   <div className="growth-handoff-acceptance"><ProductIcon name="check" size={22}/><div><h4>{tx('验收标准','Acceptance criteria')}</h4><p>{content.handoff.acceptance}</p></div></div>
  </section>
  <section className="growth-rework-paper"><header><ProductIcon name="clipboard" size={25}/><h3>{tx('返工示例','Revision example')}</h3></header><dl><div><dt>{tx('退回原因','Reason for return')}</dt><dd>{content.handoff.rework.problem}</dd></div><div><dt>{tx('修改内容','Changes')}</dt><dd>{content.handoff.rework.revision}</dd></div><div><dt>{tx('修改结果','Result')}</dt><dd>{content.handoff.rework.result}</dd></div></dl></section>
  <details className="growth-context-reference"><summary>{tx('工作环境与常见误区','Work environment and common mistakes')}</summary><p>{role.occupation.environment}</p><p>{role.environment}</p><ul>{role.pitfalls.map((p,i)=><li key={i}>{p}</li>)}</ul></details>
  <details className="growth-method-sources"><summary>{tx('方法来源与范围','Method sources and scope')}</summary><p>{tx('以下资料支持工作方法；案例、交付片段及责任范围由本站原创，不代表来源机构的职级标准或真实企业记录。','These references support methods. The case, excerpts and scopes are original examples, not the institutions’ job-level standards or real employer records.')}</p><ul>{content.sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title} ↗</a><p>{s.supports}</p></li>)}</ul><small>{content.version}</small></details>
 </section>;
}
