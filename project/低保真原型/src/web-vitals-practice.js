export const VITALS_PRACTICE_REVISION='layout-1';
const scenarios={
 guided:{height:80,reserved:0,content:['延迟加载的配图','Late illustration'],title:['给图片留出位置','Reserve space for an image'],goal:['图片加载后占80px高。先运行原页面，观察确认按钮的位置；再预留合适高度，复测它是否还会移动。','The image is 80px tall when loaded. Run the original page and observe the confirmation button; reserve suitable space and retest its position.']},
 debug:{height:112,reserved:56,content:['延迟加载的商品图片','Late product image'],title:['找出仍然移动的原因','Diagnose the remaining movement'],goal:['图片实际高度112px，但原页面只预留56px。运行后比较预留值与实际高度，修正设置并复测。','The image is 112px tall, but the page reserves only 56px. Run it, compare the reservation with the actual height, correct the setting and retest.']},
 independent:{height:48,reserved:0,content:['订单状态通知条','Order-status notice'],title:['稳定异步插入的通知条','Stabilize an asynchronous notice'],goal:['通知条异步到达后占48px高。独立完成指标选择、原页面观察、空间修正与复测，提交一份带前后坐标的记录。','An asynchronous notice is 48px tall. Independently choose a metric, observe the original, reserve space and retest, then submit the before/after position record.']}
};
export function vitalsScenario(mode){return scenarios[mode]||scenarios.guided;}
export function vitalsReserved(value){const n=Number(value);return String(value).trim()!==''&&Number.isFinite(n)&&n>=0&&n<=240?n:null;}
export function makeVitalsObservation(mode,reserved,before,after){
 const round=n=>Math.round(n*100)/100;
 return {revision:VITALS_PRACTICE_REVISION,mode,height:vitalsScenario(mode).height,reserved,before:round(before),after:round(after),delta:round(after-before)};
}
export function readVitalsObservation(value,mode){
 try{
  const v=JSON.parse(value),s=vitalsScenario(mode);
  if(v.revision!==VITALS_PRACTICE_REVISION||v.mode!==mode||v.height!==s.height)return null;
  if(!['reserved','before','after','delta'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k])))return null;
  if(v.reserved<0||v.reserved>240||Math.abs(v.before)>10000||Math.abs(v.after)>10000||Math.abs((v.after-v.before)-v.delta)>.1)return null;
  if(Math.abs(v.delta-Math.max(s.height-v.reserved,0))>1)return null;
  return v;
 }catch{return null;}
}
export function checkVitalsPractice(mode,fields={}){
 const issues=[],s=vitalsScenario(mode),reserve=vitalsReserved(fields.vReserve),original=readVitalsObservation(fields.vOriginal,mode),retest=readVitalsObservation(fields.vRetest,mode);
 if(fields.vMetric!=='CLS')issues.push('metric');
 if(!original||original.reserved!==s.reserved)issues.push('original');
 if(reserve===null)issues.push('reserve');
 if(!retest)issues.push('retest');
 else{
  if(reserve!==retest.reserved)issues.push('changed');
  if(Math.abs(retest.delta)>1)issues.push('movement');
 }
 if(reserve!==null&&reserve!==s.height)issues.push('size');
 if(fields.vScope!=='local')issues.push('scope');
 return {kind:'vitals-simulation',passed:issues.length===0,issues};
}
export function vitalsArtifact(mode,fields={},language='zh'){
 const original=readVitalsObservation(fields.vOriginal,mode),retest=readVitalsObservation(fields.vRetest,mode),en=language==='en';
 const label=(z,e)=>en?e:z;
 return [label('布局稳定性练习记录','Layout stability practice record'),`mode: ${mode}`,`metric to investigate: ${fields.vMetric||'—'}`,
  original?label('原页面','Original')+`: reserved=${original.reserved}px; button y=${original.before}→${original.after}px; delta=${original.delta}px`:label('原页面尚未运行','Original not run'),
  retest?label('复测','Retest')+`: reserved=${retest.reserved}px; button y=${retest.before}→${retest.after}px; delta=${retest.delta}px`:label('尚未复测','Retest not run'),
  label('只记录本预览中按钮相对坐标的变化；未测量整页CLS、LCP、INP或真实用户分布。','Records button movement in this preview only; no whole-page CLS, LCP, INP or real-user distribution was measured.')].join('\n');
}
