import React from 'react';
import ProductIcon from './ProductIcon';
import Example from './CareerArtifactExamples';
import CareerTrial from './CareerTrial';
import CareerGrowthCollaboration from './CareerGrowthCollaboration';
import {projectRoute} from './practice-project-model';
import skillProjects from './skill-project-links.json';

function ChapterHead({icon,title,description,children}){
 return <header className="career-chapter-head"><span className="career-chapter-symbol"><ProductIcon name={icon} size={29}/></span><div><h2>{title}</h2>{description&&<p>{description}</p>}</div>{children&&<div className="career-chapter-action">{children}</div>}</header>;
}

export function CareerOverviewSection({role,guide,tx,readingLink,sourceUrl,onSource}){
 const occupation=role.occupation;
 return <section className="career-reading-section career-overview-experience" id="career-overview" tabIndex={-1}>
  <ChapterHead icon="compass" title={tx('工作内容','Work activities')}>{readingLink('work',tx('查看工作案例','View work case'))}</ChapterHead>
  <ol className="career-work-moments">{guide.workMoments.map((moment,i)=><li key={moment.title}><span className="career-moment-number">{i+1}</span><h3>{moment.title}</h3><p>{moment.text}</p><div><ProductIcon name="file" size={18}/><span>{moment.output}</span></div></li>)}</ol>
  <div className="career-scope-layout"><section className="career-specialisations"><h3>{tx('细分方向','Specializations')}</h3><dl>{occupation.tracks.map(track=><div key={track.title}><dt>{track.title}</dt><dd>{track.text}</dd></div>)}</dl></section><aside className="career-boundary-panel"><ProductIcon name="balance" size={30}/><h3>{tx('职责范围','Responsibility scope')}</h3><p>{guide.boundary}</p><details><summary>{tx('完整职责范围','Full responsibility scope')}</summary><p>{occupation.intro}</p><p>{occupation.boundary}</p></details></aside></div>
  <details className="career-full-workflow"><summary>{tx('工作流程','Workflow')}</summary><ol>{occupation.flow.map(step=><li key={step.title}><h4>{step.title}</h4><p>{step.text}</p></li>)}</ol></details>
  <SourceLinks role={role} sourceUrl={sourceUrl} onSource={onSource} ids={occupation.sourceIds} label={tx('资料来源','Sources')}/>
 </section>;
}

export function CareerCaseSection({role,guide,tx,readingLink,sourceUrl,onSource}){
 return <section className="career-reading-section" id="career-work" tabIndex={-1}>
  <ChapterHead icon="clipboard" title={guide.caseTitle}><span className="career-synthetic-label">{tx('合成教学案例','Synthetic teaching case')}</span></ChapterHead>
  <div className="career-case-stage">
   <section className="career-case-brief"><div className="career-case-sender"><ProductIcon name="collaboration" size={21}/><span>{tx('委托方','Requester')}<strong>{role.case.requester}</strong></span></div><h3 className="career-case-question">{role.case.question}</h3><div className="career-case-input"><h4>{tx('输入与限制','Inputs and constraints')}</h4><p>{role.case.input}</p>{role.practice.materials&&readingLink('practice',tx('查看练习材料','View exercise materials'))}</div></section>
   <aside className="career-case-preview"><header><ProductIcon name="file" size={21}/><h3>{tx('产物预览','Deliverable preview')}</h3></header><div className="career-preview-paper"><Example value={role.case.preview}/></div><a className="career-preview-link" href="#career-deliverables">{tx('查看交付产物','View deliverables')}</a></aside>
  </div>
  <div className="career-case-lens"><span>{role.focus}</span><p>{role.occupation.slice}</p></div>
  <div className="career-case-judgments"><section><h3><ProductIcon name="graph" size={22}/>{tx('处理与判断','Process and decisions')}</h3><ol>{role.case.decisions.map((r,i)=><li key={i}>{r}</li>)}</ol></section><section className="career-review-note"><h3><ProductIcon name="collaboration" size={22}/>{tx('复核人','Reviewer')}</h3><p>{role.case.review}</p></section></div>
  <SourceLinks role={role} sourceUrl={sourceUrl} onSource={onSource} ids={role.sourceRecords.filter(r=>role.sourceClaims[r.id]?.some(claim=>/^(case|workflow|deliverables)(\.|$)/.test(claim))).map(r=>r.id)} label={tx('方法来源','Method sources')}/>
  <ol className="career-work-chain">{role.workflow.map((r,i)=><li key={i}><span className="career-chain-index">{String(i+1).padStart(2,'0')}</span><div><h3>{r.title}</h3><p>{r.description}</p><small><ProductIcon name="file" size={16}/>{r.output}</small></div></li>)}</ol>
  <div className="career-delivery-heading"><span><ProductIcon name="file" size={25}/></span><h2 id="career-deliverables" tabIndex={-1} className="career-delivery-title">{tx('交付产物','Deliverables')}</h2></div>
  <div className={'career-artifacts count-'+role.deliverables.length+(role.id==='data'?' data-artifacts':'')}>{role.deliverables.map((d,i)=><section className="career-artifact" data-example={d.example.kind} key={i}><header><span>{String(i+1).padStart(2,'0')}</span><div><h3>{d.title}</h3><p>{d.description}</p></div><ProductIcon name="file" size={24}/></header><div className="career-artifact-body"><div className="career-artifact-document"><Example value={d.example}/></div><aside><dl className="career-artifact-use"><div><dt>{tx('接收方','Recipient')}</dt><dd>{d.audience}</dd></div><div><dt>{tx('用途','Purpose')}</dt><dd>{d.use}</dd></div></dl><h4>{tx('验收标准','Acceptance criteria')}</h4><ul className="career-quality-checks">{d.checks.map((v,j)=><li key={j}><ProductIcon name="check" size={16}/>{v}</li>)}</ul></aside></div></section>)}</div>
 </section>;
}

export function CareerPreparationSection({role,tx,evidence,link}){
 return <section className="career-reading-section" id="career-preparation" tabIndex={-1}>
  <ChapterHead icon="graduation" title={tx('技能准备','Skills')} description={role.occupation.preparation}/>
  <div className="career-preparation-rows">{role.preparation.map((r,i)=><section className="career-readiness-item" key={i}><header><span>{String(i+1).padStart(2,'0')}</span><h3>{r.skill}</h3></header><div className="career-readiness-work"><h4>{tx('工作用途','Use at work')}</h4><p>{r.work}</p></div><div className="career-readiness-quality"><h4><ProductIcon name="check" size={19}/>{tx('质量标准','Quality criteria')}</h4><p>{r.quality}</p></div></section>)}</div>
  <aside className="career-evidence-note"><div><ProductIcon name="bookmark" size={28}/></div><section><h3>{tx('关联材料','Related materials')}</h3><p>{evidence.length?tx('已关联','Linked')+': '+evidence.length:tx('暂无关联材料','No related materials')}</p>{evidence.length>0&&<ul>{evidence.map(c=><li key={c.id} translate="no">{c.title}</li>)}</ul>}</section>{link('/assessment?tab='+encodeURIComponent('原文确认'),tx('管理关联','Manage links'),'button')}</aside>
 </section>;
}

export function CareerGrowthSection({role}){return <CareerGrowthCollaboration key={role.id} role={role}/>;}

export function CareerPracticeSection({role,tx,s,update,sync,ownerKey,link,open}){
 const skill=new URLSearchParams(role.practice.route.split('?')[1]).get('skill');
 const project=skillProjects[role.id+':'+skill]?.[0];
 return <section className="career-reading-section" id="career-practice" tabIndex={-1}>
  <ChapterHead icon="clipboard" title={role.practice.title} description={role.practice.brief}/>
  <div className="career-practice-sheet"><section><h3><ProductIcon name="file" size={22}/>{tx('练习输入','Exercise input')}</h3><p>{role.practice.input}</p><h3>{tx('练习步骤','Exercise steps')}</h3><ol>{role.practice.steps.map((v,i)=><li key={i}>{v}</li>)}</ol></section><section className="career-practice-outcome"><h3><ProductIcon name="bookmark" size={22}/>{tx('练习产物','Exercise deliverable')}</h3><p>{role.practice.deliverable}</p><h3>{tx('检查标准','Check criteria')}</h3><ul>{role.practice.checks.map((v,i)=><li key={i}>{v}</li>)}</ul></section></div>
  {role.practice.fork&&<section className="career-case-fork"><h3>{role.practice.fork.title}</h3><p>{role.practice.fork.question}</p>{role.practice.fork.example&&<Example value={role.practice.fork.example}/>}<small>{(()=>{const source=role.sourceRecords.find(r=>r.id===role.practice.fork.sourceId);return source&&<a href={source.url} target="_blank" rel="noreferrer">{source.title} · {role.practice.fork.section}</a>;})()}</small></section>}
  {role.practice.files&&<div className="career-file-links">{role.practice.files.map(f=><a key={f.url} href={f.url} download>{f.label}</a>)}</div>}
  <CareerTrial role={role} s={s} update={update} sync={sync} owner={ownerKey}/>
  <section className="career-reading-next"><h3>{tx('相关学习','Related learning')}</h3><div className="career-practice-actions">{link(role.practice.route,tx('学习相关技能','Learn the related skill'),'button primary')}{role.id==='data'?link(projectRoute('quality'),tx('数据质量项目','Data quality project'),'button'):project&&link(projectRoute(project.id),project.title[tx(0,1)],'button')}{link('/career-map?career='+role.id,tx('技能地图','Skill map'))}<button type="button" onClick={()=>open('goal',{goal:role.id,reason:'',backup:s.backup||''})}>{tx('预览目标','Preview goal')}</button></div></section>
 </section>;
}
const sourceTypes={
 occupational_standard:['职业标准','Occupational standard'],occupation_reference:['职业活动','Occupational activities'],
 technical_method:['技术方法','Technical method'],risk_framework:['专业框架','Professional framework'],
 vendor_method:['厂商方法','Vendor method'],professional_syllabus:['专业大纲','Professional syllabus'],
 optional_reference:['选读','Further reading'],historical_notice:['历史出处','Historical reference'],
};
const sourceStatuses={
 read_relevant_sections:['已核读所列章节','Listed sections reviewed'],
 read_institutional_copy:['已核读机构公开件','Institutional copy reviewed'],
 read_official_mirror:['已核读政务镜像','Government mirror reviewed'],
 read_index:['已核读目录，全文待核','Index reviewed; full text pending'],
 read_reposted_notice:['已核读机构转载件','Institutional repost reviewed'],
 metadata_only:['已核对版本和目录，正文待核','Version and contents checked; chapter review pending'],
};
function SourceLinks({role,ids,label,sourceUrl,onSource}){
 if(!ids.length)return null;
 return <div className="career-source-inline"><span>{label}</span>{ids.map(id=>{
  const record=role.sourceRecords.find(r=>r.id===id);
  return record&&<a key={id} href={sourceUrl(id)} onClick={event=>onSource(event,id)}>{record.title}</a>;
 })}</div>;
}
export function CareerSourcesSection({role,tx}){
 const dates=r=>[
  [tx('原文更新','Source updated'),r.originalUpdated||tx('未标注或待核','Not stated or unverified')],
  [tx('发布或创建','Published or created'),r.publicationDate],
  [tx('公告日期','Notice date'),r.noticeDate],
  [tx('镜像日期','Mirror date'),r.mirrorDate],
  [tx('范围版本日期','Scope version date'),r.scopeDate],
  [tx('批准日期','Approved'),r.approvalDate],
  [tx('核查访问','Reviewed on'),r.accessed],
 ].filter(([,v])=>v);
 return <section className="career-reading-section" id="career-sources" tabIndex={-1}>
  <ChapterHead icon="file" title={tx('资料来源','Sources')}/>
  <p className="career-source-version">{tx('内容版本','Content version')} <code>{role.version}</code></p>
  <div className="career-source-register">{role.sourceRecords.map(r=><details className="career-reference" id={'career-source-'+r.id} key={r.id}>
   <summary><ProductIcon name="file" size={22}/><span><strong>{r.title}</strong><span className="career-reference-publisher">{r.publisher} · {r.region}</span></span><small>{tx(...sourceTypes[r.type])}</small></summary>
   <div className="career-reference-body">
   <p>{r.coverage}</p>
   <p><strong>{tx('核读范围','Reviewed scope')} · </strong>{r.sections} · {tx(...sourceStatuses[r.status])}</p>
   <p><strong>{tx('支持的内容','Supports')} · </strong>{r.supports}</p>
   {r.note&&<p>{r.note}</p>}{r.fieldUpdates&&<p>{r.fieldUpdates}</p>}
   <dl>{[[tx('原文版本','Original version'),r.version],...dates(r)].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
   <div className="career-source-inline"><a href={r.url} target="_blank" rel="noreferrer">{tx('打开原文','Open source')}</a>{r.publicationUrl&&<a href={r.publicationUrl} target="_blank" rel="noreferrer">{tx('版本或公告记录','Edition or notice record')}</a>}{r.originalUrl&&<a href={r.originalUrl} target="_blank" rel="noreferrer">{tx('中央原链（待核）','Central link (unverified)')}</a>}</div>
   <details><summary>{tx('许可与用途','License and use')}</summary><p>{r.license}</p><p>{r.usage}</p><div className="career-source-inline">{r.licenseUrl&&<a href={r.licenseUrl} target="_blank" rel="noreferrer">{tx('原站许可说明','Source license information')}</a>}{r.attributionLicenseUrl&&<a href={r.attributionLicenseUrl} target="_blank" rel="noreferrer">CC BY 4.0</a>}</div></details>
   </div>
  </details>)}</div>
 </section>;
}
