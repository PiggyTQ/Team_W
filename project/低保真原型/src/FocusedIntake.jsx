import React from 'react';
import {weeklyPlanBudget} from './plan-budget';
import {getLanguage} from './i18n/render';
import InvestigationFields from './InvestigationFields';

export function TaskPrecheckFields({s,data,input,area,select,change}){
  const {weekStart,budgetMinutes,allocatedMinutes,undatedMinutes}=weeklyPlanBudget(s,data.due||null);
  const allocated=Number(((weekStart?allocatedMinutes:undatedMinutes)/60).toFixed(2));
  const english=getLanguage()==='en';
  const hoursText=hours=>hours==null||hours===''?'未定':`${hours} ${english?(Number(hours)===1?'hour':'hours'):'小时'}`;
  return <section className="focused-intake task-precheck-fields" aria-label="核对本次行动">
    <dl className="intake-budget"><div><dt>每周预算</dt><dd>{hoursText(budgetMinutes>0?budgetMinutes/60:null)}</dd></div><div><dt>{weekStart?'已安排':'未排期'}</dt><dd>{hoursText(allocated)}</dd></div><div><dt>本次预计</dt><dd>{hoursText(data.hours)}</dd></div></dl>
    {input('行动标题','title')}
    {area('为什么做 / 要回答的问题','purpose')}
    <div className="intake-delivery">{input('交付物与退出条件','product')}{input('预计投入（本周期小时）','hours','number')}</div>
    <details className="intake-disclosure"><summary>归属、活动与实践方式</summary><div className="intake-expanded">
      <div className="intake-pair">{select('归属（无主目标可独立）','association',['独立探索','主计划'])}{select('活动类型','kind',['本人记录的外部行动','原创模拟实践','自主学习'])}</div>
      <InvestigationFields data={data} change={change} showGuidance={false}/>
    </div></details>
  </section>;
}

export function JobResearchFields({data,input,area,select,careers}){
  return <section className="focused-intake job-research-fields" aria-label="岗位研究内容">
    <div className="intake-purpose"><h3>先保存岗位名称和要求原文</h3><p>这两项必填，其余信息可稍后补充；保存前请确认本地使用范围。</p></div>
    {input('岗位研究标题','title')}
    {area('本人允许处理的要求原文','text')}
    {select('对应职业方向','career',careers.map(c=>[c.id,c.name]))}
    <details className="intake-disclosure"><summary>企业、地点与来源 <small>选填 · {data.company||'企业未知'} · {data.location||'地点未知'}</small></summary><div className="intake-expanded">
      {input('企业 / 组织','company')}
      <div className="intake-pair">{input('地点（未知保留）','location')}{select('工作形式','form',['未知','现场','远程','混合'])}</div>
      {input('来源说明 / URL（可留空）','source')}
      {input('资料日期','date','date')}
    </div></details>
    <details className="intake-disclosure"><summary>研究状态、笔记与薪酬 <small>{data.status||'收藏'} · 选填</small></summary><div className="intake-expanded">
      {select('研究准备状态（与申请事件无关）','status',['收藏','调研中','准备','暂停','归档'])}
      {area('关注理由和私人笔记','note')}
      {input('薪酬原文（可空，不能推算）','salaryRaw')}
    </div></details>
  </section>;
}
