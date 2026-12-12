import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import growthCatalog from '../course-packs/growth/catalog.json' with {type:'json'};
import {fresh} from '../src/model.js';
import {startDiscussion,matchesLearningDiscussion,discussionLocalKey} from '../src/discussion-contract.js';
import {agentMessageAvailable} from '../src/agent-contract.js';
import {projectTutorRef,projectCatalogRefs,learningResourceRef} from '../src/project-tutor-context.js';
import {resolveDiscussion} from '../server/agent/discussion-context.mjs';
import {createBusinessStore} from '../server/business-store.mjs';
import {importCoursePack} from '../server/course-library.mjs';
import {createLearningLibrary} from '../server/learning-library.mjs';
import {createDiscussionWorkflow} from '../server/agent/discussion-workflow.mjs';
import {createAgentService} from '../server/agent/service.mjs';
import {createDiscussionSender} from '../src/discussion-send.js';

const learning=(career,...refs)=>({intent:'learning',career,refs});
const active=state=>state.conversations.find(c=>c.id===state.conversationId);
function account(t,{historical=false,allowLocalTrials=false}={}){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('student')");
 const store=createBusinessStore(db,{allowLocalTrials});
 if(historical)importCoursePack(db,process.env.COURSE_PACK_ROOT||'../资料收集/展示资料包_20261027');
 importCoursePack(db,'course-packs/practice-20261113');
 store.learningLibrary=createLearningLibrary();
 return {db,store};
}
test('one learning conversation per exact chapter, worksheet step, catalogue set and resource version',()=>{
 let state={...fresh(),aiDraft:'other work'};
 const chapter=section=>({...learning('data',{kind:'skill',id:'data:sql-joins',part:'context'}),returnStep:'learn',tutor:{skillId:'data:sql-joins',section}});
 const method=chapter('method'),concept=chapter('concept');
 state=startDiscussion(state,method,'my method draft','SQL methods');
 const id=state.conversationId;
 Object.assign(active(state).discussion,{externalBasis:'a'.repeat(64),externalGrantId:'approved-source-0001'});
 active(state).discussion.refs.push({kind:'plan',id:'current'});
 state=startDiscussion(state,concept);
 assert.notEqual(state.conversationId,id);assert.equal(state.aiDraft,'');assert.equal(active(state).discussion.refs.length,1);
 state=startDiscussion(state,method);
 assert.equal(state.conversationId,id);assert.equal(state.aiDraft,'my method draft');
 assert.equal(active(state).discussion.externalBasis,'a'.repeat(64));assert.equal(active(state).discussion.refs.length,2);
 const old=active(state);assert.equal(matchesLearningDiscussion({...old,archived:true},method),false);
 assert.equal(startDiscussion(state,{...chapter('concept'),tutor:undefined,returnStep:'check'}),state);
 const work=step=>({...method,returnStep:'practice',practiceMode:'guided',tutor:{skillId:'data:sql-joins',worksheetStep:step}});
 const first=startDiscussion(state,work(1),'worksheet one');
 assert.notEqual(startDiscussion(first,work(2)).conversationId,first.conversationId);
 const list=learning('frontend',learningResourceRef({id:'frontend-html-form',version:1}),learningResourceRef({id:'frontend-html-structure',version:1}));
 const both=startDiscussion(first,list);
 assert.equal(matchesLearningDiscussion(active(both),{...list,refs:list.refs.slice(0,1)}),false);
});
test('public-only lesson keys survive private draft changes and reopening migrates a verified old key',()=>{
 const topic={...learning('data',{kind:'skill',id:'data:sql-joins',part:'context'}),returnStep:'learn',tutor:{skillId:'data:sql-joins',section:'method'}};
 let state=startDiscussion(fresh(),topic);
 state.skillStudy={'data:sql-joins:v1':{draft:'first draft'}};
 const oldKey=discussionLocalKey(state,topic,true),key=discussionLocalKey(state,topic);
 active(state).messages=[{id:'old',role:'assistant',text:'earlier public advice',sourceDiscussion:topic,sourceDiscussionKey:oldKey}];
 assert.equal(agentMessageAvailable(state,active(state).messages[0]),true);
 state=startDiscussion(state,topic);state.skillStudy['data:sql-joins:v1'].draft='updated privately';
 assert.equal(discussionLocalKey(state,topic),key);assert.equal(agentMessageAvailable(state,active(state).messages[0]),true);
 const privateTopic={...topic,refs:[...topic.refs,{kind:'skill',id:'data:sql-joins',part:'guided-attempt'}]};
 const privateKey=discussionLocalKey(state,privateTopic);
 state.skillStudy['data:sql-joins:v1'].draft='changed again';assert.notEqual(discussionLocalKey(state,privateTopic),privateKey);
});
test('versioned project summaries follow visible delivery state; handoffs include only the selected public assignment',()=>{
 const library={course(id,version){
   const growth=growthCatalog.projects.find(p=>p.id===id);
   return {id,content_version:growth.version,career_id:growth.career,status:'local_trial',deliveryReady:true,growth};
 }};
 const catalog=growthCatalog.projects.map(p=>({id:p.id,content_version:p.version,status:'local_trial',deliveryReady:true}));
 const refs=projectCatalogRefs(catalog);assert.ok(refs.length<12);
 assert.equal(resolveDiscussion(fresh(),learning('data',...refs),library).selected.flatMap(r=>r.content.items).length,36);
 const id='cross-registration-service',project=library.course(id,1);
 const handoff=step=>learning(project.career_id,projectTutorRef(id,project.content_version,'practice','handoff-'+step));
 const one=resolveDiscussion(fresh(),handoff(1),library),two=resolveDiscussion(fresh(),handoff(2),library);
 assert.equal(one.selected[0].content.requiredFile,project.growth.handoffs[0].requiredOutput);
 assert.notEqual(one.basis,two.basis);assert.match(two.returnTo,/step=handoff-2/);
 assert.doesNotMatch(JSON.stringify(one.selected),/expectedOutputDigest|canonicalOutputDigest|feedbackCode|reference\/solution/);
 assert.throws(()=>resolveDiscussion(fresh(),handoff(99),library),{code:'AI_CONTEXT_CHANGED'});
 for(const change of [{status:'retired'},{status:'draft'},{deliveryReady:false},{withdrawn:true},{content_version:99}]){
   assert.throws(()=>resolveDiscussion(fresh(),handoff(1),{course:()=>({...project,...change})}),{code:'AI_CONTEXT_CHANGED'});
 }
});
test('legacy project chapter and public practice assignment resolve to the requested version without tasks or references',t=>{
 const {store}=account(t),course=store.courseLibrary.course('quality',2);
 const scoped=(view,position)=>resolveDiscussion(fresh(),learning('data',projectTutorRef('quality',2,view,position)),store.courseLibrary);
 const first=scoped('reading',1),second=scoped('reading',2);
 assert.deepEqual(first.selected[0].content.reading,course.project.reading[0].body);
 assert.notEqual(first.basis,second.basis);assert.match(second.returnTo,/version=2&view=reading&chapter=2/);
 const task=scoped('practice',course.project.steps[1].id).selected[0];
 assert.deepEqual(task.content.assignment,course.project.steps[1].assignment);assert.equal(task.personal,false);
 assert.ok(!Object.hasOwn(task.content,'choices'));assert.ok(!Object.hasOwn(task.content,'reference'));
 assert.throws(()=>scoped('reading',100),{code:'AI_CONTEXT_CHANGED'});
});
test('published historical reader uses the versioned assignment and a bounded excerpt of its public dictionary and rows',t=>{
 const {store}=account(t,{historical:true});
 for(const version of [1,2]){
   const course=store.courseLibrary.course('quality',version);
   const page=resolveDiscussion(fresh(),learning('data',projectTutorRef('quality',version,'practice')),store.courseLibrary);
   assert.match(page.returnTo,/view=practice&material=assignment$/);
   assert.deepEqual(page.selected[0].content.assignment,course.practice);
   assert.deepEqual(page.selected[0].content.materials,course.assets.filter(asset=>['input','dictionary','task'].includes(asset.role)).map(asset=>asset.relative_path));
   const excerpts=page.selected[0].content.inputExcerpts;
   assert.equal(page.selected[0].content.sampleScope,'published_base_input_excerpt');
   assert.ok(Buffer.byteLength(JSON.stringify(excerpts))<=4600);
   assert.equal(excerpts.find(row=>row.file.endsWith('.csv')).excerpt.length,2);
   assert.ok(!Object.hasOwn(page.selected[0].content,'reference'));assert.ok(!Object.hasOwn(page.selected[0].content,'rubric'));
   if(version===1){
     assert.ok(excerpts.some(row=>row.file==='practice/data_dictionary.md'&&row.excerpt.includes('NA')));
     const overview=resolveDiscussion(fresh(),learning('data',projectTutorRef('quality',version,'overview')),store.courseLibrary);
     assert.deepEqual(overview.selected[0].content.chapters,course.chapters.map(row=>row.title));
   }
 }
});
test('delivered project samples are scoped to the base fixture or one public handoff, never variants or grading files',async t=>{
 const owner=account(t,{allowLocalTrials:true}),library=owner.store.courseLibrary;
 const opened=[],asset=library.asset;
 library.asset=(...args)=>{const value=asset(...args);opened.push(value.relative_path);return value;};
 const common=learning('data',projectTutorRef('multi-source-analysis',1,'practice'));
 const {providerInput}=await askPage(owner,common);
 const body=JSON.parse(providerInput.evidence[0].text),sample=body.inputExcerpts[0];
 assert.equal(body.sampleScope,'published_base_input_excerpt');assert.deepEqual([...new Set(opened)],['input/fixture.json']);
 assert.equal(sample.excerpt.orders[0].id,'A1');assert.equal(sample.excerpt.orders[0].cents,12000);assert.equal(sample.excerpt.orders.length,2);
 opened.length=0;
 const ref=projectTutorRef('cross-registration-service',1,'practice','handoff-1');
 const {selected}=resolveDiscussion(fresh(),learning('frontend',ref),library);
 assert.deepEqual(opened,['input/handoff-1.json']);
 assert.equal(selected[0].content.sampleScope,'published_handoff_input_excerpt');
 assert.equal(selected[0].content.inputExcerpts[0].excerpt.field,'email');
 assert.doesNotMatch(JSON.stringify(selected[0].content),/unresolvedContractDefect|consumerFeedback|expectedOutputDigest|canonicalOutputDigest/);
 const evaluation=resolveDiscussion(fresh(),learning('ai',projectTutorRef('ai-eval',2,'practice','scope')),library);
 const rows=evaluation.selected[0].content.inputExcerpts[0].excerpt;
 assert.ok(rows.every(row=>row.row_id&&row.input&&!Object.hasOwn(row,'expected')&&!Object.hasOwn(row,'a')&&!Object.hasOwn(row,'b')));
 // Stale identity, role, mismatched bytes and malformed content must all fail closed.
 const safeCourse=library.course('multi-source-analysis',1);
 const fixture=safeCourse.assets.find(row=>row.relative_path==='input/fixture.json');
 const original=asset(safeCourse.id,1,fixture.id);
 for(const patch of [{version:2},{role:'reference'},{relative_path:'input/variants/private.json'},{body:Buffer.from('invalid')}]) {
   const changed=resolveDiscussion(fresh(),common,{course:()=>safeCourse,asset:()=>({...original,...patch})});
   assert.equal(changed.selected[0].content.inputExcerpts,undefined);
 }
});
async function askPage({db,store},topic,language='zh'){
 const workflow=createDiscussionWorkflow({db,business:store});
 let state=startDiscussion({...fresh(),preferences:{...fresh().preferences,interest:'PRIVATE_LEARNER_PROFILE'}},topic);
 active(state).discussionLanguage=language;
 function flush(){store.save('student',{state,baseVersion:store.read('student').revision,mutationId:randomUUID()});}
 let providerInput;
 const service=createAgentService({business:store,enabled:true,provider:{respond:async input=>{
   providerInput=JSON.parse(input.messages[1].content);
   return {output:{statements:[{kind:'suggestion',text:'Check the published deliverable.',evidenceIds:[providerInput.evidence[0].id]}],limitations:[]}};
 }}});
 const context={workspace:'U10',career:topic.career,surface:'sidebar'};
 const sender=createDiscussionSender({getCurrent:()=>({ownerId:'student',state,context,workspaceRevision:store.read('student').revision}),
   commit:fn=>{state=fn(state);},flush,review:input=>workflow.review('student',input),
   send:async message=>{flush();return service.respond('student',{baseVersion:store.read('student').revision,conversationId:state.conversationId,
     mode:'career_consultation',context,message,scope:{confirmedClaims:false,currentPlan:false}});}});
 const result=await sender.send('What is the assignment on this page?');
 assert.doesNotMatch(JSON.stringify(providerInput),/PRIVATE_LEARNER_PROFILE/);
 return {result,providerInput,state};
}
test('account sender uses only the pinned public resource card, with a citation back to the learning library',async t=>{
 const {db,store}=account(t);
 const resource=store.learningLibrary.getResource('frontend-html-form');
 const {result,providerInput,state}=await askPage({db,store},learning('frontend',learningResourceRef(resource)),'en');
 assert.equal(providerInput.evidence.length,1);assert.equal(providerInput.evidence[0].sourceType,'approved_knowledge');
 assert.deepEqual(JSON.parse(providerInput.evidence[0].text).summary,resource.summary);
 assert.match(result.citations[0].sourceUrl,/resource=frontend-html-form/);
 assert.equal(result.citations[0].sourceTitle,resource.title.en);
 assert.throws(()=>resolveDiscussion(state,active(state).discussion,store.courseLibrary,{getResources:()=>new Map([[resource.id,{...resource,version:2}]])}),{code:'AI_CONTEXT_CHANGED'});
 assert.throws(()=>resolveDiscussion(state,active(state).discussion,store.courseLibrary,{getResources:()=>new Map()}),{code:'AI_CONTEXT_CHANGED'});
});
test('published project reading and practice each send only the current public material to the account provider',async t=>{
 const owner=account(t),course=owner.store.courseLibrary.course('quality',2);
 for(const [view,position] of [['reading',2],['practice',course.project.steps[0].id]]){
   const scope=learning(course.career_id,projectTutorRef('quality',2,view,position));
   const {result,providerInput}=await askPage(owner,scope);
   assert.equal(providerInput.evidence.length,1);
   const row=providerInput.evidence[0],content=JSON.parse(row.text);
   assert.equal(row.sourceVersion,'2');assert.equal(row.sourceType,'approved_knowledge');
   assert.equal(result.citations[0].sourceUrl,row.sourceUrl);
   if(view==='reading'){
     assert.equal(content.chapter,2);assert.deepEqual(content.reading,course.project.reading[1].body);
     assert.match(row.sourceUrl,/version=2&view=reading&chapter=2$/);
   }else{
     assert.equal(content.step,position);assert.deepEqual(content.assignment,course.project.steps[0].assignment);
     assert.doesNotMatch(row.text,/choices|reference|responses|attempts/);
     assert.match(row.sourceUrl,/version=2&view=practice&step=scope$/);
   }
 }
});
