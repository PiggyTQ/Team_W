import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

const {skills}=JSON.parse(fs.readFileSync(new URL('../server/skill-bank/content-web.json',import.meta.url)));
const bank=new Map(skills.map(s=>[s.career+':'+s.skill,s]));
const item=(key,id)=>bank.get(key).items.find(i=>i.id===id);
function expectFields(key,id,values){
 const row=item(key,id);
 for(const [field,value] of Object.entries(values)){
  const rule=row.scoring.fields[field];assert.ok(rule,`${id}/${field}`);
  if('numeric'in rule)assert.ok(Math.abs(value-rule.numeric)<=rule.tolerance,`${id}/${field}`);
  else assert.ok(rule.accepted.includes(value),`${id}/${field}: ${value}`);
 }
}

test('six authored skills have nine reviewed, self-contained bilingual items and balanced facets',()=>{
 assert.equal(skills.length,6);assert.equal(new Set(skills.map(s=>s.career+':'+s.skill)).size,6);
 const ids=new Set();let choices=0,fields=0;
 for(const skill of skills){
  assert.equal(skill.items.length,9);assert.equal(new Set(skill.items.map(i=>i.family)).size,9);
  for(const facet of ['interpret','diagnose','apply'])assert.equal(skill.items.filter(i=>i.facet===facet).length,3);
  for(const source of skill.sources){assert.match(source.url,/^https:\/\//);assert.equal(source.reviewedOn,'2026-11-28');}
  for(const row of skill.items){
   assert.ok(!ids.has(row.id));ids.add(row.id);assert.equal(row.reviewStatus,'reviewed');
   for(const key of ['objective','prompt','material','explanation']){
    assert.equal(row[key].length,2);assert.ok(row[key].every(s=>typeof s==='string'&&s.trim().length>0));
    assert.doesNotMatch(row[key][1],/[\u3400-\u9fff]/);
   }
   assert.ok(row.sourceIds.length&&row.sourceIds.every(id=>skill.sources.some(s=>s.id===id)));
   if(row.type==='choice'){
    choices++;assert.equal(row.options.length,3);assert.ok(row.options.some(o=>o.id===row.scoring.answer));
    assert.equal(new Set(row.options.map(o=>o.text[0])).size,3);
   }else{
    fields++;assert.equal(row.type,'fields');assert.ok(row.fields.length>=1&&row.fields.length<=4);
    assert.deepEqual(row.fields.map(f=>f.id).sort(),Object.keys(row.scoring.fields).sort());
    for(const rule of Object.values(row.scoring.fields))assert.ok(('numeric'in rule&&Number.isFinite(rule.numeric)&&rule.tolerance>=0)||(Array.isArray(rule.accepted)&&rule.accepted.length>0&&rule.accepted.every(v=>typeof v==='string')));
   }
  }
 }
 assert.equal(ids.size,54);assert.equal(choices,36);assert.equal(fields,18);
});

test('responsive artifacts combine actual repair choices and container-specific predictions',()=>{
 const cols=width=>Math.max(1,Math.floor((width+20)/(Math.min(width,220)+20)));
 expectFields('frontend:responsive-css','gallery-track-plan',{patch:'C',small:cols(180),medium:cols(460),large:cols(700)});
 expectFields('frontend:responsive-css','editor-patch-plan',{patch:'B',narrow:340<=480?'S':'T',wide:700<=480?'S':'T',scroll:'L'});
 expectFields('frontend:responsive-css','container-card-plan',{basis:'C',small:440<=600?'S':'T',large:960<=600?'S':'T',order:'H/F/P'});
});

test('browser artifacts preserve latest request and distinguish current conflict from stale success',()=>{
 const events=[{request:'RQ-B',value:'Lyra',status:200},{request:'RQ-A',value:'Orion',status:422}];
 const latest='RQ-B';let input='Lyra',owner=null,state=null;
 for(const event of events)if(event.request===latest){owner=event.request;state=event.status===200?'SUCCESS':'ERROR';}
 expectFields('frontend:browser-tests','late-autosave-order',{input,owner,state,ignored:events.find(e=>e.request!==latest).request});
 const savedBefore='Old',edited='New-Blue';
 expectFields('frontend:browser-tests','save-conflict-record',{request:'RQ-58',feedback:'CONFLICT',input:edited,saved:savedBefore});
 expectFields('frontend:browser-tests','delete-and-reread',{ref:'S-12',after:['S-11'].filter(v=>v==='S-12').length,reread:['S-11'].filter(v=>v==='S-12').length,insufficient:'B'});
});

test('transaction artifact effects are independently recomputed from reset initial states',()=>{
 const start={a:120,b:40};const success={a:start.a-30,b:start.b+30},failure={...start};
 expectFields('backend:atomicity','wallet-rollback-vector',{'success-a':success.a,'success-b':success.b,'failure-a':failure.a,'failure-b':failure.b});
 const rows=[{id:'U1',amount:12},{id:'U2',amount:-4},{id:'U3',amount:8}],valid=rows.filter(r=>r.amount>=0);
 expectFields('backend:atomicity','batch-savepoint-output',{rows:valid.length,amount:valid.reduce((n,r)=>n+r.amount,0),failed:rows.length-valid.length,state:'PARTIAL'});
 expectFields('backend:atomicity','paired-ledger-posting',{'success-rows':1,'success-balance':50+9,'failure-rows':0,'failure-balance':50});
});

test('boundary artifacts respect units, fractional rejection and endpoint inclusivity',()=>{
 const valid=n=>Number.isInteger(n)&&n>=1&&n<=5;
 expectFields('testing:boundary','ticket-decision-vector',{vector:[0,1,2,5,6,1.5].map(v=>valid(v)?'A':'R').join(','),counterexample:1.5});
 const minutes=s=>{const[h,m]=s.split(':').map(Number);return h*60+m;};
 const timeCases=['07:59','08:00','15:59','16:00'];
 expectFields('testing:boundary','reservation-time-vector',{vector:timeCases.map(t=>minutes(t)>=480&&minutes(t)<960?'A':'R').join(','),included:'08:00'});
 expectFields('testing:boundary','encoded-size-vector',{vector:['','éé','ééa','😀'].map(s=>Buffer.byteLength(s,'utf8')<=4?'A':'R').join(','),'at-limit':Buffer.byteLength('éé'),'over-limit':Buffer.byteLength('ééa')});
});

test('unit-test counterexamples distinguish supplied mutants, including case-sensitive output',()=>{
 const correct=x=>x>=0&&x<=10,mutant=x=>x>0&&x<10;
 for(const x of [0,10]){assert.notEqual(correct(x),mutant(x));expectFields('software:unit-tests','inclusive-mutant-counterexample',{input:String(x),expected:correct(x)?'T':'F',actual:mutant(x)?'T':'F'});}
 assert.equal(correct(5),mutant(5));
 const original=['Red','red'],seen=new Set(),keep=[];
 for(const v of original)if(!seen.has(v.toLowerCase())){seen.add(v.toLowerCase());keep.push(v);}
 const wrong=[...new Set(original.map(v=>v.toLowerCase()))];
 assert.notDeepEqual(keep,wrong);
 expectFields('software:unit-tests','first-spelling-preserved',{case:'B',expected:'['+keep.join(',')+']',actual:'['+wrong.join(',')+']'});
 expectFields('software:unit-tests','empty-count-rejected',{case:'A',expected:'THROW',actual:Number(''||0)});
 assert.throws(()=>{const s='';if(!/^[0-9]+$/.test(s))throw new Error('InputError');});
});

test('UAT artifacts use the explicit business gates and named decision authority',()=>{
 const allow=(role,action)=>action==='create'||role==='supervisor';
 const checks=[['agent','create'],['agent','approve'],['supervisor','approve'],['supervisor','view-own-team']];
 expectFields('delivery:uat','ticket-role-matrix',{vector:checks.map(([r,a])=>allow(r,a)?'A':'R').join(','),actor:'AG7','refund-rows':0});
 const equalityGate=100===98&&1000===980;
 expectFields('delivery:uat','migration-reconciliation-gate',{'count-gap':100-98,'amount-gap':1000-980,decision:equalityGate?'ACCEPT':'HOLD',retest:'CHK-M'});
 const paymentPass=false,openP1=1;
 expectFields('delivery:uat','release-acceptance-decision',{decision:paymentPass&&openP1===0?'ACCEPT':'HOLD',case:'PAY-2',owner:'BO5',action:'RETEST'});
});

test('independently revised families test different contracts, with controlled pending observation',()=>{
 const pending=item('frontend:browser-tests','pending-visible-state');
 assert.match(pending.material[1],/holds its response/);assert.match(pending.material[1],/first asserts/);assert.match(pending.material[1],/then explicitly releases/);
 // A running quota has a state-dependent boundary; rejected writes cannot consume it.
 let occupied=8;const outcomes=[];
 const add=n=>{const accepted=occupied+n<=10;if(accepted)occupied+=n;outcomes.push(accepted?'A':'R');};
 add(2);add(1);occupied-=3;add(3);assert.deepEqual(outcomes,['A','R','A']);assert.equal(occupied,10);
 assert.equal(item('testing:boundary','quota-state-boundary').scoring.answer,'a');
 const cap={Basic:3,Plus:5};assert.equal(4<=cap.Basic,false);assert.equal(4<=cap.Plus,true);
 assert.equal(item('testing:boundary','tier-specific-boundaries').scoring.answer,'c');
 const raw=1.1;assert.equal(raw>=0&&raw<=1,false);assert.equal(Math.round(raw)>=0&&Math.round(raw)<=1,true);
 assert.equal(item('testing:boundary','rounding-before-validation').scoring.answer,'c');
 let clock=1000;const expired=deadline=>clock>=deadline;assert.equal(expired(1005),false);clock=1005;assert.equal(expired(1005),true);
 assert.equal(item('software:unit-tests','uncontrolled-clock-flake').scoring.answer,'a');
 // Execute the author's savepoint example in a fresh, in-memory database, not learner code.
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('CREATE TABLE batches(id TEXT);CREATE TABLE details(id TEXT);BEGIN;INSERT INTO batches VALUES(\'B4\');SAVEPOINT detail_step;INSERT INTO details VALUES(\'D9\');RELEASE detail_step;ROLLBACK;');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM batches').get().n,0);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM details').get().n,0);
 }finally{db.close();}
 assert.equal(item('backend:atomicity','released-savepoint-not-commit').scoring.answer,'b');
 for(const [key,oldId]of [['testing:boundary','measured-unit-contract'],['testing:boundary','half-open-time-window'],['testing:boundary','fractional-type-gap'],['software:unit-tests','interior-cases-miss-endpoints'],['backend:atomicity','wallet-half-write']])assert.equal(item(key,oldId),undefined);
});
