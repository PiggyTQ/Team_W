import test from 'node:test';
import assert from 'node:assert/strict';
import {scenarioState,confirmed} from '../src/model.js';
import {resumeSegments,storeResumeImport,resumeLibrary,setCurrentResume,validateResumeFile} from '../src/resume-import-model.js';
import {prepareResumeReview,reflowPdfExperience,RESUME_REVIEW_VERSION,saveReviewedMaterials} from '../src/material-review-model.js';
import {purgePrivateMaterials} from '../src/alignment-model.js';
import {normalizeWorkspaceRoute} from '../src/route-model.js';
const text='联系方式\ndemo@example.test\n教育经历\n合成大学\n项目经历\n本人编写查询说明。\n专业技能\nSQL（自述）';
const draft=()=>({title:'合成简历',text,fileName:'合成.pdf',fingerprint:'synthetic',segments:resumeSegments(text),target:'job-a'});
test('真实原文按标题保留，联系方式与教育不默认进入经历候选',()=>{const parts=resumeSegments(text);assert.equal(parts.length,4);assert.deepEqual(parts.filter(c=>c.selected).map(c=>c.type),['课程项目']);assert.equal(parts[2].text,'本人编写查询说明。');assert.equal(parts[2].skill,'未知');assert.equal(parts[2].contribution,'');assert.equal(resumeSegments('尚无标题的简历原文')[0].selected,false);});
test('导入只追加待确认材料，不更改确认记录、画像或主目标',()=>{const s=scenarioState('PT05'),next=storeResumeImport(s,draft(),{addCandidates:true});assert.deepEqual(confirmed(next),confirmed(s));assert.equal(next.claims.at(-1).text,'本人编写查询说明。');assert.equal(next.claims.at(-1).status,'待确认');assert.equal(next.profileVersion,s.profileVersion);assert.equal(next.goal,s.goal);assert.equal(next.currentResumeByTarget,undefined);assert.throws(()=>storeResumeImport(next,draft()),/相同原稿/);});
test('各目标的当前简历互不覆盖，失效依据不能选为当前',()=>{let s=storeResumeImport(scenarioState('PT05'),draft());const a=resumeLibrary(s)[0];s=setCurrentResume(s,a.key);s=storeResumeImport(s,{...draft(),target:'job-b'});const b=resumeLibrary(s).find(r=>r.target==='job-b');s=setCurrentResume(s,b.key);assert.equal(s.currentResumeByTarget['job-a'],a.key);assert.equal(s.currentResumeByTarget['job-b'],b.key);const invalid={...s,resumes:[{id:'bad',target:'job-a',claimIds:['removed'],facts:[],educationFacts:[]}]};assert.throws(()=>setCurrentResume(invalid,'saved:bad'),/依据不可用/);assert.throws(()=>storeResumeImport(s,{...draft(),target:'removed'}),/岗位已不可用/);});
test('文件格式、大小、空文、候选空白和新页签边界',()=>{assert.throws(()=>validateResumeFile({name:'x.docx',size:20}),/PDF/);assert.throws(()=>validateResumeFile({name:'x.pdf',size:0}),/非空/);assert.throws(()=>validateResumeFile({name:'x.pdf',size:11*1024*1024}),/10 MB/);assert.throws(()=>storeResumeImport(scenarioState('PT05'),{...draft(),title:''}),/名称/);assert.throws(()=>storeResumeImport(scenarioState('PT05'),{...draft(),segments:[{selected:true,title:'x',text:''}]},{addCandidates:true}),/不能为空/);assert.equal(normalizeWorkspaceRoute('/assessment?tab=当前简历').invalidTab,false);assert.equal(normalizeWorkspaceRoute('/assessment?tab=我的简历').to,'/assessment?tab=%E5%BD%93%E5%89%8D%E7%AE%80%E5%8E%86');});
test('删除本人资料会清除原稿、导入草稿和当前版本指针',()=>{const s=storeResumeImport(scenarioState('PT05'),draft(),{addCandidates:true});s.resumeImportDraft=draft();const selected=setCurrentResume(s,resumeLibrary(s)[0].key),clean=purgePrivateMaterials(selected);assert.equal(clean.resumeImports,undefined);assert.equal(clean.resumeImportDraft,undefined);assert.equal(clean.currentResumeByTarget,undefined);assert.equal(clean.claims.length,0);assert.equal(clean.resumes.length,0);});
test('先保存原稿后再整理不重复存档，跨目标重复选段不重复生成候选',()=>{let s=storeResumeImport(scenarioState('PT05'),draft());const record=s.resumeImports[0];s=storeResumeImport(s,{...draft(),existingId:record.id},{addCandidates:true});assert.equal(s.resumeImports.length,1);assert.equal(s.claims.length,3);assert.equal(s.resumeImports[0].candidateIds.length,1);s=storeResumeImport(s,{...draft(),target:'job-b'},{addCandidates:true});assert.equal(s.resumeImports.length,2);assert.equal(s.claims.length,3);assert.equal(s.resumeImports[1].candidateIds.length,0);});

test('版式符号、换行和编号详情不会把联系资料、技能、奖项或正文误拆成经历',()=>{
 const raw=[
  '示 例 人','样例大学','● 基本信息','• 邮箱： learner@example.test',
  '● 专业技能','• 表格、设计工具','● 奖项荣誉','• 样例奖学金','• 模拟设计大赛二等','奖',
  '• 2026 年信息应用赛','区域三等奖',
  '◉ 教育背景','样例大学 工程学院｜信息技术｜','本科在读 2023.09 — 至今',
  '• 累计绩点：3.8','• 排名：专业前 5%','• 主修课程：数据结','构、计算机基础',
  '◉ 科研经历','数字交互实验室 研究助理','• 整理测试输入与可视化结果','Y% 仍待复核。',
  '◉ 竞赛与项目经历','校际交互大赛｜二等奖','团队成员','• 负责界面检查。',
  '服务设计赛｜三等奖','团队成员','• 整理访问记录。','1. 负责整理问题清单。','2. 完成了反馈复核。',
  '◉ 个人陈述','正在学习和记录新的活动。'
 ].join('\n\n');
 const review=prepareResumeReview(raw);
 assert.equal(review.version,RESUME_REVIEW_VERSION);
 assert.equal(review.contact.name,'示例人');
 assert.equal(review.contact.email,'learner@example.test');
 assert.deepEqual(review.education.map(({school,major,start,ongoing})=>({school,major,start,ongoing})),
   [{school:'样例大学',major:'信息技术',start:'2023-09',ongoing:true}]);
 assert.deepEqual(review.claims.map(({title,type,selected})=>[title,type,selected]),[
  ['数字交互实验室','科研成果',false],['校际交互大赛','竞赛项目',false],['服务设计赛','竞赛项目',false]
 ]);
 assert.match(review.claims[0].text,/Y% 仍待复核/);
 assert.match(review.claims[2].text,/2\. 完成了反馈复核。/);
 assert.deepEqual(review.awards.map(({title,selected})=>[title,selected]),[
  ['样例奖学金',false],['模拟设计大赛二等奖',false],['2026 年信息应用赛区域三等奖',false]
 ]);
 assert.equal(review.education[0].courses,'数据结构、计算机基础');
 assert.equal(review.education[0].gpa,'3.8');
 assert.equal(review.education[0].ranking,'专业前 5%');
 assert.equal(prepareResumeReview('Contact\nPortfolio: 暂无\nCertifications\n• 语言证书').contact.portfolio,'');
 assert.deepEqual(prepareResumeReview('Certifications\n• 语言证书').awards,[]);
 assert.equal(prepareResumeReview('个人信息不完整\n\n熟悉办公软件').claims.length,0);
});

test('同一 PDF 重新提取时的空白变化可沿用原稿，不移动已有记录',()=>{
 const source={text:'项目经历\n\n小组任务',title:'合成原稿',fileName:'fixture.pdf',fingerprint:'synthetic-pdf'};
 const first=saveReviewedMaterials(scenarioState('PT01'),{mode:'import',action:'archive',source});
 const updated=saveReviewedMaterials(first.state,{mode:'import',action:'archive',source:{...source,text:'项目经历\n小组任务'}});
 assert.equal(updated.refs.importId,first.refs.importId);
 assert.equal(updated.state.resumeImports.length,1);
 assert.deepEqual(updated.state.claims,first.state.claims);
 const other=saveReviewedMaterials(updated.state,{mode:'import',action:'archive',source:{...source,text:'项目经历\n不同任务'}});
 assert.equal(other.state.resumeImports.length,2);
});

test('PDF 栏目续行重排，保留角色、项目符号、编号及空段边界',()=>{
 const sample=['示例实验室','研究助理','• 参与数据科','研与报表工具改进。','整理交付清单。','2. 编写回归说明',
  '● Reviewed the test','results for each scenario.','','补充说明'].join('\n');
 const expected=['示例实验室','研究助理','• 参与数据科研与报表工具改进。整理交付清单。','2. 编写回归说明',
  '● Reviewed the test results for each scenario.','','补充说明'].join('\n');
 assert.equal(reflowPdfExperience(sample),expected);
 assert.equal(reflowPdfExperience(expected),expected);
});
