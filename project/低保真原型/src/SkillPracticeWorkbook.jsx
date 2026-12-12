import React,{useId,useRef} from 'react';
import {practiceWorksheet,worksheetField,worksheetFields,checkWorksheet,writeWorksheetStep,worksheetDownload} from './skill-practice-workbook';
import './skill-practice-workbook.css';

export default function SkillPracticeWorkbook({skillKey,mode,task,onChange,language}){
 const packet=practiceWorksheet(skillKey,mode),en=language==='en',ix=en?1:0,tx=(z,e)=>en?e:z,firstRef=useRef(null),formId=useId();
 if(!packet)return null;
 const fields=worksheetFields(packet,task),current=fields.sheetRev===packet.revision,check=current&&task.check?.kind==='worksheet-presence'?task.check:null;
 const count=packet.steps.filter((_,i)=>fields[worksheetField(i)]?.trim()).length;
 const previous=task.previousArtifact||(!current?task.artifact:'');
 const usesCanaryWindow=skillKey==='ops:canary-gate'&&mode==='independent';
 const given=usesCanaryWindow
  ?tx('按「本次独立任务」观察窗作答。恢复时核对文件内容与积压回落。','Use the independent task window. For recovery, verify file contents and that the backlog has returned to normal.')
  :packet.given[ix];
 const firstInstruction=packet.steps[0]?.instruction[ix];
 const sharedInstruction=packet.steps.length>1&&packet.steps.every(step=>step.instruction[ix]===firstInstruction)?firstInstruction:null;
 const reviewHint=!check?tx('先检查填写情况。','Check for missing responses first.'):
  !check.passed?tx('先补齐标出的步骤。','Complete the marked steps first.'):
  task.reflection.trim().length<20?tx('复核说明至少需 20 字符。','Add at least 20 characters to the review rationale.'):'';
 const review=()=>{const started=writeWorksheetStep(packet,task,0,fields.answer1||'');onChange({...started,check:checkWorksheet(packet,started.fields),reviewed:false});};
 function download(){const blob=new Blob([worksheetDownload(packet,fields,language)],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=skillKey.replace(':','-')+'-'+mode+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <div className="practice-workbook" data-workbook={skillKey} data-workbook-mode={mode}>
  <header className="workbook-start">
   <h3>{usesCanaryWindow?tx('独立工作纸','Independent worksheet'):tx('案例材料（合成）','Case materials (simulated)')}</h3>
   <div className="workbook-start-actions">
    <button type="button" className="skill-control primary" onClick={()=>{firstRef.current?.scrollIntoView({block:'center'});firstRef.current?.focus({preventScroll:true});}}>{tx('开始第1步','Start step 1')} →</button>
    <button type="button" className="skill-control" onClick={download}>{tx('下载本次任务与作答','Download this task and responses')}</button>
   </div>
  </header>
  <section className="workbook-input">
   <p className="workbook-given" id={formId+'-given'}>{given}</p>
   {packet.fault&&<div className="workbook-fault"><strong>{tx('待检查的说法','Claim to diagnose')}</strong><p>{packet.fault[ix]}</p></div>}
  </section>
  <div className="workbook-progress" aria-live="polite">{tx('已填写','Recorded')} {count}/{packet.steps.length}</div>
  {sharedInstruction&&sharedInstruction!==given&&<p id={formId+'-shared'}>{sharedInstruction}</p>}
  {packet.steps.map((s,i)=>{
   const id=worksheetField(i),nameId=formId+'-title-'+id,hasError=check?.issues.includes(id);
   const instruction=s.instruction[ix],ownInstruction=!sharedInstruction&&instruction!==given;
   const descriptionId=instruction===given?formId+'-given':sharedInstruction?formId+'-shared':formId+'-instruction-'+id;
   return <section key={packet.revision+id} className="workbook-step" data-incomplete={hasError||undefined}>
    <div className="workbook-step-heading"><span aria-hidden="true">{i+1}</span><h4 id={nameId}>{s.title[ix]}</h4></div>
    {ownInstruction&&<p id={descriptionId}>{instruction}</p>}
    <textarea ref={i===0?firstRef:undefined} aria-labelledby={nameId} aria-describedby={descriptionId} aria-invalid={hasError||undefined}
     data-workbook-answer={id} data-i18n="off" rows={3} maxLength={1000} value={fields[id]||''} onChange={e=>onChange(writeWorksheetStep(packet,task,i,e.target.value))}/>
    {hasError&&<p className="workbook-error">{tx('请补上作答。','Add a response.')}</p>}
    {s.reference&&<details><summary>{tx('本步参考','Step reference')}</summary><p>{s.reference[ix]}</p></details>}
   </section>;
  })}
  {packet.reference&&<details className="workbook-reference"><summary>{tx('整体参考','Complete reference')}</summary><p>{packet.reference[ix]}</p></details>}
  <section className="workbook-review">
   <h4>{tx('检查与复核','Check and review')}</h4>
   <button type="button" className="skill-control" onClick={review}>{tx('检查填写情况','Check for missing responses')}</button>
   {check&&<p role="status" className="workbook-check">{check.passed?tx('已填齐，请对照参考。','All steps are filled. Compare with the reference.'):tx('还有步骤未填写。','Some steps still need responses.')}</p>}
   <label>{tx('核对依据与待验证项','Review evidence and pending checks')}<textarea rows={3} data-i18n="off" data-workbook-review maxLength={1600} value={task.reflection} onChange={e=>onChange({reflection:e.target.value,reviewed:false})}/></label>
   <label className="workbook-reviewed"><input type="checkbox" disabled={!!reviewHint} aria-describedby={reviewHint?formId+'-review':undefined}
    checked={current&&task.reviewed} onChange={e=>onChange({reviewed:e.target.checked})}/>{tx('已对照参考复核','Reviewed against the reference')}</label>
   {reviewHint&&<p id={formId+'-review'} className="workbook-review-hint">{reviewHint}</p>}
  </section>
  {previous&&<details className="workbook-previous"><summary>{tx('此前保存的作答（保留原文）','Previous response (original retained)')}</summary><pre data-i18n="off">{previous}</pre></details>}
 </div>;
}
