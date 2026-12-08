import React,{useState} from 'react';
import GuidanceBubble from './GuidanceBubble';
import {contactFields} from './material-review-model';
import {saveResumeProfile,withdrawResumeProfile} from './resume-content-model';
import {resumeEditorPath} from './route-model';

const fields=Object.entries(contactFields);

export default function ResumeProfileEditor({s,update,link}){
  const [draft,setDraft]=useState(null);
  const [error,setError]=useState('');
  const [withdrawing,setWithdrawing]=useState(false);
  const profile=s.resumeProfile;
  const supplied=profile?fields.filter(([key])=>profile[key]?.trim()):[];

  function startEditing(){
    setWithdrawing(false);
    setDraft({...profile,confirmed:false});
    setError('');
  }

  function save(event){
    event.preventDefault();
    try{
      update(saveResumeProfile(s,draft));
      setDraft(null);
    }catch(failure){
      setError(failure.message);
    }
  }

  return <section className="completion-panel resume-profile-source" id="resume-contact-source">
    <header className="section-head">
      <div>
        <h2>简历联系资料</h2>
        <GuidanceBubble label="联系资料填写说明" title="按需填写联系资料">
          <p>按需填写，核对后可选入简历。未知可留空，资料保存在当前本机原型。</p>
        </GuidanceBubble>
      </div>
      <button type="button" onClick={startEditing}>{profile?'编辑简历联系资料':'添加简历联系资料'}</button>
    </header>
    {profile?<div className="resume-contact-summary">
      <p className="resume-contact-status"><span>{profile.status}</span> <small>v{profile.version}</small></p>
      {supplied.length?<dl className="resume-contact-fields">
        {supplied.map(([key,label])=><div className={key==='portfolio'?'resume-contact-portfolio':undefined} key={key}>
          <dt>{label}<span aria-hidden="true">:</span></dt>
          <dd translate="no">{profile[key]}</dd>
        </div>)}
      </dl>:<p>其他字段未提供</p>}
    </div>:<p>未提供联系资料。可先只整理教育与已有材料。</p>}
    {withdrawing&&<div className="notice">
      <p>撤回后，使用这些联系资料的旧简历停止导出；修订后需重新选用。</p>
      <div className="actions">
        <button type="button" onClick={()=>{update(withdrawResumeProfile);setWithdrawing(false);}}>确认撤回联系资料</button>
        <button type="button" onClick={()=>setWithdrawing(false)}>取消撤回</button>
      </div>
    </div>}
    {draft&&<form onSubmit={save}>
      <div className="cols2">
        {fields.map(([key,label])=><label className="field" key={key}>
          <span>{label}（可选）</span>
          <input aria-label={label} autoComplete="off" type={key==='email'?'email':'text'} value={draft[key]||''}
            onChange={event=>{setDraft({...draft,[key]:event.target.value,confirmed:false});setError('');}}/>
        </label>)}
      </div>
      <label className="check">
        <input type="checkbox" checked={draft.confirmed} onChange={event=>setDraft({...draft,confirmed:event.target.checked})}/>
        我已核对这些联系资料，允许选入自己的简历
      </label>
      {error&&<p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button type="submit" className="primary">确认并保存联系资料</button>
        <button type="button" onClick={()=>setDraft(null)}>取消编辑</button>
      </div>
    </form>}
    <div className="actions resume-contact-actions">
      {profile?.status==='已确认'&&!draft&&!withdrawing&&<button type="button" onClick={()=>setWithdrawing(true)}>撤回联系资料确认</button>}
      {link(resumeEditorPath+'&resumeSection=profile','回简历选择内容 →')}
    </div>
  </section>;
}
