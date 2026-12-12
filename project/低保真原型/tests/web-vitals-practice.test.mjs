import test from 'node:test';
import assert from 'node:assert/strict';
import {vitalsScenario,makeVitalsObservation,readVitalsObservation,checkVitalsPractice,vitalsArtifact,vitalsReserved} from '../src/web-vitals-practice.js';
import {normalizeTask,updatePracticeTask,writeSkillWork,readSkillWork} from '../src/skill-learning-model.js';

function measured(mode,reserve,offset=74){const s=vitalsScenario(mode);return JSON.stringify(makeVitalsObservation(mode,reserve,offset+reserve,offset+Math.max(reserve,s.height)));}
function complete(mode){const s=vitalsScenario(mode);return {vMetric:'CLS',vReserve:String(s.height),vOriginal:measured(mode,s.reserved),vRetest:measured(mode,s.height),vScope:'local'};}

test('three scenarios preserve different original movements and repair the supplied height',()=>{
 assert.deepEqual(['guided','debug','independent'].map(m=>vitalsScenario(m).height-vitalsScenario(m).reserved),[80,56,48]);
 for(const mode of ['guided','debug','independent'])assert.equal(checkVitalsPractice(mode,complete(mode)).passed,true);
});
test('a pixel observation needs real before/after agreement and the current scenario revision',()=>{
 const fields=complete('guided'),observation=JSON.parse(fields.vRetest);
 assert.ok(readVitalsObservation(fields.vRetest,'guided'));
 assert.equal(readVitalsObservation(fields.vRetest,'independent'),null);
 assert.equal(readVitalsObservation(JSON.stringify({...observation,revision:'old'}),'guided'),null);
 assert.equal(readVitalsObservation(JSON.stringify({...observation,delta:80}),'guided'),null);
 assert.equal(readVitalsObservation(JSON.stringify({...observation,after:81}),'guided'),null);
 assert.equal(readVitalsObservation('not JSON','guided'),null);
});
test('incomplete steps and changed settings cannot retain a successful check',()=>{
 assert.deepEqual(checkVitalsPractice('guided',{}).issues,['metric','original','reserve','retest','scope']);
 const f=complete('guided');
 assert.ok(checkVitalsPractice('guided',{...f,vReserve:'40'}).issues.includes('changed'));
 assert.ok(checkVitalsPractice('guided',{...f,vReserve:'40',vRetest:measured('guided',40)}).issues.includes('movement'));
 assert.ok(checkVitalsPractice('guided',{...f,vReserve:'160',vRetest:measured('guided',160)}).issues.includes('size'));
 assert.ok(checkVitalsPractice('guided',{...f,vMetric:'LCP'}).issues.includes('metric'));
 assert.ok(checkVitalsPractice('guided',{...f,vScope:'all'}).issues.includes('scope'));
});
test('observed coordinates remain local across frame offsets and reject invalid reserves',()=>{
 for(const offset of [0,74,302.5]){
  const f=complete('independent');f.vOriginal=measured('independent',0,offset);f.vRetest=measured('independent',48,offset);
  assert.equal(checkVitalsPractice('independent',f).passed,true);
 }
 for(const value of ['', ' ', '-1', '241','Infinity','wrong'])assert.equal(vitalsReserved(value),null);
 assert.equal(vitalsReserved('48'),48);
});
test('normalized saved task retains experiment records and revokes review on edits',()=>{
 const fields=complete('independent'),task=normalizeTask({kind:'text',fields,artifact:vitalsArtifact('independent',fields),reflection:'按加载前后位置读数比较；真实页面与其他指标仍需要另行复测。',check:checkVitalsPractice('independent',fields),reviewed:true});
 assert.ok(task.artifact.length>=40);
 const saved=readSkillWork(writeSkillWork({artifact:task.artifact,reflection:task.reflection,section:'concept',tasks:{independent:task},practiceMode:'independent'}));
 assert.equal(saved.tasks.independent.check.passed,true);
 assert.deepEqual(saved.tasks.independent.fields,fields);
 const edited=updatePracticeTask(saved,'independent',{fields:{...fields,vReserve:'0'}},'text');
 assert.equal(edited.tasks.independent.check,undefined);
 assert.equal(edited.tasks.independent.reviewed,false);
 assert.match(task.artifact,/CLS/);
 assert.match(task.artifact,/未测量整页CLS/);
});
