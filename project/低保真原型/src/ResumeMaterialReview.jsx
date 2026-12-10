import React,{useEffect,useId,useMemo,useRef,useState} from 'react';
import DisclosureContent from './DisclosureContent';
import LocalizedFileInput from './LocalizedFileInput';
import LocalizedDateInput from './LocalizedDateInput';
import {displayText} from './i18n/render';
import {experienceTypes} from './experience-writing-model';
import {contactFields,educationDegrees,educationDetailFields,educationFields,prepareResumeReview,reflowPdfExperience,RESUME_REVIEW_VERSION} from './material-review-model';
import {MAX_RESUME_TEXT,validateResumeFile} from './resume-import-model';

export default function ResumeMaterialReview({draft,s,patch,commit,file,busy,status,error,setError,clearStatus,setFile,extract,cancel,organize}){
  const review = draft.review?.version===RESUME_REVIEW_VERSION?draft.review:null;
  const oldReview = !review&&(!!draft.review||draft.segments?.length>0);
  const [saving,setSaving]=useState(false),[confirmed,setConfirmed]=useState(false),[showText,setShowText]=useState(false);
  const sourceId=useId();
  const heading=useRef(null),previous=useRef(!!review);
  const stale=!!review&&draft.segmentedText!==draft.text;
  const locked=busy||saving;
  const contact=review?.contact||{};
  const selectedEducation=review?.education.filter(row=>row.selected)||[];
  const selectedClaims=[...(review?.claims||[]),...(review?.supplements||[])].filter(row=>row.selected);
  const selectedAwards=review?.awards.filter(row=>row.selected)||[];
  const hasSelection=!!review?.contactSelected||selectedEducation.length>0||selectedClaims.length>0||selectedAwards.length>0;
  const pdfReviewSource=review&&draft.fileName?draft.segmentedText:null;
  const pdfExperience=useMemo(()=>{
    if(!pdfReviewSource||pdfReviewSource.length>MAX_RESUME_TEXT)return new Map();
    return new Map(prepareResumeReview(pdfReviewSource).claims.map(({key,text})=>[key,{text,flowed:reflowPdfExperience(text)}]));
  },[pdfReviewSource]);

  useEffect(()=>{
    if(review&&!previous.current){heading.current?.focus();setShowText(false);}
    previous.current=!!review;
  },[review]);
  useEffect(()=>{setConfirmed(false);},[review,draft.text]);

  const patchReview=value=>patch({review:{...review,...value}});
  const editRow=(field,key,value)=>patchReview({[field]:review[field].map(row=>row.key===key?{...row,...value}:row)});
  const addRow=field=>{
    const key=crypto.randomUUID();
    const fields=field==='claims'?{title:'',text:'',type:'课程项目',contribution:''}:field==='awards'?{title:''}:{school:''};
    const row={key,...fields,selected:true};
    patchReview({[field]:[...review[field],row]});
    requestAnimationFrame(()=>document.getElementById('material-entry-'+key)?.focus());
  };
  const split=(row,area)=>{
    const text=area.value;
    const start=area.selectionStart;
    const boundary=start>0?text.lastIndexOf('\n',start-1)+1:0;
    const first=text.slice(0,boundary).trim(),second=text.slice(boundary).trim();
    if(!first||!second){setError('请把光标放在第二条经历的开头再拆分。');area.focus();return;}
    setError('');
    const key=crypto.randomUUID();
    const next={...row,key,title:second.split('\n')[0].slice(0,160),text:second,contribution:''};
    patchReview({claims:review.claims.flatMap(entry=>entry.key===row.key?[{...entry,text:first},next]:[entry])});
    requestAnimationFrame(()=>document.getElementById('material-entry-'+key)?.focus());
  };
  const save=async action=>{
    if(locked)return;
    setSaving(true);
    setError('');
    try {
      await commit({mode:'import',action,source:{
        text:draft.text||'',title:draft.title||'',target:draft.target||'',fileName:draft.fileName||'',
        pageCount:draft.pageCount||null,fingerprint:draft.fingerprint||''
      },...(action==='confirm'?{
        contact:review.contactSelected?{...contact,version:review.contactVersion??null}:null,
        education:selectedEducation.map(row=>({...Object.fromEntries(Object.keys({...educationFields,...educationDetailFields}).map(key=>[key,row[key]||''])),ongoing:!!row.ongoing})),
        awards:selectedAwards.map(({key,title})=>({key,title})),
        claims:selectedClaims
      }:{})});
    }catch(failure){setError(failure.message);}
    finally{setSaving(false);}
  };
  return <div className="material-import">
    <DisclosureContent id={sourceId} className="material-source" open={!review||showText||stale}>
      <label className="field"><span id={sourceId+'-file-label'}>选择 PDF 简历（10 MB 以内）</span><LocalizedFileInput aria-labelledby={sourceId+'-file-label'} fileName={file?.name || ''} accept=".pdf,application/pdf" disabled={locked}
        onChange={event=>{
          const value=event.target.files[0]||null;
          setFile(value);setError('');clearStatus();
          if(value)try{validateResumeFile(value);}catch(failure){setError(failure.message);}
        }}/></label>
      <div className="actions">
        <button type="button" className="primary" disabled={!file||locked} onClick={extract}>{busy?'正在提取…':'提取简历文字'}</button>
        {busy&&<button type="button" onClick={cancel}>取消提取</button>}
      </div>
      <p className="muted">支持可复制文字的 PDF。扫描件可先转成文字，再粘贴到下方。</p>
      {oldReview&&<p className="notice">旧草稿请按原文重新整理。重新整理会重建待核对条目。</p>}
      <details open={!!draft.text}>
        <summary>粘贴或修改简历原文</summary>
        <label className="field"><span>简历原文</span><textarea rows={5} maxLength={MAX_RESUME_TEXT} disabled={locked} value={draft.text||''}
          onChange={event=>patch({text:event.target.value})}/></label>
        <button type="button" disabled={locked||!draft.text?.trim()} onClick={organize}>{review||oldReview?'重新整理核对表':'整理成核对表'}</button>
      </details>
    </DisclosureContent>
    {review&&<fieldset disabled={locked} className="material-review">
      <legend ref={heading} tabIndex={-1}>核对导入内容</legend>
      <p>勾选要写入档案的内容。提取有误时，可以直接在下方修改。</p>
      {stale&&<p className="notice">原文有改动。请先重新整理核对表，再核对要保存的内容。</p>}
      {!stale&&<button type="button" className="material-text-button" aria-expanded={showText} aria-controls={sourceId} onClick={()=>setShowText(!showText)}>
        {showText?'收起原文与换文件':'查看原文或换文件'}</button>}
      {draft.fileName&&<p className="muted" translate="no">{draft.fileName}</p>}
      <section className="material-review-section material-review-contact">
        <h3>联系资料</h3>
        <label className="check"><input type="checkbox" checked={!!review.contactSelected} onChange={event=>patchReview({
          contactSelected:event.target.checked,contactVersion:s.resumeProfile?.version??null
        })}/>写入简历联系资料</label>
        {s.resumeProfile?.status==='已确认'&&<p className="muted">已填写的导入字段会更新对应档案字段，空白字段会保留档案原值。</p>}
        <div className="material-fields">{Object.entries(contactFields).filter(([key])=>Object.hasOwn(contact,key)).map(([key,label])=><label className="field" key={key}>
          <span>{label}</span><input type={key==='email'?'email':key==='phone'?'tel':'text'} maxLength={500}
            autoComplete="off" value={contact[key]||''} onChange={event=>patchReview({contact:{...contact,[key]:event.target.value}})}/>
        </label>)}</div>
      </section>
      <section className="material-review-section">
        <h3>教育经历</h3>
        {!review.education.length&&<p>没有识别到学校，可在这里补一条。</p>}
        {review.education.map((row,index)=><fieldset key={row.key} className="material-review-entry">
          <legend>{displayText('教育记录')} {index+1}</legend>
          <label className="check"><input type="checkbox" checked={row.selected} onChange={event=>editRow('education',row.key,{selected:event.target.checked})}/>写入这条教育经历</label>
          <div className="material-fields">{Object.entries(educationFields).map(([key,label])=><label className="field" key={key}><span>{label}</span>
            {key==='degree'?<select value={row.degree||''} onChange={event=>editRow('education',row.key,{degree:event.target.value})}>
              <option value="">未提供</option>{educationDegrees.map(degree=><option value={degree} key={degree}>{degree}</option>)}
            </select> : ['start','end'].includes(key) ? <LocalizedDateInput type="month" disabled={key==='end'&&row.ongoing}
              value={row[key]||''} onValueChange={value=>editRow('education',row.key,{[key]:value})}/>
              : <input id={key==='school'?'material-entry-'+row.key:undefined} maxLength={500}
                value={row[key]||''} onChange={event=>editRow('education',row.key,{[key]:event.target.value})}/>}
          </label>)}</div>
          <label className="check"><input type="checkbox" checked={!!row.ongoing} onChange={event=>editRow('education',row.key,{ongoing:event.target.checked})}/>目前在读</label>
          <details><summary>课程、绩点和排名</summary><div className="material-fields">
            {Object.entries(educationDetailFields).map(([key,label])=><label className="field" key={key}><span>{label}</span>
              <input value={row[key]||''} maxLength={500} onChange={event=>editRow('education',row.key,{[key]:event.target.value})}/>
            </label>)}
          </div></details>
          {row.source&&<details><summary>查看对应原文</summary><p className="material-original" translate="no">{row.source}</p></details>}
        </fieldset>)}
        <button type="button" onClick={()=>addRow('education')}>再添加一条教育经历</button>
      </section>
      <section className="material-review-section">
        <h3>获奖经历</h3>
        {!review.awards.length&&<p>没有识别到奖项，可在这里补充。</p>}
        {review.awards.map((row,index)=><fieldset key={row.key} className="material-review-entry">
          <legend>{displayText('奖项')} {index+1}</legend>
          <label className="check"><input type="checkbox" checked={row.selected} onChange={event=>editRow('awards',row.key,{selected:event.target.checked})}/>写入这个奖项</label>
          <label className="field"><span>奖项名称</span><input id={'material-entry-'+row.key} value={row.title} maxLength={160}
            onChange={event=>editRow('awards',row.key,{title:event.target.value})}/></label>
          {row.source&&<details><summary>查看对应原文</summary><p className="material-original" translate="no">{row.source}</p></details>}
        </fieldset>)}
        <button type="button" onClick={()=>addRow('awards')}>再添加一个奖项</button>
      </section>
      <section className="material-review-section">
        <h3>逐条核对经历</h3>
        {!review.claims.length&&<p>没有识别到经历，可以从简历里复制一段到下方。</p>}
        {review.claims.map((row,index)=>{
          const extracted=pdfExperience.get(row.key);
          const text=extracted?.text===row.text?extracted.flowed:row.text;
          return <fieldset key={row.key} className="material-review-entry">
            <legend>{displayText('经历')} {index+1}</legend>
            <label className="check"><input type="checkbox" checked={row.selected} onChange={event=>editRow('claims',row.key,{selected:event.target.checked})}/>写入这条经历</label>
            <div className="material-fields">
              <label className="field"><span>经历标题</span><input id={'material-entry-'+row.key} value={row.title} maxLength={160}
                onChange={event=>editRow('claims',row.key,{title:event.target.value})}/></label>
              <label className="field"><span>经历类型</span><select value={row.type} onChange={event=>editRow('claims',row.key,{type:event.target.value})}>
                {experienceTypes.map(type=><option value={type} key={type}>{type}</option>)}</select></label>
            </div>
            <label className="field"><span>经历内容</span><textarea className="material-experience-text" id={'material-text-'+row.key} rows={5} value={text} maxLength={MAX_RESUME_TEXT}
              onChange={event=>editRow('claims',row.key,{text:event.target.value})}/></label>
            {text.includes('\n')&&<button type="button" onClick={()=>split(row,document.getElementById('material-text-'+row.key))}>从光标处拆分经历</button>}
            <details><summary>填写本人贡献（选填）</summary><label className="field"><span>我负责的部分</span><textarea rows={2}
              value={row.contribution} maxLength={MAX_RESUME_TEXT} onChange={event=>editRow('claims',row.key,{contribution:event.target.value})}/></label></details>
          </fieldset>;
        })}
        <button type="button" onClick={()=>addRow('claims')}>再添加一条经历</button>
      </section>
      {review.supplements?.length>0&&<section className="material-review-section">
        <h3>其他简历栏目</h3>
        {review.supplements.map(row=><fieldset key={row.key} className="material-review-entry">
          <legend translate="no">{row.title}</legend>
          <label className="check"><input type="checkbox" checked={row.selected}
            onChange={event=>editRow('supplements',row.key,{selected:event.target.checked})}/>写入这个栏目</label>
          <label className="field"><span>栏目内容</span><textarea rows={3} maxLength={MAX_RESUME_TEXT} value={row.text}
            onChange={event=>editRow('supplements',row.key,{text:event.target.value})}/></label>
        </fieldset>)}
      </section>}
    </fieldset>}
    {!!draft.text?.trim()&&<div className="material-save">
      <details><summary>原稿名称与目标岗位</summary>
        <div className="material-fields">
          <label className="field"><span>简历原稿名称</span><input maxLength={160} disabled={locked} value={draft.title||''}
            onChange={event=>patch({title:event.target.value})}/></label>
          <label className="field"><span>原稿关联目标岗位</span><select disabled={locked} value={draft.target||''}
            onChange={event=>patch({target:event.target.value})}>
            <option value="">通用简历</option>
            {draft.target&&!s.jobs.some(job=>job.id===draft.target)&&<option value={draft.target}>原岗位已不可用，请重新选择</option>}
            {s.jobs.map(job=><option value={job.id} key={job.id}>{job.title}</option>)}
          </select></label>
        </div>
      </details>
      {review&&<label className="check"><input type="checkbox" checked={confirmed} disabled={locked||stale||!hasSelection}
        onChange={event=>setConfirmed(event.target.checked)}/>我已核对所选内容，同意写入自己的档案</label>}
      <div className="actions">
        {review&&<button type="button" className="primary" disabled={locked||stale||!confirmed||!hasSelection} onClick={()=>save('confirm')}>
          {saving?'正在保存…':'确认并保存到档案'}</button>}
        <button type="button" disabled={locked} onClick={()=>save('archive')}>仅保存原稿</button>
      </div>
    </div>}
    {error&&<p role="alert" className="error">{error}</p>}
    {status&&<p role="status" className="muted">{status}</p>}
  </div>;
}
