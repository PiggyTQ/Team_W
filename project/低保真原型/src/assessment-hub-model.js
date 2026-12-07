import {profileInsights} from './profile-insights-model.js';
import {resumeLibrary} from './resume-import-model.js';
export const assessmentEntry='/assessment?tab=资料经历';
export const assessmentEducationPath='/assessment/education';
export const interestAssessmentPath='/assessment/interest';
export const mbtiAssessmentPath='/assessment/mbti';
export const careerSimulationPath='/assessment/simulation';
export const assessmentExamplePath='/assessment/example';
const assessmentSubpages=new Set([assessmentEducationPath,interestAssessmentPath,mbtiAssessmentPath,careerSimulationPath,assessmentExamplePath]);
export const hubSections={review:{tab:'原文确认',id:'assessment-review'},profile:{tab:'成果档案',id:'assessment-profile'},analysis:{tab:'四维与差距',id:'assessment-analysis'},recommendation:{tab:'综合评估',id:'assessment-recommendations'},resume:{tab:'当前简历',id:'assessment-resumes'}};
export const assessmentCards=[
 {key:'review',title:'背景评估',icon:'folder',summary:'整理并核对课程项目、实习和自主作品。'},
 {key:'profile',title:'爱好评估',icon:'heart',summary:'探索兴趣与工作偏好。'},
 {key:'analysis',title:'能力评估',icon:'puzzle',summary:'记录技能自评，对照职业要求。'},
 {key:'recommendation',title:'综合评估',icon:'clipboard',summary:'查看推荐职业与评估依据。'},
];
export function assessmentSectionLink(key){
 const {tab,id}=hubSections[key];
 return '/assessment?tab='+tab+'#'+id;
}
export const hubSectionForTab=tab=>Object.keys(hubSections).find(k=>hubSections[k].tab===tab)||null;
export function assessmentEntryMode(tab,search=''){return tab==='资料经历'||(!tab&&new URLSearchParams(search).has('resumeType'));}
export function assessmentPageView({pathname,searchParams}){
 if(pathname!=='/assessment')return assessmentSubpages.has(pathname)?pathname:null;
 const tab=searchParams.get('tab');
 if(tab===hubSections.resume.tab)return 'resumes';
 return assessmentEntryMode(tab,searchParams)?'materials':'overview';
}
export function assessmentEntryLink(to){if(!to.startsWith('/'))return to;const u=new URL(to,'http://prototype.local');if(u.pathname==='/assessment'&&!u.searchParams.get('tab'))u.searchParams.set('tab','资料经历');return u.pathname+u.search+u.hash;}
export function assessmentHub(s){
 const profile=profileInsights(s),library=resumeLibrary(s),current=library.filter(r=>s.currentResumeByTarget?.[r.target||'']===r.key&&!r.unavailable&&(!r.target||s.jobs.some(j=>j.id===r.target))),blockedCurrent=library.filter(r=>s.currentResumeByTarget?.[r.target||'']===r.key&&!current.some(x=>x.key===r.key));
 const snapshot=!s.analysis?'none':s.adminSource.status==='已撤回'||!profile.facts.length?'unavailable':s.analysis.occupation!==profile.career.id?'other':s.analysisStale||s.analysis.profileVersion!==s.profileVersion?'stale':'current';
 const next=profile.pending.length?{title:'资料待确认',to:'/assessment?tab=原文确认#assessment-review',action:'核对待确认材料 →'}:!profile.facts.length?{title:'还没有确认经历',to:assessmentEntry,action:'记录第一段经历 →'}:{title:'确认材料已就绪',to:assessmentSectionLink('analysis'),action:'查看能力评估 →'};
 return {profile,library,current,blockedCurrent,snapshot,next};
}
