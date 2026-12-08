import {isWithdrawnPractice} from '../shared/practice-delivery.js';
import {growthProject} from '../src/practice-registry.js';
import {checkGrowthArtifact,artifactDigest} from './practice-growth/checker.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {businessError} from './business-error.mjs';
import {makeTask,checkStart,addClaim} from '../src/model.js';
import {submitTaskAttempt} from '../src/task-attempt-model.js';
import {dependencyBlock} from '../src/completion-model.js';
import {stoppedTask,applyTaskEdit,validateTaskEdit} from '../src/task-edit-model.js';
import {freezeReport,createSkillCandidates} from '../src/alignment-model.js';
import {atlasPracticeKey} from '../src/atlas-history.js';
import {planningReportPreview} from './planning-report.mjs';
import {gradeSkillCheck,getSkillTree} from './skill-trees/index.mjs';
import {recordSkillAssessment,recordSkillBankAssessment,skillStudyKey,skillRecord} from '../src/skill-tree-model.js';
import {skillPreparation,readLearningWork} from '../src/skill-learning-model.js';
import {currentPracticeEvidence} from '../src/skill-practice-workbook.js';
import {practiceKind} from '../src/skill-practice-tasks.js';
import {changeAccountPlanRecords,mergeLegacyAccountPlan,normalizeAccountPlanRecords} from '../src/account-plan-records.js';
import {reviewSignature} from '../src/plan-stage-model.js';
import {applyPlanWeekBudget} from '../src/plan-budget.js';
import {bankFor} from '../shared/skill-bank.js';
import {createSkillBankStore} from './skill-bank/store.mjs';
import {normalizeCareerLinks} from '../src/career-material-links.js';
import {saveReviewedMaterials} from '../src/material-review-model.js';
import {
  createProjectDeliverable,guidedTask,newProjectPractice,normalizeProjectPractice,
  PRACTICE_ROLES,PRACTICE_SCOPES,sameProjectPractice
} from '../src/practice-project-model.js';

const COMMANDS=new Set(['assessment.create','skill.check','skill.bank.start','skill.bank.save','skill.bank.submit','report.compile','report.compose','task.create','task.edit','task.start','task.submit','task.selfcheck','task.complete','evidence.candidates','experience.record','claim.confirm','claim.withdraw','claim.link','project.evaluate']);
const origin='server-command-v1';
COMMANDS.add('plan.learning.confirm');
COMMANDS.add('plan.records');
COMMANDS.add('plan.budget');
COMMANDS.add('materials.save');
const sorted=value=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,sorted(value[key])])):value;
const hash=value=>createHash('sha256').update(JSON.stringify(sorted(value))).digest('hex');
const requireValue=(condition,code='INVALID_REQUEST',status=400)=>{if(!condition)throw businessError(code,status);};
const text=(value,max=120000)=>{requireValue(typeof value==='string'&&value.trim().length>0&&value.length<=max);return value.trim();};
const fields=(value,allowed)=>{requireValue(value&&typeof value==='object'&&!Array.isArray(value));requireValue(Object.keys(value).every(key=>allowed.includes(key)));};
const stamp=(id,now)=>({origin,receiptId:id,createdAt:new Date(now).toISOString()});
const withTask=(state,task)=>({...state,tasks:state.tasks.map(row=>row.id===task.id?task:row)});

/** Commands only receive saved account state. No model or client can supply a result. */
export function createBusinessCommands({db,business,knowledge,learningPlanner,now=Date.now}){
  const bank=createSkillBankStore(db,{now});
  db.exec(`CREATE TABLE IF NOT EXISTS business_command_receipts(
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mutation_id TEXT NOT NULL,request_hash TEXT NOT NULL,type TEXT NOT NULL,
    result_json TEXT NOT NULL CHECK(json_valid(result_json)),created_at INTEGER NOT NULL,
    PRIMARY KEY(user_id,mutation_id));
    CREATE INDEX IF NOT EXISTS business_receipt_owner_time ON business_command_receipts(user_id,created_at);`);
  function get(userId,id){
    const row=db.prepare('SELECT result_json FROM business_command_receipts WHERE user_id=? AND mutation_id=?').get(userId,id);
    if(!row)throw businessError('NOT_FOUND',404);
    return JSON.parse(row.result_json);
  }
  function execute(userId,input){
    fields(input,['type','baseVersion','mutationId','payload']);
    const {type,baseVersion,mutationId,payload={}}=input;
    requireValue(COMMANDS.has(type)&&Number.isInteger(baseVersion)&&baseVersion>=0&&typeof mutationId==='string'&&/^[-a-zA-Z0-9]{16,100}$/.test(mutationId));
    const requestHash=hash(input);
    db.exec('BEGIN IMMEDIATE');
    try{
      const duplicate=db.prepare('SELECT * FROM business_command_receipts WHERE user_id=? AND mutation_id=?').get(userId,mutationId);
      if(duplicate){
        requireValue(duplicate.request_hash===requestHash,'IDEMPOTENCY_MISMATCH',409);
        db.exec('COMMIT');return {...JSON.parse(duplicate.result_json),duplicate:true};
      }
      const saved=business.read(userId),s=saved.state;
      requireValue(saved.revision===baseVersion||type==='plan.learning.confirm'&&baseVersion<saved.revision,'VERSION_CONFLICT',409);
      let next=s,refs={};
      const authority=stamp(mutationId,now());
      if(type==='materials.save'){
        fields(payload,['mode','action','source','contact','education','awards','claims','claim','confirmation']);
        requireValue(payload.confirmation===(payload.action==='confirm'?'CONFIRM_SELF_REPORT':'SAVE_MATERIALS'),'CONFIRMATION_REQUIRED');
        try {
          const result=saveReviewedMaterials(s,payload);
          next=result.state;
          refs=result.refs;
        } catch {
          throw businessError('MATERIAL_REVIEW_INVALID',400);
        }
      }else if(type==='assessment.create'){
        fields(payload,[]);requireValue(!!knowledge,'CATALOG_UNAVAILABLE',503);
        const analysis={...knowledge.assess(s),authority,inputDigest:hash({career:s.assessmentCareer||s.goal||'data',claims:s.claims.filter(c=>c.status==='已确认'),reviews:s.reviews,profileVersion:s.profileVersion})};
        next={...s,analysis,analysisStale:false,analysisHistory:[...(s.analysisHistory||[]),...(s.analysis?[s.analysis]:[])].filter((row,index,all)=>all.findIndex(x=>x.id===row.id)===index)};
        refs={analysisId:analysis.id};
      }else if(type==='skill.check'){
        fields(payload,['career','skill','version','answers']);
        const {career,skill,version,answers}=payload;
        text(career,30);text(skill,50);
        requireValue(!bankFor(career,skill),'SKILL_BANK_REQUIRED',409);
        const grade=gradeSkillCheck(career,skill,version,answers);
        const key=skillStudyKey(career,{id:skill,version});
        const publishedLeaf=getSkillTree(career).branches.flatMap(b=>b.leaves).find(l=>l.id===skill);
        const compatible=skillRecord(s.skillStudy,career,publishedLeaf);
        requireValue(compatible?.assessment?.passedAt||skillPreparation(compatible).ready,'SKILL_PREPARATION_REQUIRED',409);
        const skillStudy=recordSkillAssessment(s.skillStudy,key,grade,authority.createdAt);
        next={...s,skillStudy};
        refs={career,skill,version,grade,assessment:skillStudy[key].assessment};
      }else if(type.startsWith('skill.bank.')){
        const starting=type==='skill.bank.start';
        fields(payload,starting?['career','skill','mode','requestId']:['attemptId','answers','answerRevision']);
        const existing=starting?null:bank.read(userId,text(payload.attemptId,100));
        if(!starting)requireValue(Number.isInteger(payload.answerRevision)&&payload.answerRevision>=0,'SKILL_BANK_INVALID');
        const career=starting?text(payload.career,30):existing.career,skill=starting?text(payload.skill,50):existing.skill;
        const leaf=getSkillTree(career)?.branches.flatMap(b=>b.leaves).find(l=>l.id===skill);
        requireValue(!!leaf&&!!bankFor(career,skill),'SKILL_BANK_NOT_FOUND',404);
        const key=skillStudyKey(career,leaf),compatible=skillRecord(s.skillStudy,career,leaf),raw=s.skillStudy?.[key];
        if(starting){
          const work=readLearningWork(compatible?.draft,leaf.version,practiceKind(career+':'+skill));
          requireValue(compatible?.assessment?.passedAt||skillPreparation(compatible,work,currentPracticeEvidence(career+':'+skill,work.tasks?.independent)).ready,'SKILL_PREPARATION_REQUIRED',409);
          bank.start(userId,payload);
        }else if(type==='skill.bank.save')bank.save(userId,payload);
        else{
          const {attempt,duplicate}=bank.submit(userId,payload);
          const awarded=!duplicate&&attempt.mode==='verify'&&attempt.result.passed&&!compatible?.assessment?.passedAt;
          if(!duplicate&&attempt.mode==='verify')next={...s,skillStudy:recordSkillBankAssessment(s.skillStudy,key,attempt)};
          refs.growthAwarded=awarded;
        }
        refs.bank={...bank.status(userId,career,skill,!!raw?.assessment?.passedAt||!!compatible?.historicalPass?.passedAt),growthAwarded:!!refs.growthAwarded};
      }else if(type==='report.compose'){
        fields(payload,['title','kind','help','sections','previewVersion','previewDigest','confirmation','format','planRecords']);
        requireValue(payload.confirmation==='COMPOSE_REPORT','CONFIRMATION_REQUIRED');
        requireValue(payload.format===undefined||payload.format==='career-report-v1');
        if(payload.format!=='career-report-v1')requireValue(!!knowledge,'CATALOG_UNAVAILABLE',503);
        requireValue(['report','consult'].includes(payload.kind)&&Array.isArray(payload.sections)&&payload.sections.length>0&&payload.sections.length<=20);
        requireValue(payload.help===undefined||typeof payload.help==='string'&&payload.help.length<=4000);
        requireValue(payload.previewVersion===baseVersion,'VERSION_CONFLICT',409);
        const preview=planningReportPreview(s,knowledge,{...payload,...(payload.format==='career-report-v1'?{uploads:business.resourceProjects.list(userId)}:{})});
        requireValue(payload.kind==='consult'||payload.previewDigest===preview.digest,'VERSION_CONFLICT',409);
        const lines=preview.body.split('\n'),titles=lines.map(line=>line.split('：')[0]);
        requireValue(payload.sections.every(section=>typeof section==='string'&&titles.includes(section)));
        const report={...freezeReport(s,text(payload.title,200),lines.filter((_,index)=>payload.sections.includes(titles[index])).join('\n')),kind:payload.kind,help:payload.help||'',authority,catalogVersion:preview.catalogVersion,compilationNotice:preview.notice,...(preview.format?{format:preview.format,compositeSources:preview.compositeSources}:{})};
        next={...s,reports:[...s.reports,report]};refs={reportId:report.id};
      }else if(type==='report.compile'){
        fields(payload,['language','title','confirmation']);requireValue(payload.confirmation==='COMPILE_REPORT','CONFIRMATION_REQUIRED');
        requireValue(!!knowledge,'CATALOG_UNAVAILABLE',503);
        requireValue(payload.language===undefined||['zh','en'].includes(payload.language));
        const compiled=knowledge.report(s,payload.language||'zh');
        const report={...freezeReport(s,text(payload.title||'职业准备记录',200),compiled.text),authority,catalogVersion:compiled.catalogVersion,compilationNotice:compiled.notice};
        next={...s,reports:[...s.reports,report]};refs={reportId:report.id};
      }else if(type==='plan.learning.confirm'){
        fields(payload,['proposal','approvals','confirmation']);
        requireValue(!!learningPlanner,'SERVICE_UNAVAILABLE',503);
        ({next,refs}=learningPlanner.apply(userId,s,payload,authority));
      }else if(type==='task.create'){
        fields(payload,['draft','confirmation']);requireValue(payload.confirmation==='CREATE_TASK','CONFIRMATION_REQUIRED');
        const d=payload.draft;
        fields(d,['title','template','career','purpose','hours','due','association','kind','source','product','courseVersion','atlas','learningStage','priority','placementReason','jobId','another','practiceRole','practiceScope','practiceInstance']);
        text(d.title,200);text(d.purpose,4000);requireValue(typeof d.hours==='number'&&Number.isFinite(d.hours)&&d.hours>0&&d.hours<=168,'INVALID_TASK_HOURS');
        requireValue(!checkStart(s,d),'TASK_PRECHECK_FAILED',409);
        const template=d.template||'external',course=business.courseLibrary.map().get(template);
        requireValue(template==='external'||course?.status==='published'||course?.canStart,'COURSE_NOT_READY',409);
        requireValue(!isWithdrawnPractice(template,d.courseVersion??course?.content_version),'COURSE_RETIRED',409);
        if(d.courseVersion!==undefined)requireValue(Number.isInteger(d.courseVersion)&&course?.versions.some(row=>row.version===d.courseVersion),'COURSE_VERSION_UNAVAILABLE',409);
        requireValue(d.another===true||!s.tasks.some(t=>t.template===template&&t.purpose===d.purpose&&!['取消','跳过'].includes(t.status)),'DUPLICATE_TASK',409);
        if(d.jobId)requireValue(s.jobs.some(job=>job.id===d.jobId),'NOT_FOUND',404);
        if(d.practiceInstance!==undefined)requireValue(growthProject(template)&&business.courseLibrary.course(template,d.courseVersion||course.content_version).growth.instances?.some(v=>v.id===d.practiceInstance),'INVALID_PROJECT_INSTANCE',409);
        const task={...makeTask(s,{...d,template,...(course?{courseVersion:d.courseVersion||course.content_version}:{})}),id:randomUUID(),owner:userId,authority,...(d.practiceInstance?{practiceInstance:d.practiceInstance}:{})};
        if(growthProject(template))task.career=business.courseLibrary.course(template,task.courseVersion).growth.career;
        if(guidedTask(task)){
          const project=business.courseLibrary.course(template,task.courseVersion).project;
          requireValue(!!project,'COURSE_NOT_READY',409);
          const role=d.practiceRole??'member',scope=d.practiceScope??'core';
          requireValue(PRACTICE_ROLES.includes(role)&&PRACTICE_SCOPES.includes(scope),'INVALID_PROJECT_PRACTICE');
          task.career=project.career;
          task.projectPractice=newProjectPractice(role,scope);
        }
        next={...s,tasks:[...s.tasks,task],taskDraft:null,planVersion:s.planVersion+1,jobs:s.jobs.map(job=>job.id===d.jobId?{...job,taskId:task.id,status:'准备'}:job),...(task.atlas?{atlasDrafts:Object.fromEntries(Object.entries(s.atlasDrafts||{}).filter(([key])=>key!==atlasPracticeKey(task.atlas)))}:{})};
        refs={taskId:task.id};
      }else if(type==='project.evaluate'){
        fields(payload,['taskId','taskVersion']);
        const task=s.tasks.find(row=>row.id===payload.taskId);requireValue(!!task,'NOT_FOUND',404);
        requireValue(task.version===payload.taskVersion,'VERSION_CONFLICT',409);
        requireValue(growthProject(task.template)&&!stoppedTask(task)&&!task.completed,'INVALID_TASK_STATE',409);
        const course=business.courseLibrary.course(task.template,task.courseVersion);
        requireValue(course.status!=='retired','COURSE_RETIRED',409);
        requireValue(!!course.growth,'COURSE_NOT_READY',409);
        const source=db.prepare("SELECT body FROM course_assets WHERE course_id=? AND version=? AND relative_path='input/fixture.json'").get(task.template,task.courseVersion);
        requireValue(!!source,'COURSE_NOT_READY',409);
        let input=JSON.parse(Buffer.from(source.body).toString('utf8'));
        const frozenReference=db.prepare("SELECT body FROM course_assets WHERE course_id=? AND version=? AND relative_path='reference/result.json'").get(task.template,task.courseVersion);
        requireValue(!!frozenReference,'COURSE_NOT_READY',409);
        let expected=JSON.parse(Buffer.from(frozenReference.body).toString('utf8'));
        if(task.practiceInstance){
          const instance=course.growth.instances?.find(v=>v.id===task.practiceInstance);
          requireValue(!!instance,'INVALID_PROJECT_INSTANCE',409);
          const asset=db.prepare('SELECT body FROM course_assets WHERE course_id=? AND version=? AND relative_path=?').get(task.template,task.courseVersion,instance.asset);
          requireValue(!!asset,'COURSE_NOT_READY',409);const frozenInstance=JSON.parse(Buffer.from(asset.body).toString('utf8'));input=frozenInstance.input;expected=frozenInstance.expected;
        }
        const result={...checkGrowthArtifact(course.growth,input,task.draft,{now,expected}),packHash:course.packHash,expectedDigest:artifactDigest(JSON.stringify(expected)),instance:task.practiceInstance||null};
        next=withTask(s,{...task,projectCheck:{...result,authority},version:task.version+1,selfcheck:false});
        refs={taskId:task.id,result};
      }else if(type==='plan.budget'){
        fields(payload,['weekStart','hours','planVersion']);
        next=applyPlanWeekBudget(s,payload);
        refs={weekStart:payload.weekStart,hours:payload.hours,planVersion:next.planVersion};
      }else if(type==='plan.records'){
        fields(payload,['baseRecordsRevision','confirmation','changes','legacy']);
        const current=normalizeAccountPlanRecords(s.planRecords);
        requireValue(current.revision===payload.baseRecordsRevision,'VERSION_CONFLICT',409);
        if(payload.confirmation==='IMPORT_PLAN_RECORDS'){
          requireValue(payload.changes===undefined);
          let result;
          try{result=mergeLegacyAccountPlan(current,payload.legacy,s.tasks);}catch{throw businessError('INVALID_REQUEST');}
          next={...s,planRecords:result.records};
          if(result.taskTimes.size)next={...next,planVersion:s.planVersion+1,tasks:s.tasks.map(task=>result.taskTimes.has(task.id)?
            {...task,scheduleTime:result.taskTimes.get(task.id),version:task.version+1}:task)};
          refs={imported:result.counts};
        }else{
          requireValue(payload.confirmation==='SAVE_PLAN_RECORDS','CONFIRMATION_REQUIRED');
          requireValue(payload.legacy===undefined);
          fields(payload.changes,['goals','taskMeta']);
          let planRecords;
          try{planRecords=changeAccountPlanRecords(current,payload.changes);}catch{throw businessError('INVALID_REQUEST');}
          const nextTaskIds=new Set(s.tasks.map(task=>task.id));
          requireValue(Object.keys(planRecords.taskMeta).every(id=>nextTaskIds.has(id)));
          next={...s,planRecords};
          refs={recordsRevision:planRecords.revision};
        }
      }else if(type==='task.edit'){
        fields(payload,['taskId','taskVersion','planVersion','draft','confirmation','planMetadata']);
        requireValue(payload.confirmation==='EDIT_TASK','CONFIRMATION_REQUIRED');
        const task=s.tasks.find(row=>row.id===payload.taskId);requireValue(!!task,'NOT_FOUND',404);
        requireValue(task.version===payload.taskVersion&&s.planVersion===payload.planVersion,'VERSION_CONFLICT',409);
        fields(payload.draft,['title','purpose','hours','due','deliveryNote','status','scheduleTime']);
        requireValue(!validateTaskEdit(s,task,payload.draft),'TASK_PRECHECK_FAILED',409);
        next=applyTaskEdit(s,task.id,payload.draft,payload);
        if(!task.completed&&payload.draft.status==='完成')next=withTask(next,{...next.tasks.find(row=>row.id===task.id),completionReceipt:authority});
        if(payload.planMetadata!==undefined){
          fields(payload.planMetadata,['goalId','reviewAdjusted']);
          const {goalId,reviewAdjusted}=payload.planMetadata;
          const current=normalizeAccountPlanRecords(s.planRecords),edited=next.tasks.find(row=>row.id===task.id);
          requireValue(goalId===''||current.goals.some(goal=>goal.id===goalId));
          requireValue(reviewAdjusted===undefined||reviewAdjusted===true);
          const metadata={...current.taskMeta[task.id],goalId,
            ...(reviewAdjusted?{review:{signature:reviewSignature(edited),decision:'调整',date:authority.createdAt}}:{})};
          next={...next,planRecords:changeAccountPlanRecords(current,{goals:current.goals,taskMeta:{...current.taskMeta,[task.id]:metadata}})};
        }
        refs={taskId:task.id};
      }else if(type.startsWith('task.')){
        fields(payload,['taskId','taskVersion','attemptId','confirmation','language']);
        const task=s.tasks.find(row=>row.id===payload.taskId);requireValue(!!task,'NOT_FOUND',404);
        requireValue(task.version===payload.taskVersion,'VERSION_CONFLICT',409);
        requireValue(!isWithdrawnPractice(task.template,task.courseVersion)&&business.courseLibrary.map().get(task.template)?.status!=='retired','COURSE_RETIRED',409);
        requireValue(!stoppedTask(task),'TASK_PAUSED',409);
        requireValue(task.mode!=='recorded','INVALID_TASK_STATE',409);
        if(type!=='task.selfcheck')requireValue(!dependencyBlock(s,task),'INVALID_DEPENDENCY',409);
        if(type==='task.start'){
          next=task.completed?s:withTask(s,{...task,status:'进行中',version:task.version+1});
        }else if(type==='task.submit'){
          requireValue(!task.completed&&task.status!=='完成','INVALID_TASK_STATE',409);
          requireValue(payload.confirmation==='SUBMIT_ATTEMPT','CONFIRMATION_REQUIRED');
          if(growthProject(task.template))requireValue(task.projectCheck?.passed&&task.projectCheck.artifactDigest===artifactDigest(task.draft),'PROJECT_STEPS_CHANGED',409);
          const project=guidedTask(task)?business.courseLibrary.course(task.template,task.courseVersion).project:null;
          const submission=project?createProjectDeliverable(project,task.projectPractice||newProjectPractice(),payload.language):null;
          const ready=submission?withTask(s,{...task,draft:submission.document,contribution:submission.contribution}):s;
          text(ready.tasks.find(row=>row.id===task.id).draft);
          next=submitTaskAttempt(ready,task.id);
          const submitted=next.tasks.find(row=>row.id===task.id),attempt=submitted.attempts.at(-1);
          attempt.id=randomUUID();attempt.date=authority.createdAt;attempt.authority=authority;
          if(submission)attempt.practiceSnapshot=submission.snapshot;
          refs.attemptId=attempt.id;
        }else if(type==='task.selfcheck'){
          requireValue(payload.confirmation==='SELF_CHECK_ONLY','CONFIRMATION_REQUIRED');
          const attempt=task.attempts.find(row=>row.id===payload.attemptId);requireValue(!!attempt,'NOT_FOUND',404);
          requireValue(!task.completed,'INVALID_TASK_STATE',409);
          const isLatest=task.attempts.at(-1)?.id===attempt.id;
          if(growthProject(task.template))requireValue(isLatest&&attempt.text===task.draft&&attempt.contribution===task.contribution&&task.projectCheck?.artifactDigest===artifactDigest(task.draft),'PROJECT_STEPS_CHANGED',409);
          if(guidedTask(task))requireValue(isLatest&&sameProjectPractice(attempt.practiceSnapshot,task.projectPractice),'PROJECT_STEPS_CHANGED',409);
          next=withTask(s,{...task,version:task.version+1,check:isLatest?'自检记录':task.check,
            ...((guidedTask(task)||growthProject(task.template))?{selfcheck:true}:{}),
            attempts:task.attempts.map(row=>row.id===attempt.id?{...row,result:'自检记录',feedback:'本人自检记录：仅记录用户声明的核对动作，不构成独立核验。',selfcheckReceipt:authority}:row)});
          refs.attemptId=attempt.id;
        }else{
          requireValue(payload.confirmation==='COMPLETE_LIMITED_SCOPE','CONFIRMATION_REQUIRED');
          const last=task.attempts.at(-1);
          if(growthProject(task.template))requireValue(last?.text===task.draft&&last?.contribution===task.contribution&&task.projectCheck?.passed&&task.projectCheck.artifactDigest===artifactDigest(task.draft),'PROJECT_STEPS_CHANGED',409);
          requireValue(!!last&&last.result==='自检记录'&&task.selfcheck===true&&!!task.contribution?.trim(),'COURSE_COMPLETION_INCOMPLETE',409);
          if(guidedTask(task))requireValue(
            sameProjectPractice(last.practiceSnapshot,task.projectPractice)&&last.contribution===task.contribution,
            'PROJECT_STEPS_CHANGED',409
          );
          next=withTask(s,{...task,status:'完成',completed:true,version:task.version+1,completionReceipt:authority});
        }
        refs.taskId=task.id;
      }else if(type==='evidence.candidates'){
        fields(payload,['taskId','taskVersion','attemptId','entries','contribution','confirmation']);
        requireValue(payload.confirmation==='GENERATE_CANDIDATES','CONFIRMATION_REQUIRED');
        const task=s.tasks.find(row=>row.id===payload.taskId);requireValue(!!task,'NOT_FOUND',404);
        requireValue(task.version===payload.taskVersion,'VERSION_CONFLICT',409);
        const attempt=task.attempts.find(row=>row.id===payload.attemptId);requireValue(!!attempt,'NOT_FOUND',404);
        requireValue(task.completed===true&&attempt.result==='自检记录','COURSE_COMPLETION_INCOMPLETE',409);
        requireValue(Array.isArray(payload.entries)&&payload.entries.length>0&&payload.entries.length<=20);
        for(const entry of payload.entries){fields(entry,['skill','scope','location']);text(entry.skill,120);for(const key of ['scope','location'])requireValue(typeof entry[key]==='string'&&entry[key].length<=4000);}
        requireValue(typeof payload.contribution==='string'&&payload.contribution.length<=4000);
        const candidates=createSkillCandidates(s,task,attempt,payload.entries,payload.contribution);
        next={...s,claims:[...s.claims,...candidates],analysisStale:!!s.analysis,originTask:task.id,tasks:s.tasks.map(row=>row.id===task.id?{...row,claimStatus:'候选待本人确认'}:row)};
        refs={taskId:task.id,claimIds:candidates.map(row=>row.id)};
      }else if(type==='experience.record'){
        fields(payload,['title','text','purpose','contribution','observationType','occurredOn','investigationMethod','investigationSource','confirmation']);
        requireValue(payload.confirmation==='RECORD_SELF_REPORT','CONFIRMATION_REQUIRED');
        const title=text(payload.title,200),body=text(payload.text),task={...makeTask(s,{title,purpose:payload.purpose||'补录已发生行动',hours:0,template:'external',kind:'本人记录的外部行动'}),id:randomUUID(),owner:userId,mode:'recorded',recordedOnly:true,status:'完成',completed:true,note:body,contribution:payload.contribution||'',authority};
        for(const key of ['observationType','occurredOn','investigationMethod','investigationSource'])if(payload[key]!==undefined){requireValue(typeof payload[key]==='string'&&payload[key].length<=4000);task[key]=payload[key];}
        next=addClaim({...s,tasks:[...s.tasks,task]}, {title,text:body,contribution:payload.contribution||'',skill:'未知',taskId:task.id,origin:'外部补录自述'});
        refs={taskId:task.id,claimId:next.claims.at(-1).id};
      }else if(type==='claim.link'){
        fields(payload,['claimId','claimVersion','links','confirmation']);
        const claim=s.claims.find(row=>row.id===payload.claimId);requireValue(!!claim,'NOT_FOUND',404);
        requireValue(payload.claimVersion===claim.version,'VERSION_CONFLICT',409);
        requireValue(claim.status==='已确认','INVALID_CLAIM_STATE',409);
        requireValue(payload.confirmation==='SET_TASK_LINKS','CONFIRMATION_REQUIRED');
        let links;try{links=normalizeCareerLinks(payload.links);}catch{throw businessError('INVALID_REQUEST');}
        for(const row of links)requireValue(!row.skill||getSkillTree(row.career)?.branches.flatMap(b=>b.leaves).some(l=>l.id===row.skill),'INVALID_REQUEST');
        next={...s,profileVersion:s.profileVersion+1,analysisStale:!!s.analysis,proposal:null,claims:s.claims.map(c=>c.id===claim.id?{...c,careerLinks:links,version:c.version+1}:c)};
        refs={claimId:claim.id};
      }else{
        fields(payload,['claimId','claimVersion','text','contribution','resolution','confirmation']);
        const claim=s.claims.find(row=>row.id===payload.claimId);requireValue(!!claim,'NOT_FOUND',404);
        requireValue(payload.claimVersion===claim.version,'VERSION_CONFLICT',409);
        requireValue(payload.confirmation===(type==='claim.confirm'?'CONFIRM_SELF_REPORT':'WITHDRAW_CLAIM'),'CONFIRMATION_REQUIRED');
        const withdraw=type==='claim.withdraw';
        requireValue(withdraw||['confirm','link_duplicate'].includes(payload.resolution));
        const updated=withdraw?{...claim,status:'已撤回',withdrawnThrough:claim.version,version:claim.version+1}:{...claim,text:text(payload.text),contribution:payload.contribution||'',status:payload.resolution==='link_duplicate'?'已关联重复':'已确认',version:claim.version+1};
        next={...s,profileVersion:s.profileVersion+1,analysisStale:!!s.analysis,proposal:null,claims:s.claims.map(row=>row.id===claim.id?updated:row),tasks:s.tasks.map(task=>task.id===claim.taskId?{...task,claimStatus:withdraw?'相关材料已撤回；未实际核验':'相关候选已本人处理；未实际核验'}:task)};
        refs={claimId:claim.id};
      }
      // Attempt drafts are stored in their own revisioned table, not as workspace edits.
      const savedResult=next===s&&type.startsWith('skill.bank.')?{revision:saved.revision}:business.save(userId,{state:next,baseVersion:saved.revision,mutationId:`cmd-${hash(mutationId)}`},{auditCode:`COMMAND_${type.toUpperCase().replaceAll('.','_')}`,trustedCommand:true});
      const receipt={id:mutationId,type,revision:savedResult.revision,createdAt:authority.createdAt,refs};
      db.prepare('INSERT INTO business_command_receipts VALUES(?,?,?,?,?,?)').run(userId,mutationId,requestHash,type,JSON.stringify(receipt),now());
      db.exec('COMMIT');return receipt;
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  const purge=userId=>{db.prepare('DELETE FROM business_command_receipts WHERE user_id=?').run(userId);bank.purge(userId);};
  const list=userId=>({items:db.prepare('SELECT result_json FROM business_command_receipts WHERE user_id=? ORDER BY created_at DESC,rowid DESC LIMIT 100').all(userId).map(row=>JSON.parse(row.result_json)),retentionDays:30});
  const maintenance=()=>db.prepare('DELETE FROM business_command_receipts WHERE created_at<?').run(now()-30*86400000);
  return {execute,get,list,purge,maintenance,bank,types:[...COMMANDS]};
}

/** Draft synchronization must not rewrite server-issued results or receipts. */
export function guardCommandRecords(previous,next){
  requireValue(hash(previous.planRecords??null)===hash(next.planRecords??null),'COMMAND_REQUIRED',409);
  requireValue(hash(previous.weekBudgets??{})===hash(next.weekBudgets??{}),'COMMAND_REQUIRED',409);
  const isServer=row=>row?.authority?.origin===origin;
  const identical=(a,b)=>hash(a)===hash(b);
  for(const claim of next.claims){
    const old=previous.claims.find(c=>c.id===claim.id);
    requireValue(identical(old?.careerLinks??null,claim.careerLinks??null),'COMMAND_REQUIRED',409);
  }
  const studyKeys=new Set([...Object.keys(previous.skillStudy||{}),...Object.keys(next.skillStudy||{})]);
  for(const key of studyKeys){
    requireValue(identical(previous.skillStudy?.[key]?.assessment??null,next.skillStudy?.[key]?.assessment??null),
      'SERVER_RECORD_PROTECTED',409);
    requireValue(identical(previous.skillStudy?.[key]?.bankAssessment??null,next.skillStudy?.[key]?.bankAssessment??null),'SERVER_RECORD_PROTECTED',409);
  }
  const analyses=new Map([previous.analysis,...previous.analysisHistory||[]].filter(isServer).map(row=>[row.id,row]));
  for(const row of [next.analysis,...next.analysisHistory||[]].filter(Boolean)){
    if(isServer(row)||analyses.has(row.id))requireValue(analyses.has(row.id)&&identical(analyses.get(row.id),row),'SERVER_RECORD_PROTECTED',409);
  }
  const previousReports=new Map(previous.reports.filter(isServer).map(row=>[row.id,row]));
  for(const row of next.reports){
    if(isServer(row)||previousReports.has(row.id))requireValue(previousReports.has(row.id)&&identical(previousReports.get(row.id),row),'SERVER_RECORD_PROTECTED',409);
  }
  const previousTasks=new Map(previous.tasks.map(row=>[row.id,row]));
  const nextTaskIds=new Set(next.tasks.map(task=>task.id));
  requireValue(previous.tasks.every(task=>!task.learningPlanDay||nextTaskIds.has(task.id)),'COMMAND_REQUIRED',409);
  for(const task of next.tasks){
    const old=previousTasks.get(task.id);
    requireValue(identical(task.learningResource??null,old?.learningResource??null)&&task.learningPlanDay===old?.learningPlanDay,'COMMAND_REQUIRED',409);
    if(old?.learningPlanDay)requireValue(['due','hours','status','title','purpose','dependsOn'].every(key=>identical(old[key]??null,task[key]??null)),'COMMAND_REQUIRED',409);
    requireValue(old?.scheduleTime===task.scheduleTime,'COMMAND_REQUIRED',409);
    if(growthProject(task.template)||growthProject(old?.template))requireValue(!!old&&old.template===task.template&&old.courseVersion===task.courseVersion&&old.practiceInstance===task.practiceInstance,'SERVER_RECORD_PROTECTED',409);
    if(guidedTask(task))requireValue(guidedTask(old)&&old.template===task.template&&old.courseVersion===task.courseVersion&&
      old.career===task.career,'COMMAND_REQUIRED',409);
    if(guidedTask(old))requireValue(guidedTask(task),'SERVER_RECORD_PROTECTED',409);
    if(task.projectCheck!==undefined||old?.projectCheck!==undefined)requireValue(identical(task.projectCheck,old?.projectCheck),'SERVER_RECORD_PROTECTED',409);
    if(task.projectPractice!==undefined){
      normalizeProjectPractice(task.projectPractice);

    if(old?.projectPractice!==undefined){
        requireValue(old.projectPractice.role===task.projectPractice.role&&old.projectPractice.scope===task.projectPractice.scope,'SERVER_RECORD_PROTECTED',409);
      }
      if(old?.completed)requireValue(sameProjectPractice(old.projectPractice,task.projectPractice),'SERVER_RECORD_PROTECTED',409);
    }

    if(old?.projectPractice!==undefined)requireValue(task.projectPractice!==undefined,'SERVER_RECORD_PROTECTED',409);
    if(isServer(task)||isServer(old)){
      requireValue(!!old&&identical(old.authority,task.authority),'SERVER_RECORD_PROTECTED',409);
      requireValue(old.completed===task.completed&&identical(old.attempts,task.attempts)&&old.check===task.check&&identical(old.completionReceipt??null,task.completionReceipt??null),'COMMAND_REQUIRED',409);
    }
    const oldAttempts=new Map((old?.attempts||[]).filter(isServer).map(row=>[row.id,row]));
    for(const attempt of task.attempts)if(isServer(attempt)||oldAttempts.has(attempt.id))requireValue(oldAttempts.has(attempt.id)&&identical(oldAttempts.get(attempt.id),attempt),'SERVER_RECORD_PROTECTED',409);
  }
}
