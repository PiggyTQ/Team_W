import test from 'node:test';
import assert from 'node:assert/strict';
import {scenarioState} from '../src/model.js';
import {resumeStudioDraft} from '../src/report-studio-model.js';
import {prepareResumeReview, saveReviewedMaterials} from '../src/material-review-model.js';
import {buildMyResumeDocument, saveMyResumeEdits} from '../src/my-resume-model.js';
import {saveResumeProfile,withdrawResumeProfile} from '../src/resume-content-model.js';

const original = [
  '姓名：许宁', '求职意向  研究助理', '电话：13800000001  邮箱：ning@example.test',
  '微信号：resume-research | 个人主页：https://example.test',
  '教育背景', '样本大学', '专业：统计学', '本科 2023.09 至今',
  '项目', '项目名称：调查整理', '项目目标：核对问卷。', '本人贡献：本人负责录入答卷。', '成果：交付调查汇总表。',
  'Skills', 'Spreadsheets', 'Languages', 'French (B2)',
  'Certifications', 'Data Analysis Certificate', 'Profile', 'I design surveys.'
].join('\n');

function importMaterials() {
  const review = prepareResumeReview(original);
  const {state} = saveReviewedMaterials(scenarioState('PT01'), {
    mode:'import', action:'confirm', source:{text:original},
    contact:review.contact, education:review.education,
    claims:[...review.claims, ...review.supplements], awards:[]
  });
  return {state, draft:resumeStudioDraft(state)};
}

test('registered upload sections remain optional and feed the two templates after confirmation', () => {
  const review = prepareResumeReview(original);
  assert.equal(review.supplements.length, 4);
  assert.ok(review.supplements.every(row => !row.selected));
  const empty = scenarioState('PT01');
  const archived = saveReviewedMaterials(empty, {mode:'import', action:'archive', source:{text:original}}).state;
  const blank = buildMyResumeDocument(archived, resumeStudioDraft(archived));
  assert.equal(blank.skills, '');
  assert.equal(blank.name, '');
  assert.deepEqual(blank.projects, []);
  const {state, draft} = importMaterials();
  const doc = buildMyResumeDocument(state, draft);
  assert.equal(doc.name, '许宁');
  assert.equal(doc.target, '研究助理');
  assert.equal(doc.portfolio, 'https://example.test | 微信：resume-research');
  assert.equal(state.resumeProfile.wechat, 'resume-research');
  assert.equal(state.resumeProfile.targetRole, '研究助理');
  assert.ok(!state.claims.some(row => /研究助理|resume-research/.test(row.text)));
  const job = {id:'job-chosen',title:'另选岗位'};
  assert.equal(buildMyResumeDocument({...state,jobs:[job]}, {...draft,target:job.id}).target, '另选岗位');
  assert.equal(doc.phone, '13800000001');
  assert.equal(doc.email, 'ning@example.test');
  assert.equal(doc.education[0].school, '样本大学');
  assert.equal(doc.education[0].dates, '2023-09 – 至今');
  assert.equal(buildMyResumeDocument(state, draft, 'en').education[0].dates, '2023-09 – Present');
  assert.equal(doc.projects[0].title, '调查整理');
  assert.equal(doc.projects[0].goal, '核对问卷。');
  assert.equal(doc.projects[0].contribution, '本人负责录入答卷。');
  assert.equal(doc.projects[0].result, '交付调查汇总表。');
  assert.equal(doc.skills, 'Spreadsheets');
  assert.equal(doc.languages, 'French (B2)');
  assert.equal(doc.certifications, 'Data Analysis Certificate');
  assert.equal(doc.summary, 'I design surveys.');
});

test('English header and combined international contact line import without swallowing adjacent fields', () => {
  const text = 'Taylor Dean\nTarget Role  Data Analyst\n+1 (617) 555-0137 | taylor@example.test | https://example.test\nEducation\nSample University';
  const review = prepareResumeReview(text);
  assert.equal(review.contact.name, 'Taylor Dean');
  assert.equal(review.contact.email, 'taylor@example.test');
  assert.equal(review.contact.phone, '+1 (617) 555-0137');
  assert.equal(review.contact.portfolio, 'https://example.test');
  assert.equal(review.contact.targetRole, 'Data Analyst');
  assert.deepEqual(review.supplements, []);
});

test('WeChat and target follow confirmed contact selection and withdrawal, with URL validation intact', () => {
  const {state,draft} = importMaterials();
  const updated = saveResumeProfile(state,{...state.resumeProfile,wechat:'project-test',confirmed:true});
  assert.equal(buildMyResumeDocument(updated,draft,'en').portfolio,'https://example.test | WeChat: project-test');
  assert.equal(buildMyResumeDocument(updated,draft).target,'研究助理');
  assert.throws(()=>saveResumeProfile(updated,{...updated.resumeProfile,portfolio:'not-a-url',confirmed:true}),/http/);
  for (const doc of [buildMyResumeDocument(updated,{...draft,includeProfile:false}),
    buildMyResumeDocument(withdrawResumeProfile(updated),draft)]) {
    assert.equal(doc.portfolio,'');
    assert.equal(doc.target,'');
  }
});

test('edits round trip without overwriting a source, and other source fields update', () => {
  const {state,draft} = importMaterials();
  const before = buildMyResumeDocument(state, draft);
  const after = structuredClone(before);
  after.education[0].details = 'Applied Statistics';
  after.projects[0].goal = 'Inspect returned questionnaires.';
  after.projects.push({id:'manual-new',title:'Manual project',goal:'',contribution:'',result:''});
  after.phone = '';
  const edited = {...draft,...saveMyResumeEdits(state, draft, before, after)};
  assert.deepEqual(buildMyResumeDocument(state, edited), after);
  assert.equal(state.resumeProfile.phone, before.phone);
  const revised = {...state,education:state.education.map(row => ({...row,school:'Another school'}))};
  const refreshed = buildMyResumeDocument(revised, edited);
  assert.equal(refreshed.education[0].school, 'Another school');
  assert.equal(refreshed.education[0].details, 'Applied Statistics');
  const cleared = {...refreshed, education:[], projects:[]};
  const deleted = {...edited,...saveMyResumeEdits(revised, edited, refreshed, cleared)};
  assert.deepEqual(buildMyResumeDocument(revised, deleted), cleared);
});

test('edited fields and rows based on removed sources cannot reappear after withdrawal', () => {
  const {state,draft} = importMaterials();
  const before = buildMyResumeDocument(state, draft);
  const after = structuredClone(before);
  after.email = 'new@example.test';
  after.skills = 'Edited tools';
  after.languages = 'Edited language';
  after.summary = 'Edited statement';
  after.certifications = 'Edited certification';
  after.projects[0].title = 'Edited project';
  after.education[0].major = 'Edited major';
  const edited = {...draft,...saveMyResumeEdits(state, draft, before, after)};
  const deselected = buildMyResumeDocument(state, {...edited,includeProfile:false,claimIds:[],educationIds:[]});
  for (const field of ['email','skills','languages','summary','certifications']) assert.equal(deselected[field], '');
  assert.deepEqual(deselected.education, []);
  assert.deepEqual(deselected.projects, []);
  const restored = {...state,claims:state.claims.map(row => ({...row,version:3,withdrawnThrough:1})),
    education:state.education.map(row => ({...row,version:3,withdrawnThrough:1})),
    resumeProfile:{...state.resumeProfile,version:3,withdrawnThrough:1}};
  assert.deepEqual(buildMyResumeDocument(restored, edited), before);
});

test('a stale edit cannot overwrite a newer source and a handmade document can be filled from empty', () => {
  const {state,draft} = importMaterials();
  const before = buildMyResumeDocument(state, draft);
  const changed = {...state,resumeProfile:{...state.resumeProfile,name:'New name'}};
  assert.throws(() => saveMyResumeEdits(changed, draft, before, {...before,phone:'123'}), /重新打开/);
  const empty = scenarioState('PT01');
  const start = resumeStudioDraft(empty);
  const blank = buildMyResumeDocument(empty, start);
  const handwritten = {...blank,name:'A',target:'Research',summary:'I design surveys.',
    education:[{id:'manual-school',school:'School',dates:'',degree:'',major:'',details:''}]};
  const filled = {...start,...saveMyResumeEdits(empty, start, blank, handwritten)};
  assert.deepEqual(buildMyResumeDocument(empty, filled), handwritten);
});
