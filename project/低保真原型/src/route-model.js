import {assistantTaskPage} from './assistant-task-model.js';
export const myResumePath='/reports/resume';
export const resumeEditorPath=myResumePath+'?edit=1';
export const resumePreviewPath='/reports/resume/preview';
const tabs={
 '/assessment':['准备总览','资料经历','原文确认','四维与差距','成果档案','综合评估','当前简历'],
 '/careers':['职业方向','比较','企业与岗位','我的机会'],
 '/plan':['计划总览','执行','复盘'],
 '/learning':['资源中心','我的资源','学习资料库'],
 '/work':['当前任务','笔记与阅读','尝试与反馈','贡献与表达','完成回执'],
 '/reports':['职业报告','岗位简历'],
 '/assistant':['咨询与方案','自然语言检索'],
 '/settings':[],
 '/career-map':['技能先修','职业关系'],
 '/admin/quality':['待处理反馈','质量与服务','权限审计'],
 '/admin/data':['来源用途','语义与条件','发布与撤回'],
 '/admin/content':['职业技能','关系先修','学习项目','发布历史']
};
const aliases={
 '/learning':{'路线与资源':'资源中心','短体验':'资源中心','综合项目':'资源中心'},
 '/assessment':{'资料与经历':'资料经历','提取与确认':'原文确认','职业评估':'四维与差距','我的画像':'成果档案','我的简历':'当前简历'},
 '/plan':{'日程':'执行','本周日程':'执行'},
 '/career-map':{'职业地图':'职业关系'},
 '/reports':{'报告':'职业报告','简历':'岗位简历'}
};

// Source links open the confirmed record on the assessment materials page.
export function resumeClaimSourcePath(id, search, hash=''){
 const params=new URLSearchParams(search);
 for(const key of ['edit','resumeSection','resumeClaim'])params.delete(key);
 params.set('tab','资料经历');
 params.set('sourceClaim',id);
 return '/assessment?'+params.toString()+hash;
}

// Keep object IDs, filters, return locations and hashes when resolving legacy routes.
export function normalizeWorkspaceRoute(value){
 const url=new URL(value,'http://prototype.local');
 const periods=['week','month','year'];
 if(url.pathname==='/plan'&&url.searchParams.has('goalForm')){
  const period=url.searchParams.get('goalForm');
  url.pathname='/plan/schedule';
  url.searchParams.delete('goalForm');
  url.searchParams.set('add','1');
  url.searchParams.set('period',periods.includes(period)?period:'week');
 }
 if(url.pathname==='/plan/goals')url.pathname='/plan/schedule';
 if(url.pathname==='/plan'&&url.searchParams.get('goalView')==='undated'){url.pathname='/plan/schedule';url.searchParams.delete('goalView');url.searchParams.delete('tab');}
 if(url.pathname==='/plan/schedule'){
  url.searchParams.delete('tab');
  url.searchParams.delete('goalView');
  if(url.searchParams.has('period')&&!periods.includes(url.searchParams.get('period')))url.searchParams.set('period','week');
  if(url.searchParams.get('goal')?.trim())url.searchParams.delete('task');else url.searchParams.delete('goal');
 }
 if(assistantTaskPage(url.pathname)||url.pathname===myResumePath||url.pathname===resumePreviewPath)url.searchParams.delete('tab');
 const key=url.pathname.startsWith('/work/')?'/work':url.pathname.startsWith('/reports/')?'/reports':url.pathname;
 const folds={'/careers':{'薪酬参考':['企业与岗位','focus','salary']},'/plan':{'方案调整':['计划总览','adjust','1']},'/settings':{'资料与隐私':[null,'section','records'],'资料授权':[null,'section','authorization'],'导出与删除':[null,'section','data'],'反馈状态':[null,'section','feedback'],'偏好与支持':[null],'偏好与通知':[null]}};
 const folded=folds[key]?.[url.searchParams.get('tab')];
 if(folded){
  if(folded[0])url.searchParams.set('tab',folded[0]);else url.searchParams.delete('tab');
  if(folded[1]&&(key!=='/settings'||!url.searchParams.has(folded[1])))url.searchParams.set(folded[1],folded[2]);
 }
 const allowed=tabs[key],current=url.searchParams.get('tab');
 let invalidTab=false;
 if(allowed&&current){
  const alias=aliases[key]?.[current];
  if(alias){url.searchParams.set('tab',alias);if(key==='/plan'&&['日程','本周日程'].includes(current))url.searchParams.set('view','calendar');}
  else if(!allowed.includes(current)){url.searchParams.delete('tab');invalidTab=true;}
 }
 if(url.pathname==='/reports'&&url.searchParams.get('tab')==='岗位简历'){
  url.pathname=myResumePath;
  url.searchParams.delete('tab');
  url.searchParams.set('edit','1');
 }
 const claim=url.searchParams.get('resumeClaim');
 if(url.pathname===myResumePath&&url.searchParams.get('edit')==='1'&&claim){
  return {to:resumeClaimSourcePath(claim,url.searchParams,url.hash),invalidTab};
 }
 return {to:url.pathname+url.search+url.hash,invalidTab};
}

export const jobPreparationSource=id=>'/careers?tab=我的机会&job='+encodeURIComponent(id);
