import React,{useId} from 'react';
import ProductIcon from './ProductIcon';
import {journeyRoute} from './skill-journey-model';
import {skillTeaching} from './skill-teaching';

export default function SkillLessonMaterials({tree,leaf,lesson,depth,label,language,extraSources,notes,children}){
 const titleId=useId(),tx=(zh,en)=>language==='en'?en:zh;
 const sources=new Map();
 for(const source of [...leaf.sources,...(depth.sources||[]),...extraSources]){
  sources.set(source.url,{...sources.get(source.url),...source});
 }
 for(const url of skillTeaching[tree.id+':'+leaf.id]?.sourceUrls||[]){
  if(sources.has(url))continue;
  const parsed=new URL(url);
  const path=decodeURIComponent(parsed.pathname).split('/').filter(Boolean).join(' › ');
  sources.set(url,{url,publisher:parsed.hostname,title:path||parsed.hostname});
 }
 const prerequisites=tree.branches.flatMap(branch=>branch.leaves
  .filter(item=>item.id!==leaf.id&&item.title[0]===lesson.prerequisite[0])
  .map(item=>journeyRoute(tree.id,{mode:'study',branch:branch.id,skill:item.id,step:'learn'})));
 const prerequisite=label(lesson.prerequisite);

 return <section className="lesson-initial-materials" aria-labelledby={titleId}>
  <h3 id={titleId}>{tx('初始材料','Starting materials')}</h3>
  <div className="lesson-materials-grid">
   <div className="lesson-material-preparation">
    <h4>{tx('课前准备','Before you start')}</h4>
    <p>{prerequisites.length===1?<a href={prerequisites[0]}>{prerequisite} <ProductIcon name="arrow" size={15}/></a>:prerequisite}</p>
    <p>{label(lesson.context)}</p>
    <h4>{tx('适用范围','Scope')}</h4>
    <p>{label(lesson.scope)}</p>
    <p>{label(depth.limits)}</p>
   </div>
   <div className="lesson-material-resources">
    <h4>{tx('参考资料','References')}</h4>
    <ul className="lesson-material-sources">{[...sources.values()].map(source=><li key={source.url}>
     {source.publisher&&<small>{source.publisher}{source.version?' · '+source.version:''}</small>}
     <a href={source.url} target="_blank" rel="noreferrer">{source.title} <ProductIcon name="external" size={15}/></a>
    </li>)}</ul>
    {children}
   </div>
  </div>
  {notes&&<div className="lesson-material-notes">
   <h4>{tx('案例与模拟边界','Scenario and simulation scope')}</h4>
   {notes}
  </div>}
 </section>;
}
