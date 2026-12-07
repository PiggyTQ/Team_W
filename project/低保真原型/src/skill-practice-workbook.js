import {skillTeaching} from './skill-teaching.js';
import overrides from './skill-practice-overrides.json' with {type:'json'};
import guidedWeb from './skill-practice-guided-web.json' with {type:'json'};
import careerData from './skill-career-practice-data.json' with {type:'json'};
import careerWeb from './skill-career-practice-web.json' with {type:'json'};
import {checkVitalsPractice,vitalsScenario,vitalsArtifact} from './web-vitals-practice.js';
import {checkFormDesign, FORM_CHECK, FORM_SKILL, formDesign} from './registration-practice.js';

const pair=(zh,en)=>[zh,en];
// These are evidence-based case worksheets, not an arbitrary-code execution engine.
export function practiceWorksheet(key,mode='guided'){
 const p=skillTeaching[key];if(!p)return null;
 const custom=careerWeb[key]?.[mode]||careerData[key]?.[mode]||guidedWeb[key]?.[mode]||overrides[key]?.[mode];
 let result=custom|| (mode==='guided'?{
  given:p.worked.given,
  steps:p.worked.steps.map(s=>({title:s.title,instruction:pair('用上面的材料推演这一步，写出预期处理、结果和所用依据。没有提供实际运行证据的部分，记为待执行。','Work through this step using the supplied material. Record the expected procedure, result and evidence. Mark steps without execution evidence as not yet run.'),reference:s.detail})),
  reference:p.worked.result
 }:mode==='debug'?{
  given:p.worked.given,fault:p.pitfall.wrong,
  steps:[
   {title:pair('找出错误判断','Identify the faulty judgment'),instruction:pair('引用待检查说法中的具体部分，说明它与哪项给定或规则不一致。','Quote the specific faulty claim and identify the supplied fact or rule it contradicts.'),reference:p.pitfall.why},
   {title:pair('改写处理办法','Repair the approach'),instruction:pair('给出修正后的计算、代码片段或处理顺序；保留所用输入与约束。','Write the corrected calculation, code fragment or procedure, retaining the inputs and constraints.'),reference:p.pitfall.correct},
   {title:pair('留下验证依据','Record verification evidence'),instruction:pair('写一个能暴露原错误的检查，并区分由本题材料支持的结果与仍需实际验证的部分。','Describe a check that exposes the original error. Separate conclusions supported by these records from checks still requiring execution.')}
  ]
 }:{
  given:p.transfer.prompt,
  steps:[
   {title:pair('完成本次产物','Create the requested artifact'),instruction:p.transfer.prompt},
   ...p.transfer.criteria.slice(0,2).map((criterion,i)=>({title:pair('核对点 '+(i+1),'Verification point '+(i+1)),instruction:criterion}))
  ],reference:p.transfer.sample
 });
 result={...result,title:p.title,sourceUrls:p.sourceUrls};
 let hash=2166136261;for(const c of JSON.stringify([key,mode,result]))hash=Math.imul(hash^c.charCodeAt(0),16777619);
 return {...result,revision:(hash>>>0).toString(36)};
}
export const worksheetField=i=>'answer'+(i+1);
export function worksheetFields(packet,task){return task.fields?.sheetRev===packet.revision?task.fields:{};}
export function checkWorksheet(packet,fields={}){
 const issues=packet.steps.flatMap((_,i)=>fields[worksheetField(i)]?.trim()?[]:[worksheetField(i)]);
 return {kind:'worksheet-presence',passed:issues.length===0,issues};
}
export function currentPracticeEvidence(key,task){
 if(['data:sql-joins','testing:decision-tables','security:incident-handoff','ops:four-signals'].includes(key))return true;
 if(!task)return false;
 if(key===FORM_SKILL&&task.check?.kind===FORM_CHECK){
  return task.check.passed&&!!task.fields?.formRecipe&&checkFormDesign(formDesign(task.fields.formRecipe)).passed;
 }
 if(key==='frontend:web-vitals')return task.check?.kind==='vitals-simulation'&&task.check.passed&&checkVitalsPractice('independent',task.fields).passed;
 if(task.fields?.sheetRev){
  const p=practiceWorksheet(key,'independent');
  return !!p&&task.fields.sheetRev===p.revision&&task.check?.kind==='worksheet-presence'&&task.check.passed&&checkWorksheet(p,task.fields).passed;
 }
 return false;
}
export function writeWorksheetStep(packet,task,index,value){
 const {formRecipe,externalDesignUrl,externalDesignNote}=task.fields||{};
 const fields={...worksheetFields(packet,task),sheetRev:packet.revision,[worksheetField(index)]:value,
  ...(formRecipe?{formRecipe}:{}),...(externalDesignUrl?{externalDesignUrl,externalDesignNote}:{})};
 const artifact=packet.steps.map((s,i)=>'Step '+(i+1)+' — '+s.title[1]+'\n'+(fields[worksheetField(i)]||'')).join('\n\n');
 const previousArtifact=task.previousArtifact||(!task.fields?.sheetRev?task.artifact:task.fields.sheetRev!==packet.revision?task.artifact:'');
 return {fields,artifact,...(previousArtifact?{previousArtifact}:{}),reviewed:false};
}
export function worksheetDownload(packet,fields,language='zh'){
 const ix=language==='en'?1:0;
 return [packet.title[ix],packet.given[ix],...(packet.fault?[packet.fault[ix]]:[]),...packet.steps.flatMap((s,i)=>['\n'+(i+1)+'. '+s.title[ix],s.instruction[ix],fields[worksheetField(i)]||'']),...packet.sourceUrls].join('\n\n');
}
export function practiceRecordMaterials(key,work,language='zh'){
 if(['data:sql-joins','testing:decision-tables','security:incident-handoff','ops:four-signals'].includes(key))return [];
 return ['guided','debug','independent'].flatMap(mode=>{
  const task=work.tasks?.[mode];
  if(key==='frontend:web-vitals')return [mode,vitalsScenario(mode).goal[language==='en'?1:0],vitalsArtifact(mode,task?.fields,language)];
  const packet=practiceWorksheet(key,mode);return packet?[mode,worksheetDownload(packet,worksheetFields(packet,task||{}),language)]:[];
 });
}
