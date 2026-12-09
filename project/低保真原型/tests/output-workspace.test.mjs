import test from 'node:test';
import assert from 'node:assert/strict';
import {scenarioState} from '../src/model.js';
import {createResumeVersion,reportDecisionBrief,savedReportBrief,resumeReadiness} from '../src/output-workspace-model.js';
import {changeResumeStudioDraft,resumeStudioDraft,reviseResumeStudio,targetResumeStudio,toggleResumeRelation} from '../src/report-studio-model.js';
import {educationBackgroundNotes,resumeUnavailable,saveEducation,withdrawEducation} from '../src/completion-model.js';
import {saveResumeProfile,withdrawResumeProfile} from '../src/resume-content-model.js';
import {freezeReport} from '../src/alignment-model.js';
import {planningReportBody} from '../src/continuity-model.js';
import {readableReport,reportChanges} from '../src/report-studio-model.js';
import {isResumePhoto,MAX_RESUME_PHOTO_LENGTH} from '../src/resume-photo-model.js';
import {buildMyResumeDocument,hasMyResumeContent,saveMyResumeEdits} from '../src/my-resume-model.js';
import {normalizePrototypeState} from '../src/storage-recovery-model.js';

test('空账户可手填模板，保存的英文版本在回读和修订时保留文字',()=>{
 let s=scenarioState('PT01'),draft=resumeStudioDraft(s);
 const blank=buildMyResumeDocument(s,draft,'en');
 const options={id:'resume-template',date:'2026-12-09',templateLanguage:'en'};
 assert.throws(()=>createResumeVersion(s,draft,{...options,templateSnapshot:blank}),/填写简历内容/);
 const edited={...blank,name:'Lin',projects:[{id:'manual-survey',title:'Survey',goal:'Review timing',contribution:'',result:''}]};
 s=changeResumeStudioDraft(s,{...saveMyResumeEdits(s,draft,blank,edited,'en'),templateLanguage:'en'});
 draft=resumeStudioDraft(s);
 const snapshot=createResumeVersion(s,draft,{...options,templateSnapshot:buildMyResumeDocument(s,draft,'en')});
 s=normalizePrototypeState(JSON.parse(JSON.stringify({...s,resumes:[snapshot]})));
 assert.equal(s.resumes[0].name,'Lin');
 assert.deepEqual(s.resumes[0].templateSnapshot,edited);
 s=changeResumeStudioDraft(s,saveMyResumeEdits(s,draft,edited,{...edited,name:'New draft name'},'en'));
 const revision=reviseResumeStudio(s,s.resumes[0]);
 assert.equal(resumeStudioDraft(revision).templateLanguage,'en');
 assert.deepEqual(buildMyResumeDocument(revision,resumeStudioDraft(revision),'en'),edited);
 assert.equal(s.resumes[0].templateSnapshot.name,'Lin');
});
test('报告摘要以当前记录和实际行动为依据，不使用私人复盘正文',()=>{
 const s=scenarioState('PT05');s.reviews=[{id:'r',result:'PRIVATE_REFLECTION'}];const before=JSON.stringify(s),b=reportDecisionBrief(s);assert.equal(b.facts.length,2);assert.equal(b.next.id,s.tasks[0].id);assert.equal(b.target,'数据分析');assert.doesNotMatch(JSON.stringify(b),/PRIVATE_REFLECTION/);assert.equal(JSON.stringify(s),before);
});
test('空报告只有真实缺项，不产生确定职业、能力结论或假任务',()=>{
 const s=scenarioState('PT01'),b=reportDecisionBrief(s);assert.equal(b.target,'方向探索中');assert.equal(b.next,undefined);assert.equal(b.actionTo,'/learning');assert.equal(b.gaps.length,3);assert.match(b.decision,/待本人补充/);
});
test('保存报告摘要只解析该快照，不混入新选择或新任务',()=>{
 const s=scenarioState('PT05');s.decision.reason='OLD_REASON';const r=freezeReport(s,'合成报告',planningReportBody(s));s.decision.reason='NEW_REASON';const brief=savedReportBrief(r);assert.match(brief[0].text,/OLD_REASON/);assert.doesNotMatch(JSON.stringify(brief),/NEW_REASON/);assert.equal(brief.length,3);
});
test('简历检查区分必需内容与可选联系方式，已选教育可单独开始',()=>{
 const s=scenarioState('PT01');let d=resumeStudioDraft(s),r=resumeReadiness(s,d);assert.equal(r.checks[0].ready,false);assert.equal(r.checks.find(c=>c.id==='profile').required,false);s.education=[{id:'edu',status:'已确认',school:'合成学校'}];d=resumeStudioDraft(s);r=resumeReadiness(s,d);assert.equal(r.checks[0].ready,true);assert.equal(r.facts.length,0);assert.equal(r.education.length,1);
});
test('编辑姓名或切换岗位后，默认选材继续跟随个人评估确认状态',()=>{
 let s=changeResumeStudioDraft(scenarioState('PT01'),{name:'简历署名'});
 s=targetResumeStudio(s,'job-a');
 s=saveEducation(s,{school:'本人填写的学校',confirmed:true});
 s.claims=[{id:'project',status:'待确认',title:'本人填写的项目'}];
 assert.deepEqual(resumeStudioDraft(s).educationIds,[s.education[0].id]);
 assert.deepEqual(resumeStudioDraft(s).claimIds,[]);

 s.claims[0].status='已确认';
 assert.deepEqual(resumeStudioDraft(s).claimIds,['project']);
 s=changeResumeStudioDraft(s,{claimIds:[]});
 s.claims.push({id:'next',status:'已确认',title:'另一段项目'});
 assert.deepEqual(resumeStudioDraft(s).claimIds,[]);

 s=withdrawEducation(s,s.education[0].id);
 assert.deepEqual(resumeStudioDraft(s).educationIds,[]);
 assert.equal(resumeStudioDraft(s).name,'简历署名');
});
test('个人评估学历备注可读，成稿只选入已确认教育记录',()=>{
 let s={...scenarioState('PT01'),educationBackground:{entry1:'本科自述',master:'studying',entry3:' '}};
 assert.deepEqual(educationBackgroundNotes(s.educationBackground).map(({summary})=>summary),['本科自述','硕士 · 在读']);
 assert.deepEqual(resumeReadiness(s,resumeStudioDraft(s)).education,[]);
 s=saveEducation(s,{school:'本人核对学校',confirmed:true});
 assert.deepEqual(resumeReadiness(s,resumeStudioDraft(s)).education.map(({school})=>school),['本人核对学校']);
});
test('模板版本记录实际回填的教育项目并在来源撤回后阻止读取',()=>{
 const s=scenarioState('PT01');
 s.education=[{id:'school',school:'当前学校',status:'已确认',version:1}];
 s.claims=[{id:'project',status:'已确认',title:'新项目',type:'课程项目',text:'项目原文',version:1},
   {id:'award',status:'已确认',title:'奖项',type:'荣誉奖项',text:'荣誉原文',version:1}];
 const draft={...resumeStudioDraft(s),claimIds:['award'],educationIds:[]};
 const templateSnapshot=buildMyResumeDocument(s,draft);
 const version=createResumeVersion(s,draft,{id:'current-template',templateSnapshot,templateLanguage:'zh'});
 assert.deepEqual(version.claimIds,['project']);
 assert.deepEqual(version.educationFacts.map(row=>row.id),['school']);
 assert.equal(resumeUnavailable({...s,claims:s.claims.map(row=>row.id==='award'?{...row,status:'已撤回'}:row)},version),false);
 assert.equal(resumeUnavailable({...s,claims:s.claims.map(row=>row.id==='project'?{...row,status:'已撤回'}:row)},version),true);
 assert.equal(resumeUnavailable(withdrawEducation(s,'school'),version),true);
});
test('简历实时使用已确认联系资料，保存版本冻结姓名，修订保留明确署名',()=>{
 let s=scenarioState('PT05');
 s=saveResumeProfile(s,{name:'原资料姓名',email:'first@example.invalid',confirmed:true});
 const snapshot={id:'resume-profile',date:'2026-12-08'};
 const inherited=createResumeVersion(s,resumeStudioDraft(s),snapshot);
 const custom=createResumeVersion(s,{...resumeStudioDraft(s),name:'简历专用署名'},snapshot);
 assert.equal(inherited.name,'原资料姓名');
 assert.equal(inherited.profileSnapshot.email,'first@example.invalid');

 s=saveResumeProfile(s,{...s.resumeProfile,name:'更新资料姓名',email:'second@example.invalid',confirmed:true});
 const current=resumeStudioDraft(reviseResumeStudio(s,inherited));
 assert.equal(current.name,'');
 assert.equal(createResumeVersion(s,current,snapshot).name,'更新资料姓名');
 assert.equal(resumeStudioDraft(reviseResumeStudio(s,custom)).name,'简历专用署名');
 const legacy={...inherited};
 delete legacy.nameOverride;
 assert.equal(resumeStudioDraft(reviseResumeStudio(s,legacy)).name,'');
 assert.equal(inherited.profileSnapshot.email,'first@example.invalid');

 s=withdrawResumeProfile(s);
 assert.equal(resumeReadiness(s,resumeStudioDraft(s)).profile,null);
 assert.equal(resumeUnavailable(s,inherited),true);
});
test('岗位关联数量不是评分，未确认措辞与失效来源均进入检查',()=>{
 const s=scenarioState('PT05');s.resumeTarget='job-a';let d=resumeStudioDraft(s);d=toggleResumeRelation(s,d,0,d.claimIds[0]);d.tailoring.rows[0].wording='本人相关经历';let r=resumeReadiness(s,d);assert.equal(r.linked,1);assert.equal(r.pending,1);assert.equal(r.checks.find(c=>c.id==='wording').ready,false);assert.equal('score' in r,false);
 s.jobs[0].text+='；新增原文';r=resumeReadiness(s,d);assert.equal(r.checks.find(c=>c.id==='source').ready,false);assert.equal(r.expressions.length,0);
 d.target='missing';r=resumeReadiness(s,d);assert.equal(r.checks.find(c=>c.id==='target').ready,false);assert.match(r.checks.find(c=>c.id==='target').text,/不可用/);
});
test('简历成稿按照用户选定的经历顺序呈现',()=>{const s=scenarioState('PT05'),d=resumeStudioDraft(s);d.claimIds.reverse();assert.deepEqual(resumeReadiness(s,d).facts.map(c=>c.id),d.claimIds);});
test('独立成稿按草稿顺序保存快照，修订时只读取仍可用的经历',()=>{
 const s=scenarioState('PT05'),draft=resumeStudioDraft(s);
 draft.name=' 合成姓名 ';draft.includeProfile=false;draft.claimIds.reverse();
 const version=createResumeVersion(s,draft,{id:'resume-snapshot',date:'2026-12-08'});
 assert.equal(version.name,'合成姓名');
 assert.equal(version.profileSnapshot,null);
 assert.deepEqual(version.facts.map(fact=>fact.id),draft.claimIds);
 const withdrawn=version.claimIds[0],next={...s,claims:s.claims.filter(claim=>claim.id!==withdrawn),resumes:[version]};
 const revision=resumeStudioDraft(reviseResumeStudio(next,version));
 assert.equal(revision.sourceResumeId,version.id);
 assert.deepEqual(revision.claimIds,version.claimIds.slice(1));
 assert.ok(version.claimIds.includes(withdrawn));
});
test('成稿页直接保存仍拒绝空稿、失效岗位和未确认的定向表达',()=>{
 const snapshot={id:'resume-check',date:'2026-12-08'},empty=scenarioState('PT01');
 assert.throws(()=>createResumeVersion(empty,resumeStudioDraft(empty),snapshot),/至少一项/);
 const s=scenarioState('PT05');s.resumeTarget='job-a';let draft=resumeStudioDraft(s);
 assert.throws(()=>createResumeVersion(s,{...draft,target:'missing'},snapshot),/原岗位已不可用/);
 draft=toggleResumeRelation(s,draft,0,draft.claimIds[0]);
 draft.tailoring.rows[0].wording='未确认的合成表达';
 assert.throws(()=>createResumeVersion(s,draft,snapshot),/逐项确认/);
});
test('来源撤回后版本对照不读取报告缓存，现有材料不会解除来源限制',()=>{const s=scenarioState('PT05'),prior=freezeReport(s,'报告','材料与差距：SOURCE_PRIVATE_TEXT'),current=freezeReport(s,'报告','材料与差距：更新文本',prior);s.adminSource.status='已撤回';assert.equal(readableReport(s,prior),false);const diff=reportChanges(s,prior,current);assert.equal(diff.blocked,true);assert.deepEqual(diff.rows,[]);assert.doesNotMatch(JSON.stringify(diff),/SOURCE_PRIVATE_TEXT/);});

// One synthetic grayscale JPEG pixel.
const photo='data:image/jpeg;base64,'+
 '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHR'+
 'ofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QA'+
 'FAABAAAAAAAAAAAAAAAAAAAAB//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AcH'+
 '//2Q==';
test('简历照片随草稿保存、移除和修订，版本只保存一份照片',()=>{
 let state=scenarioState('PT01'),draft=resumeStudioDraft(state);
 const document=buildMyResumeDocument(state,draft);
 const edited={...document,name:'Lin',photo};
 assert.equal(document.photo,'');
 assert.equal(hasMyResumeContent({...document,photo}),false);
 assert.throws(()=>createResumeVersion(state,draft,{templateSnapshot:{...document,photo}}),/填写简历内容/);
 state=changeResumeStudioDraft(state,saveMyResumeEdits(state,draft,document,edited));
 draft=resumeStudioDraft(state);
 assert.deepEqual(buildMyResumeDocument(state,draft,'en'),edited);
 const version=createResumeVersion(state,draft,{id:'photo-version',date:'2026-12-09',templateSnapshot:edited,templateLanguage:'en'});
 assert.equal(version.templateSnapshot.photo,photo);
 assert.equal(Object.hasOwn(version.templateEdits,'photo'),false);
 state=normalizePrototypeState(JSON.parse(JSON.stringify({...state,resumes:[version]})));
 assert.equal(resumeStudioDraft(state).templateEdits.photo,photo);
 const removed={...edited,photo:''};
 state=changeResumeStudioDraft(state,saveMyResumeEdits(state,resumeStudioDraft(state),edited,removed));
 assert.equal(buildMyResumeDocument(state,resumeStudioDraft(state)).photo,'');
 const revised=reviseResumeStudio(state,state.resumes[0]);
 assert.deepEqual(buildMyResumeDocument(revised,resumeStudioDraft(revised),'en'),edited);
 // Older saved versions have no photo anywhere, even when opened from a newer draft.
 const legacy=structuredClone(version);
 delete legacy.templateSnapshot.photo;
 const older=normalizePrototypeState({...revised,resumes:[legacy]});
 const oldRevision=reviseResumeStudio(older,older.resumes[0]);
 assert.equal(buildMyResumeDocument(oldRevision,resumeStudioDraft(oldRevision)).photo,'');
});

test('草稿与快照只接受限制大小的 JPEG 照片',()=>{
 const state=scenarioState('PT01'),draft=resumeStudioDraft(state);
 const before=buildMyResumeDocument(state,draft);
 const version=createResumeVersion(state,draft,{id:'validated',date:'2026-12-09',templateSnapshot:{...before,name:'Lin'}});
 assert.equal(isResumePhoto(photo),true);
 for(const invalid of [null,'https://example.test/photo.jpg','data:image/svg+xml,<svg/>',
   'data:image/jpeg;base64,YWJjZA==',photo.slice(0,-4),photo+'A'.repeat(MAX_RESUME_PHOTO_LENGTH)]){
  assert.equal(isResumePhoto(invalid),false);
  assert.throws(()=>saveMyResumeEdits(state,draft,before,{...before,photo:invalid}),/照片无效/);
  assert.throws(()=>normalizePrototypeState({...state,resumeStudioDraft:{templateEdits:{photo:invalid}}}));
  assert.throws(()=>normalizePrototypeState({...state,resumes:[{...version,templateSnapshot:{...version.templateSnapshot,photo:invalid}}]}));
 }
});
