import React from 'react';
import {resolveLessonSection} from './skill-lesson-sequence';
import courses from './i18n/skill-follow-lessons.json';
import {TeachingSelfCheck} from './SkillTeachingLesson';
import {LessonCode} from './SkillDeepLesson';

export function FollowTable({columns,rows,caption,highlight}){
 return <div className="follow-table"><table>{caption&&<caption>{caption}</caption>}<thead><tr>{columns.map((c,i)=><th key={i} scope="col">{c}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i} data-highlight={highlight?.(row,i)||undefined}>{row.map((v,j)=><td key={j}>{v===null?<span className="follow-null">NULL</span>:String(v)}</td>)}</tr>)}</tbody></table></div>;
}
export function SqlInputs({data,language,selected}){return <div className="follow-inputs"><FollowTable caption={language==='en'?'orders · one order per row':'orders · 一行一笔订单'} columns={['order_id','order_amount']} rows={data.orders} highlight={r=>selected&&r[0]===selected}/><FollowTable caption={language==='en'?'lines · one line per row':'lines · 一行一条明细'} columns={['order_id','line_amount']} rows={data.lines} highlight={r=>selected&&r[0]===selected}/></div>;}
const teaching={orders:[['U',90],['V',40]],lines:[['U',10],['U',20]]};
function SqlVisual({kind,language,lessonState:s,onLessonState:set}){
 const en=language==='en',tx=(z,e)=>en?e:z;
 const key=s.sqlKey||'U',setKey=v=>set({sqlKey:v}),fixed=!!s.sqlFixed,setFixed=v=>set({sqlFixed:v}),where=!!s.sqlWhere,setWhere=v=>set({sqlWhere:v});
 if(kind==='sql-observe')return <div className="learning-observation"><SqlInputs data={teaching} language={language}/><p>{tx('原表订单总额130；待查报表总额220。先预测直接LEFT JOIN的行数。','Source order total130;report total220.Predict the raw LEFT JOIN row count.')}</p><label>{tx('预计结果行数','Predicted row count')}<input aria-label={tx('预计结果行数','Predicted row count')} value={s.sqlPrediction||''} onChange={e=>set({sqlPrediction:e.target.value,sqlPredicted:false})}/></label><button type="button" className="skill-control" onClick={()=>set({sqlPredicted:true})}>{tx('核对预测','Check prediction')}</button>{s.sqlPredicted&&<p role="status">{s.sqlPrediction==='3'?tx('预测正确。','Correct prediction.'):tx('还需要检查匹配次数。','Inspect match counts.')} {tx('一笔订单可贡献多行；下一节逐行追踪，不用改写订单金额。','An order can contribute multiple rows.Trace each match next;do not rewrite the order amount.')}</p>}</div>;
 if(kind==='sql-filter')return <div className="learning-observation"><div className="follow-switch"><button type="button" aria-pressed={!where} onClick={()=>setWhere(false)}>ON</button><button type="button" aria-pressed={where} onClick={()=>setWhere(true)}>WHERE</button></div><LessonCode language={language} text={'SELECT o.order_id, l.line_amount\nFROM orders o LEFT JOIN lines l\n  ON l.order_id=o.order_id'+(where?'\nWHERE l.line_amount > 15;':' AND l.line_amount > 15;')}/><FollowTable caption={tx('实际语义对应的输出','Output for this query')} columns={['order_id','line_amount']} rows={where?[['U',20]]:[['U',20],['V',null]]}/><p className="follow-observation-note">{where?tx('V被筛掉：NULL > 15不是真。','V is filtered out:NULL > 15 is not true.'):tx('V仍保留：ON只限制匹配明细。','V is retained:ON only limits matching lines.')}</p></div>;
 if(kind==='sql-fix')return <div className="learning-observation"><div className="follow-switch"><button type="button" aria-pressed={!fixed} onClick={()=>setFixed(false)}>{tx('直接关联','Raw join')}</button><button type="button" aria-pressed={fixed} onClick={()=>setFixed(true)}>{tx('先汇总再关联','Aggregate first')}</button></div><FollowTable caption={fixed?tx('中间汇总：每单至多一行','Intermediate aggregate:at most one row per order'):tx('明细输入：U仍有两行','Line input:U has two rows')} columns={['order_id',fixed?'line_total':'line_amount']} rows={fixed?[['U',30]]:teaching.lines}/><FollowTable caption={tx('关联结果','Joined result')} columns={['order_id','order_amount','line_total']} rows={fixed?[['U',90,30],['V',40,null]]:[['U',90,10],['U',90,20],['V',40,null]]} highlight={r=>!fixed&&r[0]==='U'}/><p className="follow-observation-note">{fixed?tx('2行 · 2个订单 · 90+40=130','2 rows · 2 orders · 90+40=130'):tx('3行 · 2个订单 · 90+90+40=220','3 rows · 2 orders · 90+90+40=220')}</p><LessonCode language={language} text={fixed?'WITH per_order AS (\n SELECT order_id,SUM(line_amount) AS line_total\n FROM lines GROUP BY order_id\n)\nSELECT o.order_id,o.order_amount,p.line_total\nFROM orders o LEFT JOIN per_order p\n ON o.order_id=p.order_id;':'SELECT o.order_id,o.order_amount,l.line_amount\nFROM orders o LEFT JOIN lines l\n ON o.order_id=l.order_id;'}/></div>;
 return <div className="learning-observation"><SqlInputs data={teaching} language={language} selected={key}/><div className="follow-key-picker"><span>{tx('追踪一笔订单','Trace an order')}</span>{['U','V'].map(id=><button type="button" key={id} aria-pressed={key===id} onClick={()=>setKey(id)}>{id}</button>)}<strong>{key==='U'?tx('1笔订单 → 2条匹配明细','1 order → 2 matching lines'):tx('1笔订单 → 0条匹配 → 1条保留行','1 order → 0 matches → 1 preserved row')}</strong></div><FollowTable caption={tx('连接后的每一行','Each joined row')} columns={['order_id','order_amount','line_amount']} rows={[["U",90,10],["U",90,20],["V",40,null]]} highlight={r=>r[0]===key}/><p className="follow-observation-note">{tx('订单总额130 → 逐行求和220：高亮的U重复带入90元。','Original total130 → output sum220:U contributes90 twice.')}</p></div>;
}
function DecisionVisual({kind,language,lessonState:s,onLessonState:set}){
 const tx=(z,e)=>language==='en'?e:z,member=s.decisionMember!==false,amount=s.decisionAmount??'30',reached=Number(amount)>=100;
 if(kind==='decision-matrix')return <div className="learning-observation"><h4>{tx('组合已经列出，请为每行填写动作','The combinations are listed;assign each action')}</h4><div className="follow-table"><table><thead><tr>{[tx('会员','Member'),tx('金额≥100','Spend≥100'),tx('运费','Fee')].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{[[true,true],[true,false],[false,true],[false,false]].map(([m,a],i)=><tr key={i} data-highlight={s.decisionChecked&&s['decisionR'+i]!==String(i===3?8:0)||undefined}><td>{m?tx('是','Yes'):tx('否','No')}</td><td>{a?tx('是','Yes'):tx('否','No')}</td><td><select aria-label={tx('学习组合','Lesson combination ')+(i+1)} value={s['decisionR'+i]||''} onChange={e=>set({['decisionR'+i]:e.target.value,decisionChecked:false})}><option value="">—</option><option value="0">0</option><option value="8">8</option></select>{s.decisionChecked&&<span> {s['decisionR'+i]===String(i===3?8:0)?'✓':tx('回看OR条件','Revisit OR')}</span>}</td></tr>)}</tbody></table></div><button type="button" className="skill-control" onClick={()=>set({decisionChecked:true})}>{tx('逐行核对','Check each row')}</button>{s.decisionChecked&&<p role="status">{tx('会员或满额任一成立即可免运费。前三行0，最后一行8；本次仅是随堂核对。','Either membership OR sufficient spend waives the fee.Rows are0,0,0,8.This is only a lesson check.')}</p>}</div>;
 if(kind==='decision-boundary')return <div className="learning-observation"><FollowTable caption={tx('固定非会员，只比较端点运算符','Fix nonmembership;compare boundary operators')} columns={[tx('金额','Spend'),99,100,101]} rows={[[tx('正确：≥100','Correct:≥100'),8,0,0],[tx('错误：>100','Incorrect:>100'),8,8,0]]} highlight={(_,i)=>i===1}/><p>{tx('只有100处出现差异。边界检查补充组合覆盖，不需要再次展示完整四行答案。','Only100 differs.Boundary checks supplement combination coverage;the full answer table need not be repeated.')}</p></div>;
 return <div className="learning-observation"><div className="follow-order-input"><label>{tx('会员','Member')}<select value={member?'yes':'no'} onChange={e=>set({decisionMember:e.target.value==='yes'})}><option value="yes">{tx('是','Yes')}</option><option value="no">{tx('否','No')}</option></select></label><label>{tx('订单金额','Order amount')}<input type="number" min="0" step="1" value={amount} onChange={e=>set({decisionAmount:e.target.value})}/></label></div><p className="follow-observation-note">{tx('本例动作：运费','Action for this input:fee')} <strong>{member||reached?0:8}</strong> · {member?tx('会员条件本身就足够','Membership alone suffices'):reached?tx('非会员但已满额','Nonmember but threshold met'):tx('两条件均不满足','Neither condition holds')}</p><p>{tx('这里只观察一个输入。下一段列出所有组合，由你填写动作。','Observe one input here.Next enumerate combinations and fill the actions yourself.')}</p></div>;
}
function HandoffVisual({kind,language,lessonState:s,onLessonState:set}){
 const en=language==='en',tx=(z,e)=>en?e:z,selected=s.handoffSelected||'L17',setSelected=v=>set({handoffSelected:v});
 if(kind==='handoff-authority')return <div className="learning-observation"><h4>{tx('只有批准，不等于已经执行','Approval alone is not execution')}</h4><p>{tx('材料：A7批准隔离H1；R2记载H1隔离完成；H2未申请；没有业务恢复测量。分别判断：','Materials:A7 approves H1 isolation;R2 records completed H1 isolation;H2 has no approval;no recovery measurement.Judge separately:')}</p>{[['h1','H1已获准且隔离完成','H1 isolation authorized and completed','yes'],['h2','可直接隔离H2','H2 may be isolated immediately','no'],['recovery','可宣告业务已经恢复','Business recovery is established','no']].map(([id,z,e,answer])=><label key={id}>{tx(z,e)}<select aria-label={tx(z,e)} value={s['authority'+id]||''} onChange={event=>set({['authority'+id]:event.target.value,authorityChecked:false})}><option value="">—</option><option value="yes">{tx('有依据','Supported')}</option><option value="no">{tx('无依据','Unsupported')}</option></select>{s.authorityChecked&&<span>{s['authority'+id]===answer?' ✓':tx(' 需复核证据种类',' Revisit evidence type')}</span>}</label>)}<button type="button" className="skill-control" onClick={()=>set({authorityChecked:true})}>{tx('核对权限与状态','Check authority/status')}</button>{s.authorityChecked&&<p role="status">{tx('A7与R2仅覆盖H1批准和执行。H2需另行授权，恢复需业务验证；记录不能扩大授权范围。','A7/R2 cover H1 approval/execution only.H2 needs separate authority;recovery needs business verification.A record cannot widen scope.')}</p>}</div>;
 if(kind==='handoff-record')return <div className="learning-observation"><h4>{tx('一份可继续执行的交接','An actionable handoff')}</h4><dl className="follow-handoff-example">{[[tx('确认事实','Facts'),tx('02:00Z，H1出现请求超时。','02:00Z:H1 requests time out.')],[tx('证据与动作','Evidence/actions'),tx('L17支持超时；A7批准隔离；R2记录02:04Z隔离完成。','L17 records timeout;A7 approves isolation;R2 records completion02:04Z.')],[tx('仍未知','Unknowns'),tx('H2未检查；H1超时根因未确认；隔离不代表业务已恢复。','H2 unexamined;H1 root cause unknown;isolation is not business recovery.')],[tx('待办与责任','Next action/owner'),tx('值班乙核对H2日志，02:20Z更新影响范围；新增处置先申请批准。','Responder B checks H2 logs and updates scope02:20Z;new containment needs approval.')]].map(([a,b])=><div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div>;
 const rows=[['L17',tx('02:00Z H1超时','02:00Z H1 timeout'),tx('确认出现服务异常','Observed service failure'),tx('不能证明受感染','Does not establish infection')],['A7',tx('02:03Z 批准隔离H1','02:03Z isolation approved forH1'),tx('动作被授权','Action authorized'),tx('不能证明已经执行','Does not establish execution')],['R2',tx('02:04Z H1隔离完成','02:04Z H1 isolated'),tx('动作已执行','Action executed'),tx('不能证明根因消除','Does not establish root-cause removal')],['H2',tx('未检查，无证据','Unexamined,no evidence'),tx('明确列为未知','Explicitly unknown'),tx('不能写安全或已受影响','Neither safe nor affected is established')]];
 return <div className="learning-observation"><div className="follow-switch">{rows.map(r=><button type="button" key={r[0]} aria-pressed={r[0]===selected} onClick={()=>setSelected(r[0])}>{r[0]}</button>)}</div><FollowTable caption={tx('观察 → 有依据的表述 → 推断边界','Observation → supported statement → limits')} columns={[tx('材料','Reference'),tx('观察','Observation'),tx('可以写','Supported'),tx('仍不能写','Not established')]} rows={rows} highlight={r=>r[0]===selected}/><p className="follow-observation-note">{tx('证据支持到哪里，表述就停在哪里。','Stop the claim where the evidence stops.')}</p></div>;
}
function LessonTry({kind,language,lessonState:s,onLessonState:set}){
 const en=language==='en',tx=(z,e)=>en?e:z,answer=s.tryAnswer||'',setAnswer=v=>set({tryAnswer:v}),checked=!!s.tryChecked,setChecked=v=>set({tryChecked:v});
 const sql=kind==='sql-try',decision=kind==='decision-try';
 const prompt=sql?tx('P有2条明细，Q无明细。LEFT JOIN应有几行？','P has2 lines,Q none. How many LEFT JOIN rows?'):decision?tx('会员只买30元，本例运费是多少？','A member spends30. What is the shipping fee?'):tx('H2尚未检查，能写“H2安全”吗？填写“不能”或no。','H2 is unexamined. Can it be called safe? Enter no.');
 const correct=sql?answer.trim()==='3':decision?answer.trim()==='0':/^(不能|no)$/i.test(answer.trim());
 return <div className="learning-observation follow-try"><h4>{tx('停一下，自己判断','Pause and predict')}</h4><label>{prompt}<input value={answer} onChange={e=>{setAnswer(e.target.value);setChecked(false);}}/></label><button className="skill-control" type="button" onClick={()=>setChecked(true)}>{tx('核对判断','Check your prediction')}</button>{checked&&<p role="status" data-check-pass={correct}>{correct?tx('这个判断正确。','This prediction is correct.'):tx('再看一次：','Revisit: ')}{sql?tx('P贡献2行，Q仍贡献1条保留行。','P contributes2 rows and Q1 preserved row.'):decision?tx('会员条件已足够，不需要同时满额。','Membership alone is sufficient.'):tx('未检查必须保持未知，不能直接归为安全。','Unexamined must remain unknown rather than safe.')}</p>}<p className="depth-scope">{tx('这是随堂检查，不计入最终检验，也不触发生长。','This in-lesson check is separate from the final check and awards no leaves.')}</p></div>;
}
export default function SkillFollowLesson({skillKey,section,setSection,label,language,depth,materials,handsOn,lessonState={},onLessonState=()=>{}}){
 const course=courses[skillKey];if(!course)return null;
 const current=course.stages.find(s=>s.id===resolveLessonSection(skillKey,section))||course.stages[0];
 const index=course.stages.indexOf(current),last=course.stages.length-1,isTrial=index===last;
 const tx=(z,e)=>language==='en'?e:z;
 const chapterTitle=i=>i===last?tx('自己试一遍','Try it yourself'):label(course.stages[i].title);
 const explanation=<div className="follow-course-body">
  <div className="follow-explanation">
   <p className="lesson-kicker">{index+1} / {course.stages.length} · {tx('合成教学情境','Synthetic teaching scenario')}</p>
   <h3>{label(index===0?course.opening:current.lead)}</h3>
   {index===0&&<p className="follow-intro-lead">{label(current.lead)}</p>}
   {current.paragraphs.map((p,i)=><p key={i}>{label(p)}</p>)}
   {current.afterCheck&&lessonState.decisionChecked&&<details>
    <summary>{tx('合并规则与冲突处理','Merging rules and resolving conflicts')}</summary>
    {current.afterCheck.map((p,i)=><p key={i}>{label(p)}</p>)}
   </details>}
  </div>
  <div className="follow-visual">
   {current.visual.endsWith('-try')?<LessonTry kind={current.visual} language={language} {...{lessonState,onLessonState}}/>:
    current.visual.startsWith('sql-')?<SqlVisual kind={current.visual} language={language} {...{lessonState,onLessonState}}/>:
    current.visual.startsWith('decision-')?<DecisionVisual kind={current.visual} language={language} {...{lessonState,onLessonState}}/>:
    <HandoffVisual kind={current.visual} language={language} {...{lessonState,onLessonState}}/>}
  </div>
 </div>;
 return <div className="follow-course" data-follow-course={skillKey}>
  <nav className="follow-contents" aria-label={tx('本课问题','Questions in this lesson')}>
   {course.stages.map((s,i)=><button type="button" key={s.id} aria-current={s.id===current.id?'step':undefined} onClick={()=>setSection(s.id)}>
    <small>{String(i+1).padStart(2,'0')}</small>{chapterTitle(i)}
   </button>)}
  </nav>
  {isTrial ? <>
   {handsOn}
   <details className="teaching-recap">
    <summary>{tx('回看示范核对','Revisit the worked checks')}</summary>
    {explanation}
    {current.id==='sources'&&<section className="follow-further">
     <h4>{tx('方法与核对依据','Method and verification evidence')}</h4>
     <p>{label(depth.concept)}</p><p>{label(depth.method)}</p><p>{label(depth.verify)}</p>
    </section>}
   </details>
   <TeachingSelfCheck {...{skillKey,label,language,lessonState,onLessonState}}/>
   {materials}
  </> : <>{materials}{explanation}</>}
  <footer className="follow-course-actions">
   {index>0&&<button type="button" className="skill-control" onClick={()=>setSection(course.stages[index-1].id)}>{tx('上一节','Previous')}</button>}
   {!isTrial&&<button type="button" className="skill-control skill-primary" onClick={()=>setSection(course.stages[index+1].id)}>{chapterTitle(index+1)} →</button>}
  </footer>
 </div>;
}
export const hasFollowLesson=key=>!!courses[key];
