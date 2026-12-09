import {careerContent,careerContentIds} from './career-exploration-model.js';
import {careerReadingSections,careerReadingPosition} from './career-reading-navigation.js';
import {getCareerReadingGuide} from './career-reading-guide.js';
import {careerGrowthCase} from './career-growth-collaboration.js';
import {resolveComparisonSelection} from './career-comparison-recommendations.js';
import {assistantComparisonModes} from './assistant-career-comparison-model.js';
import {ensureAssistantConversation} from './assistant-task-model.js';

const detailSections=new Map(careerReadingSections.map(([key,zh,en])=>[key,[zh,en]]));
const compareSections=new Map([
  ['overview',['职业比较','Career comparison']],['work',['工作方式','Working methods']],
  ['outputs',['交付成果','Deliverables']],['starting',['入门实践','Starting practice']],
]);
const sectionsFor=kind=>kind==='detail'?detailSections:compareSections;
const partFor=(kind,section)=>kind+'-'+section;
const pageRef=(id,kind,section)=>({kind:'career',id,part:partFor(kind,section)});

export function cheePageContext(url,state,language='zh'){
  const route=new URL(url,'https://chee.invalid');
  if(route.pathname!=='/careers')return null;
  const params=route.searchParams,tab=params.get('tab'),career=params.get('career');
  let kind,ids,section;
  if(tab==='比较'){
    kind='compare';
    ids=resolveComparisonSelection({set:params.get('set'),selected:state.compare,goal:state.goal,currentCareer:career}).ids;
    const focus=params.get('case');
    section=ids.length===2&&assistantComparisonModes.includes(focus)?focus:'overview';
  }else if((!tab||tab==='职业方向')&&careerContentIds.includes(career)){
    kind='detail';ids=[career];section=careerReadingPosition(url).active;
  }else return null;
  const heading=sectionsFor(kind).get(section)[language==='en'?1:0];
  const names=ids.map(id=>careerContent(id,language).name);
  return {kind,ids,section,key:[kind,section,...ids].join('/'),label:[names.join(' / '),heading].filter(Boolean).join(' · ')};
}

export function cheeReferenceContext(ref){
  if(ref?.kind!=='career'||!careerContentIds.includes(ref.id))return null;
  const [kind,section,...rest]=(ref.part||'').split('-');
  if(rest.length||!['detail','compare'].includes(kind)||!sectionsFor(kind).has(section))return null;
  return {kind,section};
}

/** Activate a page-specific thread without changing the source scope of an older conversation. */
export function activateCheePageDiscussion(state,context,{carryDraft=false}={}){
  if(!context?.ids.length)return state;
  const {kind,section,ids}=context;
  const refs=ids.map(id=>pageRef(id,kind,section));
  const matches=c=>{
    if(c.archived||c.discussion?.intent!=='direction'||c.discussion.task||c.discussion.career!==ids[0])return false;
    const original=c.discussion.refs.filter(cheeReferenceContext);
    return original.length===refs.length&&original.every((ref,i)=>ref.id===refs[i].id&&ref.part===refs[i].part);
  };
  const active=state.conversations.find(c=>c.id===state.conversationId);
  if(active&&matches(active))return state;
  let target=state.conversations.find(matches);
  if(!target){
    target={id:'conv-'+crypto.randomUUID(),title:context.label,mode:'职业咨询',messages:[],
      discussion:{intent:'direction',career:ids[0],refs}};
    state={...state,conversations:[...state.conversations,target]};
  }
  const opened=ensureAssistantConversation(state,null,target.id).state;
  const draft=active?.discussion?.question??state.aiDraft;
  if(!carryDraft||!draft||opened.aiDraft)return opened;
  return setCheeDraft(opened,draft);
}

export function setCheeDraft(state,value){
  const conversation=state.conversations.find(c=>c.id===state.conversationId);
  if(!conversation?.discussion?.refs?.some(cheeReferenceContext))return {...state,aiDraft:value};
  return {...state,aiDraft:value,conversations:state.conversations.map(c=>c===conversation?
    {...c,draft:value,discussion:{...c.discussion,question:value}}:c)};
}

/** Resolve only versioned, public reading material for a source ref. */
export function cheePublicSource(ref,language='zh'){
  const context=cheeReferenceContext(ref);
  if(!context)return null;
  const {kind,section}=context,role=careerContent(ref.id,language);
  const guide=getCareerReadingGuide(ref.id,language);
  const heading=sectionsFor(kind).get(section)[language==='en'?1:0];
  const label=role.name+' · '+heading;
  let summary,details,version=role.version;
  if(kind==='compare'&&section==='overview'){
    summary=role.occupation.problem;details={work:role.compare,scope:guide.boundary,workflow:role.occupation.flow,
      collaboration:role.collaboration,preparation:role.preparation,firstPractice:role.practice.deliverable};
  }else if(section==='overview'){
    summary=guide.boundary;details={activities:guide.workMoments,specializations:role.occupation.tracks};
  }else if(section==='work'){
    summary=role.case.question;details={teachingCase:role.case,workflow:role.workflow,collaboration:role.collaboration};
  }else if(section==='preparation'){
    summary=role.occupation.preparation;details=role.preparation;
  }else if(section==='growth'){
    const growth=careerGrowthCase(ref.id,language);
    summary=growth.caseContext;details={stages:growth.stages,handoff:growth.handoff};version=growth.version;
  }else if(section==='outputs'){
    summary=role.occupation.outputs;details={sample:role.deliverables[0],otherOutputs:role.deliverables.slice(1).map(({title,use})=>({title,use}))};
  }else if(section==='sources'){
    const references=role.sourceRecords;
    summary=references.map(r=>r.title).join(' / ');
    details=references.map(({title,publisher,url,coverage})=>({title,publisher,url,coverage}));
  }else{
    const {title,input,steps,deliverable,checks,materials}=role.practice;
    summary=role.practice.brief;details={title,input,steps,deliverable,checks,materials:materials?.map(r=>r.title)};
  }
  return {label,content:{career:role.name,section:heading,version,summary,details}};
}

export function cheeDemoAnswer(discussion,language='zh'){
  const sources=(discussion?.refs||[]).map(ref=>cheePublicSource(ref,language)).filter(Boolean);
  if(!sources.length)return null;
  return (language==='en'?'Demo answer':'模拟回答')+'\n'+sources.map(({label,content})=>label+'\n'+content.summary).join('\n\n');
}
