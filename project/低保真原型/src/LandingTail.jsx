import ProductIcon from './ProductIcon';
import {SceneDecor} from './HomeSceneDesign';
import BrandLogo from './BrandLogo';
import React,{useEffect,useRef,useState} from 'react';
import {MotionText} from './HomeMotion';
import CaseStudy from './CaseStudy';
import {useLanguage} from './i18n/render';
import {detailsDisclosureOpen} from './disclosure-motion';
import LanguageSwitch from './i18n/LanguageSwitch';
import {StudioIcon} from './CareerPreviewStage';

const anchors=[['how','如何使用'],['directions','了解 IT 职业'],['case-study','项目示例'],['questions','使用疑问']];

export function PublicNavigation({logged,go,open}){
  const en=useLanguage()==='en';
  const menu=useRef(null);
  const closeMenu=()=>{if(menu.current)menu.current.open=false;};
  return <nav className="publicnav publicnav-v5" aria-label="首页导航">
    <a className="brand" href="#main"><BrandLogo/></a>
    <div className="public-links">{anchors.map(([id,title])=><a href={'#'+id} key={id}>{title}</a>)}</div>
    <LanguageSwitch/>
    <details className="public-mobile-menu" ref={menu} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();closeMenu();menu.current.querySelector('summary').focus();}}}><summary aria-label={en?'Page navigation':'页面导航'}><span data-i18n="off">{en?'Menu':'导航'}</span><ProductIcon name="chevronDown" size={16}/></summary><div>{anchors.map(([id,title])=><a href={'#'+id} key={id} onClick={closeMenu}>{title}<span aria-hidden="true">↗</span></a>)}</div></details>
    <button onClick={()=>logged?go('/app'):open('auth',{intent:'/app'})}>{logged?'进入工作区':'登录 / 开始'}</button>
  </nav>;
}

function AnswerRow({id,anchor,title,children,expanded,onToggle}){
  return <details id={anchor} className="start-answer" open={expanded} onToggle={event=>{
    if(event.target===event.currentTarget)onToggle(id,event.currentTarget.open);
  }} data-i18n="off"><summary><span>{title}</span><ProductIcon name="chevronDown" className="usage-chevron" size={22}/></summary><div>{children}</div></details>;
}

const usageAnswers=[
 {id:'start',title:['没有简历、还没定方向，可以开始吗？','Can I start without a résumé or a career direction?'],text:['可以。先比较职业，或手填课程、项目和本人贡献。之后可以调整方向与计划，已完成成果会保留。','Yes. Start by comparing careers or recording courses, projects and your contribution. You can change your direction and plan later while keeping completed work.']},
 {id:'manual',title:['AI 不可用，还能继续吗？','Can I continue when AI is unavailable?'],text:['可以手动确认材料、比较职业、制定计划和整理报告。','Yes. You can confirm materials, compare careers, plan your next steps and prepare reports manually.']},
 {id:'privacy',anchor:'trust',title:['个人资料和 AI 使用范围由谁决定？','Who controls personal data and AI access?'],text:['由你选择发送给 AI 的材料，也可以随时撤回授权。私人反思默认保密。','You choose which materials AI can access and can withdraw access at any time. Private reflections stay private by default.']}
];
function BeforeStarting(){
 const index=useLanguage()==='en'?1:0;
 const answers=useRef(null),[expanded,setExpanded]=useState([]),allOpen=expanded.length===usageAnswers.length;
 const rememberOpen=(id,open)=>setExpanded(previous=>{
  if(previous.includes(id)===open)return previous;
  return open?[...previous,id]:previous.filter(key=>key!==id);
 });
 const toggleAll=()=>{
  const rows=[...answers.current.querySelectorAll(':scope > details')];
  const open=rows.some(row=>!detailsDisclosureOpen(row));
  for(const row of rows)if(detailsDisclosureOpen(row)!==open)row.querySelector(':scope > summary').click();
 };
 return <section id="before-start" className="landing-section before-start" aria-labelledby="tail-before-title"><SceneDecor scene="faq"/><header><h2 id="tail-before-title"><MotionText lines={['常见问题']}/></h2></header><div className="start-list-toolbar"><button aria-controls="start-answers" aria-expanded={allOpen} onClick={toggleAll}>{allOpen?'全部收起':'全部展开'}<ProductIcon name="chevronDown" className="usage-chevron" size={22}/></button></div><div id="start-answers"><div ref={answers} id="questions" className="usage-single-list">{usageAnswers.map(row=><AnswerRow key={row.id} id={row.id} anchor={row.anchor} title={row.title[index]} expanded={expanded.includes(row.id)} onToggle={rememberOpen}><p>{row.text[index]}</p></AnswerRow>)}</div></div><footer><a href="#report-preview">回看报告示例 <span aria-hidden="true">↑</span></a></footer></section>;
}

function Closing({go}){
  const frame=useRef(null),[arrived,setArrived]=useState(false);
  useEffect(()=>{const observer=new IntersectionObserver(items=>{if(items.some(x=>x.isIntersecting)){setArrived(true);observer.disconnect();}},{threshold:.25});observer.observe(frame.current);return()=>observer.disconnect();},[]);
  return <><section className="tail-closing tail-section" aria-labelledby="tail-closing-title"><div className="tail-closing-frame" ref={frame} data-arrived={arrived}><SceneDecor scene="closing"/><div className="story-end-line" aria-hidden="true"><span/></div><h2 id="tail-closing-title"><MotionText lines={['从了解一个 IT 职业开始']}/></h2><p>还没想好做什么，就先比较职业；<br/>有了目标，再安排学习、项目和求职准备。</p><button className="primary" onClick={()=>go('/careers')}>开始探索 IT 职业 <span aria-hidden="true">→</span></button><a href="#starting-points">再选一个适合我的起点 ↑</a></div></section>
    <nav className="tail-footer-nav" aria-label="页尾导航">{anchors.map(([id,title])=><a href={'#'+id} key={id}>{title}</a>)}<a href="#main">回到顶部 ↑</a></nav></>;
}

export default function LandingTail({go,open,link}){
 return <><CaseStudy go={go} open={open} link={link}/><BeforeStarting/><Closing go={go}/></>;
}
