import React,{useEffect,useId,useRef,useState} from 'react';
import {apiRequest} from './auth-client';
import {authMessage} from './auth-contract';
import CourseMarkdown from './CourseMarkdown';
import ProductIcon from './ProductIcon';
import {useCatalog,CatalogState} from './CatalogData';
import {courseReadingPosition} from './practice-project-model';
import {displayPublicText,useLanguage} from './i18n/render';
import './course-reader.css';
import LearningDiscussion from './LearningDiscussion';
import {projectTutorRef} from './project-tutor-context';
import {registeredProject,growthProject} from './practice-registry';

const readerModes = [
  {id:'reading', label:'正文阅读', icon:'book'},
  {id:'practice', label:'实践与素材', icon:'folder'},
  {id:'reference', label:'参考与自查', icon:'check'},
  {id:'video', label:'视频参考', icon:'video'},
];

export function CourseDownload({asset,compact=false}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const en = useLanguage()==='en';
  const label = busy ? en ? 'Downloading…' : '正在下载…' : (en ? 'Download ' : '下载 ')+asset.filename;
  async function download() {
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest(asset.url,{binary:true});
      const url = URL.createObjectURL(result.blob), anchor = document.createElement('a');
      anchor.href=url;
      anchor.download=asset.filename;
      anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(e) {setError(authMessage(e.code));}
    finally {setBusy(false);}
  }
  return <span className="course-download">
    <button type="button" disabled={busy} aria-label={label} onClick={download}>
      {compact && <ProductIcon name="download" size={16}/>}
      {compact && !busy ? '下载' : label}
    </button>
    <small>{Math.max(1,Math.ceil(asset.bytes/1024))} KB</small>
    {error && <span role="alert">{error}</span>}
  </span>;
}
function Downloads({course,roles}){
  const assets = (course.assets||[]).filter(asset=>roles.includes(asset.role));
  if (!assets.length) return <p className="course-muted">这部分没有可下载文件。</p>;
  return <ul className="course-asset-list">
    {assets.map(asset=><li key={asset.id}>
      <div className="course-asset-name">
        <ProductIcon name="file" size={19}/>
        <strong><bdi translate="no" data-i18n="off">{asset.relative_path}</bdi></strong>
      </div>
      <CourseDownload asset={asset} compact/>
    </li>)}
  </ul>;
}
export function CoursePractice({course,includeReference=true}){
  return <div className="course-practice" data-i18n="public">
    <h2>实践任务</h2>
    <CourseMarkdown text={course.practice}/>
    <div className="course-material-section">
      <h3>输入与字段说明</h3>
      <Downloads course={course} roles={['input','dictionary','task']}/>
    </div>
    <details className="course-disclosure">
      <summary>展开本任务自查标准</summary>
      <CourseMarkdown text={course.rubric}/>
      <Downloads course={course} roles={['rubric']}/>
    </details>
    {includeReference && <details className="course-disclosure">
      <summary>展开参考成果（先独立尝试，再对照）</summary>
      <CourseMarkdown text={course.reference}/>
      <Downloads course={course} roles={['reference']}/>
    </details>}
    <details className="course-disclosure">
      <summary>资料来源与使用范围</summary>
      <p>数据质量课使用公开数据和教学数据，其他课程使用模拟案例。</p>
      <Downloads course={course} roles={['source']}/>
    </details>
  </div>;
}

function CourseVideoReferences({videos=[]}){
  return <>
    <h2>外部视频参考</h2>
    {videos.length===0 && <p className="course-muted">暂无外部视频参考。</p>}
    {videos.map(video=><article className="course-video-reference" key={video.id}>
      <div className="course-video-title">
        <span className="course-video-icon"><ProductIcon name="video" size={22}/></span>
        <div>
          <h3>{video.title}</h3>
          <p className="course-muted">{video.provider} · 英文参考</p>
        </div>
      </div>
      <p>{video.viewing_guide_zh}</p>
      <p className="course-muted">时长未知；完整播放尚未验证。外部来源可能受网络或平台条件影响。</p>
      <a className="button" href={video.source_url} target="_blank" rel="noreferrer"><span>打开视频来源</span><ProductIcon name="arrow" size={16}/></a>
    </article>)}
    {videos.length>0 && <p className="course-reader-note">打开外链不记为已观看或课程完成；正文与实践文件可以独立使用。</p>}
  </>;
}

export default function CourseReader({course,chapter=0,initialMode='reading',onPosition,onSave,precheck,tutorEnabled=false}){
  const chapters=course.chapters||[];
  const initialChapter=Math.max(0,Math.min(chapters.length-1,Number(chapter)||0));
  const [selected,setSelected]=useState(initialChapter);
  const [mode,setMode]=useState(initialMode), panelId=useId();
  const panel=useRef(null);
  const chapterRow=chapters[selected], activeMode=readerModes.find(item=>item.id===mode);
  useEffect(()=>setSelected(initialChapter),[initialChapter]);
  const select=(index,returnToText=false)=>{
    setSelected(index);
    setMode('reading');
    onPosition?.(index,course);
    if (returnToText) requestAnimationFrame(()=>panel.current?.focus());
  };
  const reader=<section className="course-reader" data-i18n="public">
    <nav className="project-nav course-mode-tabs" aria-label="课程内容">
      {readerModes.map(({id,label,icon})=><button key={id} type="button" aria-pressed={mode===id} aria-controls={panelId} onClick={()=>setMode(id)}>
        <ProductIcon name={icon} size={18}/>{label}
      </button>)}
    </nav>
    <div className="course-reader-layout" data-has-chapters={chapters.length>0}>
      {chapters.length>0 && <aside className="course-reader-rail project-rail">
        <nav className="project-rail-section" aria-label="课程章节">
          <div className="project-reading-heading course-reading-heading">
            <h2>章节</h2><span>{selected+1} / {chapters.length}</span>
          </div>
          <ol className="project-chapters course-chapters">
            {chapters.map((item,index)=><li key={item.id}>
              <button type="button" aria-current={selected===index ? 'step' : undefined} onClick={()=>select(index)}>
                <span>{index+1}.</span>{item.title}
              </button>
            </li>)}
          </ol>
        </nav>
      </aside>}
      <section ref={panel} tabIndex={-1} className="course-reader-body project-paper" id={panelId} aria-label={activeMode.label}>
        <div key={mode+selected}>
          {mode==='reading' && (chapterRow ? <>
            <CourseMarkdown text={chapterRow.body}/>
            <div className="course-chapter-actions">
              <button type="button" disabled={selected===0} onClick={()=>select(selected-1,true)}><ProductIcon name="arrowBack" size={16}/>上一章</button>
              <button type="button" className="primary" disabled={selected===chapters.length-1} onClick={()=>select(selected+1,true)}>下一章<ProductIcon name="arrow" size={16}/></button>
            </div>
          </> : <p className="course-muted">当前版本暂无可阅读章节。</p>)}
          {mode==='practice' && <CoursePractice course={course} includeReference={false}/>}
          {mode==='reference' && <>
            <h2>参考与自查</h2>
            <p className="course-reader-note">参考成果用于对照本资料包的固定口径；不是对本人能力的自动判定。</p>
            <CourseMarkdown text={course.rubric}/>
            <Downloads course={course} roles={['rubric','reference']}/>
            <details className="course-disclosure"><summary>查看参考说明</summary><CourseMarkdown text={course.reference}/></details>
          </>}
          {mode==='video' && <CourseVideoReferences videos={course.videos}/>}
        </div>
        {(Boolean(chapterRow&&onSave)||precheck) && <div className="course-reader-actions">
          {chapterRow && onSave && <button type="button" onClick={()=>onSave(selected,course)}><ProductIcon name="bookmark" size={16}/>保留阅读位置并返回</button>}
          {precheck && <button type="button" className="primary" onClick={()=>precheck({title:course.title,template:course.id,career:course.career_id,courseVersion:course.content_version,purpose:'通过课程实践了解工作任务并记录自己的产物与贡献',product:course.title+'：按实践任务和自查标准提交产物',kind:'离线教学实践',source:'/learning?unit='+course.id})}>预览实践范围与预算</button>}
        </div>}
      </section>
    </div>
  </section>;
  const lesson=mode==='reading'&&chapterRow, assignment=mode==='practice'&&course.practice?.trim();
  if (!tutorEnabled||(!lesson&&!assignment)||course.status!=='published'||!registeredProject(course.id)||growthProject(course.id)) return reader;
  const ref=projectTutorRef(course.id,course.content_version,mode,lesson?selected+1:undefined);
  return <LearningDiscussion context={{intent:'learning',career:course.career_id,refs:[ref]}}
    contextLabel={displayPublicText(course.title)+' · '+displayPublicText(lesson?chapterRow.title:activeMode.label)} launcherKind="lesson">{reader}</LearningDiscussion>;
}
export function CourseTaskMaterials({task}){
  const request=useCatalog(`/api/catalog/courses/${task.template}${task.courseVersion?'?version='+task.courseVersion:''}`),course=request.data?.course;
  return <details className="panel course-task-materials"><summary>课程任务素材、自查标准与参考 · v{task.courseVersion||1}</summary><CatalogState request={request}>{course?.status==='published'&&<CoursePractice course={course}/>}</CatalogState></details>;
}
export function CourseTaskReading({task,position,...props}){
  const request=useCatalog(`/api/catalog/courses/${task.template}${task.courseVersion?'?version='+task.courseVersion:''}`),course=request.data?.course;
  return <CatalogState request={request}>{course?.status==='published'&&<CourseReader key={course.id+course.content_version} tutorEnabled course={course} chapter={courseReadingPosition(position,course.content_version)?.chapter} {...props}/>}</CatalogState>;
}
