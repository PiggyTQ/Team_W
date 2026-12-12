import React,{useEffect,useRef,useState} from 'react';
import ResumeImport from './ResumeImport';
import ResumeSourceGroup from './ResumeSourceGroup';
import ResumeProfileEditor from './ResumeProfileEditor';
import {EducationEditor} from './CompletionPanels';
import SkillPicker from './SkillPicker';
import DisclosureContent from './DisclosureContent';
import {experienceCandidate,experienceTypes,normalizeExperienceDraft,patchExperienceDraft,switchExperienceMode} from './experience-writing-model';
import {contactFields} from './material-review-model';
import {myResumePath,resumeEditorPath} from './route-model';
import './assessment-materials.css';

const reviewPath='/assessment?tab=原文确认#assessment-review';
const resumesPath='/assessment?tab=当前简历';

function MaterialExperienceEditor({draft,update,commit}){
  const d=normalizeExperienceDraft(draft);
  const [saving,setSaving]=useState(false),[error,setError]=useState('');
  const edit=values=>{update({claimDraft:patchExperienceDraft(d,values)});setError('');};
  const mode=entryMode=>{update({claimDraft:switchExperienceMode(d,entryMode)});setError('');};
  const save=async action=>{
    if(saving)return;
    try{
      const claim=experienceCandidate(d);
      setError('');setSaving(true);
      await commit({mode:'manual',action,claim});
    }catch(failure){setError(failure.message);}
    finally{setSaving(false);}
  };
  return <form id="resume-material-form" className="material-manual" onSubmit={event=>{event.preventDefault();void save('confirm');}} noValidate>
    <fieldset disabled={saving}>
      <legend>添加一条经历</legend>
      <div className="material-fields">
        <label className="field"><span>经历标题（必填）</span><input autoComplete="off" required value={d.title} maxLength={160}
          onChange={event=>edit({title:event.target.value})}/></label>
        <label className="field"><span>经历类型</span><select value={d.type} onChange={event=>edit({type:event.target.value,skill:'未知'})}>
          {experienceTypes.map(type=><option value={type} key={type}>{type}</option>)}
        </select></label>
      </div>
      <div className="material-writing-method" role="group" aria-label="经历填写方式">
        <button type="button" aria-pressed={d.entryMode==='guided'} onClick={()=>mode('guided')}>填写具体行动</button>
        <button type="button" aria-pressed={d.entryMode==='raw'} onClick={()=>mode('raw')}>粘贴原文</button>
      </div>
      {d.entryMode==='guided'?<label className="field"><span>你具体做了什么？</span><textarea rows={4} required maxLength={120000}
        value={d.guidedParts.action} onChange={event=>edit({guidedParts:{action:event.target.value}})}/></label>
        :<label className="field"><span>原文 / 实际经历（必填）</span><textarea rows={5} required maxLength={120000}
          value={d.rawText} onChange={event=>edit({rawText:event.target.value,rawInitialized:true})}/></label>}
      <details><summary>补充背景、结果或本人贡献（选填）</summary>
        {d.entryMode==='guided'&&<div className="material-fields">
          <label className="field"><span>事情背景（选填）</span><textarea rows={3} value={d.guidedParts.context}
            onChange={event=>edit({guidedParts:{context:event.target.value}})}/></label>
          <label className="field"><span>结果或当前进展（选填）</span><textarea rows={3} value={d.guidedParts.outcome}
            onChange={event=>edit({guidedParts:{outcome:event.target.value}})}/></label>
        </div>}
        <label className="field"><span>我负责的部分（选填）</span><textarea rows={2} value={d.contribution}
          onChange={event=>edit({contribution:event.target.value})}/></label>
        <SkillPicker allowUnknown draft={d} change={edit}/>
      </details>
      <p className="muted">确认即表示你认可这条经历的内容。还想再核对，可以先保存为待确认。</p>
      <div className="actions">
        <button type="submit" className="primary">{saving?'正在保存…':'确认并保存经历'}</button>
        <button type="button" onClick={()=>save('pending')}>保存为待确认</button>
      </div>
    </fieldset>
    {error&&<p className="error" role="alert">{error}</p>}
  </form>;
}

export default function AssessmentMaterials({s,search,link,update,save,renderExperience}){
  const query=new URLSearchParams(search);
  const material=query.get('material'), resumeType=query.get('resumeType'), section=query.get('resumeSection');
  const requested=['import','manual'].includes(material)?material:(section==='projects'||resumeType)?'manual':'';
  const [view,setView]=useState(()=>requested||(s.resumeImportDraft?.text?'import':s.claimDraft.title||s.claimDraft.text?'manual':''));
  const sourceClaim=query.get('sourceClaim');
  const sourceAvailable=Boolean(sourceClaim&&s.claims.some(row=>row.id===sourceClaim&&row.status==='已确认'));
  const [refs,setRefs]=useState(null),[expanded,setExpanded]=useState(null);
  const sourceButton=useRef(null),sourceNotice=useRef(null);
  useEffect(()=>{
    if(!sourceClaim)return;
    setExpanded(sourceAvailable?'record-'+sourceClaim:null);
    const frame=requestAnimationFrame(()=>{
      const target=sourceAvailable?sourceButton.current:sourceNotice.current;
      target?.scrollIntoView({block:'center'});
      target?.focus({preventScroll:true});
    });
    return()=>cancelAnimationFrame(frame);
  },[sourceClaim,sourceAvailable]);
  const receipt=useRef(null);
  useEffect(()=>{if(requested)setView(requested);},[requested]);
  useEffect(()=>{if(refs)receipt.current?.focus();},[refs]);
  useEffect(()=>{
    const id=section==='education'?'resume-education-source':section==='profile'?'resume-contact-source':null;
    if(!id)return;
    const frame=requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:'start'}));
    return()=>cancelAnimationFrame(frame);
  },[section]);
  const commit=async payload=>{setRefs(await save(payload));setExpanded(null);};
  const savedClaims=refs?.claimIds.map(id=>s.claims.find(row=>row.id===id)).filter(Boolean)||[];
  const savedAwards=savedClaims.filter(row=>row.type==='荣誉奖项');
  const savedExperiences=savedClaims.filter(row=>row.type!=='荣誉奖项');
  const schools=refs?.educationIds?.map(id=>(s.education||[]).find(row=>row.id===id)).filter(Boolean)||[];
  const reused=(refs?.reusedClaimIds?.length||0)+(refs?.reusedEducationIds?.length||0);
  const claimPreview=(row,region)=>{
    const id=region+'-'+row.id, open=expanded===id;
    return <div key={row.id} className="material-saved-row">
      <button type="button" ref={region==='record'&&sourceAvailable&&sourceClaim===row.id?sourceButton:undefined} aria-expanded={open} aria-controls={id} onClick={()=>setExpanded(open?null:id)}>
        <span translate="no">{row.title}</span><small>{row.status}</small>
      </button>
      <DisclosureContent id={id} open={open}>{renderExperience(row)}</DisclosureContent>
    </div>;
  };
  return <div className="assessment-materials">
    <div className="material-entry-options" aria-label="选择资料录入方式" role="group">
      <button type="button" aria-pressed={view==='import'} aria-controls="material-entry-panel" onClick={()=>setView('import')}>从 PDF 导入</button>
      <button type="button" aria-pressed={view==='manual'} aria-controls="material-entry-panel" onClick={()=>setView('manual')}>手动添加</button>
      {link(resumesPath,'查看简历原稿 →')}
      {(section==='projects'||resumeType)&&link(resumeEditorPath+'&resumeSection=projects','返回简历项目经历 →')}
    </div>
    {refs&&<section ref={receipt} tabIndex={-1} className="material-receipt" aria-labelledby="material-receipt-title">
      <h2 id="material-receipt-title">本次保存结果</h2>
      {refs.importId&&<p>简历原稿已保存。 {link(resumesPath,'前往当前简历 →')}</p>}
      {refs.importId&&(refs.contactFields?.length>0||schools.length>0||savedClaims.length>0||reused>0)&&
        link(myResumePath,'我的简历','button primary')}
      {!!refs.contactFields?.length&&<div className="material-saved-fields"><strong>已写入联系资料</strong><ul>
        {refs.contactFields.map(key=><li key={key}>{contactFields[key]}</li>)}
      </ul></div>}
      {!!schools.length&&<div className="material-saved-fields"><strong>已写入教育经历</strong><ul>
        {schools.map(row=><li key={row.id} translate="no">{row.school}</li>)}
      </ul></div>}
      {!!savedAwards.length&&<div className="material-saved-fields"><strong>本次保存的奖项</strong>
        {savedAwards.map(row=>claimPreview(row,'saved'))}
      </div>}
      {!!savedExperiences.length&&<div className="material-saved-fields"><strong>本次保存的经历</strong>
        {savedExperiences.map(row=>claimPreview(row,'saved'))}
      </div>}
      {!!reused&&<p>已沿用档案中相同的记录，未重复添加。</p>}
    </section>}
    <div id="material-entry-panel">
      {view==='import'&&<ResumeImport s={s} update={update} onCommit={commit}/>}
      {view==='manual'&&<>
        {experienceTypes.includes(resumeType)&&s.claimDraft.type!==resumeType&&<div className="notice">
          <span>正在为简历补充：{resumeType}</span>
          <button type="button" onClick={()=>update({claimDraft:{...s.claimDraft,type:resumeType,skill:'未知'}})}>选择此资料类型</button>
        </div>}
        <MaterialExperienceEditor draft={s.claimDraft} update={update} commit={commit}/>
      </>}
    </div>
    <ResumeSourceGroup search={search}><ResumeProfileEditor s={s} update={update} link={link}/>
      <EducationEditor s={s} update={update} link={link}/></ResumeSourceGroup>
    <section className="material-existing" aria-labelledby="material-existing-title">
      <header><h2 id="material-existing-title">已录入经历</h2>{link(reviewPath,'在背景评估中查看 →')}</header>
      {sourceClaim&&!sourceAvailable&&<p ref={sourceNotice} role="status" tabIndex={-1}>这段简历依据已不可用。</p>}
      {s.claims.length?s.claims.map(row=>claimPreview(row,'record')):<p>这里会显示已录入的经历和核对状态。</p>}
    </section>
  </div>;
}
