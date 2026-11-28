import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

const bank=JSON.parse(fs.readFileSync(new URL('../server/skill-bank/content-data.json',import.meta.url),'utf8'));
const skills=new Map(bank.skills.map(s=>[s.career+':'+s.skill,s]));
const all=bank.skills.flatMap(s=>s.items),items=new Map(all.map(q=>[q.id,q]));
const checkNumber=(id,field,actual)=>{const rule=items.get(id).scoring.fields[field];assert.ok(Math.abs(actual-rule.numeric)<=rule.tolerance,`${id}/${field}: ${actual} versus ${rule.numeric}`);};
const checkText=(id,field,actual)=>assert.ok(items.get(id).scoring.fields[field].accepted.includes(actual),`${id}/${field}: ${actual}`);
const pair=value=>assert.ok(Array.isArray(value)&&value.length===2&&value.every(s=>typeof s==='string'&&s.trim())&&!/[\u3400-\u9fff]/.test(value[1]),JSON.stringify(value));

test('data pilot has six scoped skills, three coverage slots and distinct authored scenario families',()=>{
 assert.equal(skills.size,6);assert.equal(all.length,54);assert.equal(items.size,54);
 assert.deepEqual([...skills.keys()],['data:metric-definition','data:sql-joins','ai:split-leakage','security:authorization','ops:signal-triage','engineering:backfills']);
 for(const s of bank.skills){
  pair(s.title);pair(s.scope);assert.equal(s.items.length,9);assert.equal(new Set(s.items.map(q=>q.family)).size,9);
  assert.deepEqual(['interpret','diagnose','apply'].map(f=>s.items.filter(q=>q.facet===f).length),[3,3,3]);
  for(const source of s.sources){assert.equal(new URL(source.url).protocol,'https:');assert.equal(source.reviewedOn,'2026-11-28');}
  for(const q of s.items){
   for(const k of ['objective','prompt','material','explanation'])pair(q[k]);
   assert.equal(q.difficulty,'core');assert.equal(q.reviewStatus,'reviewed');assert.equal(q.revision,1);
   assert.ok(q.sourceIds.length&&q.sourceIds.every(id=>s.sources.some(x=>x.id===id)));
   if(q.type==='choice'){
    assert.equal(q.options.length,3);assert.ok(q.options.some(o=>o.id===q.scoring.answer));q.options.forEach(o=>pair(o.text));
   }else if(q.type==='fields'){
    assert.ok(q.fields.length>=1&&q.fields.length<=4);assert.deepEqual(q.fields.map(f=>f.id).sort(),Object.keys(q.scoring.fields).sort());
    for(const f of q.fields){pair(f.label);pair(f.placeholder);const r=q.scoring.fields[f.id];assert.ok(r.accepted?.length||(Number.isFinite(r.numeric)&&Number.isFinite(r.tolerance)&&r.tolerance>=0));}
   }else assert.equal(q.type,'sql');
  }
 }
 // The published interpretation and diagnosis questions do not all hide the key in the first position.
 assert.deepEqual([...new Set(all.filter(q=>q.type==='choice').map(q=>q.scoring.answer))].sort(),['a','b','c']);
});

test('bank material is not a verbatim copy of a displayed teaching or practice material',()=>{
 const files=['data-ai.json','security-ops.json'];
 const texts=new Set();function visit(x){if(typeof x==='string')texts.add(x);else if(x&&typeof x==='object')Object.values(x).forEach(visit);}
 for(const f of files)visit(JSON.parse(fs.readFileSync(new URL('../src/skill-teaching/'+f,import.meta.url),'utf8')));
 for(const f of ['skill-career-practice-data.json','skill-practice-overrides.json'])visit(JSON.parse(fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8')));
 for(const q of all)assert.ok(!texts.has(q.material[0])&&!texts.has(q.material[1]),q.id);
});

function run(q,query){const db=new DatabaseSync(':memory:');try{db.exec(q.scoring.sql.seed);const st=db.prepare(query),columns=st.columns().map(c=>c.name),rows=st.all().map(r=>columns.map(c=>r[c]));return{columns,rows};}finally{db.close();}}
test('all three SQL reference outputs are produced by actual SQLite; characteristic wrong joins fail',()=>{
 const sqls=all.filter(q=>q.type==='sql');assert.equal(sqls.length,3);
 for(const q of sqls){const out=run(q,q.scoring.sql.query);assert.deepEqual(out.columns,q.scoring.sql.columns,q.id);assert.deepEqual(out.rows,q.scoring.sql.rows,q.id);}
 const books=items.get('library-active-loans');
 const alternative='SELECT b.id AS book_id,(SELECT COUNT(*) FROM loans l WHERE l.book_id=b.id AND l.returned=0) AS active_loans FROM books b ORDER BY b.id';
 assert.deepEqual(run(books,alternative).rows,books.scoring.sql.rows);
 assert.notDeepEqual(run(books,"SELECT b.id AS book_id,COUNT(l.id) AS active_loans FROM books b LEFT JOIN loans l ON b.id=l.book_id WHERE l.returned=0 GROUP BY b.id ORDER BY b.id").rows,books.scoring.sql.rows);
 const clinics=items.get('clinic-distinct-patients');assert.notDeepEqual(run(clinics,clinics.scoring.sql.query.replace('COUNT(DISTINCT v.patient_id)','COUNT(v.patient_id)')).rows,clinics.scoring.sql.rows);
 const regional=items.get('regional-composite-key');assert.notDeepEqual(run(regional,regional.scoring.sql.query.replace('t.region=d.region AND ', '')).rows,regional.scoring.sql.rows);
});

test('metric answer tables are independently reproduced from counted entities and stated cohorts',()=>{
 checkNumber('branch-ratio-weighting','passes',18+6);checkNumber('branch-ratio-weighting','eligible',20+30);checkNumber('branch-ratio-weighting','rate',(18+6)/(20+30)*100);
 const confirmed=new Set(['P1','P2','P3']),present=new Set(['P1','P1','P3','P4'].filter(x=>confirmed.has(x)));
 checkNumber('attendance-person-artifact','eligible',confirmed.size);checkNumber('attendance-person-artifact','attended',present.size);checkNumber('attendance-person-artifact','rate',present.size/confirmed.size*100);
 const defects=[['U2','scratch'],['U2','crack'],['U7','size']];checkNumber('inspection-unit-artifact','events',defects.length);checkNumber('inspection-unit-artifact','units',new Set(defects.map(r=>r[0])).size);checkNumber('inspection-unit-artifact','rate',new Set(defects.map(r=>r[0])).size/10*100);
 const contracts=[['C1',11,true],['C2',11,false],['C3',12,true],['C4',11,true],['C5',10,true]],cohort=contracts.filter(r=>r[1]===11);
 checkNumber('renewal-cohort-artifact','denominator',cohort.length);checkNumber('renewal-cohort-artifact','numerator',cohort.filter(r=>r[2]).length);checkNumber('renewal-cohort-artifact','rate',cohort.filter(r=>r[2]).length/cohort.length*100);
 checkNumber('lookup-nonunique-expansion','rows',2+1);checkNumber('lookup-nonunique-expansion','amount',40*2+70);
 checkNumber('count-star-null-row','a',2);checkNumber('count-star-null-row','b',0);checkNumber('two-child-products','rows',2*3);checkNumber('two-child-products','tickets',30+50);checkNumber('two-child-products','cost',10+20+5);
});

test('cutoff, group and preprocessing manifests obey the independent split boundary',()=>{
 const cutoff=Date.parse('2026-11-20T00:00:00Z'),rows=[['Q1','18T08:00','19T12:00'],['Q2','19T09:00','21T10:00'],['Q3','20T08:00','21T09:00'],['Q4','17T08:00','18T09:00']];
 const eligible=rows.filter(r=>Date.parse('2026-11-'+r[1]+':00Z')<cutoff&&Date.parse('2026-11-'+r[2]+':00Z')<=cutoff).map(r=>r[0]);
 checkText('cutoff-row-eligibility','train',eligible.sort().join(','));checkText('cutoff-row-eligibility','exclude',rows.filter(r=>!eligible.includes(r[0])).map(r=>r[0]).join(','));
 const grouped=[['R1','A'],['R2','B'],['R3','A'],['R4','C'],['R5','B'],['R6','D']],train=grouped.filter(r=>['A','C'].includes(r[1])),heldout=grouped.filter(r=>['B','D'].includes(r[1]));
 checkText('group-assignment-manifest','train',train.map(r=>r[0]).join(','));checkText('group-assignment-manifest','test',heldout.map(r=>r[0]).join(','));checkNumber('group-assignment-manifest','overlap',new Set(train.map(r=>r[1]).filter(g=>heldout.some(r=>r[1]===g))).size);
 const mean=[2,6,10].reduce((a,b)=>a+b)/3;checkNumber('fit-transform-manifest','mean',mean);checkNumber('fit-transform-manifest','e-one',14-mean);checkNumber('fit-transform-manifest','e-two',0-mean);
 checkNumber('training-imputation-fit','mean',(4+8)/2);checkNumber('training-imputation-fit','fill',(4+8)/2);
});

test('allow/deny matrices enforce action, tenant, object and exclusive validity end',()=>{
 const documents=[{actor:'A',owner:'A',action:'read',shared:false},{actor:'A',owner:'B',action:'edit',shared:true},{actor:'A',owner:'B',action:'read',shared:true},{actor:'A',owner:'A',action:'delete',shared:false}];
 documents.forEach((r,i)=>checkText('document-action-matrix','r'+(i+1),(['read','edit'].includes(r.action)&&(r.actor===r.owner||(r.shared&&r.action==='read')))?'allow':'deny'));
 const tenants=[['TA','TA','member',true],['TA','TB','member',false],['TB','TB','admin',false],['TB','TA','admin',false]];
 tenants.forEach(([subject,object,role,own],i)=>checkText('tenant-key-access-matrix','r'+(i+1),subject===object&&(role==='admin'||own)?'allow':'deny'));
 const temp=[[600,'staging','read'],[660,'staging','read'],[630,'production','read'],[630,'staging','edit']];
 temp.forEach(([minute,env,action],i)=>checkText('temporary-grant-boundaries','r'+(i+1),minute>=600&&minute<660&&env==='staging'&&action==='read'?'allow':'deny'));
});

test('service triage tables preserve denominators, traffic gates and consecutive periods',()=>{
 checkNumber('route-weighted-error-rate','requests',4000+100);checkNumber('route-weighted-error-rate','failures',40+20);checkNumber('route-weighted-error-rate','rate',(40+20)/(4000+100)*100);
 const buckets=[[600,6],[600,24],[600,30],[100,10],[600,24]];let streak=0,first;
 buckets.forEach(([n,e],i)=>{streak=n>=500&&e/n>0.03?streak+1:0;if(streak>=2&&!first)first='m'+(i+1);});checkText('sustained-route-gate','first',first);checkNumber('sustained-route-gate','rate',30/600*100);
 checkNumber('latency-event-budget','a',1900/(1900+100)*100);checkNumber('latency-event-budget','b',940/(940+60)*100);checkText('latency-event-budget','route','B');
 checkNumber('probe-business-scope','denominator',760+40);checkNumber('probe-business-scope','rate',40/(760+40)*100);checkNumber('probe-business-scope','probe-failures',100);
});

test('backfill artifacts propagate both corrections and preserve replacement on rerun',()=>{
 const delta=new Map([[16,8],[17,-3]]);for(const day of [15,16,17,18])checkNumber('two-corrections-window-artifact','d'+day,20+(delta.get(day-1)||0)+(delta.get(day)||0));
 checkNumber('ratio-backfill-recompute','success',4+3);checkNumber('ratio-backfill-recompute','eligible',12+20);checkNumber('ratio-backfill-recompute','rate',(4+3)/(12+20)*100);checkText('ratio-backfill-recompute','version','v2');
 const old=[{rows:3,amount:60},{rows:2,amount:50}],replacement=[{rows:2,amount:40},{rows:3,amount:65}],sum=r=>r.reduce((n,x)=>n+x.amount,0);
 checkNumber('partition-replacement-reconciliation','rows',replacement.reduce((n,x)=>n+x.rows,0));checkNumber('partition-replacement-reconciliation','amount',sum(replacement));checkNumber('partition-replacement-reconciliation','delta',sum(replacement)-sum(old));checkNumber('partition-replacement-reconciliation','rerun',sum(replacement));
});
