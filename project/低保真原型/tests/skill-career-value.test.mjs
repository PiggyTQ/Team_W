import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {skillTeaching} from '../src/skill-teaching.js';
import {practiceWorksheet,currentPracticeEvidence} from '../src/skill-practice-workbook.js';
import {readSkillWork,writeSkillWork,updatePracticeTask} from '../src/skill-learning-model.js';
import links from '../src/skill-project-links.json' with {type:'json'};
import guidedWeb from '../src/skill-practice-guided-web.json' with {type:'json'};
import original from '../src/skill-practice-overrides.json' with {type:'json'};
import {getSkillTree} from '../server/skill-trees/index.mjs';
import {getEnglishTranslations} from '../src/i18n/render.js';

test('career names keep their established translations after adding lesson content',()=>{
 const copy=getEnglishTranslations();assert.match(copy['前端开发'],/^Front.?end development$/i);assert.equal(copy['数据分析'],'Data analysis');
});

test('corrected learning examples and guided tasks use the same supplied facts',()=>{
 const keys=new Set([...Object.entries(original).filter(([,v])=>v.guided).map(([k])=>k),...Object.keys(guidedWeb)]);
 assert.equal(keys.size,25);
 for(const key of keys)assert.deepEqual(skillTeaching[key].worked.given,practiceWorksheet(key,'guided').given,key);
 const defect=skillTeaching['testing:defect-reproduction'].worked;
 assert.match(defect.given[0],/X1|X2/);assert.match(defect.given[0],/5|五/);
});
test('responsive checks require a layout repair and scoped service/event lessons retain concrete effects',()=>{
 const p=skillTeaching['frontend:responsive-css'];assert.doesNotMatch(p.check.prompt[1],/how much|how many.*remain/i);
 assert.match(p.check.options.find(o=>o.id===p.check.correct).text[1],/Stack|shrink|scroll/);
 assert.match(skillTeaching['frontend:dom-events'].worked.given[1],/data-delete/);
 assert.match(skillTeaching['backend:service-structure'].worked.result[1],/transaction/);
 const table=practiceWorksheet('backend:service-structure','independent').steps[1].reference[1];assert.match(table,/1\/1\/20/);assert.match(table,/3\/0/);
});
test('project continuation only points to existing bounded artifacts and does not award mastery',()=>{
 assert.equal(Object.keys(links).length,28);
 let count=0;
 for(const [key,projects]of Object.entries(links))for(const row of projects){
  count++;const [career,skill]=key.split(':');assert.ok(getSkillTree(career).branches.some(b=>b.leaves.some(l=>l.id===skill)),key);
  const root=`course-packs/growth/${row.id}/${row.version}`,p=JSON.parse(fs.readFileSync(root+'/project.json'));
  assert.ok(row.files.every(file=>p.requiredFiles.includes(file)));assert.ok(fs.existsSync(root+'/RUN.md'));
  assert.ok(row.localTrial);assert.equal(row.masteryGranted,undefined);
  if(row.basis==='declared-skill-link')assert.ok(p.skillLinks.some(l=>l.career===career&&l.skill===skill&&l.state==='learning-link'));
 }
 assert.equal(count,52);assert.match(links['frontend:browser-tests'][0].outputs[1],/persistence requires/);
});
test('revised independent material invalidates old worksheet evidence while retaining its text',()=>{
 const key='frontend:browser-tests',packet=practiceWorksheet(key,'independent');
 const previous={artifact:'Original private response from the previous material.',reflection:'Original independent rationale remains visible.',fields:{sheetRev:'previous-review',answer1:'a',answer2:'b',answer3:'c'},check:{kind:'worksheet-presence',passed:true,issues:[]},reviewed:true,kind:'text'};
 const work=readSkillWork(writeSkillWork({artifact:previous.artifact,reflection:previous.reflection,tasks:{independent:previous},lessonState:{teachingTransfer:'Existing classroom free response'},section:'mistakes'}));
 assert.equal(currentPracticeEvidence(key,work.tasks.independent),false);assert.equal(work.tasks.independent.artifact,previous.artifact);
 const changed=updatePracticeTask(work,'guided',{artifact:'Guided case notes'},'text');assert.equal(changed.lessonState.teachingTransfer,'Existing classroom free response');assert.equal(changed.tasks.independent.reviewed,true);assert.notEqual(packet.revision,'previous-review');
});
