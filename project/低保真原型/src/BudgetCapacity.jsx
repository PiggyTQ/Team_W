import React from 'react';
import {taskCopy} from './native-task-copy.js';
import {budgetVisual} from './visual-records-model';
import {taskRoute} from './flow-navigation';
import ControlIcon from './ControlIcon';
const amount=n=>Number(n.toFixed(2));
export default function BudgetCapacity({s,date,period='week',compact=false,showDetails=!compact,link}){
 const daily=period==='day';
 const {used,budget,undated,known,over,tasks,scale,segments,budgetPosition}=budgetVisual(s,date,period);
 return <div className={`budget-capacity ${compact?'capacity-compact':''}`} data-state={!known?'unknown':over?'over':'available'}>
  <div className="capacity-header"><div><span>已安排</span><strong>{amount(used)}<small> 小时</small></strong></div><div><span>{daily?'本日预算':'本周总预算'}</span><strong>{known?amount(budget):'未定'}{known&&<small> 小时</small>}</strong></div></div>
  <div className="capacity-plot">
   {known?<><div className="capacity-scale" aria-hidden="true"><span>0h</span><span>{amount(scale)}h</span></div><div className="capacity-rail" role="meter" aria-label={daily?'本日预计投入与预算':'本周预计投入与预算'} aria-valuemin={0} aria-valuemax={budget} aria-valuenow={Math.min(used,budget)} aria-valuetext={`预计已安排${amount(used)}小时，总预算${amount(budget)}小时${over?'，已超预算':''}`}>{segments.map((part,i)=><span className="capacity-segment" key={part.id} aria-hidden="true" style={{width:part.share*100+'%','--segment-ink':['#323232','#747474','#a0a0a0'][i%3]}}/>)}{over&&<i className="capacity-budget-marker" aria-hidden="true" style={{left:budgetPosition*100+'%'}}/>}</div>{over&&<p className="capacity-over-label">预算位置：{amount(budget)} 小时</p>}</>:<div className="capacity-unknown">预算未定，暂不显示分配比例</div>}
  </div>
  <div className="capacity-legend"><span><i/>{known?'预计已安排':'预计投入'}</span><span>{!known?'预算未定':over?<>超出 <strong>{amount(used-budget)}</strong> 小时</>:<>可安排 <strong>{amount(budget-used)}</strong> 小时</>}</span></div>
  {daily&&known&&<p className="capacity-detail-note">本日预算按周预算平均折算。</p>}
  {!daily&&undated>0&&<p className="capacity-detail-note">未排期 {amount(undated)} 小时</p>}
  {showDetails&&<details className="capacity-ledger"><summary><ControlIcon name="route" size={16}/><span>查看预计投入明细</span><span className="capacity-task-count">{tasks.length} 项任务</span><ControlIcon name="chevron" size={15}/></summary><div>{!tasks.length&&<p className="capacity-detail-note">{daily?'本日没有计入预算的任务。':'本周没有计入预算的任务。'}</p>}{tasks.map((t,i)=><div className="capacity-task" key={t.id}><i aria-hidden="true" style={{background:['#323232','#747474','#a0a0a0'][i%3]}}/>{link?link(taskRoute(s,t),taskCopy(t,'title')):<span>{taskCopy(t,'title')}</span>}<span>{amount(segments[i].hours)}h</span></div>)}</div></details>}
 </div>;
}
