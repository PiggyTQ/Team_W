import React,{useEffect,useRef,useState} from 'react';
import {vitalsScenario,vitalsReserved,makeVitalsObservation,readVitalsObservation,checkVitalsPractice,vitalsArtifact} from './web-vitals-practice';
import './web-vitals-practice.css';

export default function WebVitalsPractice({mode='guided',task,onChange,language='zh'}){
 const en=language==='en',tx=(z,e)=>en?e:z,s=vitalsScenario(mode),fields=task.fields||{},label=pair=>pair[en?1:0];
 const original=readVitalsObservation(fields.vOriginal,mode),retest=readVitalsObservation(fields.vRetest,mode);
 const reserve=fields.vReserve??String(s.reserved),check=task.check?.kind==='vitals-simulation'?checkVitalsPractice(mode,{...fields,vReserve:String(reserve)}):null;
 const [loaded,setLoaded]=useState(false),[activeReserve,setActiveReserve]=useState(s.reserved),[running,setRunning]=useState(''),[error,setError]=useState('');
 const frame=useRef(null),target=useRef(null),runToken=useRef(0),timer=useRef(null),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;runToken.current++;clearTimeout(timer.current);};},[]);
 useEffect(()=>{runToken.current++;clearTimeout(timer.current);setLoaded(false);setActiveReserve(s.reserved);setRunning('');setError('');},[mode]);
 const updateField=(id,value)=>onChange({fields:{...fields,[id]:value},reviewed:false});
 const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 async function run(which){
  const amount=which==='original'?s.reserved:vitalsReserved(reserve);
  if(amount===null){setError(tx('预留高度请输入0到240之间的数字。','Enter a reserved height from 0 to 240.'));return;}
  const token=++runToken.current;setError('');setRunning(which);setLoaded(false);setActiveReserve(amount);
  const current=()=>mounted.current&&runToken.current===token;
  try{
   await nextFrame();if(!current())return;
   const y=()=>target.current.getBoundingClientRect().top-frame.current.getBoundingClientRect().top;
   const before=y();await new Promise(resolve=>{timer.current=setTimeout(resolve,650);});if(!current())return;
   setLoaded(true);await nextFrame();if(!current())return;
   const observed=makeVitalsObservation(mode,amount,before,y()),key=which==='original'?'vOriginal':'vRetest';
   onChange({fields:{...fields,vReserve:String(reserve),[key]:JSON.stringify(observed)},reviewed:false});
  }catch{if(current())setError(tx('未能读取预览位置，请重试这次运行。','Preview positions could not be read. Run this attempt again.'));}
  finally{if(current())setRunning('');}
 }
 const issueText={
  metric:tx('按钮被推开对应布局稳定性，应调查CLS；这次没有测到加载或交互耗时。','A displaced button is a visual-stability symptom: investigate CLS. This run does not measure loading or interaction duration.'),
  original:tx('先点击“运行原页面”，保留修改前的按钮坐标。','Run the original page first to retain its button positions.'),
  reserve:tx('请输入0到240之间的预留高度。','Enter a reserved height from 0 to 240.'),
  retest:tx('点击“应用设置并复测”，取得修改后的真实预览坐标。','Apply the setting and retest to obtain the new preview positions.'),
  changed:tx('设置已变更，上次复测不再对应当前值。请再次应用并复测。','The setting changed after the last retest. Apply the current value and retest again.'),
  movement:tx('复测后的按钮仍有移动。对照材料高度与预留空间，修正后再次运行。','The button still moves. Compare the supplied content height with reserved space, revise and run again.'),
  size:tx('本题内容高度已经给定，预留空间应与它相符；预留不足会移位，过大则留下多余空白。','This task supplies the content height. Match it: too little space moves the button; too much leaves unnecessary blank space.'),
  scope:tx('这次只能支持本预览、当前设置下的位置变化结论，不能推广成所有用户或其他指标均改善。','The evidence supports position changes in this preview under these settings, not all users or improvements to other metrics.')
 };
 const feedback=()=>{
  const nextFields={...fields,vReserve:String(reserve)},result=checkVitalsPractice(mode,nextFields);
  onChange({fields:nextFields,check:result,artifact:vitalsArtifact(mode,nextFields,language),reviewed:false});
 };
 return <div className="vitals-practice" data-vitals-mode={mode}>
  <header className="vitals-task-heading"><p className="lesson-kicker">{tx('站内可操作实验 · 合成情境','Interactive local experiment · synthetic scenario')}</p><h3>{label(s.title)}</h3><p>{label(s.goal)}</p><p className="vitals-measure-scope">{tx('你会交付：指标选择、按钮前后位置、修正设置和一段复核说明。无需安装工具，直接在下方完成。','You will produce a metric choice, button positions, a revised setting and a review. Complete the experiment below without installing tools.')}</p></header>
  <section className="vitals-step"><h3><span>1</span>{tx('选指标，观察修改前的页面','Choose a metric and observe the original')}</h3><p>{tx('现象是内容到达后按钮被推开。先选你要调查的指标，再点运行；按钮将在模拟内容出现后移动。','The symptom is a button being pushed when content arrives. Choose the metric to investigate and run; watch the button as simulated content appears.')}</p>
   <fieldset className="vitals-metric-picker" disabled={!!running}><legend>{tx('最相关的调查指标','Most relevant metric to investigate')}</legend>{[['LCP','主要内容加载','Main-content loading'],['INP','交互响应','Interaction responsiveness'],['CLS','布局稳定性','Visual stability']].map(([value,z,e])=><label key={value}><input type="radio" name={'vitals-metric-'+mode} value={value} checked={fields.vMetric===value} onChange={()=>updateField('vMetric',value)}/><strong>{value}</strong><span>{tx(z,e)}</span></label>)}</fieldset>
   <button type="button" className="skill-control" disabled={!!running} onClick={()=>run('original')}>{running==='original'?tx('正在插入模拟内容…','Inserting simulated content…'):tx('运行原页面','Run the original page')}</button>
  </section>
  <section className="vitals-step"><h3><span>2</span>{tx('修改空间设置，运行同一情境','Revise the space and rerun the same scenario')}</h3>
   <div className="vitals-experiment"><div className="vitals-controls"><p>{tx('材料：内容加载后高度为','Material: loaded content height is ')} <strong>{s.height}px</strong>{tx('。原页面预留','; the original reserves ')} <strong>{s.reserved}px</strong>。</p><label className="vitals-height-field">{tx('我预留的高度（px）','My reserved height (px)')}<input inputMode="numeric" type="number" min="0" max="240" step="1" disabled={!!running} value={reserve} onChange={e=>updateField('vReserve',e.target.value)}/></label><p>{tx('修改数值后点击应用。预览从内容未到达状态重新开始，等同一份内容插入后，再读取按钮位置。','Change the value and apply. The preview resets to the unloaded state, inserts the same content and reads the button position again.')}</p><pre><code>{`.content-slot { min-height: ${reserve===''?'?':reserve}px; }`}</code></pre><button type="button" className="skill-control primary" disabled={!!running} onClick={()=>run('retest')}>{running==='retest'?tx('正在复测…','Retesting…'):tx('应用设置并复测','Apply setting and retest')}</button></div>
    <div className="vitals-preview-wrap"><p className="vitals-preview-label">{tx('实验预览 · 当前预留','Experiment preview · reserved ')} {activeReserve}px</p><div className="vitals-preview" ref={frame} aria-label={tx('可观察的加载预览','Observable loading preview')} aria-busy={!!running}><div className="vitals-preview-caption">{tx('确认报名','Confirm registration')}</div><div className="vitals-content-slot" style={{minHeight:activeReserve}}>{loaded&&<div className={'vitals-late-content '+(mode==='independent'?'vitals-notice':'')} style={{height:s.height}} role="img" aria-label={label(s.content)}>{label(s.content)}<small>{s.height}px</small></div>}</div><button type="button" className="vitals-target" ref={target} tabIndex={-1} aria-disabled="true">{tx('确认按钮 · 观察它的位置','Confirm button · watch its position')}</button><p>{loaded?tx('模拟内容已插入。','Simulated content inserted.'):tx('等待模拟内容；点击左侧运行。','Waiting for simulated content; run on the left.')}</p></div></div>
   </div>{error&&<p role="alert" className="vitals-error">{error}</p>}
  </section>
  <section className="vitals-step"><h3><span>3</span>{tx('对照坐标，留下你的结论','Compare positions and record a conclusion')}</h3><p>{tx('位置从预览框顶部起算。下面是实际DOM读取值，单位为px；“位移”是加载后减加载前。','Positions are relative to the preview top and read from its rendered DOM in pixels. Movement is the loaded position minus the unloaded position.')}</p>
   <div className="vitals-results" role="region" aria-label={tx('修改前后位置对照','Before and after position comparison')} tabIndex={0}><table><thead><tr>{[tx('运行','Run'),tx('预留','Reserved'),tx('按钮加载前Y','Button Y before'),tx('按钮加载后Y','Button Y after'),tx('位移','Movement')].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{[[original,tx('原页面','Original')],[retest,tx('复测','Retest')]].map(([record,name])=><tr key={name}><th scope="row">{name}</th>{record?[record.reserved,record.before,record.after,record.delta].map((n,i)=><td key={i}>{n}px</td>):<td colSpan={4}>{tx('尚未运行','Not run yet')}</td>}</tr>)}</tbody></table></div>
   <p className="vitals-measure-scope">{tx('这是局部按钮位移，不是CLS分数。CLS无单位，需按浏览器规则统计布局位移；本实验没有测量整页CLS、LCP、INP或真实用户P75。点击触发的预期变化也不能直接当作CLS。','This is local button movement, not a CLS score. CLS is unitless and follows browser layout-shift rules. This experiment measures no whole-page CLS, LCP, INP or real-user P75. An expected click-triggered change is not automatically a CLS event.')}</p>
   <label className="vitals-scope-field">{tx('这些证据能支持什么结论？','What conclusion does this evidence support?')}<select value={fields.vScope||''} disabled={!!running} onChange={e=>updateField('vScope',e.target.value)}><option value="">{tx('先运行并比较，再选择','Run and compare before choosing')}</option><option value="all">{tx('所有用户的三个指标都变好了','All three metrics improved for all users')}</option><option value="local">{tx('当前预览中，合适的预留空间减少了按钮移动','Suitable reserved space reduced button movement in this preview')}</option><option value="lcp">{tx('按钮不再移动，说明主内容加载变快了','A stable button proves faster main-content loading')}</option></select></label>
   <button type="button" className="skill-control" disabled={!!running} onClick={feedback}>{tx('核对我的实验记录','Check my experiment record')}</button>
   {check&&<div className="vitals-feedback" role="status" data-check-pass={check.passed}><strong>{check.passed?tx('本情境的操作与可核对结果相符','The actions and checkable results match this scenario'):tx('还有步骤需要修正','Some steps need revision')}</strong>{check.issues.map(id=><p key={id}>{issueText[id]||id}</p>)}{check.passed&&<p>{tx('继续写下你依据哪两次位置读数作出判断，以及还需要怎样检查真实页面。','Explain which two position readings support your judgment and how you would check a real page next.')}</p>}</div>}
   <label className="vitals-review-field">{tx('我的证据与下一步复核','My evidence and next verification')}<textarea rows={3} maxLength={1600} value={task.reflection||''} onChange={e=>onChange({reflection:e.target.value,reviewed:false})} placeholder={tx('记录原页面与复测的位移；说明设置改了什么，并写出仍未验证的范围。','Record original and retest movement, the setting changed and the scope still unverified.')}/></label><label className="vitals-reviewed"><input type="checkbox" checked={!!task.reviewed} disabled={!check?.passed||(task.reflection||'').trim().length<20||!!running} onChange={e=>onChange({reviewed:e.target.checked})}/>{tx('已对照位置与设置，记录本次复核','I compared positions and settings and recorded this review')}</label><p className="vitals-measure-scope">{tx('说明长度只确认有记录，系统没有自动评定开放解释。练习不授叶，最终检验另行提交。','Text length only confirms a record exists; the open explanation is not automatically graded. Practice awards no leaves; submit the final check separately.')}</p>
  </section>
  <details className="vitals-real-page"><summary>{tx('把方法用到真实页面','Apply the method to a real page')}</summary><ol><li>{tx('在浏览器开发者工具的Performance面板录制加载与实际操作，查Layout Shifts记录和受影响元素。','Record loading and actual interactions in the browser Performance panel. Inspect Layout Shifts and affected elements.')}</li><li>{tx('为图片声明与素材相符的宽高或aspect-ratio；动态插入区保留合理空间。固定设备、网络、缓存和版本，再重复录制。','Declare image dimensions or aspect-ratio matching the asset and reserve suitable space for dynamic content. Repeat with aligned device, network, cache and version.')}</li><li>{tx('另外检查LCP、INP及移动/桌面的现场分布；本次局部实验不能替代这些证据。','Separately inspect LCP, INP and mobile/desktop field distributions; this local experiment does not replace that evidence.')}</li></ol><a href="https://web.dev/articles/optimize-cls" target="_blank" rel="noreferrer">web.dev · Optimize CLS ↗</a></details>
 </div>;
}
