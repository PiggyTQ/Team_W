import test from 'node:test';import assert from 'node:assert/strict';
import {fresh} from '../src/model.js';
import {experienceGuide,experienceStory,normalizeExperienceDraft,patchExperienceDraft,switchExperienceMode,experienceCandidate,experienceErrors} from '../src/experience-writing-model.js';
test('新手草稿不默认认定SQL，已有原文和显式技能保持原样',()=>{assert.equal(normalizeExperienceDraft(fresh().claimDraft).skill,'未知');const old={...fresh().claimDraft,title:'旧标题',text:'旧原文',skill:'SQL'};const n=normalizeExperienceDraft(old);assert.equal(n.entryMode,'raw');assert.equal(n.rawText,'旧原文');assert.equal(n.skill,'SQL');assert.deepEqual(old,{...fresh().claimDraft,title:'旧标题',text:'旧原文',skill:'SQL'});});
test('引导只拼接本人输入，示例不进入草稿或候选；可保存未完成进展',()=>{
 const d=patchExperienceDraft(fresh().claimDraft,{title:'自己的标题',guidedParts:{action:'我整理了一份清单。',outcome:'还没检查。'}});
 const c=experienceCandidate(d);
 assert.equal(c.text,'我整理了一份清单。\n\n还没检查。');
 assert.equal(c.skill,'未知');
 assert.equal(c.status,undefined);
 assert.deepEqual(c.guidedParts,{context:'',action:'我整理了一份清单。',outcome:'还没检查。'});
 assert.equal(c.rawText,undefined);
 assert.notEqual(c.text,experienceGuide(d.type).example.join('\n\n'));
});
test('方式切换保留各自编辑，不覆盖原文或把旧原文自动拆写',()=>{let d=patchExperienceDraft(fresh().claimDraft,{guidedParts:{action:'自己写的过程'}});d=switchExperienceMode(d,'raw');assert.equal(d.rawText,'自己写的过程');d=patchExperienceDraft(d,{rawText:'粘贴后修改的原文'});d=switchExperienceMode(d,'guided');assert.equal(d.text,'自己写的过程');d=switchExperienceMode(d,'raw');assert.equal(d.text,'粘贴后修改的原文');const legacy=switchExperienceMode({title:'旧',text:'旧原文保留'},'guided');assert.equal(legacy.guidedParts.action,'旧原文保留');});
test('原文方式保留换行措辞，切换类型不推断技能也不删除输入',()=>{let d=patchExperienceDraft({title:'旧标题',text:'第一行\n原有第二行',skill:'Python'},{type:'校园经历',skill:'未知'});const c=experienceCandidate(d);assert.equal(c.text,'第一行\n原有第二行');assert.equal(c.skill,'未知');assert.match(experienceGuide('校园经历').action,/配合/);assert.match(experienceGuide('工作经历').context,/公开/);});
test('仅有背景不能冒充实际经历，错误定位真实字段且可恢复',()=>{const d=patchExperienceDraft(fresh().claimDraft,{guidedParts:{context:'计划参加活动'}});assert.deepEqual(experienceErrors(d).map(e=>e.id),['experience-action','experience-title']);assert.throws(()=>experienceCandidate(d));const ready=patchExperienceDraft(d,{title:'准备记录',guidedParts:{action:'实际查找了活动资料'}});assert.deepEqual(experienceErrors(ready),[]);assert.equal(experienceCandidate(ready).contribution,'');});
test('贡献与自定义技能只按本人填写保存，空其他不伪造技能',()=>{const base={title:'工具练习',text:'本人练习内容',skill:'其他'};assert.equal(experienceCandidate(base).skill,'未知');assert.equal(experienceCandidate({...base,skill:'Figma',contribution:'自己整理页面'}).skill,'Figma');assert.equal(experienceCandidate({...base,skill:'Figma',contribution:'自己整理页面'}).contribution,'自己整理页面');});

test('旧版只有非默认技能的空文字草稿仍保留本人选择',()=>{for(const skill of ['Python','Figma','Linux']){const draft={...fresh().claimDraft,skill};assert.equal(normalizeExperienceDraft(draft).skill,skill);const written=patchExperienceDraft(draft,{title:'后来补写的记录',guidedParts:{action:'本人实际整理内容'}});assert.equal(experienceCandidate(written).skill,skill);assert.equal(draft.text,'');}});

test('分段位置可恢复，非法位置安全回起点；往返不清除其他段落',()=>{let d=patchExperienceDraft(fresh().claimDraft,{storyStep:'action',guidedParts:{context:'原背景',action:'原行动'}});assert.equal(normalizeExperienceDraft(JSON.parse(JSON.stringify(d))).storyStep,'action');d=patchExperienceDraft(d,{storyStep:'outcome',guidedParts:{outcome:'仍在继续'}});assert.equal(d.guidedParts.context,'原背景');assert.equal(d.guidedParts.action,'原行动');assert.equal(normalizeExperienceDraft({...d,storyStep:'removed'}).storyStep,'context');});

test('故事预览只读本人三段，不以空态提示、回忆角度或导航状态组成经历',()=>{
 const d=patchExperienceDraft(fresh().claimDraft,{title:'自己起的名字',storyStep:'outcome',guidedParts:{action:'  本人实际查找资料  '}});
 const before=JSON.stringify(d),parts=experienceStory(d);
 assert.deepEqual(parts.map(x=>x.text),['','本人实际查找资料','']);
 assert.equal(JSON.stringify(d),before);
 assert.deepEqual(experienceCandidate(d),{title:'自己起的名字',text:'本人实际查找资料',contribution:'',type:'课程项目',skill:'未知',aid:'无',
  guidedParts:{context:'',action:'本人实际查找资料',outcome:''}});
});
