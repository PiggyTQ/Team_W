import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceWorksheet,checkWorksheet,writeWorksheetStep,worksheetFields,worksheetDownload,currentPracticeEvidence,practiceRecordMaterials} from '../src/skill-practice-workbook.js';
import {readSkillWork,writeSkillWork,updatePracticeTask,skillPreparation} from '../src/skill-learning-model.js';
import {skillTeaching} from '../src/skill-teaching.js';

test('a case worksheet gives input and bounded steps for all ordinary skill tasks',()=>{
 for(const key of Object.keys(skillTeaching))for(const mode of ['guided','debug','independent']){
  const p=practiceWorksheet(key,mode);assert.ok(p.given.every(t=>t.trim()),key);assert.ok(p.steps.length>=3&&p.steps.length<=8,key);
  for(const step of p.steps){for(const field of ['title','instruction'])assert.ok(step[field].every(t=>t.trim()),key+' '+field);}
 }
 const guided=practiceWorksheet('data:metric-definition');assert.match(guided.given[1],/day-nine|day nine/);assert.notEqual(guided.given[1],practiceWorksheet('data:metric-definition','independent').given[1]);
});
test('missing responses are located; presence never claims to grade open answers',()=>{
 const p=practiceWorksheet('data:metric-definition','independent');
 assert.deepEqual(checkWorksheet(p).issues,['answer1','answer2','answer3']);
 assert.deepEqual(checkWorksheet(p,{answer1:' ',answer2:'An unsupported answer',answer3:'Another unsupported answer'}).issues,['answer1']);
 assert.deepEqual(checkWorksheet(p,{answer1:'wrong',answer2:'wrong',answer3:'wrong'}),{kind:'worksheet-presence',passed:true,issues:[]});
});
test('new worksheets retain old text, separate tasks and revoke reviews after edits',()=>{
 const key='data:metric-definition',p=practiceWorksheet(key,'independent'),old='Original private artifact, retained exactly.';
 let w={artifact:old,reflection:'The original private reflection is retained.',section:'method'};
 for(let i=0;i<3;i++)w=updatePracticeTask(w,'independent',writeWorksheetStep(p,w.tasks?.independent||{artifact:old,fields:{}},i,'My result '+(i+1)),'text');
 w=updatePracticeTask(w,'independent',{check:checkWorksheet(p,w.tasks.independent.fields),reviewed:true},'text');
 assert.equal(currentPracticeEvidence(key,w.tasks.independent),true);assert.equal(skillPreparation({read:true},w).ready,true);
 w=updatePracticeTask(w,'guided',{artifact:'Different guided draft'},'text');
 const saved=readSkillWork(writeSkillWork(w));assert.equal(saved.legacy.artifact,old);assert.equal(saved.tasks.independent.previousArtifact,old);assert.equal(saved.tasks.guided.artifact,'Different guided draft');
 const edited=updatePracticeTask(saved,'independent',writeWorksheetStep(p,saved.tasks.independent,1,''),'text');
 assert.equal(edited.tasks.independent.check,undefined);assert.equal(edited.tasks.independent.reviewed,false);assert.equal(currentPracticeEvidence(key,edited.tasks.independent),false);assert.equal(skillPreparation({read:true},edited).ready,false);
});
test('revised materials do not borrow prior answers or current-ready status, and downloads exclude references',()=>{
 const key='data:metric-definition',p=practiceWorksheet(key,'independent'),fields={sheetRev:'old-version',answer1:'old1',answer2:'old2',answer3:'old3'};
 const old={artifact:'Old complete private work',fields,reflection:'A previous detailed review record',check:{kind:'worksheet-presence',passed:true,issues:[]},reviewed:true,kind:'text'};
 assert.deepEqual(worksheetFields(p,old),{});assert.equal(currentPracticeEvidence(key,old),false);
 const next=writeWorksheetStep(p,old,0,'Revised response');assert.equal(next.previousArtifact,old.artifact);assert.equal(next.fields.answer2,undefined);
 const text=worksheetDownload(p,next.fields,'en');assert.ok(text.includes('Revised response'));assert.ok(!text.includes(p.reference?.[1]||'UNEXPECTED REFERENCE'));
 assert.equal(skillPreparation({read:true},{artifact:'x'.repeat(45),reflection:old.reflection,tasks:{independent:old}},false).ready,false);
 assert.equal(currentPracticeEvidence(key,undefined),false);assert.equal(currentPracticeEvidence(key,{...old,fields:{}}),false);
 assert.equal(currentPracticeEvidence('frontend:web-vitals',undefined),false);
 assert.equal(currentPracticeEvidence('data:sql-joins',undefined),true);
 const downloaded=practiceRecordMaterials('security:event-logs',{},'en').join('\n');
 assert.ok(downloaded.includes(practiceWorksheet('security:event-logs','independent').given[1]));
 assert.match(practiceRecordMaterials('frontend:web-vitals',{},'en').join('\n'),/48px/);
 assert.deepEqual(practiceRecordMaterials('data:sql-joins',{},'en'),[]);
});
