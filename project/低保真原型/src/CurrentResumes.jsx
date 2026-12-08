import React,{useEffect,useId,useRef,useState} from 'react';
import {resumeLibrary,setCurrentResume} from './resume-import-model.js';
import {structureResumeDraft} from './ResumeImport';
import {targetResumeStudio} from './report-studio-model.js';
import {confirmed} from './model.js';
import {educationFacts} from './completion-model.js';
import {ResumeStart} from './WorkspacePreparation';
import DisclosureContent from './DisclosureContent';
export default function CurrentResumes({s,update,link,go,open,tell,embedded=false}){
 const [target,setTarget]=useState('*'),[view,setView]=useState({key:null,open:false}),[editing,setEditing]=useState(null),[error,setError]=useState('');
 const [organizing,setOrganizing]=useState(false),reviewRequest=useRef(null);
 const sourceId=useId(),editingId=useId(),sourceTrigger=useRef(null),editTrigger=useRef(null);
 const closeSource=()=>{setView(previous=>({...previous,open:false}));sourceTrigger.current?.focus();};
 const closeEditing=()=>{setEditing(previous=>previous&&{...previous,open:false});editTrigger.current?.focus();};
 const showResume=(event,record)=>{
  if(record.kind!=='import'){open('resumeExport',{resumeId:record.id});return;}
  sourceTrigger.current=event.currentTarget;
  setView(previous=>({key:record.key,open:!previous.open||previous.key!==record.key}));
 };
 const toggleEditing=(event,record)=>{
  editTrigger.current=event.currentTarget;
  setEditing(previous=>previous?.open&&previous.key===record.key?{...previous,open:false}:{...record,open:true});
  setError('');
 };
 useEffect(()=>()=>reviewRequest.current?.abort(),[view.key,view.open]);
 const openImport=()=>go('/assessment?tab=资料经历&material=import');
 const all=resumeLibrary(s),items=all.filter(r=>target==='*'||r.target===target),selected=all.find(r=>r.key===view.key);
 const targetLabel=r=>r.target?(s.jobs.find(j=>j.id===r.target)?.title||r.jobSnapshot?.title||'原岗位已不可用'):'通用简历';
 const reviewOriginal=async record=>{
   const request=new AbortController();
   reviewRequest.current?.abort();
   reviewRequest.current=request;
   setError('');setOrganizing(true);
   try{
     const structured=await structureResumeDraft(record.text,request.signal);
     if(request.signal.aborted)return;
     update(s=>({...s,resumeImportDraft:{...record,...structured,existingId:record.id}}));
     openImport();
   }catch(failure){if(!request.signal.aborted)setError(failure.message);}
   finally{if(reviewRequest.current===request)setOrganizing(false);}
 };
 const create=()=>{update(x=>({...targetResumeStudio(x,target==='*'?'':target),resumeStudioDraft:{...targetResumeStudio(x,target==='*'?'':target).resumeStudioDraft,sourceResumeId:null}}));go('/reports?tab=岗位简历');};
 const edit=r=>{const base=targetResumeStudio(s,r.target||'');update({...base,resumeStudioDraft:{...base.resumeStudioDraft,name:r.name||'',claimIds:r.claimIds.filter(id=>confirmed(s).some(c=>c.id===id)),educationIds:(r.educationFacts||[]).filter(e=>educationFacts(s).some(x=>x.id===e.id)).map(e=>e.id),placements:r.placements||{},includeProfile:!!r.profileSnapshot,tailoring:{},sourceResumeId:r.id}});go('/reports?tab=岗位简历');};
 const mark=r=>{try{update(setCurrentResume(s,r.key));setError('');tell('已设置此目标的当前简历，其他目标的选择保留。');}catch(e){setError(e.message);}};
 const rename=()=>{try{const title=editing.title.trim(),job=s.jobs.find(j=>j.id===editing.target);if(!title)throw Error('请填写简历名称。');if(editing.target&&!job)throw Error('所选岗位已不可用，请重新选择。');const current={...s.currentResumeByTarget};for(const key of Object.keys(current))if(current[key]===editing.key&&key!==editing.target)delete current[key];update({...s,currentResumeByTarget:current,resumeImports:(s.resumeImports||[]).map(r=>r.id===editing.id?{...r,title,target:editing.target,jobSnapshot:job?{id:job.id,title:job.title}:null}:r)});closeEditing();setError('');}catch(e){setError(e.message);}};
 return <section className="current-resumes" aria-label="当前简历档案"><header className="resume-feature-heading"><div>{embedded?<h3>管理原稿与本站版本</h3>:<h2>当前简历</h2>}<p>按目标岗位整理上传原稿与本站版本。每个目标可单独选择一份当前使用的简历。</p></div>{all.length>0&&<div className="actions"><button onClick={openImport}>上传 PDF 简历</button><button className="primary" onClick={create}>制作岗位简历 →</button></div>}</header>
 {all.length===0&&<ResumeStart s={s} link={link} onUpload={openImport} onCreate={create}/>}
 {all.length>0&&<><div className="resume-library-toolbar"><label className="field"><span>筛选目标岗位</span><select aria-label="筛选目标岗位" value={target} onChange={e=>{setTarget(e.target.value);setView(previous=>({...previous,open:false}));}}><option value="*">全部目标</option><option value="">通用简历</option>{s.jobs.map(j=><option key={j.id} value={j.id}>{j.title}</option>)}{[...new Set(all.map(r=>r.target).filter(id=>id&&!s.jobs.some(j=>j.id===id)))].map(id=><option key={id} value={id}>已移除岗位 · {all.find(r=>r.target===id)?.jobSnapshot?.title||id}</option>)}</select></label><span>{items.length} 份简历 · 按目标分别保存</span></div>
 {error&&<p className="error" role="alert">{error}</p>}<div className="resume-library-grid"><section className="resume-library-list" aria-label="我的简历档案"><h3>我的简历档案</h3>{!items.length?<div className="resume-feature-empty"><h3>{all.length?'这个目标还没有简历':'还没有保存简历'}</h3><p>已有简历可上传 PDF；也可以选用已确认经历，直接制作一份岗位简历。</p><div className="actions"><button onClick={openImport}>上传已有简历</button><button onClick={create}>从已有材料制作</button></div></div>:items.map(r=>{const active=s.currentResumeByTarget?.[r.target||'']===r.key&&!r.unavailable,missing=r.target&&!s.jobs.some(j=>j.id===r.target);return <article className="resume-library-row" key={r.key}><div className="resume-library-description"><div className="actions">{active&&<span className="status-chip">当前使用</span>}<span className="muted">{r.kind==='import'?'上传 / 粘贴原稿':`本站保存 · v${r.version}`}</span></div><h3>{r.title}</h3><p>{targetLabel(r)}{missing?' · 原岗位已移除':''}</p><small>{r.date?.slice(0,10)||'日期未知'}{r.kind==='import'?` · ${r.candidateIds?.length||0} 段关联经历`:' · 基于本人确认材料'}</small>{r.unavailable&&<p>依据已撤回，请更新后再使用。</p>}</div><div className="resume-library-actions"><button aria-expanded={r.kind==='import'?view.open&&view.key===r.key:undefined} aria-controls={r.kind==='import'?sourceId:undefined} onClick={event=>showResume(event,r)} disabled={r.unavailable}>{r.kind==='import'?'查看提取内容':'查看 / 导出'}</button>{r.kind==='saved'?<button onClick={()=>edit(r)}>继续编排</button>:<button aria-expanded={!!editing?.open&&editing.key===r.key} aria-controls={editingId} onClick={event=>toggleEditing(event,r)}>编辑名称与目标</button>}<button disabled={active||r.unavailable||missing} onClick={()=>mark(r)}>{active?'已设为当前':'设为此目标当前简历'}</button></div></article>;})}</section>
 <aside className="resume-library-note"><h3>为不同岗位保留不同版本</h3><p>目标岗位、所选经历和表达各自保存。同一目标的旧版可继续查看，切换当前版本不会改写其他目标。</p><h3>先核对，再用于表达</h3><p>从原稿整理资料时，可以一起核对联系资料、教育和经历。</p>{link('/assessment?tab=原文确认','查看待确认材料 →')}{link('/reports?tab=岗位简历','打开简历编辑台 →')}</aside></div></>}
 <DisclosureContent as="section" id={editingId} open={!!editing?.open} className="resume-source-view" aria-label="编辑原稿信息">{editing&&<><h3>编辑名称与目标</h3><div className="cols2"><label className="field"><span>原稿名称</span><input aria-label="原稿名称" maxLength={160} value={editing.title} onChange={e=>setEditing({...editing,title:e.target.value})}/></label><label className="field"><span>原稿目标岗位</span><select aria-label="原稿目标岗位" value={editing.target||''} onChange={e=>setEditing({...editing,target:e.target.value})}><option value="">通用简历</option>{editing.target&&!s.jobs.some(j=>j.id===editing.target)&&<option value={editing.target}>原岗位已不可用</option>}{s.jobs.map(j=><option key={j.id} value={j.id}>{j.title}</option>)}</select></label></div><p>修改目标后，需要为新目标重新选择当前简历。</p><div className="actions"><button className="primary" onClick={rename}>保存原稿信息</button><button data-disclosure-trigger="" onClick={()=>{closeEditing();setError('');}}>取消编辑</button></div></>}</DisclosureContent>
 <DisclosureContent as="section" id={sourceId} open={view.open&&selected?.kind==='import'} className="resume-source-view" aria-label="简历原稿文字">{selected?.kind==='import'&&<><header className="resume-feature-heading"><div><h3>{selected.title}</h3><p>{selected.fileName||'本人粘贴'} · {targetLabel(selected)}</p></div><button data-disclosure-trigger="" onClick={closeSource}>收起原稿</button></header><pre>{selected.text}</pre><p>原文作为来源保留，未确认内容不参与确定结论；原 PDF 不保存在浏览器。</p><div className="actions"><button disabled={organizing} onClick={()=>reviewOriginal(selected)}>从这份原稿整理资料</button>{link('/assessment?tab=原文确认','核对导入的候选 →')}</div></>}</DisclosureContent>
 </section>;
}
