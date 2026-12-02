import curriculum from '../../src/i18n/skill-learning-curriculum.json' with {type:'json'};
import labs from '../../src/i18n/skill-depth-labs.json' with {type:'json'};
import followCourses from '../../src/i18n/skill-follow-lessons.json' with {type:'json'};
import {canaryPolicy,canaryWindows} from '../../src/canary-gate-practice.js';
import {alertCases,alertRows} from '../../src/service-alert-model.js';
import {lessonSections} from '../../src/skill-lesson-sequence.js';
import {decisionConfig,handoffConfig,sqlData} from '../../src/skill-practice-tasks.js';
import {practiceWorksheet} from '../../src/skill-practice-workbook.js';
import {skillTeaching} from '../../src/skill-teaching.js';
import {vitalsScenario} from '../../src/web-vitals-practice.js';

const titles={
 concept:['概念与原理','Concepts and principles'],
 method:['完整示范','Worked example'],
 examples:['操作与验证','Operations and verification'],
 mistakes:['回看示范核对','Revisit the worked checks'],
 sources:['方法与核对依据','Method and verification evidence']
};
const alertTitles={concept:['看懂服务数据','Understand service data'],examples:['建立规则','Build a rule']};
const exerciseTitle=['自己试一遍','Try it yourself'];
const sensitiveSkills=new Set([
 'frontend:browser-security',
 'backend:session-auth',
 'backend:object-authorization'
]);

function publicAlertInput(mode){
 return {
  title:alertCases[mode].name,
  caseMaterials:alertRows(mode).map(({minute,requests,errors,cpu,p95})=>({minute,requests,errors,cpu,p95})),
  assignment:['比较同一窗口的请求计数、错误计数与延迟，并说明规则依据。','Compare request counts, error counts and latency in the same window, then justify the rule.']
 };
}

function practiceInput(key,mode,worksheetStep){
 if(key==='data:sql-joins')return {
  caseMaterials:sqlData[mode],
  assignment:['每单一行，保留无明细订单，分别输出原金额和明细总额。','Return one row per order, retain orders without lines, and report order amount and line total separately.']
 };
 if(key==='testing:decision-tables')return {
  caseMaterials:decisionConfig(mode),
  assignment:['根据会员条件和金额门槛核对各组合的运费。','Check shipping fees across membership status and spending threshold combinations.']
 };
 if(key==='security:incident-handoff')return {
  caseMaterials:handoffConfig(mode),
  assignment:['区分观察事实、来源和未知范围，写明下一步与 UTC 更新时间。','Distinguish observations, sources and unknowns, and record the next action and a UTC update time.']
 };
 if(key==='ops:four-signals')return publicAlertInput(mode);
 if(key==='frontend:web-vitals'){
  const {height,reserved,content,title,goal}=vitalsScenario(mode);
  return {title,caseMaterials:{content,height,reserved},assignment:goal};
 }
 const packet=practiceWorksheet(key,mode);
 if(!packet)return {};
 const step=packet.steps[worksheetStep-1];
 const materials=key==='ops:canary-gate'&&mode==='independent'
  ?{policy:canaryPolicy,window:canaryWindows.observed,assignment:packet.given}:packet.given;
 return {
  caseMaterials:materials,
  ...(packet.fault?{fault:packet.fault}:{}),
  ...(step?{worksheetStep}:{}),
  steps:(step?[step]:packet.steps).map(({title,instruction})=>({title,assignment:instruction}))
 };
}

// Project only authored public inputs. Assessments, reference solutions, linked
// work and learner state are deliberately absent from this source.
export function projectTutorSkillContext({career,branch,leaf,discussion}){
 const key=career+':'+leaf.id;
 const base={career,branch,skill:leaf.id,title:leaf.title,lesson:leaf.lesson};
 const selected=discussion?.tutor;
 if(discussion?.intent!=='learning'||selected?.skillId!==key||!['learn','practice'].includes(discussion.returnStep))return base;
 const exercisePage=discussion.returnStep==='practice';
 const sections=lessonSections(key,!!(labs[key]||curriculum[key]?.lab));
 const section=selected.section;
 if(!exercisePage&&!sections.includes(section))return base;
 const exercise=exercisePage||sections.at(-1)===section;
 const practiceMode=exercisePage?discussion.practiceMode||'guided':'independent';
 const follow=followCourses[key]?.stages.find(stage=>stage.id===section);
 const packet=skillTeaching[key];
 const study={
  type:exercise?'exercise':'lesson',
  title:exercise?exerciseTitle:(key==='ops:four-signals'?alertTitles[section]:follow?.title)||titles[section],
  ...(section?{section,chapter:sections.indexOf(section)+1}:{})
 };

 // Keep security-focused tutorials within the existing short public lesson
 // summary. The incident handoff exercise has a non-operational synthetic input.
 if((career==='security'&&key!=='security:incident-handoff')||sensitiveSkills.has(key))
  return {...base,study:{...study,...(exercise?{practiceMode}:{})}};
 if(exercise)return {...base,study:{...study,practiceMode,...practiceInput(key,practiceMode,selected.worksheetStep)}};
 if(key==='ops:four-signals')return {...base,study:{...publicAlertInput('lesson'),...study}};
 if(follow)return {...base,study:{...study,assignment:follow.lead,...(section==='concept'?{explanation:follow.paragraphs.slice(0,2)}:{})}};
 if(section==='concept')return {...base,study:{...study,explanation:packet?.explain.slice(0,3),caseMaterials:packet?.worked.given}};
 if(section==='method')return {...base,study:{...study,caseMaterials:packet?.worked.given}};
 const lab=labs[key]||curriculum[key]?.lab;
 return {...base,study:{...study,...(section==='examples'&&lab?.scope?{publicHint:lab.scope}:{})}};
}
