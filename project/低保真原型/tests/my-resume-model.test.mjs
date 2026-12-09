import test from 'node:test';
import assert from 'node:assert/strict';
import {scenarioState} from '../src/model.js';
import {resumeStudioDraft} from '../src/report-studio-model.js';
import {prepareResumeReview, saveReviewedMaterials} from '../src/material-review-model.js';
import {experienceCandidate} from '../src/experience-writing-model.js';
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
  assert.equal(doc.skills, '');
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
  for (const field of ['email','languages','summary','certifications']) assert.equal(deselected[field], '');
  assert.equal(deselected.skills, 'Edited tools');
  assert.equal(deselected.education[0].major, 'Edited major');
  assert.equal(deselected.projects[0].title, 'Edited project');
  const restored = {...state,claims:state.claims.map(row => ({...row,version:3,withdrawnThrough:1})),
    education:state.education.map(row => ({...row,version:3,withdrawnThrough:1})),
    resumeProfile:{...state.resumeProfile,version:3,withdrawnThrough:1}};
  assert.deepEqual(buildMyResumeDocument(restored, edited), {...before,skills:'Edited tools'});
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

test('current template follows confirmed assessment records past old selections and excludes awards from skills', () => {
  const {state, draft} = importMaterials();
  const project = {...state.claims[0], id:'new-project', type:'科研成果', title:'新确认项目', text:'项目背景：校核历史记录\n具体行动：比较样本\n结果与进展：得到汇总表', contribution:''};
  const award = {id:'award', status:'已确认', type:'荣誉奖项', title:'设计大奖', text:'设计大奖', skill:'Illustrator'};
  const current = {...state,
    educationBackground:{entry1:' 样本大学 ', entry2:'旧学校记录'},
    education:[...state.education,{id:'next-school',school:'新确认学校',status:'已确认'},
      {id:'withdrawn-school',school:'已撤回学校',status:'已撤回'}],
    claims:[...state.claims,project,award,{...project,id:'pending',title:'待确认项目',status:'待确认'}],
    preferences:{...state.preferences,capabilityMastery:{SQL:true,Python:false,'数据质量':true,'不存在技能':true}}
  };
  const selected = {...draft, claimIds:[...draft.claimIds,award.id], placements:{[project.id]:'honors',[award.id]:'projects'},
    templateEdits:{fields:{skills:{value:'原奖项技能回填',refs:[JSON.stringify(['claim',award.id,0])]}}}};
  const doc = buildMyResumeDocument(current, selected);
  assert.deepEqual(doc.education.map(row=>row.school),['样本大学','新确认学校','旧学校记录']);
  assert.deepEqual(doc.projects.map(row=>row.title),['调查整理','新确认项目']);
  assert.deepEqual(doc.projects[1],{id:project.id,title:project.title,goal:'校核历史记录',contribution:'比较样本',result:'得到汇总表'});
  assert.equal(doc.skills,'SQL\n数据质量');
  assert.equal(buildMyResumeDocument(current,selected,'en').skills,'SQL\nData quality');
  assert.equal(doc.certifications,'Data Analysis Certificate');
  const editedDoc = {...doc,education:doc.education.map(row=>row.id==='education-note-entry2'?{...row,school:'简历旧校名称'}:row),
    skills:'SQL\n自填技能'};
  const edited = {...selected,...saveMyResumeEdits(current,selected,doc,editedDoc)};
  const reassessed = {...current, preferences:{capabilityMastery:{SQL:false,Python:true,'数据质量':true}}};
  const refreshed = buildMyResumeDocument(reassessed,edited);
  assert.equal(refreshed.skills,'自填技能\nPython');
  assert.equal(refreshed.education[2].school,'简历旧校名称');
  assert.equal(current.educationBackground.entry2,'旧学校记录');
});

test('confirmed guided project fields persist separately and legacy project text stays readable', () => {
  const state = scenarioState('PT01');
  const claim = experienceCandidate({title:'调研项目',type:'课程项目',entryMode:'guided',contribution:'清洗数据',
    guidedParts:{context:'核对问卷',action:'整理数据',outcome:'生成报告'}});
  const saved = saveReviewedMaterials(state,{mode:'manual',action:'confirm',claim}).state;
  const legacy = {...saved,claims:[...saved.claims,{id:'old',type:'课程项目',status:'已确认',
    title:'原有记录',text:'未分段的原文',contribution:'原贡献'}]};
  const doc = buildMyResumeDocument(legacy,resumeStudioDraft(legacy));
  assert.deepEqual(doc.projects,[{id:saved.claims[0].id,title:'调研项目',goal:'核对问卷',contribution:'整理数据\n清洗数据',result:'生成报告'},
    {id:'old',title:'原有记录',goal:'未分段的原文',contribution:'原贡献',result:''}]);
});

test('legacy resume bullets separate context, responsibility and reported outcomes without changing the source', () => {
  const state = scenarioState('PT01');
  const project = {id:'legacy-prose',title:'合成图计算实验室',type:'科研成果',status:'已确认',origin:'PDF 本机提取',
    text:['合成图计算实验室 实验室成员',
      '• 在实验室参与图计算研',
      '究。负责构建数据拓扑与特征提取，基于 PyTorch 复现模型。',
      '• 主导消融实验与结果可视化，模型性能较基线提升',
      'X%。参与记录撰写与组会汇报。',
      '• 成果：交付可视化报告。'].join('\n')};
  state.claims = [project];
  const originalText = project.text;
  const draft = resumeStudioDraft(state);
  const before = buildMyResumeDocument(state, draft);
  assert.deepEqual(before.projects[0],{
    id:project.id,title:project.title,
    goal:'合成图计算实验室 实验室成员\n在实验室参与图计算研究。',
    contribution:'负责构建数据拓扑与特征提取，基于 PyTorch 复现模型。\n主导消融实验与结果可视化\n参与记录撰写与组会汇报。',
    result:'模型性能较基线提升 X%。\n交付可视化报告。'
  });
  const saved = {...draft,templateEdits:{projects:[{id:project.id,ref:JSON.stringify(['claim',project.id,0]),
    values:{goal:'本人已经保存的项目说明',contribution:''}}]}};
  const current = buildMyResumeDocument(state, saved);
  assert.deepEqual(current.projects[0],{...before.projects[0],goal:'本人已经保存的项目说明',contribution:''});
  const changed = {...current,projects:[{...current.projects[0],result:'简历手改成果'}]};
  const patch = saveMyResumeEdits(state,saved,current,changed);
  assert.deepEqual(buildMyResumeDocument(state,{...saved,...patch}),changed);
  assert.equal(state.claims[0].text,originalText);
});

test('explicit headings control project fields and planned or third-party work stays unclassified', () => {
  const state = scenarioState('PT01');
  state.claims = [
    {id:'labelled',title:'Test dashboard',type:'自主作品',status:'已确认',
      text:'Test dashboard\nObjective: Improve accuracy if more samples are collected.\nResponsibilities\n- Led review.\n- Implemented checks.\nResults: Accuracy increased from 89.5% to 94%.'},
    {id:'unlabelled',title:'准备中的方案',type:'课程项目',status:'已确认',
      text:'该方案用于整理存量资料。本人负责抽样。团队负责维护原系统。模型性能预计提升 10%。最终交付原型是课程目标。'},
    {id:'wrapped',title:'旧版导入项目',type:'课程项目',status:'已确认',origin:'PDF 本机提取',
      text:'旧版导入项目\n负责图数据建\n模与测试。\n准确率较基线提升\n8%。'}
  ];
  const doc = buildMyResumeDocument(state,resumeStudioDraft(state),'en');
  assert.deepEqual(doc.projects.map(({goal,contribution,result})=>({goal,contribution,result})),[
    {goal:'Improve accuracy if more samples are collected.',contribution:'Led review.\nImplemented checks.',
      result:'Accuracy increased from 89.5% to 94%.'},
    {goal:'该方案用于整理存量资料。\n团队负责维护原系统。模型性能预计提升 10%。最终交付原型是课程目标。',contribution:'本人负责抽样。',result:''},
    {goal:'',contribution:'负责图数据建模与测试。',result:'准确率较基线提升 8%。'}
  ]);
});

test('competition awards belong to the same project results and leave the team role and tasks separate', () => {
  const state = scenarioState('PT01');
  const title = '合成计算机设计大赛';
  state.claims = [
    {id:'contest',title,type:'竞赛项目',status:'已确认',origin:'PDF 本机提取',
      text:`${title} | 全国三等奖\n团队成员\n使用 LangChain 参与应用流程搭建；\n独立完成原型测试。\n成果：提交评审报告。\n计划争取省赛一等奖。`},
    {id:'runner-up',title:'Campus Design Contest｜National Second Prize｜Team member',type:'课程项目',status:'已确认',
      text:'Campus Design Contest｜National Second Prize｜Team member\nUsed Python to build the prototype.'},
    {id:'standalone',title:'专题设计',type:'竞赛项目',status:'已确认',
      text:'参与原型设计。团队获得全国三等奖。\n校赛金奖\n奖项：省赛二等奖'},
    {id:'unrelated',title:'荣誉原记录',type:'荣誉奖项',status:'已确认',text:'志愿服务优秀奖'}
  ];
  const draft = resumeStudioDraft(state);
  const doc = buildMyResumeDocument(state,draft);
  assert.deepEqual(doc.projects,[
    {id:'contest',title,goal:'团队成员\n计划争取省赛一等奖。',contribution:'使用 LangChain 参与应用流程搭建；\n独立完成原型测试。',
      result:'全国三等奖\n提交评审报告。'},
    {id:'runner-up',title:'Campus Design Contest',goal:'Team member',contribution:'Used Python to build the prototype.',
      result:'National Second Prize'},
    {id:'standalone',title:'专题设计',goal:'',contribution:'参与原型设计。',result:'团队获得全国三等奖。\n校赛金奖\n省赛二等奖'}
  ]);
  assert.equal(doc.certifications,'');
  const override = {...doc,projects:[{...doc.projects[0],result:'比赛原奖项经本人核对'},...doc.projects.slice(1)]};
  const edited = {...draft,...saveMyResumeEdits(state,draft,doc,override)};
  assert.deepEqual(buildMyResumeDocument(state,edited),override);
});
