import React, {useId, useState} from 'react';
import {alertCases, alertTaskCheck, alertFeedback, validAlertRule} from './service-alert-model';
import {AlertData, AlertRuleEditor, AlertTimeline, AlertBehaviorReview, AlertReference, alertRule, readAlertRun} from './ServiceAlertViews';

export default function ServiceAlertLab({mode='guided', fields={}, onChange=()=>{}, language='zh', onCheck=()=>{}, check}) {
 const tx=(z,e)=>language==='en'?e:z, rule=alertRule(fields,mode), run=readAlertRun(fields.runSnapshot,mode);
 const [attemptedMode, setAttemptedMode]=useState(null), reasonsId=useId();
 const set=(key,value)=>onChange({...fields,[key]:value});
 const validRule=validAlertRule(rule);
 const missingInputs={rate:!fields.rate?.trim(),first:!fields.first?.trim(),missing:!fields.missing};
 const prerequisites=[
  !validRule&&tx('阈值须大于 0 且不超过 100%，请求下限须为 1–10000 的整数，持续时间须为 0–5 分钟的整数。','Use a threshold above 0% and at most 100%, a whole number of 1–10000 requests, and a whole duration of 0–5 minutes.'),
  missingInputs.rate&&tx('填写第 2 分钟的错误率。','Enter the error rate for minute 2.'),
  missingInputs.first&&tx('填写首次触发分钟，未触发时填写 none。','Enter the first firing minute, or none if the rule never fires.'),
  missingInputs.missing&&tx('选择第 10 分钟的缺数判断。','Choose what the missing data at minute 10 means.')
 ].filter(Boolean);
 const showPrerequisites=attemptedMode===mode&&prerequisites.length>0;

 function runAndCheck(){
  if(prerequisites.length){setAttemptedMode(mode);return;}
  setAttemptedMode(null);
  const saved={...fields,...rule,runSnapshot:JSON.stringify({rule,prediction:fields.first})};
  onCheck(alertTaskCheck(mode,saved),saved);
 }

 return <div className="alert-lab">
  <h3>{tx(...alertCases[mode].name)}</h3><AlertReference language={language}/>
  <div className="alert-focus-grid">
   <section><AlertData {...{mode,language}}/></section>
   <section className="alert-current-task">
    <h4>{tx('规则与运行前预测','Rule and predictions before running')}</h4>
    <AlertRuleEditor {...{rule,language}} onChange={set}/>
    {[
     ['rate',tx('第2分钟错误率(%)','Minute2 error percentage(%)')],
     ['first',tx('当前规则首次触发分钟（无则none）','First firing minute under this rule(or none)')]
    ].map(([key,label])=><label key={key}>{label}<input aria-label={label} aria-invalid={showPrerequisites&&missingInputs[key]||undefined} aria-describedby={showPrerequisites&&missingInputs[key]?reasonsId:undefined} value={fields[key]||''} onChange={event=>set(key,event.target.value)}/></label>)}
    <label>{tx('第10分钟意味着','Minute10 means')}<select aria-label={tx('缺数判断','Missing-data decision')} aria-invalid={showPrerequisites&&missingInputs.missing||undefined} aria-describedby={showPrerequisites&&missingInputs.missing?reasonsId:undefined} value={fields.missing||''} onChange={event=>set('missing',event.target.value)}>
     <option value="">—</option><option value="zero">{tx('错误率为0','Zero errors')}</option><option value="unknown">{tx('观测未知','Unknown observation')}</option>
    </select></label>
    <button type="button" className="skill-control skill-primary" aria-describedby={showPrerequisites?reasonsId:undefined} onClick={runAndCheck}>{tx('运行并核对计算与行为','Run and check calculations/behavior')}</button>
    {showPrerequisites&&<div id={reasonsId} role="status" className="follow-task-feedback"><ul>{prerequisites.map(reason=><li key={reason}>{reason}</li>)}</ul></div>}
    {check&&<div role="status" className="follow-task-feedback"><strong>{check.passed?tx('确定项符合本任务约束','Deterministic checks meet task constraints'):tx('请修正具体项目','Revise these items')}</strong>{check.issues.map(id=><p key={id}>{tx(...alertFeedback[id])}</p>)}</div>}
   </section>
  </div>
  {run&&<section className="alert-run-review">
   <h4>{tx('最近运行结果','Last run result')} · &gt;{run.rule.threshold}% · ≥{run.rule.minRequests}/min · for {run.rule.forMinutes}m</h4>
   {JSON.stringify(rule)!==JSON.stringify(run.rule)&&<p className="follow-fault">{tx('参数已编辑；以下保留上次运行，重新运行后更新。','Parameters edited;the previous run remains below until rerun.')}</p>}
   <AlertTimeline rows={run.rows} language={language}/><AlertBehaviorReview rows={run.rows} language={language}/>
  </section>}
  {check&&!run&&<p className="depth-scope">{tx('此前检查记录保留；重新运行可查看新版明细。','Prior check retained.Rerun to view detailed behavior.')}</p>}
 </div>;
}
