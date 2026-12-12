import React, {useEffect, useRef, useState} from 'react';
import {useCatalog} from './CatalogData';
import {useLanguage} from './i18n/render';
import {registeredProject} from './practice-registry';
import {isWithdrawnPractice,practiceDelivery} from '../shared/practice-delivery.js';
import {projectRoute} from './practice-project-model';
import {canonical,validatePracticeArtifact} from '../shared/practice-artifact.js';
import ProductIcon from './ProductIcon';
import DesignPracticeReturn from './DesignPracticeReturn';
import RegistrationWorkbench from './RegistrationWorkbench';
import {careerFormDesign, checkFormDesign, designFromHtml, formDesign, FORM_PROJECT, FORM_SKILL,
  registrationHtml, runFormScenarios, updatePracticeRecord} from './registration-practice';
import {readSkillWork} from './skill-learning-model';
import {deliverableGuide,inputMaterialGroups,projectCheckGuide} from './growth-project-presentation';
import './practice-growth.css';
import LearningDiscussion from './LearningDiscussion';
import {projectTutorRef} from './project-tutor-context';
import FrontendBrowserLab, {frontendBrowserLab} from './FrontendBrowserLab';
import LocalizedFileInput from './LocalizedFileInput';

const fingerprint = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('');
const blankFiles = project => Object.fromEntries(project.requiredFiles.map(name=>[name,name==='result.json'?'{}':'']));

export default function GrowthProjectPage(props) {
  const {courseId,state,requestedTask:task,requestedVersion,live,workspace,link,precheck,onArtifact,onCandidate,download}=props;
  const en=useLanguage()==='en', language=en?'en':'zh', tx=(zh,english)=>en?english:zh;
  const registry=registeredProject(courseId);
  const mounted=useRef(true);
  const editor=useRef(null);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const sameActor=()=>mounted.current&&(!live||workspace.current().owner===props.ownerId);
  const request=useCatalog(live?`/api/catalog/courses/${courseId}${requestedVersion?`?version=${requestedVersion}`:''}`:null);
  const course=request.data?.course;
  const withdrawn=isWithdrawnPractice(courseId,requestedVersion);
  const record=live?course?.growth:registry;
  const project=withdrawn||task===false||(requestedVersion&&requestedVersion!==record?.version)?null:record;
  const params=new URL(props.url,location.origin).searchParams;
  const linkedHandoff=/^handoff-([1-9]\d*)$/.exec(params.get('step')||'');
  const initialHandoff=linkedHandoff?Number(linkedHandoff[1])-1:0;
  const requestedView=params.get('view');
  const initialView=task?.completed||requestedView==='outcome'?'outcome':
    task||requestedView==='practice'?'practice':'overview';
  const [tutorView,setTutorView]=useState(linkedHandoff?'handoff':initialView);
  const [input,setInput]=useState(null),[inputError,setInputError]=useState(false),[retry,setRetry]=useState(0);
  const [selected,setSelected]=useState('result.json'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[digest,setDigest]=useState(''),[localCheck,setLocalCheck]=useState(null),[reference,setReference]=useState(false);
  const [instance,setInstance]=useState(task?.practiceInstance||'');
  const [chosenHandoff,setHandoffIndex]=useState(initialHandoff),[handoff,setHandoff]=useState(null);
  const handoffIndex=project?.handoffs?.[chosenHandoff]?chosenHandoff:0;
  const version=requestedVersion||project?.version||registry.version;
  const base=`/practice-projects/${courseId}/${version}`;
  useEffect(()=>{let current=true;setInput(null);setInputError(false);if(!project)return;fetch(base+(instance?'/input/variants/'+instance+'.json':'/input/fixture.json')).then(r=>{if(!r.ok)throw Error();return r.json();}).then(value=>{if(current)setInput(instance?value.input:value);}).catch(()=>{if(current)setInputError(true);});return()=>{current=false;};},[project,base,retry,instance]);
  useEffect(()=>{let current=true;fingerprint(task?.draft||'').then(value=>{if(current)setDigest(value);});return()=>{current=false;};},[task?.draft]);
  useEffect(()=>{if(!project?.handoffs?.length)return;let current=true;setHandoff(null);fetch(base+'/input/handoff-'+(handoffIndex+1)+'.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(value=>{if(current)setHandoff(value);}).catch(()=>{if(current)setHandoff(false);});return()=>{current=false;};},[base,handoffIndex,project?.id]);
  useEffect(()=>{
    const target=location.hash.slice(1);
    if(project&&['project-delivery','project-materials','project-review','project-handoff','project-browser-lab'].includes(target)){
      document.getElementById(target)?.scrollIntoView({block:'start'});
    }
  },[project,task?.id]);
  if(withdrawn&&!task)return <section className="growth-project"><h1>{registry.title[language]}</h1><p>{tx('项目材料暂不可用。','Project materials are unavailable.')}</p>{link(projectRoute(courseId),tx('打开当前版本','Open the current version'))}</section>;
  if(withdrawn)return <section className="growth-project"><h1>{registry.title[language]}</h1><p>{tx('旧版任务已结束开放，可导出本人记录。','This earlier version is closed. You can export your own record.')}</p>
    <div className="growth-actions"><button type="button" onClick={()=>download(courseId+'-history.json',JSON.stringify(task,null,2),'application/json')}>{tx('导出本次记录','Export this record')}</button>{link(projectRoute(courseId),tx('打开当前版本','Open the current version'))}</div></section>;
  if(task===false)return <section className="growth-project"><h1>{registry.title[language]}</h1><p role="status">{tx('当前账户找不到这条任务。','This task could not be found in your account.')}</p>{link(projectRoute(courseId),tx('查看项目','View project'))}</section>;
  if(!project)return <section className="growth-project"><h1>{registry.title[language]}</h1><p role={request.error?'alert':'status'}>{request.loading?tx('项目资料读取中','Loading project materials'):tx('项目材料暂不可用。','Project materials are unavailable.')}</p>{request.error&&<button onClick={request.retry}>{tx('重试','Retry')}</button>}{link('/learning',tx('返回项目库','Back to projects'))}</section>;
  let files;
  try {files=JSON.parse(task?.draft||'{}').files||blankFiles(project);} catch {files=blankFiles(project);}
  const deliveryReady=live?course?.deliveryReady:Boolean(practiceDelivery(courseId,version));
  const editable=task&&!task.completed&&course?.status!=='retired'&&!['暂停','取消','跳过','延期'].includes(task.status);
  const activeTask=!task&&state.tasks.find(row=>row.template===courseId&&row.courseVersion===version&&
    !row.completed&&!['取消','跳过','延期','暂停'].includes(row.status));
  const formProject=courseId===FORM_PROJECT;
  const browserLab=frontendBrowserLab(courseId,version);
  const labAcceptsHtml=project.requiredFiles.includes('index.html');
  const result=live?task?.projectCheck:localCheck;
  const stale=Boolean(result&&result.artifactDigest!==digest);
  const selectedGuide=deliverableGuide(selected,language);
  const openFile=name=>{
    if(!project.requiredFiles.includes(name))return;
    setTutorView('practice');
    setSelected(name);
    requestAnimationFrame(()=>{editor.current?.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});editor.current?.focus({preventScroll:true});});
  };
  const saveFiles=patch=>{
    if(!editable||!sameActor())return false;
    if(Object.values(patch).some(text=>new TextEncoder().encode(text).length>100000)){
      setError(tx('单个产物文件最多 100 KB。','Each deliverable has a 100 KB limit.'));
      return false;
    }
    onArtifact(task.id,{draft:JSON.stringify({files:{...files,...patch}},null,2),selfcheck:false});
    setError('');
    return true;
  };
  const saveFile=(name,value)=>saveFiles({[name]:value});
  const currentDesign=formProject?designFromHtml(files['index.html']):undefined;
  const hasOtherFiles=formProject&&!currentDesign&&Boolean(files['index.html']?.trim()||
    (files['result.json']?.trim()&&files['result.json'].trim()!=='{}'));
  const earlierForm=formProject&&!currentDesign&&!hasOtherFiles?savedStudyForm(state)||careerFormDesign(state.careerTrials?.frontend?.text):undefined;
  const resume=activeTask&&link(projectRoute(courseId,{task:activeTask.id})+'#project-delivery',tx('继续进行中的任务','Resume current task'),'button primary');
  const deliveryLink=<a href="#project-delivery" className="button">{tx('前往产物提交区','Go to deliverables')}</a>;
  const command=async type=>{
    setBusy(true);setError('');
    try{
      if(live){if(!sameActor())throw Object.assign(Error('ACCOUNT_CHANGED'),{code:'ACCOUNT_CHANGED'});await workspace.flush();if(!sameActor())throw Object.assign(Error('ACCOUNT_CHANGED'),{code:'ACCOUNT_CHANGED'});const current=workspace.current().state.tasks.find(row=>row.id===task.id);if(!current)throw Object.assign(Error('NOT_FOUND'),{code:'NOT_FOUND'});const payload={taskId:current.id,taskVersion:current.version};
        if(type==='task.submit')payload.confirmation='SUBMIT_ATTEMPT';
        if(type==='task.selfcheck'){payload.confirmation='SELF_CHECK_ONLY';payload.attemptId=current.attempts.at(-1).id;}
        if(type==='task.complete')payload.confirmation='COMPLETE_LIMITED_SCOPE';
        await workspace.command(type,payload);
      }else if(type==='project.evaluate'){
        const hashes=new Map();
        for(const [name,body] of Object.entries(files)){if(name.endsWith('.json')){try{const text=JSON.stringify(canonical(JSON.parse(body)));hashes.set(text,await fingerprint(text));}catch{/* The shared validator reports malformed JSON. */}}}
        const checks=validatePracticeArtifact(project,input,task.draft,text=>hashes.get(text));
        setLocalCheck({passed:checks.every(c=>c.passed),checks,artifactDigest:await fingerprint(task.draft),executedAt:new Date().toISOString()});
      }else props.onLocalCommand(type,task,result);
    }catch(e){if(mounted.current)setError(tx('操作未完成，请保留原稿并重试。','The operation failed. Your draft is retained. Retry.')+' '+(e.code||e.message));}finally{if(mounted.current)setBusy(false);}
  };
  const upload=async event=>{const file=event.target.files?.[0];if(!file)return;try{
    if(file.size>100000||!project.requiredFiles.includes(file.name))throw Error();
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());if(!sameActor())return;if(file.name.endsWith('.json'))JSON.parse(text);
    saveFile(file.name,text);
  }catch{setError(tx('请选择本项目约定名称的UTF-8文件，单个不超过100KB。','Choose a named UTF-8 deliverable of this project, up to 100 KB.'));}event.target.value='';};
  const handoffStep=tutorView==='handoff'?project.handoffs[handoffIndex]:null;
  const publicView=tutorView==='handoff'?'practice':tutorView;
  const part=handoffStep?'handoff-'+(handoffIndex+1):undefined;
  const ref=projectTutorRef(courseId,version,publicView,part);
  const practiceLabel=tx('练习材料','Practice inputs')+(instance?' · '+tx('基础输入','Base inputs'):'');
  const sections={overview:tx('这次要完成什么','What you will create'),practice:practiceLabel,outcome:tx('核对与下一步','Review and next steps')};
  const sectionTitle=handoffStep?(handoffIndex+1)+' · '+(handoffStep.roleLabel?.[language]||handoffStep.role):sections[publicView];
  const sourceLabel=project.title[language]+' · '+sectionTitle;
  const captureView=event=>{
    const href=event.type==='click'&&event.target.closest('a[href^="#"]')?.getAttribute('href');
    const destination=href&&document.getElementById(href.slice(1));
    const view=(destination||event.target).closest('[data-project-tutor-view]')?.dataset.projectTutorView;
    if(view)setTutorView(view);
  };
  const pinnedHistory=!task&&requestedVersion&&live&&props.catalog?.courses.find(item=>item.id===courseId)?.content_version!==requestedVersion;
  return <LearningDiscussion context={{intent:'learning',career:project.career,refs:[ref]}} contextLabel={sourceLabel}
    launcherKind={handoffStep?'step':'project'} disabled={live&&!(course.status==='published'||course.status==='local_trial'&&deliveryReady)}>
   <article className="growth-project" data-i18n="off" onFocusCapture={captureView} onClickCapture={captureView}>
    <header data-project-tutor-view="overview" className="growth-heading growth-project-heading"><div>{link('/learning',tx('返回项目库','Back to projects'))}<div className="growth-project-title-line"><ProductIcon name={project.career} size={36}/><h1>{project.title[language]}</h1></div><p>{project.brief[language]}</p></div><div className="growth-project-meta"><span className="growth-project-status">{course?.status==='retired'?tx('已退役，可回看历史','Retired; history remains readable'):course?.status==='published'?tx('正式项目','Published project'):deliveryReady?tx('交付版','Delivery ready'):tx('本地试用','Local trial')}</span><span>{tx('版本','Version')} {version}</span><details className="growth-effort"><summary><ProductIcon name="clock" size={17}/>{tx('预计投入','Estimated effort')} {project.estimatedHours.join('–')}{tx('小时','h')}</summary><p>{tx('编辑估算，包含理解材料、学习、制作、调试和整理产物，并非只阅读下面的数据。可在预算预览中按自己的情况调整；不会自动计为实际用时。','An editorial estimate covering materials, learning, implementation, debugging and delivery notes. Adjust it in the budget preview; it is not recorded as actual time.')}</p>{project.effortMeasured===false&&<p>{tx('尚未经过真实学习者用时校准。','Not yet calibrated against learner completion times.')}</p>}</details></div></header>
    <ol data-project-tutor-view="overview" className="growth-workflow" aria-label={tx('实践流程','Practice workflow')}><li><ProductIcon name="database" size={24}/><span><strong>{tx('读懂材料','Understand the inputs')}</strong><small>{tx('核对情境、字段与本次约束','Read the scenario, fields and constraints')}</small></span></li><li><ProductIcon name="edit" size={24}/><span><strong>{tx('制作产物','Create the deliverables')}</strong><small>{browserLab?tx('在站内运行代码，或下载到本机完成','Run code here or download and work locally'):tx('从起始文件修改，在本机运行','Revise the starter and run it locally')}</small></span></li><li><ProductIcon name="testing" size={24}/><span><strong>{tx('核对并交付','Check and deliver')}</strong><small>{tx('导入结果，修正后提交与复核','Import results, fix issues, submit and review')}</small></span></li></ol>
    <div className="growth-project-overview" data-project-tutor-view="overview"><section className="growth-deliverables"><h2 className="growth-section-title"><ProductIcon name="target" size={24}/>{tx('这次要完成什么','What you will create')}</h2><ul>{project.outputs[language].map(text=><li key={text}>{text}</li>)}</ul><p>{tx('下面是需要制作并保存的文件。练习材料是输入，产物文件记录你的处理、结果和复核。','Create and save the following files. The materials supply the inputs; your deliverables record the implementation, results and review.')}</p><ul className="growth-deliverable-list">{project.requiredFiles.slice(0,3).map(name=>{const guide=deliverableGuide(name,language);return <li key={name}><ProductIcon name="file" size={19}/><div><strong>{guide.title}</strong><code>{name}</code></div></li>;})}</ul>{project.requiredFiles.length>3&&<details className="growth-deliverable-extra"><summary>{tx('其他必需文件','Other required files')} · {project.requiredFiles.length-3}</summary><ul className="growth-deliverable-list">{project.requiredFiles.slice(3).map(name=>{const guide=deliverableGuide(name,language);return <li key={name}><ProductIcon name="file" size={19}/><div><strong>{guide.title}</strong><code>{name}</code></div></li>;})}</ul></details>}<details className="growth-delivery-checks"><summary>{tx('制作时要核对什么','What to verify as you work')}</summary><ul>{project.checks?.[language]?.map(text=><li key={text}>{text}</li>)}</ul><p>{tx('这些是任务要求。本站自动检查与需要本人复核的范围，在核对区分别说明。','These are assignment criteria. Automated checks and personal review are distinguished in the checking area.')}</p></details></section>
    <aside className="growth-start-panel" id="project-start"><h2 className="growth-section-title"><ProductIcon name="download" size={24}/>{tx('从这里开始','Start here')}</h2>
    {(browserLab||formProject||task||resume)&&<div className="growth-actions">
      {browserLab&&<a href="#project-browser-lab" className="button primary">{tx('打开浏览器实验','Open browser lab')}</a>}
      {formProject&&<a href="#project-form-builder" className="button primary">{tx('在站内制作表单','Build the form here')}</a>}
      {task?deliveryLink:resume}
    </div>}
    <p>{formProject?tx('也可下载项目包，用浏览器与 Node 24 在本机完成。','You can also download the pack and work locally with a browser and Node 24.'):tx('浏览器与 Node 24；本机离线运行，无付费服务依赖。','Browser and Node 24; local offline runtime, with no paid-service dependency.')}</p><a className="growth-download-main" href={'/practice-bundles/'+courseId+'/'+version+'/practice.zip'} download><ProductIcon name="download" size={18}/>{tx('下载完整实践包','Download the complete practice package')}</a>{!task&&<button className={activeTask?'':'primary'} disabled={pinnedHistory||live&&!course?.canStart} onClick={()=>precheck({template:courseId,title:project.title.zh,career:project.career,hours:project.estimatedHours[0],purpose:project.brief.zh,product:project.outputs.zh.join('、'),source:projectRoute(courseId),courseVersion:version,...(instance?{practiceInstance:instance}:{})})}>{activeTask?tx('另开一项实践','Schedule another attempt'):tx('预览预算并安排实践','Preview budget and schedule practice')}</button>}<ol className="growth-start-steps"><li>{tx('解压后按 START-HERE.md 查看所需文件和运行命令。','Extract the package and follow START-HERE.md for the files and commands.')}</li><li>{tx('按任务书完成产物，保留文件与核对结果。','Complete the assignment and retain your files and check results.')}</li><li>{tx('安排实践后，在下方导入或编辑产物，再进行核对。','Schedule the practice, then import or edit the deliverables below and check them.')}</li></ol>{project.adapter!=='policy-review'&&!project.requiredFiles.includes('solution.mjs')&&<p className="growth-material-note">{tx('本机验证还会使用包中的 solution.mjs；查询、配置或界面也要按任务书制作。本站只接收下方列出的产物文件。','Local verification also uses solution.mjs from the package. Create the required query, configuration or interface too. Avemly accepts only the listed deliverable files.')}</p>}<div className="growth-actions"><a href={base+'/assignment'+(en?'.en':'')+'.md'} target="_blank" rel="noreferrer">{tx('任务书','Assignment')}</a><a href={deliveryReady?'/practice-bundles/'+courseId+'/'+version+'/START-HERE.md':base+'/RUN.md'} target="_blank" rel="noreferrer">{tx('运行步骤','Run steps')}</a></div>
    {project.instances?.length>0&&<label className="growth-constraint-label">{tx('本次约束','Constraints for this attempt')}<select disabled={Boolean(task)} value={instance} onChange={e=>setInstance(e.target.value)}><option value="">{tx('基础输入','Base inputs')}</option>{project.instances.map(v=><option key={v.id} value={v.id}>{v.label[language]}</option>)}</select>{task&&<small>{tx('已随本次任务固定，检查使用同一份材料。','Frozen for this task; checks use the same inputs.')}</small>}</label>}
    {(instance||project.adapter==='rules')&&<details className="growth-instance"><summary>{tx('运行本次约束','Run this input instance')}</summary><a href="/practice-tools/instance-runner-1.mjs" download>{tx('下载本机实例运行器','Download local instance runner')}</a><p>{tx('将运行器放入解压后的项目目录，修订自己的源码或配置，再使用本次固定输入执行。','Place the runner in the extracted project folder, revise your source or configuration and run with these frozen inputs.')}</p><code>node instance-runner-1.mjs {instance||'base'} {project.career==='data'?'--sql':project.career==='backend'?'--http':''}</code><p>{tx('复现公开参考时，加上 --reference。','Add --reference to reproduce the public reference.')}</p></details>}

    {props.requestedTask===false&&<p role="alert">{tx('找不到当前账户的任务，请返回计划。','This account has no matching task. Return to your plan.')}</p>}<details className="growth-source-details"><summary>{tx('来源、文件与使用范围','Sources, files and use')}</summary><p>{project.sourceDescription?.[language]}</p><div className="growth-actions"><a href={base+'/manifest.json'} target="_blank" rel="noreferrer">{tx('文件与摘要','Files and digests')}</a><a href={base+'/sources.json'} target="_blank" rel="noreferrer">{tx('来源与使用范围','Sources and use')}</a></div></details></aside></div>
    <section id="project-materials" data-project-tutor-view="practice" className="growth-materials" aria-labelledby="growth-materials-title"><header><h2 className="growth-section-title" id="growth-materials-title"><ProductIcon name="database" size={24}/>{tx('练习材料','Practice inputs')}</h2><p>{tx('这是本次任务提供的数据和测试情境。用它们制作产物，无需把输入原样重写成答案。','These are the supplied data and test scenarios. Use them to create your deliverables; copying the inputs is not the task.')}</p></header>{inputError?<p role="alert">{tx('材料读取失败','Materials failed to load')} <button onClick={()=>setRetry(retry+1)}>{tx('重试','Retry')}</button></p>:input?<InputMaterialPreview input={input} language={language}/>:<p role="status">{tx('读取中','Loading')}</p>}<div className="growth-actions"><a href={base+'/input/dictionary.md'} target="_blank" rel="noreferrer">{tx('字段与粒度','Fields and grain')}</a><a href={base+(instance?'/input/variants/'+instance+'.json':'/input/fixture.json')} download>{tx('下载本次材料文件','Download this input file')}</a></div><details className="growth-input"><summary>{tx('查看本次完整输入（JSON）','View the complete inputs (JSON)')}</summary><pre>{input?JSON.stringify(input,null,2):tx('读取中','Loading')}</pre></details></section>
    {project.handoffs.length>0&&<section id="project-handoff" className="growth-handoffs" data-project-tutor-view="handoff"><h2 className="growth-section-title"><ProductIcon name="collaboration" size={24}/>{tx('角色交接与修订','Role handoffs and revisions')}</h2><p>{tx('单人轮换的教学模拟；接收文件，核对内容，再向下一角色交付。','A single-person teaching simulation: consume the file, check its content, then hand it to the next role.')}</p><nav className="growth-file-tabs" aria-label={tx('交接步骤','Handoff stages')}>{project.handoffs.map((stage,i)=><button key={stage.role} aria-pressed={i===handoffIndex} onClick={()=>{setHandoffIndex(i);if(task)setSelected(stage.requiredOutput);}}>{i+1} · {stage.roleLabel?.[language]||stage.role}</button>)}</nav><p>{(project.handoffs[handoffIndex].roleLabel?.[language]||project.handoffs[handoffIndex].role)+' → '+(project.handoffs[handoffIndex].receiverLabel?.[language]||project.handoffs[handoffIndex].consumedBy)}</p>{handoff?<InputMaterialPreview input={handoff.payload} language={language}/>:<p role={handoff===false?'alert':'status'}>{handoff===false?tx('材料读取失败','Materials failed to load'):tx('读取中','Loading')}</p>}<p>{handoff?.consumerFeedback?.issue?.[language]}</p><div className="growth-actions"><a href={base+'/input/handoff-'+(handoffIndex+1)+'.json'} download>{tx('下载本步交接件','Download this handoff')}</a></div><details className="growth-input"><summary>{tx('查看本步原始内容','View raw handoff content')}</summary><pre>{handoff?JSON.stringify(handoff.payload,null,2):tx('读取中','Loading')}</pre></details></section>}
    {formProject&&<div data-project-tutor-view="practice" id="project-form-builder" className="practice-written-link">
      <RegistrationWorkbench key={task?.id||'preview'} language={language} initialDesign={currentDesign||earlierForm} submitBusy={busy}
        imported={Boolean(earlierForm)}
        onSubmit={editable&&!hasOtherFiles&&Array.isArray(input?.actions)?design=>saveFiles({
          'index.html':registrationHtml(design,language),
          'result.json':JSON.stringify(runFormScenarios(design,input.actions),null,2)
        }):undefined} submitLabel={tx('写入本次项目产物','Add to project deliverables')} next={deliveryLink}
        deliveryNote={!task?tx('可先制作并下载。安排或恢复任务后，可写入本次产物。','Build and download first. Schedule or resume a task to add the deliverables.')
          :task.completed?tx('可继续试验并下载副本。已归档的产物可在提交区回看。','Experiment and download a copy. Review archived work in the deliverables area.')
          :hasOtherFiles?tx('任务已有自定义产物。可下载新 HTML，再决定是否导入替换。','This task already has custom work. Download the new HTML and choose whether to import it.')
          :tx('站内工作台可生成 HTML 和本次输入的运行结果。再补 notes.md 与本人贡献，即可检查和提交。','The builder generates HTML and results for the current inputs. Add notes.md and your contribution, then check and submit.')}/>
      {!task&&(resume||<a href="#project-start" className="button">{tx('前往安排实践','Go to scheduling')}</a>)}
      <DesignPracticeReturn key={task?.id||'preview'} language={language} savedText={files['notes.md']} busy={busy}
        onSave={editable?record=>saveFile('notes.md',updatePracticeRecord(files['notes.md']||'','external-design',record)):undefined}
        button={tx('保存链接到项目说明','Save link to project notes')} next={deliveryLink}
        note={editable?tx('链接写入 notes.md，随项目提交供本人复核。请在提交区补完项目说明。','The link is added to notes.md for personal review. Complete the project notes in the deliverables area.')
          :tx('安排或恢复可编辑的项目任务后，可在此记录站外作品。','Schedule or resume an editable task to record your external work here.')}/>
    </div>}
    {browserLab&&<FrontendBrowserLab key={task?.id||courseId} projectId={courseId} base={browserLab} language={language}
      acceptsHtml={labAcceptsHtml} html={files['index.html']} onSave={editable&&labAcceptsHtml?value=>saveFile('index.html',value):undefined}/>}
    {task&&<section data-project-tutor-view="practice" className="growth-workspace practice-written-link" id="project-delivery"><header><h2 className="growth-section-title"><ProductIcon name="edit" size={24}/>{tx('制作与核对','Create and check')}</h2><span>{en?({'待开始':'Ready','进行中':'In progress','待复核':'Review pending','受阻':'Blocked','完成':'Completed','延期':'Deferred','跳过':'Skipped','取消':'Cancelled','暂停':'Paused'}[task.status]||task.status):task.status} · {tx('修改后请保存并重新检查','Save changes and recheck')}</span></header><p className="growth-editor-note">{tx('选择一个产物文件，导入本机文件或直接编辑。每个文件分别保存，修改后原检查结果会失效。','Choose a deliverable and import a local file or edit it here. Each file keeps its own content; changes make the previous check stale.')}</p>
      <nav className="growth-file-tabs" aria-label={tx('产物文件','Deliverable files')}>{project.requiredFiles.map(name=><button key={name} aria-label={name} aria-pressed={selected===name} onClick={()=>setSelected(name)}>{name}<small>{files[name]?.trim()?tx('已填写','Filled'):tx('待制作','To create')}</small></button>)}</nav>
      <div className="growth-editor-heading"><h3><ProductIcon name="file" size={20}/>{selectedGuide.title} <code>{selected}</code></h3><p>{selectedGuide.description}</p></div>
      <label className="sr-only" htmlFor="growth-editor">{selected}</label><textarea ref={editor} id="growth-editor" translate="no" spellCheck="false" disabled={!editable} value={files[selected]||''} onChange={e=>saveFile(selected,e.target.value)}/>
      <div className="growth-actions"><label><span id="growth-import-label">{tx('导入产物文件','Import deliverable file')}</span><LocalizedFileInput aria-labelledby="growth-import-label" disabled={!editable} accept=".json,.md,.sql,.mjs,.html" onChange={upload}/></label><button onClick={()=>download(courseId+'-artifact.json',task.draft||JSON.stringify({files},null,2),'application/json')}>{tx('导出当前产物','Export current artifact')}</button><button disabled={busy||!editable} onClick={()=>workspace.flush?.()}>{tx('保存草稿','Save draft')}</button><button className="primary" disabled={busy||!editable||!input} onClick={()=>command('project.evaluate')}>{tx('检查文件与结果','Check files and results')}</button></div>
      {project.adapter==='interface'&&<details><summary>{tx('运行当前界面预览','Run current interface preview')}</summary><iframe title={tx('隔离界面预览','Isolated interface preview')} sandbox="allow-scripts" srcDoc={'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'">'+(files['index.html']||'')}/></details>}
      {result&&<section className="growth-check" aria-live="polite"><h3 className="growth-section-title"><ProductIcon name={stale?'history':result.passed?'testing':'warning'} size={24}/>{stale?tx('产物已修改，请重新检查','Artifact changed; recheck required'):result.passed?tx('文件与结果核对通过','File and result checks passed'):tx('发现需要修正的项','Items need correction')}</h3><p>{stale?tx('下面是修改前的检查记录。请保存当前产物后重新检查，再提交。','These checks describe the previous draft. Save and recheck the current files before submitting.'):tx('本站核对文件格式和固定输入的结果值，不执行上传的源码。本机运行、浏览器交互和开放评价仍需按任务要求复核。','Avemly checks file formats and fixed-input result values, without executing uploaded source. Review local execution, browser behavior and open criteria separately.')}</p><ul className="growth-check-list">{result.checks.map(row=>{const guide=projectCheckGuide(row,language);return <li key={row.id} className={'growth-check-item '+(row.passed?'is-passed':'is-failed')}><ProductIcon name={row.passed?'check':'warning'} size={20}/><div><strong>{guide.title}</strong><p>{guide.description}</p>{!row.passed&&guide.filename&&project.requiredFiles.includes(guide.filename)&&<button type="button" onClick={()=>openFile(guide.filename)}>{tx('查看并修正','Open to fix')} {guide.filename}</button>}</div></li>;})}</ul></section>}
      <label>{tx('本人贡献','My contribution')}<textarea disabled={!editable} translate="no" value={task.contribution} onChange={e=>onArtifact(task.id,{contribution:e.target.value,selfcheck:false})}/></label>
      <p className="growth-completion-note">{tx('完成顺序：填写本人贡献并检查当前产物 → 提交 → 记录本人复核 → 确认归档。提交后若修改产物或贡献，请重新提交与复核。','Finish in order: add your contribution and check the files → submit → record your review → archive. After changing files or contribution, submit and review again.')}</p><div className="growth-actions"><button disabled={busy||!editable||stale||!result?.passed} onClick={()=>command('task.submit')}>{tx('提交本次产物','Submit this artifact')}</button><button disabled={busy||!editable||!task.attempts.length||stale} onClick={()=>command('task.selfcheck')}>{tx('记录本人复核','Record my review')}</button><button className="primary" disabled={busy||!editable||!task.selfcheck||!task.contribution.trim()||stale} onClick={()=>command('task.complete')}>{tx('确认本次范围并归档','Confirm scope and archive')}</button></div>
      {task.completed&&<div><h3>{tx('本次产物已归档','Artifact archived')}</h3>{link('/learning?tab=我的资源',tx('查看我的资源','View my resources'))}<button onClick={()=>onCandidate(task,task.attempts.at(-1))}>{tx('形成待本人确认材料','Create evidence candidates for review')}</button></div>}
    </section>}
    {error&&<p role="alert">{error}</p>}
    <section id="project-review" data-project-tutor-view="outcome" className="growth-next"><h2 className="growth-section-title"><ProductIcon name="route" size={24}/>{tx('核对与下一步','Review and next steps')}</h2><ul>{project.review[language].map(text=><li key={text}>{text}</li>)}</ul><p>{project.failure[language]}</p><div className="growth-actions">{project.next.map(id=>link(projectRoute(id),registeredProject(id).title[language],'button'))}{link('/career-map?career='+project.career+'&branch='+(project.skillLinks?.find(v=>v.career===project.career)?.branch||'')+'&skill='+project.skills[0],tx('补强对应技能','Strengthen the related skill'))}</div><details><summary>{tx('分层提示','Layered hints')}</summary><ol>{project.hints[language].map(text=><li key={text}>{text}</li>)}</ol></details><details onToggle={e=>setReference(e.currentTarget.open)}><summary>{tx('查看公开参考与复现记录','View public reference and reproduction records')}</summary>{reference&&<><p>{tx('用公开参考与复现记录对照你的做法。','Compare your approach with the public reference and reproduction records.')}</p><div className="growth-actions"><a href={base+'/reference/artifact.json'} target="_blank" rel="noreferrer">{tx('参考产物','Reference artifact')}</a><a href={base+'/reference/execution.json'} target="_blank" rel="noreferrer">{tx('本轮真实复现记录','Executed reproduction record')}</a>{project.adapter==='interface'&&<a href={base+'/reference/ui.html'} target="_blank" rel="noreferrer">{tx('参考界面','Reference interface')}</a>}</div></>}</details></section>
  </article></LearningDiscussion>;
}

function savedStudyForm(state) {
  const prefix=FORM_SKILL+':v';
  const records=Object.entries(state.skillStudy||{}).filter(([key])=>key.startsWith(prefix))
    .sort(([a],[b])=>Number(b.slice(prefix.length))-Number(a.slice(prefix.length)));
  for(const [,record] of records){
    const recipe=readSkillWork(record.draft).tasks?.independent?.fields.formRecipe;
    if(!recipe)continue;
    const design=formDesign(recipe);
    if(checkFormDesign(design).passed)return design;
  }
}

function InputMaterialPreview({input,language}) {
  const en=language==='en',groups=inputMaterialGroups(input,language);
  return <div className="growth-material-grid">{groups.map(group=><section className="growth-material-group" key={group.key}><header><h3>{group.title}</h3><span>{group.kind==='records'?(en?`${group.count} records`:`${group.count} 条记录`):group.kind==='fields'?(en?`${group.count} fields`:`${group.count} 个字段`):null}</span></header>{group.kind==='value'?<p>{group.value}</p>:group.rows.length?<div className="growth-material-table"><table><caption className="sr-only">{group.title}</caption><thead><tr>{group.columns.map(column=><th scope="col" key={column}>{column==='value'?(en?'Input value':'输入值'):column}</th>)}</tr></thead><tbody>{group.rows.map((row,index)=><tr key={index}>{row.map((cell,i)=><td key={i}>{cell}</td>)}</tr>)}</tbody></table></div>:<p>{en?'No records in this input.':'本次材料中没有记录。'}</p>}{(group.shown<group.count||group.hiddenColumns>0)&&<p className="growth-material-note">{en?'Preview only. Expand the complete JSON below for every record and field.':'此处展示部分记录或字段；下方完整JSON保留全部材料。'}</p>}</section>)}</div>;
}
