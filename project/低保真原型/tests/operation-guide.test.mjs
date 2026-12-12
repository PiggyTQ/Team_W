import test from 'node:test';import assert from 'node:assert/strict';import {scenarioState} from '../src/model.js';import {operationFlow,operationSteps,operationVariant,initialOperationStep,tourSnapshot,readOperationGuide,saveOperationGuide,finishOperationGuide,operationLabels,operationBubblePosition,operationRoute,OPERATION_GUIDE_KEY} from '../src/operation-guide-model.js';
const context=(path='/careers',tab='',scene='PT01')=>({s:scenarioState(scene),path,tab,search:tab?'?tab='+encodeURIComponent(tab):'',modal:null});
const resumeEditor=(scene='PT01')=>({...context('/reports/resume','',scene),search:'?edit=1'});
test('今日任务和指定学习任务的引导使用原任务入口，不提示另建任务',()=>{const c=context('/plan','执行','PT05'),plan=operationSteps('plan',c);assert.equal(plan.length,1);assert.equal(plan[0].target.scope,'.daily-execution');assert.deepEqual(plan[0].target.text,['去完成']);c.path='/learning';c.search='?task=task-demo&unit=quality';const learning=operationSteps('learning',c);assert.equal(learning.length,1);assert.equal(learning[0].target.selector,'.learning-task-focus .actions .primary');assert.equal(learning[0].route,'/learning?task=task-demo&unit=quality');assert.equal(learning[0].done({...c,path:'/work/task-demo'}),true);});

test('报告引导定位三个子模块，历史报告使用原导出入口且旧创建检查点可恢复',()=>{
 const c=context('/reports','','PT05'),steps=operationSteps('report',c);
 assert.deepEqual(steps.map(step=>step.id),['report.profile','report.interests','report.recommendations']);
 assert.deepEqual(steps.map(step=>step.target.selector),['#report-tab-ability-background','#report-tab-interests','#report-tab-recommendations']);
 assert.ok(steps.every(step=>step.clickSuccess&&!step.modal));
 c.path='/reports/saved';const saved=operationSteps('report',c);assert.equal(initialOperationStep('report',c,saved),0);assert.equal(saved[0].id,'report.export');assert.ok(saved.every(step=>step.route==='/reports/saved'));
 const records=new Map(),storage={getItem:key=>records.get(key),setItem:(key,value)=>records.set(key,value)};
 records.set(OPERATION_GUIDE_KEY,JSON.stringify({active:{flow:'report',index:5},seen:[],enabled:true}));assert.equal(readOperationGuide(storage).active.index,0);
 records.set(OPERATION_GUIDE_KEY,JSON.stringify({active:{flow:'report',index:3,reportGuideVersion:2},seen:[],enabled:true}));assert.equal(readOperationGuide(storage).active.index,0);
 saveOperationGuide(storage,{active:{flow:'report',index:2},seen:[],enabled:true});assert.equal(readOperationGuide(storage).active.index,2);
});

test('guide target text is a searchable list for every workflow, including career tabs',()=>{
 const c=context();
 for(const flow of Object.keys(operationLabels))for(const step of operationSteps(flow,c)){
  if(step.target.text&&!['submit-attempt','assistant-send'].includes(step.targetKey)){assert.ok(Array.isArray(step.target.text),step.id);assert.ok(step.target.text.every(value=>typeof value==='string'&&value.length>0),step.id);}
 }
 const requirements=operationSteps('explore',c).find(step=>step.id==='explore.requirements');
 assert.equal(requirements.target.selector,'#career-reading-tab-preparation');
 assert.deepEqual(requirements.target.text,['技能准备']);
});
test('feature entry points map to actual workflows, practice and resume stay distinct',()=>{assert.equal(operationFlow('/reports','岗位简历'),'resume');assert.equal(operationFlow('/reports/saved'),'report');assert.equal(operationFlow('/plan','执行','?practice=task'),'external');assert.equal(operationFlow('/work/task-a'),'work');assert.equal(operationFlow('/careers','我的机会'),'jobs');assert.equal(operationFlow('/admin/data'),null);});
test('each workflow has unique actionable steps, readable button guidance and no business mutations',()=>{const c=context(),before=structuredClone(c.s);for(const flow of Object.keys(operationLabels)){const steps=operationSteps(flow,c);assert.ok(steps.length>=1&&steps.length<=7,flow);assert.equal(new Set(steps.map(x=>x.id)).size,steps.length,flow);for(const s of steps){assert.ok(s.title&&s.copy&&s.target.selector&&typeof s.done==='function',s.id);}}assert.deepEqual(c.s,before);});
test('existing confirmed materials, comparison candidates and education choose a usable start',()=>{let c=context('/assessment','','PT05');assert.equal(initialOperationStep('materials',c),5);c=context('/assessment','原文确认','PT03');assert.equal(initialOperationStep('materials',c),3);c=context('/careers','比较');c.s.compare=['data','ai'];assert.equal(initialOperationStep('explore',c),5);c=resumeEditor();assert.equal(initialOperationStep('resume',c),0);c.s.education=[{status:'已确认'}];assert.equal(initialOperationStep('resume',c),1);});
test('creating a task, confirming materials and saving outputs wait for actual success',()=>{const c=context('/assessment','','PT01'),b=tourSnapshot(c.s);const confirm=operationSteps('materials',c)[4];assert.equal(confirm.done({...c,modal:'claim'},b),false);c.s.profileVersion++;assert.equal(confirm.done({...c,modal:'claim'},b),false);assert.equal(confirm.done({...c,modal:null},b),true);const r=operationSteps('resume',c).find(step=>step.id==='resume.save');assert.equal(r.done(c,b),false);c.s.resumes.push({id:'saved'});assert.equal(r.done(c,b),true);});

test('resume guide opens the editor, then advances to the finished resume and version workflow',()=>{
 const c=resumeEditor('PT05'),doc={...c,search:''};
 const versions={...doc,path:'/reports/resume/preview'},steps=operationSteps('resume',c);
 assert.equal(operationFlow(doc.path),'resume');
 assert.equal(operationFlow(versions.path),'resume');
 assert.equal(operationRoute('resume',c),c.path+c.search);
 assert.equal(steps[initialOperationStep('resume',c)].target.selector,'.resume-save-and-view');
 assert.equal(steps[1].title,'保存修改并查看简历');
 assert.match(steps[1].copy,/下载我的简历/);
 assert.equal(steps[1].done(c),false);
 assert.equal(steps[1].satisfied(c),false);
 assert.equal(steps[initialOperationStep('resume',doc)].target.selector,'.resume-versions-link');
 assert.equal(steps[initialOperationStep('resume',versions)].id,'resume.save');
 assert.equal(steps[1].done(doc),true);
 assert.equal(steps[2].done(versions),true);
 assert.equal(steps[3].route,versions.path+'?template=1');
 assert.equal(operationSteps('resume',versions)[3].route,versions.path);
 assert.equal(steps[4].target.selector,'.resume-history > summary');
 assert.equal(steps[5].done({...versions,modal:'resumeExport'}),true);
 assert.equal(steps[6].done(versions),true);
 assert.equal(readOperationGuide({getItem:()=>JSON.stringify({active:{flow:'resume',index:3,resumeGuideVersion:2}})}).active.index,0);
 assert.equal(readOperationGuide({getItem:()=>JSON.stringify({active:{flow:'resume',index:3,resumeGuideVersion:3}})}).active.index,3);
 const jobResume=operationSteps('jobs',context('/careers','我的机会')).at(-1);
 assert.equal(jobResume.done(c),true);
 assert.equal(jobResume.done(doc),false);
});
test('resume guide sends import to PDF or pasted text review and recognizes a filled draft',()=>{
 const resume=resumeEditor();
 const destination=context('/assessment','资料经历');
 destination.search+='&material=import';
 const source=operationSteps('resume',resume)[0];
 assert.equal(source.route,'/reports/resume?edit=1');
 assert.equal(source.satisfied(resume),false);
 assert.match(source.target.selector,/material=import/);
 assert.equal(source.done(destination),true);
 assert.equal(source.done({...destination,search:destination.search.replace('import','manual')}),false);
 const steps=operationSteps('materials',destination,operationVariant('materials',destination));
 assert.deepEqual(steps.map(({id})=>id),['materials.import','materials.import-confirm']);
 assert.equal(initialOperationStep('materials',destination,steps),0);
 destination.s.resumeImportDraft={review:{}};
 assert.equal(initialOperationStep('materials',destination,steps),1);
 resume.s.resumeStudioDraft={templateEdits:{fields:{name:{value:'测试姓名',refs:[]}}}};
 assert.equal(initialOperationStep('resume',resume),1);
 assert.equal(source.satisfied(resume),true);
});
test('task submit and selfcheck advance independently, editing a draft does not count as submission',()=>{const c=context('/work/task-demo','尝试与反馈','PT04'),b=tourSnapshot(c.s),steps=operationSteps('work',c);c.s.tasks[0].draft='draft';assert.equal(steps[1].done(c,b),false);c.s.tasks[0].attempts.push({result:'未检查'});assert.equal(steps[1].done(c,b),true);assert.equal(steps[2].done(c,b),false);c.s.tasks[0].attempts[0].result='自检记录';assert.equal(steps[2].done(c,b),true);});
test('guide checkpoint persists separately, includes no copied user content, and supports skipping',()=>{const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)},c=context(),value={active:{flow:'explore',index:2,baseline:tourSnapshot(c.s),paused:false},seen:[],enabled:true};saveOperationGuide(storage,value);assert.deepEqual(readOperationGuide(storage),value);assert.ok(m.has(OPERATION_GUIDE_KEY));assert.equal(JSON.stringify(tourSnapshot(c.s)).includes('contribution'),false);const done=finishOperationGuide(value,'explore');assert.equal(done.active,null);assert.deepEqual(done.seen,['explore']);assert.deepEqual(finishOperationGuide(done,'explore').seen,['explore']);});
test('corrupt checkpoints and unavailable storage recover without blocking the product',()=>{for(const bad of ['bad','{"active":{"flow":"fake","index":1}}','{"active":{"flow":"explore","index":-1}}'])assert.equal(readOperationGuide({getItem:()=>bad}).active,null);assert.doesNotThrow(()=>saveOperationGuide({setItem:()=>{throw Error();}},{}));const disabled=readOperationGuide({getItem:k=>k===OPERATION_GUIDE_KEY?null:'{"auto":false}'});assert.equal(disabled.enabled,false);});

test('callout stays near controls, opens beside modal button groups and stays within narrow viewports',()=>{const r={left:350,right:800,top:750,bottom:795,width:450,height:45},size={width:320,height:230};const a=operationBubblePosition(r,size,{width:1440,height:1000});assert.equal(a.side,'left');assert.ok(a.left+a.width<r.left);const v=operationBubblePosition({left:510,right:580,top:800,bottom:835,width:70,height:35},size,{width:1440,height:1000,preferVertical:true});assert.equal(v.side,'top');assert.ok(v.top+230<800);const m=operationBubblePosition({left:30,right:200,top:670,bottom:710,width:170,height:40},size,{width:360,height:844,preferVertical:true});assert.ok(m.left>=16&&m.left+m.width<=344&&m.top>=16&&m.top+230<=828);});
