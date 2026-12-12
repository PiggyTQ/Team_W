import {confirmed} from './model.js';
import {educationFacts} from './completion-model.js';
import {readGuidance} from './guidance-model.js';
import {myResumePath,resumeEditorPath,resumePreviewPath} from './route-model.js';
export const OPERATION_GUIDE_KEY='career-prototype-operation-guide-v1';
export const operationLabels={home:'工作区操作',explore:'职业探索与比较',materials:'整理与确认材料',plan:'安排一次行动',learning:'选择学习实践',work:'提交与检查成果',external:'记录实际行动',report:'职业综合报告',resume:'编排岗位简历',map:'使用职业技能地图',assistant:'开始一次讨论',jobs:'保存岗位研究',settings:'管理个人偏好',review:'保存实践复盘',evidence:'整理成果材料',search:'检索与保存条件'};
const T=(selector,text,scope)=>({selector,text,scope}),B=(text,scope)=>T('button',Array.isArray(text)?text:[text],scope),L=(text,scope)=>T('a',Array.isArray(text)?text:[text],scope);
const pending=s=>s.claims.filter(c=>!['已确认','已撤回','已拒绝','已关联重复'].includes(c.status));
const hasResumeMaterials=s=>confirmed(s).length>0||educationFacts(s).length>0||s.resumeProfile?.status==='已确认'||
 Object.keys(s.resumeStudioDraft?.templateEdits?.fields||{}).length>0||
 ['education','projects'].some(section=>s.resumeStudioDraft?.templateEdits?.[section]?.some(row=>row.values&&!row.removed));
const importsResume=c=>c.path==='/assessment'&&c.tab==='资料经历'&&new URLSearchParams(c.search).get('material')==='import';
const resumeImportRoute='/assessment?tab=资料经历&material=import';
const editingResume=c=>c.path===myResumePath&&new URLSearchParams(c.search).get('edit')==='1';
const viewingResume=c=>c.path===myResumePath&&!editingResume(c);
export function operationFlow(path,tab='',search=''){
 if(path==='/app')return 'home';if(path==='/careers')return ['我的机会','企业与岗位'].includes(tab)?'jobs':'explore';if(path==='/assessment')return 'materials';if(path==='/learning')return 'learning';if(path==='/plan')return new URLSearchParams(search).has('practice')?'external':tab==='复盘'?'review':'plan';if(path.startsWith('/work/'))return 'work';if(path.startsWith('/reports'))return path===myResumePath||path===resumePreviewPath||tab==='岗位简历'?'resume':'report';if(path==='/assistant')return tab==='自然语言检索'?'search':'assistant';return {'/career-map':'map','/assistant':'assistant','/settings':'settings'}[path]||null;
}
export const tourSnapshot=s=>({version:s.version,profile:s.profileVersion,plan:s.planVersion,claims:s.claims.length,confirmed:confirmed(s).length,tasks:s.tasks.length,reports:s.reports.length,resumes:s.resumes.length,jobs:s.jobs.length,reviews:s.reviews.length,analyses:s.analysisHistory?.length||0,hasAnalysis:!!s.analysis,attempts:s.tasks.reduce((n,t)=>n+t.attempts.length,0),checked:s.tasks.reduce((n,t)=>n+t.attempts.filter(a=>a.result==='自检记录').length,0),completed:s.tasks.filter(t=>t.completed).length,messages:s.conversations.reduce((n,c)=>n+c.messages.length,0),compare:s.compare.length,presets:s.presets.length,decision:s.decision.version||0});
export function operationVariant(flow,c){
 if(flow==='materials'&&importsResume(c))return 'import';
 if(flow==='plan'&&c.s.tasks.some(t=>!t.completed&&!['取消','跳过','延期'].includes(t.status)))return 'continue';
 return 'create';
}
const step=(id,title,copy,target,done,extra={})=>({id,title,copy,target,done,...extra});
export function operationSteps(flow,c,variant=''){
 const {s}=c;
 const budgetCommit=step(flow+'.commit','核对范围，再确认创建','填写问题、交付物和预计投入。核对预算后点此按钮；超额或缺项时先按原提示调整，引导会留在这里。',B('确认任务','dialog[open]'),(c,b)=>c.s.tasks.length>b.tasks||c.path.startsWith('/work/')||new URLSearchParams(c.search).has('practice'),{alternatives:true,modal:'precheck',route:flow==='learning'?'/learning':'/plan',handoff:'practice'});
 switch(flow){
 case 'home':return [step('home.start','从当前重点开始','点击主要入口，整理经历、核对材料或继续任务。也可以先预览小实践，方向不必先确定。',T('.home-next .actions .primary'),c=>c.path!=='/app',{route:'/app',handoff:'route',satisfied:c=>c.path!=='/app'})];
 case 'explore':return [
 step('explore.open','职业详情','查看工作内容与交付产物。',L('职业详情','.occupation-actions'),c=>c.path==='/careers'&&new URLSearchParams(c.search).has('career'),{route:'/careers',satisfied:c=>new URLSearchParams(c.search).has('career')}),
 step('explore.requirements','技能准备','查看常用技能和质量标准。',T('#career-reading-tab-preparation',['技能准备'],'.career-section-nav'),()=>false,{route:'/careers',pressed:true}),
 step('explore.add','加入比较','把当前职业加入比较。',B('加入比较','.career-hero-actions'),(c,b)=>c.s.compare.length>b.compare,{route:'/careers',satisfied:c=>c.s.compare.includes(new URLSearchParams(c.search).get('career'))}),
 step('explore.compare','职业比较','打开已选职业的比较页。',L(['比较','打开比较','打开已选比较']),c=>c.path==='/careers'&&c.tab==='比较',{route:'/careers?tab=比较',satisfied:c=>c.tab==='比较'}),
 step('explore.second','选择职业','选择 2–3 个职业。',T('.career-compare-picker input:not(:checked):not(:disabled)'),c=>c.s.compare.length>=2,{route:'/careers?tab=比较',satisfied:c=>c.s.compare.length>=2}),
 step('explore.save','比较笔记','记录理由和待验证问题。',B('保存笔记','.career-decision-notes'),c=>c.s.decision.saved,{route:'/careers?tab=比较',clickSuccess:true})];
 case 'materials':return variant==='import'?[
 step('materials.import','导入 PDF 或粘贴简历原文','选择 PDF 后提取文字，或展开下方的原文输入区，粘贴后整理成核对表。',T('.material-source input[type=file]'),()=>false,{route:resumeImportRoute,satisfied:c=>importsResume(c)&&!!c.s.resumeImportDraft?.review}),
 step('materials.import-confirm','核对要回填的简历资料','核对并勾选要写入的资料，确认保存后可在简历中继续编辑。',B('确认并保存到档案','.material-save'),()=>false,{route:resumeImportRoute,domDone:'.material-receipt a[href="'+myResumePath+'"]'})
 ]:[step('materials.entry','先进入经历录入','打开资料与经历，选择导入或手动添加。',L('资料与经历','.tabs'),c=>c.path==='/assessment'&&c.tab==='资料经历',{route:'/assessment',satisfied:c=>c.path==='/assessment'&&c.tab==='资料经历'}),
 step('materials.manual','打开手动填写','可以记录课程项目、作品或实践中的一件事。',B('手动添加'),()=>false,{route:'/assessment?tab=资料经历',pressed:true,satisfied:c=>new URLSearchParams(c.search).get('material')==='manual'}),
 step('materials.save','核对并保存经历','填好标题和具体行动，核对后即可在本页保存。',B('确认并保存经历'),(c,b)=>c.s.claims.length>b.claims&&c.s.profileVersion>b.profile,{route:'/assessment?tab=资料经历&material=manual'}),
 step('materials.review','打开这一项，核对原文','在项目经历中打开待核对的档案袋，再点“修正 / 确认此项”核对原文和本人贡献。',T('.folder-trigger[data-reviewable="true"], .folder-document [data-folder-review]'),c=>c.modal==='claim',{route:'/assessment?tab=原文确认'}),
 step('materials.confirm','核对后，由本人确认','核对原文和本人贡献，再确认这一项。',B('确认这一项并查看回执','dialog[open]'),(c,b)=>c.modal!=='claim'&&c.s.profileVersion>b.profile,{modal:'claim',route:'/assessment?tab=原文确认'}),
 step('materials.analysis-tab','查看职业技能','在准备总览中打开能力评估，查看所选职业的技能拼图。',T('a[href$="#assessment-analysis"]',null,'.assessment-hub-jumps'),c=>c.path==='/assessment'&&c.tab==='四维与差距',{route:'/assessment?tab=四维与差距',satisfied:c=>c.tab==='四维与差距'}),
 step('materials.analyze','开始能力评估','进入答题页，选择职业后开始评估。',T('.capability-simulation-link'),c=>c.path==='/assessment/simulation',{route:'/assessment?tab=四维与差距'})];
 case 'plan':return c.tab==='执行'?[step('plan.today','从今天的优先任务开始','查看预计用时和预期能力收获，点击去完成进入学习实践的对应任务。',L('去完成','.daily-execution'),c=>c.path==='/learning'&&new URLSearchParams(c.search).has('task'),{route:'/plan?tab=执行',handoff:'route'})]:variant==='continue'?[step('plan.continue','继续执行任务','开始或继续所选任务；受阻或暂停时，先处理阻塞或核对安排。',T('button,a',['开始任务','继续任务','查看任务成果','核对安排并恢复','记录并处理阻塞','开始实践','继续实践','开始 / 继续','查看成果','继续行动']),c=>c.path.startsWith('/work/')||new URLSearchParams(c.search).has('practice'),{route:'/plan?tab=执行',handoff:'practice'})]:[step('plan.add','创建任务','点这里填写一次行动的问题、交付物和预计投入，接着核对预算。',B(['添加任务','添加外部行动 / 独立探索','添加待办','添加一个小行动','安排自主行动']),c=>c.modal==='precheck',{route:'/plan'}),budgetCommit];
 case 'learning':return new URLSearchParams(c.search).has('task')?[step('learning.current','继续这项学习实践','在这里阅读任务资料，或开始和继续已安排的同一任务。',T('.learning-task-focus .actions .primary'),c=>c.path.startsWith('/work/')||new URLSearchParams(c.search).has('practice')||c.modal==='taskEdit',{route:'/learning'+c.search,handoff:'practice'})]:[step('learning.preview','先预览范围与成果','点这里展开实践范围，看看要回答什么问题、需要哪些基础、最后留下什么。',B('预览范围与成果'),c=>new URLSearchParams(c.search).has('unit'),{route:'/learning',satisfied:c=>new URLSearchParams(c.search).has('unit')}),step('learning.precheck','选好范围，再进入预算预检','在展开区选择本次范围，再点这里；阅读与预览都不会直接创建任务。',B('选择范围并开始预检'),c=>c.modal==='precheck',{route:'/learning'}),budgetCommit];
 case 'work':return [step('work.attempt-tab','进入尝试与反馈','点这里填写实际产物、本人贡献和辅助来源。旧版本会保留。',L('尝试与反馈','.tabs'),c=>c.tab==='尝试与反馈',{route:c.path+'?tab=尝试与反馈',satisfied:c=>c.tab==='尝试与反馈'}),step('work.submit','填写产物，再提交当前版本','填写上方产物后点此按钮提交一个版本；空内容会被原表单阻止，不会跳到下一步。',T('button',null,null), (c,b)=>tourSnapshot(c.s).attempts>b.attempts,{targetKey:'submit-attempt',route:c.path+'?tab=尝试与反馈'}),step('work.check','为刚提交的版本记录自检','先核对对应版本，再点“记录本人自检”。这只是本人检查记录，不代表独立能力核验。',B('记录本人自检（非实核）'),(c,b)=>tourSnapshot(c.s).checked>b.checked,{route:c.path+'?tab=尝试与反馈'}),step('work.contribution','接着整理贡献与表达','点这里核对本人贡献、产物范围与辅助来源，为之后的成果确认留下依据。',L('贡献与表达','.tabs'),c=>c.tab==='贡献与表达',{route:c.path+'?tab=贡献与表达',satisfied:c=>c.tab==='贡献与表达'}),step('work.receipt','填写贡献后核对完成条件','补充本人实际做了什么，输入会自动保留。再点这里查看提交、自检和交付范围的完成条件。',L(['查看完成条件','查看本次完成条件']),c=>c.tab==='完成回执',{route:c.path+'?tab=贡献与表达',satisfied:c=>c.tab==='完成回执'}),step('work.ack','由本人核对本次交付范围','逐项核对交付物后，再自行勾选这一项。勾选只表示本人自检，不代表外部能力认证。',T('.panel>label.check input'),()=>false,{route:c.path+'?tab=完成回执',checked:true,satisfied:c=>!!c.s.tasks.find(t=>t.id===c.path.split('/')[2])?.selfcheck}),step('work.complete','条件满足后记录有限范围完成','确认已有提交版本、本人贡献与对应自检后再点这里；条件不足时原页面会阻止完成，引导不会绕过。',B('记录有限范围完成'),c=>!!c.s.tasks.find(t=>t.id===c.path.split('/')[2])?.completed,{route:c.path+'?tab=完成回执'})];
 case 'evidence':return [step('evidence.open','把成果整理成待确认材料','点这里选择实际成果版本，说明它支持的技能范围与本人贡献。任务完成不会自动变成确认材料。',B('选择成果版本 → 本人确认'),c=>c.modal==='evidence',{route:c.path+'?tab=完成回执'}),step('evidence.generate','核对支持范围，再生成候选','在弹窗里核对版本、贡献与支持范围，再点这里生成候选；下一步仍要由本人逐项确认。',B('生成候选并去本人逐项确认','dialog[open]'),(c,b)=>c.s.claims.length>b.claims,{modal:'evidence',route:c.path+'?tab=完成回执',handoff:'materials',returnFlow:'review'})];
 case 'external':return [step('external.open','进入实际行动记录','点这里记录已经发生的过程与结果，尚未行动时可以返回计划。',L('去记录本次行动结果'),c=>new URLSearchParams(c.search).get('step')==='record',{route:'/plan?tab=执行',satisfied:c=>new URLSearchParams(c.search).get('step')==='record'}),step('external.record','记录实际发生的行动','填写实际过程、产物与本人贡献，再用此按钮保存。未发生的部分不要补写。',B('保存实践记录'), c=>c.toast?.startsWith('实践记录已保留'),{route:'/plan?tab=执行'}),step('external.review','接着记录反馈与调整','点复盘入口，留下实际结果、困难和下一次调整；不必把记录写成已核验成果。',T('a.flow-next',null,'.flow-progress'),c=>c.tab==='复盘',{route:'/plan?tab=复盘',handoff:'route'})];
 case 'report':return c.path==='/reports'?[
 step('report.profile','能力背景','查看技能记录、已确认经历与实践成果。',T('#report-tab-ability-background'),()=>false,{route:'/reports',clickSuccess:true}),
 step('report.interests','兴趣爱好','查看已保存的兴趣测评和工作偏好。',T('#report-tab-interests'),()=>false,{route:'/reports',clickSuccess:true}),
 step('report.recommendations','综合职业推荐','对照推荐依据，再查看职业要求。',T('#report-tab-recommendations'),()=>false,{route:'/reports',clickSuccess:true})
 ]:[step('report.export','按片段选择输出范围','点这里选择导出片段。私人反思默认不包括在内，不会因为跟随引导自动选中。',B('选择片段导出'),c=>c.modal==='export',{route:c.path}),step('report.download','核对所选片段后再导出','在弹窗中核对片段和范围，再点此按钮下载文件。',B('下载选中片段 TXT','dialog[open]'),()=>false,{modal:'export',route:c.path,clickSuccess:true}),step('report.close','导出后回到报告','下载完成后，点这里关闭导出窗口，再回到报告；保存版本仍然保留。',B('关闭面板','dialog[open]'),c=>c.modal!=='export',{modal:'export',route:c.path})];
 case 'resume':{
  const versionRoute=c.path===resumePreviewPath&&!new URLSearchParams(c.search).has('template')?resumePreviewPath:resumePreviewPath+'?template=1';
  return [
  step('resume.sources','先补充可选入简历的材料','导入并核对要回填的简历资料，也可以在表单中直接填写。',T('a[href^="/assessment?"][href*="material=import"]'),importsResume,{route:resumeEditorPath,handoff:'materials',returnFlow:'resume',satisfied:c=>viewingResume(c)||c.path===resumePreviewPath||editingResume(c)&&hasResumeMaterials(c.s)}),
  step('resume.document','保存修改并查看简历','保存当前修改后会打开简历成稿。需要 PDF 时，可以在编辑页点击「下载我的简历」。',T('.resume-save-and-view'),viewingResume,{route:resumeEditorPath,satisfied:c=>viewingResume(c)||c.path===resumePreviewPath}),
  step('resume.versions','简历版本管理','核对编辑后的内容，保存简历版本。',T('.resume-versions-link'),c=>c.path===resumePreviewPath,{route:myResumePath,satisfied:c=>c.path===resumePreviewPath}),
  step('resume.save','本人核对后保存一个版本','核对成稿里的资料和表述，确认后保存。需要调整时，可返回简历编辑。',T('.resume-preview-page-actions button.primary'),(c,b)=>c.s.resumes.length>b.resumes,{route:versionRoute}),
  step('resume.history','展开已保存的简历版本','在成稿页下方展开版本记录。',T('.resume-history > summary'),()=>false,{domDone:'.resume-history[open] .resume-history-content',route:versionRoute}),
  step('resume.export','回看刚保存的简历','点这里查看保存版本并准备打印。以后修改资料不会悄悄改写这份快照。',B('查看 / 打印为 PDF（模拟输出）','.resume-history'),c=>c.modal==='resumeExport',{route:versionRoute}),
  step('resume.close','关闭版本预览','核对保存版本后，可以打印或下载。点击这里关闭版本预览。',B('关闭面板','dialog[open]'),c=>c.modal!=='resumeExport',{modal:'resumeExport',route:versionRoute})];
 }
 case 'map':return [
 step('map.leaf','选择方向，开始培养技能','选择感兴趣的职业方向，再点一枚芽苞开始学习。树会留在左侧陪你练习。',
  T('[data-choose-career], [data-journey-start], .skill-leaf-node[aria-current="true"]'),c=>new URLSearchParams(c.search).has('skill'),
  {route:'/career-map',satisfied:c=>new URLSearchParams(c.search).has('skill')}),
 step('map.practice','查看动手练习','打开动手练习，按任务情境记录你的操作和结果。',
  T('[data-skill-stage="practice"]'),c=>new URLSearchParams(c.search).get('step')==='practice',
  {route:'/career-map',satisfied:c=>new URLSearchParams(c.search).get('step')==='practice'}),
 step('map.check','提交成果检验','打开成果检验并作答。首次通过后，左侧对应芽苞会直接长出新叶，无需返回树区。',
  T('[data-skill-stage="check"]'),c=>new URLSearchParams(c.search).get('step')==='check',
  {route:'/career-map',satisfied:c=>new URLSearchParams(c.search).get('step')==='check'})];
 case 'assistant':return [step('assistant.send','输入并发送问题','输入想讨论的问题，发送后可以在同一对话继续追问。',T('button[type="submit"]',null,'.assistant-main'),(c,b)=>tourSnapshot(c.s).messages>b.messages,{route:'/assistant'})];
 case 'search':return [step('search.parse','先把需求整理成筛选草稿','在需求框说明职业、地点或形式，再点这里生成可修改的模拟筛选条件。',B('生成模拟筛选草稿'),c=>!!c.s.searchFilters?.parsed,{route:'/assistant?tab=自然语言检索'}),step('search.confirm','核对筛选条件，再确认检索','核对解析出的条件，未知可以保留；由你确认后再检索，不会自动保存或开启通知。',B('确认筛选并检索（模拟）'),c=>!!c.s.searchFilters?.searched,{route:'/assistant?tab=自然语言检索'}),step('search.save','保存条件，便于以后继续','如需重复使用，点这里保存已核对的条件；保存不会开启通知，也不代表发现真实在招岗位。',B('保存搜索条件，不开通知'),(c,b)=>c.s.presets.length>b.presets,{route:'/assistant?tab=自然语言检索',clickSuccess:true})];
 case 'jobs':return [step('jobs.add','先保存一份岗位原文','点这里填写你允许保存的岗位信息、来源和原文，未知字段可以留空。',B(['手动添加岗位','添加岗位研究卡']),c=>c.modal==='job',{route:'/careers?tab=我的机会'}),step('jobs.save','核对来源与范围后保存','核对原文及本人处理范围，再点此按钮保存私人研究卡；保存不等于投递。',B('保存本人研究卡','dialog[open]'),(c,b)=>c.s.jobs.length>b.jobs,{modal:'job',route:'/careers?tab=我的机会'}),step('jobs.resume','为这份岗位编排简历','点这里把当前岗位带到简历，再自行选择有依据的教育、经历和表达。',B('制作岗位简历'),editingResume,{route:'/careers?tab=我的机会',handoff:'route'})];
 case 'review':return [step('review.save','记录实际反馈后保存','先复盘任务，填写结果、困难与改进措施，再点这里保存。尚未填写反馈可以留空。',B('保存复盘'),(c,b)=>c.s.reviews.length>b.reviews,{route:'/plan?tab=复盘'})];
 case 'settings':return [step('settings.save','修改偏好后明确保存','按需填写兴趣与约束，再点“保存偏好”。偏好不会自动改写已有计划或事实。',B('保存偏好'),()=>false,{route:'/settings',clickSuccess:true}),step('settings.scope','查看资料授权','展开「资料授权」，查看或修改可使用的资料范围。',T('summary',['资料授权'],'#settings-authorization'),()=>false,{route:'/settings?section=authorization',clickSuccess:true})];
 default:return [];
 }
}
export function initialOperationStep(flow,c,steps){
 if(flow==='home')return 0;
 if(flow==='explore'&&c.tab==='比较')return c.s.compare.length>=2?5:4;
 if(flow==='materials'){
  if(c.tab==='四维与差距')return 6;
  if(importsResume(c)&&(!steps||steps[0]?.id==='materials.import'))return c.s.resumeImportDraft?.review?1:0;
  if(c.tab==='资料经历')return new URLSearchParams(c.search).get('material')==='manual'?2:1;
  if(pending(c.s).length)return 3;
  return confirmed(c.s).length?5:0;
 }
 if(flow==='resume')return c.path===resumePreviewPath?3:viewingResume(c)?2:hasResumeMaterials(c.s)?1:0;
 if(flow==='work')return c.tab==='完成回执'?5:c.tab==='贡献与表达'?4:c.tab==='尝试与反馈'?1:0;
 if(flow==='map'){const params=new URLSearchParams(c.search);return params.get('step')==='practice'?2:params.has('skill')?1:0;}
 return 0;
}
const guideVersions={report:['reportGuideVersion',3],resume:['resumeGuideVersion',3],map:['mapGuideVersion',2]};
export function readOperationGuide(storage){try{const d=JSON.parse(storage?.getItem(OPERATION_GUIDE_KEY)||'null');if(!d)return {active:null,seen:[],enabled:readGuidance(storage).auto};const active=d.active;const version=guideVersions[active?.flow];return {active:active&&operationLabels[active.flow]&&Number.isInteger(active.index)&&active.index>=0&&active.index<20?{...active,index:['home','assistant'].includes(active.flow)||version&&active[version[0]]!==version[1]?0:active.index}:null,seen:Array.isArray(d.seen)?d.seen.filter(x=>operationLabels[x]):[],enabled:d.enabled!==false,...(typeof d.neverPrompt==='boolean'?{neverPrompt:d.neverPrompt}:{})};}catch{return {active:null,seen:[],enabled:true};}}
export function saveOperationGuide(storage,value){const version=guideVersions[value.active?.flow];const next=version?{...value,active:{...value.active,[version[0]]:version[1]}}:value;try{storage?.setItem(OPERATION_GUIDE_KEY,JSON.stringify(next));}catch{}return next;}
// A successful sign-in starts a new guide session; refresh keeps its checkpoint.
export function beginOperationGuideSession(storage){
 const value=readOperationGuide(storage),neverPrompt=value.neverPrompt??!readGuidance(storage).auto;
 return saveOperationGuide(storage,{...value,active:null,seen:[],enabled:!neverPrompt,neverPrompt});
}
export function operationGuideOptOut(value,neverPrompt){
 return {...value,active:neverPrompt?null:value.active,enabled:!neverPrompt,neverPrompt:!!neverPrompt};
}
export function finishOperationGuide(value,flow){return {...value,active:null,seen:[...new Set([...value.seen,flow])]};}
export const nextOperationFlow={explore:'materials',materials:'plan',work:'evidence',evidence:'review',external:'review',review:'report',report:'resume',resume:'jobs',settings:'home',assistant:'plan',search:'jobs'};
export function operationRoute(flow,c){return {home:'/app',explore:'/careers',materials:'/assessment',plan:'/plan',learning:'/learning',report:'/reports',resume:resumeEditorPath,map:'/career-map',assistant:'/assistant',search:'/assistant?tab=自然语言检索',jobs:'/careers?tab=我的机会',settings:'/settings',review:'/plan?tab=复盘',external:'/plan?tab=执行',evidence:c.path.startsWith('/work/')?c.path+'?tab=完成回执':'/plan?tab=执行',work:c.path.startsWith('/work/')?c.path:'/plan?tab=执行'}[flow]||'/app';}

export function operationBubblePosition(rect,size,viewport){
 const edge=16,left=(viewport.left||0)+edge,right=(viewport.left||0)+viewport.width-edge,top=(viewport.top||0)+edge,bottom=(viewport.top||0)+viewport.height-edge,width=Math.min(size.width,right-left),height=Math.min(size.height,bottom-top);
 const verticalRoom=Math.max(bottom-rect.bottom-10,rect.top-top-10)>=height;const side=viewport.preferVertical&&verticalRoom?null:rect.left-left>=width+12?'left':right-rect.right>=width+12?'right':null;
 if(side)return {left:side==='right'?rect.right+12:rect.left-width-12,top:Math.max(top,Math.min(rect.top+rect.height/2-height/2,bottom-height)),width,maxHeight:bottom-top,side};
 const below=bottom-rect.bottom-10,above=rect.top-top-10,vertical=below>=height||below>=above?'bottom':'top';return {left:Math.max(left,Math.min(rect.right-width,right-width)),top:Math.max(top,Math.min(vertical==='bottom'?rect.bottom+10:rect.top-height-10,bottom-height)),width,maxHeight:bottom-top,side:vertical};
}
