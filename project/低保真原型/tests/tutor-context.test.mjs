import assert from 'node:assert/strict';
import test from 'node:test';
import {normalizeDiscussion,discussionLocalKey,startDiscussion} from '../src/discussion-contract.js';
import {practiceWorksheet} from '../src/skill-practice-workbook.js';
import {getSkillTree} from '../server/skill-trees/index.mjs';
import {projectTutorSkillContext} from '../server/agent/tutor-context.mjs';

function lessonContext(key,{section,worksheetStep,step=section?'learn':'practice',mode='guided'}={}){
 return {
  career:key.split(':')[0],intent:'learning',returnStep:step,practiceMode:mode,
  refs:[{kind:'skill',part:'context',id:key}],
  tutor:{skillId:key,...(section?{section}:{}),...(worksheetStep?{worksheetStep}:{})}
 };
}

function projected(key,position){
 const discussion=normalizeDiscussion(lessonContext(key,position));
 const [,id]=key.split(':');
 const career=discussion.career;
 const branch=getSkillTree(career).branches.find(candidate=>candidate.leaves.some(leaf=>leaf.id===id));
 const leaf=branch.leaves.find(item=>item.id===id);
 return projectTutorSkillContext({career,branch:branch.id,leaf,discussion});
}

test('Tutoring context identifies the exact current chapter, including nonstandard section IDs',()=>{
 const concepts=projected('data:sql-joins',{section:'concept'});
 const method=projected('data:sql-joins',{section:'method'});
 assert.equal(concepts.study.type,'lesson');
 assert.deepEqual(concepts.study.title,['先看多出的90元','Find the extra90']);
 assert.equal(concepts.study.chapter,1);
 assert.equal(method.study.chapter,2);
 assert.notDeepEqual(method.study.assignment,concepts.study.assignment);

 const exercise=projected('data:sql-joins',{section:'sources'});
 assert.equal(exercise.study.type,'exercise');
 assert.equal(exercise.study.chapter,5);
 assert.equal(exercise.study.practiceMode,'independent');
 assert.deepEqual(exercise.study.caseMaterials.orders,[['K',50],['L',50],['M',20]]);
 assert.doesNotMatch(JSON.stringify(exercise),/WITH per_order|correctedQuery|questions|application|lessonState|reference/i);
});

test('Focused worksheet projection contains the current public instruction and leaves solutions behind',()=>{
 const key='frontend:semantic-html';
 const position={mode:'independent',worksheetStep:2};
 const sheet=practiceWorksheet(key,position.mode);
 const projection=projected(key,position);
 const {study}=projection;
 assert.equal(study.worksheetStep,2);
 assert.deepEqual(study.caseMaterials,sheet.given);
 assert.deepEqual(study.steps,[{title:sheet.steps[1].title,assignment:sheet.steps[1].instruction}]);
 assert.ok(!JSON.stringify(projection).includes(JSON.stringify(sheet.reference)));
 const prior=lessonContext(key,{...position,worksheetStep:1}),current=lessonContext(key,position);
 assert.notEqual(discussionLocalKey({},prior),discussionLocalKey({},current));
});

test('Specialist exercises use the selected synthetic input and exclude calculated or learner state',()=>{
 const original=projected('frontend:web-vitals',{mode:'independent'});
 assert.equal(original.study.caseMaterials.height,48);
 assert.equal(original.study.caseMaterials.reserved,0);
 assert.equal(original.study.caseMaterials.delta,undefined);
 const alert=projected('ops:four-signals',{mode:'debug'});
 assert.ok(alert.study.caseMaterials.every(row=>!Object.hasOwn(row,'rate')));
 assert.deepEqual(alert.study.caseMaterials.find(row=>row.minute===10),{minute:10,requests:null,errors:null,cpu:null,p95:null});
 const sid='security:threat-model';
 const security=projected(sid,{mode:'independent'});
 assert.equal(security.study.caseMaterials,undefined);
 assert.equal(security.study.steps,undefined);
});

test('Discussion format validates tutorial selectors and grant IDs and preserves applicable public search',()=>{
 const learning=lessonContext('frontend:semantic-html',{section:'mistakes',worksheetStep:1});
 assert.throws(()=>normalizeDiscussion({...learning,tutor:{...learning.tutor,worksheetStep:13}}));
 assert.throws(()=>normalizeDiscussion({...learning,tutor:{...learning.tutor,section:'check'}}));
 assert.throws(()=>normalizeDiscussion({...learning,tutor:{...learning.tutor,skillId:'data:sql-joins'}}));
 assert.throws(()=>normalizeDiscussion({...learning,externalGrantId:'bad id'}));
 assert.equal(normalizeDiscussion({...learning,publicSearch:true}).publicSearch,undefined);
 const free={intent:'direction',career:'data',refs:[{kind:'career',id:'data',part:'profile'}]};
 const optedIn=normalizeDiscussion({...free,publicSearch:true,externalGrantId:'fixture-consent-20261201'});
 assert.equal(optedIn.publicSearch,true);
 assert.equal(optedIn.externalGrantId,'fixture-consent-20261201');
 const state={conversations:[{id:'existing',discussion:optedIn,messages:[]}],conversationId:'existing'};
 const retained=startDiscussion(state,free);
 assert.equal(retained.conversationId,'existing');
 assert.equal(retained.conversations[0].discussion.publicSearch,true);
 assert.equal(retained.conversations[0].discussion.externalGrantId,undefined);
 const optedOut=startDiscussion(retained,{...free,publicSearch:false});
 assert.equal(optedOut.conversations[0].discussion.publicSearch,undefined);
});
