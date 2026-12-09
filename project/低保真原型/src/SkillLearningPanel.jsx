import LearningDiscussion from './LearningDiscussion';
import {lessonSections,resolveLessonSection} from './skill-lesson-sequence';
import {practiceKind} from './skill-practice-tasks';
import {FORM_SKILL} from './registration-practice';
import {currentPracticeEvidence,practiceRecordMaterials} from './skill-practice-workbook';
import SkillLearningAlignment from './SkillLearningAlignment';
import SkillLessonMaterials from './SkillLessonMaterials';
import {AlertReference,alertReferenceSources} from './ServiceAlertViews';
import SkillProjectContinuation from './SkillProjectContinuation';
import {alertRows} from './service-alert-model';
import ServiceAlertCourse from './ServiceAlertCourse';
import SkillApplicationFields from './SkillApplicationFields';
import React,{useEffect,useRef,useState} from 'react';
import {authMessage} from './auth-contract';
import {updateSkillStudy} from './skill-tree-model';
import {readSkillWork,readLearningWork,writeSkillWork,skillPreparation,ensurePracticeTasks,updatePracticeTask} from './skill-learning-model';
import curriculum from './i18n/skill-learning-curriculum.json';
import depths from './i18n/skill-depth.json';
import deepLabs from './i18n/skill-depth-labs.json';
import SkillDeepLesson from './SkillDeepLesson';
import './skill-depth.css';
import SkillFollowLesson,{hasFollowLesson} from './SkillFollowLesson';
import SkillPracticeWorkspace from './SkillPracticeWorkspace';
import './skill-follow.css';
import './skill-brand.css';
import followCourses from './i18n/skill-follow-lessons.json';
import SkillBankAssessment from './SkillBankAssessment';

export default function SkillLearningPanel({tree,leaf,step,label,t,j,language,live,record,studyKey,workspace,update,onStep,onNext,onCheck,onReload,onPlan,onConfirmedGrowth,branchComplete,children,bankApi}){
 const en=language==='en',tx=(zh,eng)=>en?eng:zh,baseLesson=curriculum[tree.id+':'+leaf.id],lesson={...baseLesson,lab:deepLabs[tree.id+':'+leaf.id]||baseLesson.lab},depth=depths[tree.id+':'+leaf.id];
 const work=readLearningWork(record?.draft,leaf.version,practiceKind(tree.id+':'+leaf.id)),ready=skillPreparation(record,work,currentPracticeEvidence(tree.id+':'+leaf.id,work.tasks?.independent)),assessment=record?.assessment,shownAssessment=record?.currentAssessment||assessment;
 const skillKey=tree.id+':'+leaf.id;
 const [section,setSection]=useState(resolveLessonSection(skillKey,work.section,!!lesson.lab)),[question,setQuestion]=useState(0),[result,setResult]=useState(null),[newGrowth,setNewGrowth]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [focusedWorksheet,setFocusedWorksheet]=useState(null);
 const contentRef=useRef(null),workState=useRef(work);workState.current=work;
 const answers=work.answers||{};
 const change=fields=>commitWork(w=>({...w,...fields}));
 const revealPanel=selector=>{
  const panel=contentRef.current?.querySelector(selector);
  const main=panel?.closest('#main');
  if(panel&&main&&panel.getBoundingClientRect().top<Math.max(0,main.getBoundingClientRect().top)){
   panel.scrollIntoView({block:'start'});
  }
 };
 const selectSection=value=>{
  const target=resolveLessonSection(skillKey,value,!!lesson.lab);
  setSection(target);
  change({section:target});
  revealPanel('.lesson-reading, .follow-course, .alert-course');
 };
 const commitWork=transform=>{try{writeSkillWork(transform(workState.current));update(s=>{const next=transform(readLearningWork(s.skillStudy?.[studyKey]?.draft??record?.draft,leaf.version,practiceKind(tree.id+':'+leaf.id)));try{const draft=writeSkillWork(next);workState.current=next;return {...s,skillStudy:updateSkillStudy(s.skillStudy,studyKey,{read:s.skillStudy?.[studyKey]?.read??record?.read??false,draft})};}catch{return s;}});setNotice('');}catch(e){setError(e.code||'WORKSPACE_TOO_LARGE');}};
 const changeTask=(mode,patch,kind,embedded)=>commitWork(w=>{
  const updated=updatePracticeTask(w,mode,patch,kind);
  if(!embedded)return updated;
  return {...updated,practiceMode:w.practiceMode||(w.artifact||skillKey===FORM_SKILL?'independent':'guided')};
 });
 const onLessonState=patch=>commitWork(w=>({...w,lessonState:{...w.lessonState,...patch}}));
 const changeMode=(mode,kind)=>{
  commitWork(w=>({...ensurePracticeTasks(w,kind),practiceMode:mode}));
  revealPanel('.practice-workbench, .follow-practice, .alert-practice');
 };
 const openPractice=mode=>{if(['guided','debug','independent'].includes(mode))changeMode(mode,practiceKind(skillKey));onStep('practice');};
 const markRead=()=>update(s=>({...s,skillStudy:updateSkillStudy(s.skillStudy,studyKey,{read:true,...(!s.skillStudy?.[studyKey]?.draft&&record?.draft?{draft:record.draft}:{})})}));
 const flush=async()=>{if(live)await workspace.flush();};
 const save=async()=>{setBusy(true);setNotice('');setError('');try{await flush();setNotice(tx('练习产物与复核说明已保存','Artifact and review saved'));}catch(e){setError(e.code||'NETWORK_ERROR');}finally{setBusy(false);}};
 const enter=async()=>{if(!ready.ready){setError('SKILL_PREPARATION_REQUIRED');return;}setBusy(true);setError('');try{await flush();onStep('check');}catch(e){setError(e.code||'NETWORK_ERROR');}finally{setBusy(false);}};
 useEffect(()=>{setNotice('');setError('');},[step]);
 const questions=[...leaf.questions,{id:'application',prompt:leaf.application?.prompt}];
 const answered=questions.every(q=>typeof answers[q.id]==='string'&&answers[q.id].trim());
 async function submit(event){
  event.preventDefault();if(busy)return;if(!answered){setError('SKILL_CHECK_INVALID');return;}
  setBusy(true);setError('');try{await flush();const grade=await onCheck({career:tree.id,skill:leaf.id,version:leaf.version,answers});setNewGrowth(grade.passed&&!assessment?.passedAt);setResult(grade);}catch(e){setError(e.code||'NETWORK_ERROR');}finally{setBusy(false);}
 }
 async function recover(){setBusy(true);setError('');try{const receipt=await workspace.retry(),refs=receipt?.refs;if(receipt?.type==='skill.check'&&refs?.career===tree.id&&refs.skill===leaf.id&&refs.version===leaf.version){setNewGrowth(refs.grade.passed&&!assessment?.passedAt);if(refs.grade.passed&&!assessment?.passedAt)onConfirmedGrowth?.();setResult(refs.grade);}else setError('NETWORK_ERROR');}catch(e){setError(e.code||'NETWORK_ERROR');}finally{setBusy(false);}}
 function download(){const text=[...practiceRecordMaterials(skillKey,work,language),...(leaf.id==='four-signals'?['Synthetic interval counts / 合成分钟数据',JSON.stringify(Object.fromEntries(['lesson','guided','debug','independent'].map(m=>[m,alertRows(m)])),null,2)]:[]),label(leaf.title),label(lesson.goal),label(depth.concept),label(depth.method),label(depth.example).replaceAll('^','\n'),label(depth.verify),label(depth.limits),'\n'+tx('合成教学材料，不是真实用户记录','Synthetic teaching material, not real user records'),...lesson.examples.flatMap((example,i)=>['\n'+tx('材料','Material')+' '+(i+1),label(example.situation)]),...(lesson.lab?['\n'+lesson.lab.input,lesson.lab.code,label(lesson.lab.procedure)]:[]),'\n'+label(depth.practice.task),'\n'+label(depth.practice.reference),'\n'+tx('我的产物','My artifact'),work.artifact,'\n'+tx('复核说明','Review rationale'),work.reflection,...(work.tasks?['\n'+JSON.stringify({tasks:work.tasks,legacy:work.legacy},null,2)]:[])].join('\n');const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=tree.id+'-'+leaf.id+'-practice.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 const isAlertLesson=leaf.id==='four-signals',primaryReference=followCourses[skillKey]?.source;
 const isHandsOn=step==='learn'&&section===lessonSections(skillKey,!!lesson.lab).at(-1);
 const nextRequirement=!ready.read?tx('先记录本课阅读。','Record lesson reading first.'):
  !ready.artifact?tx('独立作答至少需 40 字符。','Add at least 40 characters to the independent response.'):
  !ready.checked?tx('先核对独立任务。','Check the independent task first.'):
  !ready.reflection||!ready.reviewed?tx('先确认独立任务已复核。','Confirm the independent task review first.'):'';
 const taskMode=isHandsOn?'independent':work.practiceMode||(skillKey===FORM_SKILL?'independent':'guided');
 const worksheetContext=[skillKey,step,section,taskMode].join('/');
 const tutorPosition={skillId:skillKey,...(step==='learn'?{section}:{}),
  ...(focusedWorksheet?.context===worksheetContext?{worksheetStep:focusedWorksheet.step}:{})};
 const sectionNumber=lessonSections(skillKey,!!lesson.lab).indexOf(section)+1;
 const tutorSection=step==='practice'?tx('动手练习','Practice'):
  tx('小节','Section')+' '+sectionNumber;
 const tutorLabel=[label(leaf.title),tutorSection,
  tutorPosition.worksheetStep?tx('工作纸步骤','Worksheet step')+' '+tutorPosition.worksheetStep:null,
 ].filter(Boolean).join(' · ');
 function noteWorksheetFocus(event){
  const field=event.target.dataset?.workbookAnswer;
  const area=field&&event.target.closest('[data-workbook]');
  if(area?.dataset.workbook===skillKey&&area.dataset.workbookMode===taskMode){
   const match=/^answer([1-9]|1[0-2])$/.exec(field);
   const focusStep=match&&Number(match[1]);
   if(focusStep)setFocusedWorksheet(current=>current?.context===worksheetContext&&current.step===focusStep
    ?current:{context:worksheetContext,step:focusStep});
  }
 }
 const practiceProps={skillKey,work,lesson,depth,label,language,onMode:changeMode,onTaskChange:changeTask,onDownload:download};
 const handsOn=<section className="lesson-hands-on" data-lesson-hands-on aria-label={tx('本课实操','Hands-on practice')}>
  <p className="lesson-hands-on-intro">{tx('独立任务，作答同步至「动手练习」。','Independent task. Responses are saved in Practice.')}</p>
  <SkillPracticeWorkspace {...practiceProps} embedded/>
  <div className="lesson-hands-on-actions">
   <button type="button" className="skill-control skill-primary" data-continue-independent onClick={()=>{markRead();openPractice('independent');}}>
    {tx('记录阅读，在动手练习续做','Record reading and continue in Practice')} →
   </button>
  </div>
 </section>;
 const materials=<SkillLessonMaterials {...{tree,leaf,lesson,depth,label,language}}
  extraSources={isAlertLesson?alertReferenceSources:primaryReference?[primaryReference]:[]}
  notes={isAlertLesson?<AlertReference language={language} notesOnly/>:null}>
  {children}
 </SkillLessonMaterials>;
 return <LearningDiscussion context={{intent:'learning',career:tree.id,refs:[{kind:'skill',id:tree.id+':'+leaf.id,part:'context'}],returnStep:step,practiceMode:taskMode,...(step!=='check'?{tutor:tutorPosition}:{})}}
  contextLabel={tutorLabel} disabled={step==='check'}>
  <article className="skill-learning" onFocusCapture={noteWorksheetFocus} data-skill-study={leaf.id} data-study-step={step} aria-labelledby="skill-path-title" ref={contentRef}>
  {step!=='check'&&<nav className="lesson-stages" aria-label={tx('学习阶段','Learning stages')}><button type="button" aria-current={step==='learn'?'step':undefined} onClick={()=>onStep('learn')}>{tx('学习与示范','Learn & see examples')}</button><button type="button" aria-current={step==='practice'?'step':undefined} onClick={()=>onStep('practice')}>{tx('动手练习','Practice')}</button></nav>}
  {step==='learn'&&(isAlertLesson?<ServiceAlertCourse {...{section,setSection:selectSection,language,onLessonState,materials,handsOn}} lessonState={work.lessonState||{}}/>:hasFollowLesson(skillKey)?<SkillFollowLesson {...{skillKey,depth,section,label,language,materials,handsOn,onLessonState}} lessonState={work.lessonState||{}} setSection={selectSection}/>:<SkillDeepLesson {...{skillKey,lesson,depth,section,label,language,materials,handsOn,onLessonState}} lessonState={work.lessonState||{}} setSection={selectSection}/>)}
  {step==='practice'&&<>
   <SkillPracticeWorkspace {...practiceProps}/>
   {work.tasks?.independent?.reviewed&&<SkillProjectContinuation skillKey={skillKey} language={language}/>}
   <div className="follow-practice-controls">
    <div className="skill-study-actions">
     <button type="button" className="skill-control" onClick={onPlan}>{t.plan}</button>
     <button type="button" className="skill-control" onClick={save} disabled={busy}>{busy?t.saving:t.save}</button>
     <button type="button" className="skill-control skill-primary" onClick={enter} disabled={busy||!ready.ready}
      aria-describedby={nextRequirement?'practice-next-step':undefined}>{tx('进入检验','Enter the check')} →</button>
    </div>
    {nextRequirement&&<p id="practice-next-step" className="follow-preparation-note">{nextRequirement}</p>}
    {!ready.read&&<button type="button" className="scene-overview" onClick={()=>onStep('learn')}>{tx('回到学习','Back to learning')}</button>}
   </div>
  </>}
  {step!=='check'&&<SkillLearningAlignment {...{leaf,depth,label,language}}/>}
  {step==='check'&&leaf.bank&&<SkillBankAssessment {...{tree,leaf,language,label,record,onStep,onNext,onPlan,bankApi,live,onConfirmedGrowth}} ready={ready.ready}/>}
  {step==='check'&&!leaf.bank&&<div className="assessment-paper" data-assessment-paper><div className="assessment-topline"><span>{tx('最终检验','Final check')} · {result?tx('本次结果','Result'):(question+1)+' / '+questions.length}</span><div><button type="button" onClick={()=>onStep('learn')}>{tx('回到学习','Return to lesson')}</button><button type="button" onClick={()=>onStep('practice')}>{tx('回到练习','Return to practice')}</button></div></div>
   {!ready.ready&&!assessment?.passedAt?<div className="assessment-preparation"><h3>{tx('先留下实践，再检验应用','Prepare your work before checking it')}</h3><p>{tx('请保存产物并填写复核说明。','Save an artifact and describe how you reviewed it.')}</p><button className="skill-control skill-primary" type="button" onClick={()=>onStep('practice')}>{tx('完成练习准备','Prepare your practice')}</button></div>:result?<div className="skill-check-result" role="status" data-passed={result.passed}>
    <p className="lesson-kicker">{result.passed?t.passed:t.fail} · {result.correct}/{result.total}</p><h3>{result.passed?(newGrowth?(branchComplete?j.branchComplete:j.leafComplete):j.passed):tx('先补足本次的这项判断','Review this specific decision')}</h3><p>{result.passed?(newGrowth?(branchComplete?j.branchGrowth:t.passedHint):j.alreadyGrown):result.questions.filter(q=>!q.correct).slice(0,2).map(q=>label(q.explanation)).join(' ')}</p>
    <ul className="assessment-outcomes">{result.questions.map((q,i)=><li key={q.id} data-correct={q.correct}><span>{q.correct?'✓':'○'}</span>{q.label?label(q.label):followCourses[tree.id+':'+leaf.id]?.checkTopics?label(followCourses[tree.id+':'+leaf.id].checkTopics[i]):label(questions.find(v=>v.id===q.id)?.prompt||leaf.application.prompt)}</li>)}</ul><details className="assessment-details"><summary>{tx("解析与本次产物","Review explanations and artifact")}</summary><div className="assessment-review">{result.questions.map((q,i)=><details key={q.id}><summary>{q.correct?'✓':'○'} {q.id.startsWith('application')?tx('迁移应用','Transfer application'):tx('情境判断','Scenario decision')+' '+(i+1)}</summary><p>{label(questions.find(v=>v.id===q.id)?.prompt||leaf.application.prompt)}</p><p>{label(q.explanation)}</p><button type="button" className="skill-control" onClick={()=>{selectSection(q.section||'examples');onStep('learn');}}>{tx('回看对应知识','Review the relevant lesson')}</button></details>)}</div><details><summary>{tx('本次参考的练习产物','Practice artifact used for this check')}</summary><pre>{work.artifact}</pre><p>{work.reflection}</p></details></details><div className="skill-study-actions">{!result.passed&&<button type="button" className="skill-control" onClick={()=>{selectSection('method');onStep('learn');}}>{tx('回看方法并修正练习','Review the method and revise practice')}</button>}{result.passed&&onNext&&<button type="button" className="skill-control skill-primary" onClick={onNext}>{t.next} →</button>}<button type="button" className="skill-control" onClick={()=>{setResult(null);setQuestion(0);change({answers:{}});}}>{t.again}</button></div>
   </div>:<form onSubmit={submit} className="assessment-question"><nav aria-label={tx('检验题目','Check questions')}>{questions.map((q,i)=><button type="button" key={q.id} aria-current={question===i?'step':undefined} onClick={()=>setQuestion(i)}>{answers[q.id]?.trim()?'✓':i+1}</button>)}</nav><div className="assessment-prompt-area"><h3>{label(questions[question].prompt)}</h3>{question<leaf.questions.length?<fieldset disabled={busy}>{questions[question].options.map(o=><label className="skill-choice" key={o.id}><input type="radio" name={questions[question].id} checked={answers[questions[question].id]===o.id} onChange={()=>change({answers:{...answers,[questions[question].id]:o.id}})}/><span>{label(o.text)}</span></label>)}</fieldset>:leaf.application.fields?<SkillApplicationFields application={leaf.application} value={answers.application} onChange={value=>change({answers:{...answers,application:value}})} {...{label,language}}/>:<label className="assessment-application">{tx('写出结果（按题目指定格式）','Write the result in the requested format')}<input data-application maxLength={400} value={answers.application||''} onChange={e=>change({answers:{...answers,application:e.target.value}})}/><details><summary>{tx('回看自己的实践产物','Review my practice artifact')}</summary><pre>{work.artifact}</pre><p>{work.reflection}</p></details></label>}</div><div className="skill-study-actions"><button type="button" className="skill-control" disabled={!question||busy} onClick={()=>setQuestion(q=>q-1)}>{tx('上一题','Previous')}</button>{question<questions.length-1?<button type="button" className="skill-control skill-primary" onClick={()=>setQuestion(q=>q+1)} disabled={!answers[questions[question].id]}>{tx('下一题','Next')}</button>:<button type="submit" className="skill-control skill-primary" disabled={!answered||busy}>{busy?t.submitting:t.submit}</button>}</div><div className="assessment-footnote"><p className="skill-small">{tx('通过条件：情境判断与应用题的确定项全部正确。请自行复核开放题。','Answer all scored scenario and application items correctly to pass. Review open responses yourself.')}</p>{shownAssessment&&<p className="skill-small">{t.lastCheck} {shownAssessment.correct}/{shownAssessment.total}{shownAssessment.passedAt?' · '+t.firstPassed+' '+shownAssessment.passedAt.slice(0,10):''}</p>}</div></form>}
  </div>}
  {leaf.previousVersions&&record?.historicalPass&&<p className="depth-scope">{tx('历史有效通过与原稿保留；新版复测不会重复授叶。','Historical pass and draft retained;the updated check awards no duplicate growth.')}</p>}{notice&&<p role="status" className="skill-save-message">{notice}</p>}{error&&<div role="alert" className="skill-form-error"><p>{authMessage(error,language)}</p>{error==='SKILL_CHECK_VERSION'&&<button type="button" onClick={onReload}>{t.refresh}</button>}{live&&['NETWORK_ERROR','SERVICE_UNAVAILABLE','RATE_LIMITED'].includes(error)&&step==='check'&&<button type="button" className="skill-control" onClick={recover}>{t.recoverCheck}</button>}</div>}
 </article></LearningDiscussion>;
}
