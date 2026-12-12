import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {createPlatformAdmin} from '../server/platform-admin.mjs';
import {loadGuidance,loadGuidanceBaseline} from '../server/agent/library.mjs';
import {createLearningLibrary} from '../server/learning-library.mjs';
test('role isolation, immutable draft-review-publish-withdraw, stale writes, idempotent receipts and course preservation',()=>{
 const db=new DatabaseSync(':memory:');db.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);INSERT INTO users VALUES('editor'),('reviewer'),('publisher'),('student');CREATE TABLE courses(id TEXT PRIMARY KEY,title TEXT,status TEXT,content_version INTEGER,position INTEGER);CREATE TABLE course_versions(course_id TEXT,version INTEGER);INSERT INTO courses VALUES('one','test','published',1,0);INSERT INTO course_versions VALUES('one',1);");const admin=createPlatformAdmin({db});
 try{
 for(const r of ['editor','reviewer','publisher'])db.prepare('INSERT INTO platform_roles VALUES(?,?)').run(r,r);
 const cmd=(uid,type,payload,id=randomUUID())=>admin.execute(uid,{type,payload,mutationId:id});
 assert.throws(()=>admin.list('student'),e=>e.status===403);assert.throws(()=>cmd('student','knowledge.draft',{pack:loadGuidance()}),e=>e.status===403);
 const draft=cmd('editor','knowledge.draft',{pack:loadGuidance()});assert.equal(admin.currentPack(()=>({version:'fallback'})).version,'fallback');
 assert.throws(()=>cmd('publisher','knowledge.publish',{id:draft.id,revision:1,confirmation:'PUBLISH_KNOWLEDGE'}),e=>e.code==='INVALID_CONTENT_STATE');
 const reviewed=cmd('reviewer','knowledge.review',{id:draft.id,revision:1,confirmation:'REVIEW_KNOWLEDGE'});const mutationId=randomUUID(),payload={id:draft.id,revision:reviewed.revision,confirmation:'PUBLISH_KNOWLEDGE'};
 const published=cmd('publisher','knowledge.publish',payload,mutationId);assert.equal(cmd('publisher','knowledge.publish',payload,mutationId).duplicate,true);assert.equal(admin.currentPack(()=>null).chunks.length,46);
 assert.throws(()=>cmd('publisher','knowledge.withdraw',{id:draft.id,revision:1,confirmation:'WITHDRAW_KNOWLEDGE'}),e=>e.code==='VERSION_CONFLICT');
 cmd('publisher','knowledge.withdraw',{id:draft.id,revision:published.revision,confirmation:'WITHDRAW_KNOWLEDGE'});assert.equal(admin.currentPack(()=>null).chunks.length,0);
 cmd('publisher','course.status',{id:'one',revision:0,contentVersion:1,status:'retired',confirmation:'CHANGE_COURSE_STATUS'});assert.equal(db.prepare('SELECT count(*) n FROM course_versions').get().n,1);
 assert.throws(()=>cmd('publisher','course.status',{id:'one',revision:0,contentVersion:1,status:'published',confirmation:'CHANGE_COURSE_STATUS'}),e=>e.code==='VERSION_CONFLICT');
 }finally{db.close();}
});

test('the bilingual package upgrades only the untouched original baseline and honors withdrawal',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec("CREATE TABLE users(id TEXT PRIMARY KEY);INSERT INTO users VALUES('publisher');");
 const admin=createPlatformAdmin({db});
 db.prepare("INSERT INTO platform_roles VALUES('publisher','publisher')").run();
 const previous=loadGuidance(),{pack,replaces}=loadGuidanceBaseline();
 admin.seedBaseline(previous);
 const head=()=>db.prepare('SELECT pack_id,withdrawn FROM managed_knowledge_head WHERE id=1').get();
 const before=head();
 admin.seedBaseline(pack,{replaces});
 const next=head();
 assert.notEqual(next.pack_id,before.pack_id);
 assert.ok(admin.currentPack(()=>null).chunks.some(row=>row.language==='en'));
 admin.seedBaseline(pack,{replaces});
 assert.equal(head().pack_id,next.pack_id);
 assert.equal(db.prepare('SELECT count(*) n FROM managed_knowledge').get().n,2);
 admin.execute('publisher',{type:'knowledge.withdraw',mutationId:randomUUID(),payload:{id:next.pack_id,revision:1,confirmation:'WITHDRAW_KNOWLEDGE'}});
 admin.seedBaseline(pack,{replaces});
 assert.deepEqual(admin.currentPack(()=>pack).chunks,[]);
});

test('learning gap reports keep only approved topic identifiers and follow publication and review',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);INSERT INTO users VALUES('editor'),('reviewer'),('publisher'),('student');CREATE TABLE courses(id TEXT PRIMARY KEY,title TEXT,status TEXT,content_version INTEGER,position INTEGER);");
 const base=loadGuidanceBaseline().pack;
 const admin=createPlatformAdmin({db,getLearningLibrary:()=>library});
 const library=createLearningLibrary({db,loadPack:()=>admin.currentPack(()=>base),now:()=>1000});
 for(const role of ['editor','reviewer','publisher'])db.prepare('INSERT INTO platform_roles VALUES(?,?)').run(role,role);
 const command=(user,type,payload,mutationId=randomUUID())=>admin.execute(user,{type,payload,mutationId});

 assert.equal(library.reportGap({career:'frontend',skill:'email@example.test'}),null);
 assert.equal(library.reportGap({career:'frontend',skill:'private-question-slug'}),null);
 assert.equal(library.reportGap({career:'frontend',skill:'semantic-html'}),null);
 assert.equal(library.reportGap({career:'frontend',skill:'Ｒｅａｃｔ．ｊｓ',userId:'student',question:'patient private text'}),'frontend:react');
 assert.equal(library.reportGap({career:' FRONTEND ',skill:'react',userId:'another-account'}),'frontend:react');
 assert.equal(library.reportGap({career:'frontend',skill:'Vue.js'}),'frontend:vue');
 const gaps=library.listGaps();
 assert.equal(gaps.length,2);
 assert.equal(gaps.find(row=>row.id==='frontend:react').reports,2);
 const raw=JSON.stringify(db.prepare('SELECT * FROM learning_resource_gaps').all());
 assert.doesNotMatch(raw,/student|another-account|private|example\.test/);
 assert.throws(()=>admin.list('student'),error=>error.status===403);
 assert.equal(admin.list('publisher').learningGaps,undefined);
 assert.equal(admin.list('editor').learningGaps.length,2);
 assert.equal(admin.list('reviewer').learningGaps.length,2);

 const item={...library.getResource('frontend-css-flexbox'),id:'frontend-react-intro',skillIds:['react'],
  sourceId:base.sources.find(source=>source.origin?.skill==='dom-events').id};
 const pack={...base,version:'test-learning-resources-v2',learningLibrary:{items:[item]}};
 const draft=command('editor','knowledge.draft',{pack});
 const review=command('reviewer','knowledge.review',{id:draft.id,revision:1,confirmation:'REVIEW_KNOWLEDGE'});
 const status=id=>admin.list('reviewer').learningGaps.find(row=>row.id===id).status;
 assert.equal(status('frontend:react'),'open');
 const published=command('publisher','knowledge.publish',{id:draft.id,revision:review.revision,confirmation:'PUBLISH_KNOWLEDGE'});
 assert.equal(status('frontend:react'),'covered');
 assert.equal(library.reportGap({career:'frontend',skill:'React.js'}),null);

 const payload={id:'frontend:vue',confirmation:'CLOSE_LEARNING_GAP'};
 assert.throws(()=>command('editor','knowledge.gap.resolve',payload),error=>error.status===403);
 assert.throws(()=>command('reviewer','knowledge.gap.resolve',{id:payload.id}),error=>error.code==='CONFIRMATION_REQUIRED');
 const mutationId=randomUUID();
 assert.equal(command('reviewer','knowledge.gap.resolve',payload,mutationId).status,'closed');
 assert.equal(command('reviewer','knowledge.gap.resolve',payload,mutationId).duplicate,true);
 library.reportGap({career:'frontend',skill:'vue'});
 assert.equal(status('frontend:vue'),'closed');
 assert.equal(library.listGaps().find(row=>row.skill==='vue').reports,1);
 command('publisher','knowledge.withdraw',{id:draft.id,revision:published.revision,confirmation:'WITHDRAW_KNOWLEDGE'});
 assert.equal(status('frontend:react'),'open');
});
