import {projectPosition,projectCatalogMembers} from '../../src/project-tutor-context.js';
import {learningLibraryRoute} from '../../shared/learning-library.mjs';
import {isWithdrawnPractice} from '../../shared/practice-delivery.js';
import {businessError} from '../business-error.mjs';
import {projectInputExcerpts} from './project-input-excerpts.mjs';

const unavailable=()=>{throw businessError('AI_CONTEXT_CHANGED',409);};
const label=(value,language)=>typeof value==='string'?value:value?.[language];

function publicCourse(library,id,version){
  if(!library||isWithdrawnPractice(id,version))unavailable();
  let course;
  try{course=library.course(id,version);}catch{unavailable();}
  if(course?.id!==id||course.content_version!==version||course.withdrawn||
    !(course.status==='published'||course.status==='local_trial'&&course.deliveryReady))unavailable();
  return course;
}

const viewNames={overview:['项目概览','Project overview'],practice:['实践任务','Practice task'],outcome:['交付成果','Deliverable']};

function projectSource(ref,career,library,sampleBudget){
  const position=projectPosition(ref);
  if(!position)unavailable();
  const {version,view}=position,course=publicCourse(library,ref.id,version);
  if(course.career_id!==career)unavailable();
  const project=course.project||course.growth;
  const title=project?.title||course.title;
  const section=viewNames[view];
  const query=new URLSearchParams({version:String(version),view});
  let heading=section&&{zh:section[0],en:section[1]},content;
  if(view==='reading'){
    if(course.growth)unavailable();
    const chapter=position.position,index=chapter-1;
    const record=course.chapters?.[index];
    if(!record||record.status!=='published')unavailable();
    const reading=project?.reading?.[index]||record;
    heading=reading.title;
    content={chapter,reading:reading.body};
    query.set('chapter',String(chapter));
  }else if(!course.growth&&view==='practice'&&position.position===undefined){
    if(!course.practice)unavailable();
    const materials=(course.assets||[]).filter(asset=>['input','dictionary','task'].includes(asset.role));
    content={assignment:course.practice,materials:materials.map(asset=>asset.relative_path)};
    query.set('material','assignment');
  }else if(!project&&view==='overview'){
    // The historical reader offers chapter navigation even before the project
    // workspaces existed. A catalogue overview can cite those same titles.
    const chapters=course.chapters?.filter(chapter=>chapter.status==='published');
    if(!chapters?.length)unavailable();
    content={chapters:chapters.map(chapter=>chapter.title)};
  }else if(!project)unavailable();
  else if(!course.growth&&view==='practice'){
    const step=project.steps.find(row=>row.id===position.position);
    if(!step)unavailable();
    heading=step.title;
    content={step:step.id,assignment:step.assignment,publicHint:step.hint,checks:step.check};
    query.set('step',step.id);
  }else if(course.growth&&view==='practice'){
    content={assignment:project.brief,materials:project.sourceDescription,requiredFiles:project.requiredFiles,checks:project.checks};
    if(position.position!==undefined){
      const match=/^handoff-([1-9]\d*)$/.exec(position.position);
      const stage=match&&project.handoffs?.[Number(match[1])-1];
      if(!stage)unavailable();
      heading=stage.roleLabel||stage.role;
      content={handoffStep:Number(match[1]),role:heading,receiver:stage.receiverLabel||stage.consumedBy,
        assignment:stage.produces,requiredFile:stage.requiredOutput};
      query.set('step',position.position);
    }
  }else if(view==='outcome'){
    content=course.growth?{outputs:project.outputs,requiredFiles:project.requiredFiles,checks:project.checks,reviewGuide:project.review}:
      {outputs:project.outcome,handoff:project.handoff};
  }else{
    content={assignment:project.brief,outputs:project.outputs||project.outcome,requiredFiles:project.requiredFiles};
  }
  if(view==='practice')Object.assign(content,projectInputExcerpts(course,library,position.position,sampleBudget));
  const anchors={practice:'#project-materials',outcome:'#project-review'};
  const anchor=course.growth?(position.position?'#project-handoff':anchors[view]||''):'';
  return {label:[label(title,'zh'),label(heading,'zh')].join(' · '),labelEn:[label(title,'en'),label(heading,'en')].join(' · '),
    content:{id:ref.id,version,packHash:course.packHash,title,section:heading,...content},
    to:'/learning/projects/'+encodeURIComponent(ref.id)+'?'+query+anchor};
}

function listSource(ref,library){
  const members=projectCatalogMembers(ref);
  if(!members)unavailable();
  const items=members.map(({id,version})=>{
    const course=publicCourse(library,id,version),project=course.project||course.growth;
    return {id,version,career:course.career_id,title:project?.title||course.title,
      outputs:project?.outputs||project?.outcome,estimatedHours:project?.estimatedHours};
  });
  return {label:'项目目录',labelEn:'Project catalog',content:{items},to:'/learning'};
}

function resourceSource(ref,item){
  if(!item||ref.part!=='v'+item.version)unavailable();
  const {id,version,title,summary,minutes,deliverable,prerequisites}=item;
  return {label:label(title,'zh'),labelEn:label(title,'en'),content:{id,version,title,summary,minutes,deliverable,prerequisites},
    to:learningLibraryRoute({resource:id})};
}

export function projectTutorSources(discussion,courseLibrary,learningLibrary){
  const selected=[];
  const practiceCount=discussion.refs.filter(ref=>ref.kind==='project'&&projectPosition(ref)?.view==='practice').length;
  const sampleBudget=Math.floor(4600/Math.max(1,practiceCount));
  const resourceIds=discussion.refs.filter(ref=>ref.kind==='resource').map(ref=>ref.id);
  const resources=resourceIds.length?learningLibrary?.getResources(resourceIds):null;
  for(const ref of discussion.refs){
    let source;
    if(ref.kind==='project')source=projectSource(ref,discussion.career,courseLibrary,sampleBudget);
    else if(ref.kind==='project-list')source=listSource(ref,courseLibrary);
    else if(ref.kind==='resource')source=resourceSource(ref,resources?.get(ref.id));
    else continue;
    if(discussion.intent!=='learning'||discussion.returnStep==='check')unavailable();
    selected.push({...source,ref:{kind:ref.kind,id:ref.id,part:ref.part},personal:false});
  }
  return selected;
}
