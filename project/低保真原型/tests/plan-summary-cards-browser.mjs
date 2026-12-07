import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {KEY,scenarioState} from '../src/model.js';
import {blankGoal,emptyStageRecords,savePeriodGoal,stageStorageKey} from '../src/plan-stage-model.js';

const origin=process.env.CAREER_PREVIEW_ORIGIN||'http://127.0.0.1:5184';
const output=process.env.PLAN_CARD_OUTPUT||'checks/plan-summary-cards';
const ids=['actions','progress','completed'];
const labels=['待行动','进行中','已完成'];
const browser=await chromium.launch({channel:process.env.CAREER_BROWSER_CHANNEL||'msedge',headless:true});
const results=[],errors=[];
await mkdir(output+'/实际截图',{recursive:true});

async function setup({width=1440,language='zh',reducedMotion='no-preference',planned=false,pendingTaskCount=2}={}){
 const context=await browser.newContext({viewport:{width,height:1000},reducedMotion});
 const page=await context.newPage();page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(e.message));await page.goto(origin,{waitUntil:'networkidle'});
 const state=scenarioState(planned?'PT04':'PT01');
 let records=emptyStageRecords();
 if(planned){
  const task=state.tasks[0];
  const pendingTasks=[
   {...task,id:'next',title:'记录岗位需求',mode:'S1',note:'已记录实际结果',status:'待开始'},
   {...task,id:'blocked',title:'核对行动材料',due:'2099-01-01',status:'受阻'},
   {...task,id:'third',title:'整理行动记录',status:'待开始'},
   {...task,id:'fourth',title:'更新实践清单',status:'待开始'},
  ];
  state.tasks=[task,...pendingTasks.slice(0,pendingTaskCount),
   {...task,id:'done',status:'完成',completed:true},
   {...task,id:'paused',status:'延期'},
  ];
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Singapore'}).format(new Date());
  for(const [title,progress] of [['待行动目标样本',0],['进行中目标样本',50],['已完成目标样本',100]]){
   records=savePeriodGoal(records,'week',today,{...blankGoal('week',today),title,progress});
  }
 }
 await page.evaluate(({KEY,state,language,records,recordsKey})=>{localStorage.setItem(KEY,JSON.stringify(state));localStorage.setItem(recordsKey,JSON.stringify(records));localStorage.setItem('career-prototype-language',language);localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({enabled:false,neverPrompt:true}));},{KEY,state,language,records,recordsKey:stageStorageKey('local')});
 await page.goto(origin+'/plan');await page.locator('.plan-wave-card').first().waitFor();await page.evaluate(()=>document.fonts.ready);return{context,page};
}
const card=(page,id)=>page.locator(`[data-plan-card="${id}"]>.plan-wave-card`);
const heading=page=>page.locator('.plan-context-heading h2');
const preview=page=>page.locator('.plan-context-preview');
const calendarBackground=async(page,narrow=false)=>{
 const art=page.locator('.plan-context>.plan-context-illustration');
 assert.equal(await art.count(),1);
 assert.equal(await preview(page).locator('.plan-context-illustration').count(),0);
 const style=await art.evaluate(el=>{
  const computed=getComputedStyle(el),image=el.getBoundingClientRect();
  const module=el.parentElement.getBoundingClientRect(),panel=el.parentElement.querySelector('.plan-context-preview');
  const surface=getComputedStyle(panel),dots=getComputedStyle(panel,'::before');
  const icon=el.querySelector('.product-icon').getBoundingClientRect(),previewRect=panel.getBoundingClientRect();
  return {position:computed.position,pointerEvents:computed.pointerEvents,decorative:el.getAttribute('aria-hidden'),
   opacity:Number(computed.opacity),visible:image.width>0&&image.height>0,
   contained:image.x>=module.x&&image.right<=module.right+1&&image.y>=module.y&&image.bottom<=module.bottom+1,
   behindPreview:Number(computed.zIndex)<Number(surface.zIndex==='auto'?0:surface.zIndex),
   surfaceAlpha:Number(surface.backgroundColor.match(/[\d.]+/g)[3]??1),
   gradient:surface.backgroundImage.includes('radial-gradient'),
   decorativeDots:dots.content!=='none'&&dots.backgroundImage.includes('radial-gradient')&&dots.pointerEvents==='none',
   overlapsPreview:icon.left<previewRect.right&&icon.right>previewRect.left&&icon.top<previewRect.bottom&&icon.bottom>previewRect.top,
   visibleBelowPreview:Math.min(module.bottom,icon.bottom)>previewRect.bottom+1};
 });
 assert.deepEqual(style,{position:'absolute',pointerEvents:'none',decorative:'true',opacity:narrow ? .15 : .2,
  visible:true,contained:true,behindPreview:true,surfaceAlpha:.82,gradient:true,decorativeDots:true,
  overlapsPreview:true,visibleBelowPreview:true});
};
const previewItems=page=>preview(page).locator('button.plan-preview-task');
const previewTask=(page,title)=>preview(page).getByRole('button',{name:title,exact:true});
const more=(page,language='zh')=>preview(page).getByRole('button',{name:language==='en'?'View more':'查看更多',exact:true});
const viewGoals=(page,language='zh')=>preview(page).getByRole('button',{name:language==='en'?'View goals':'查看目标',exact:true});
const selected=async(page,id)=>{
 const pressed=await page.locator('.plan-context-records button[aria-pressed="true"]').evaluateAll(buttons=>buttons.map(button=>button.closest('[data-plan-card]').dataset.planCard));
 assert.deepEqual(pressed,[id]);
};
const neutral=page=>heading(page).hover();
const geometry=page=>page.locator('.plan-context').evaluate(el=>{
 const rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};};
 return{module:rect(el),stage:rect(el.closest('.plan-stage')),records:rect(el.querySelector('.plan-context-records')),preview:rect(el.querySelector('.plan-context-preview')),cards:[...el.querySelectorAll('.plan-summary-row')].map(rect),icons:[...el.querySelectorAll('.plan-context-illustration')].map(rect),buttons:[...el.querySelectorAll('.plan-context-button')].map(rect)};
});
const counts=page=>page.locator('.plan-context-records .plan-summary-count strong').allTextContents();
const verticalLayout=({cards,records})=>assert.ok(cards.every((r,index)=>
 Math.abs(r.x-records.x)<=1&&Math.abs(r.width-records.width)<=1&&r.height>=44&&(index===0||r.y>=cards[index-1].y+cards[index-1].height)
));
const labelAndCountAlignment=async page=>{
 const positions=await page.locator('.plan-context-records .plan-wave-card').evaluateAll(cards=>cards.map(card=>{
  const button=card.getBoundingClientRect();
  const label=card.querySelector('.plan-wave-label').getBoundingClientRect();
  const count=card.querySelector('.plan-summary-count').getBoundingClientRect();
  return {labelInset:label.left-button.left,countInset:button.right-count.right,space:count.left-label.right};
 }));
 assert.ok(positions.every(({labelInset,countInset,space})=>labelInset<=24&&countInset<=24&&space>=0),'Status labels should align left and counts should align right');
};
const splitLayout=({records,preview})=>{
 assert.ok(records.x+records.width<=preview.x,'Preview must be to the right of the status cards');
 assert.ok(Math.abs(records.y-preview.y)<=2,'Both columns must start on the same row');
 assert.ok(records.width>=preview.width*.7&&records.width<=preview.width*1.3,'Both desktop columns should take about half the available width');
};
const read=page=>page.evaluate(KEY=>JSON.parse(localStorage.getItem(KEY)),KEY);
const stageReady=(page,id)=>page.locator(`.plan-stage[data-stage-view="${id}"][data-stage-phase="idle"]`).waitFor();
const returnOverview=async(page,id)=>{await page.locator(`[data-stage-detail="${id}"] .plan-detail-back`).click();await stageReady(page,'overview');};
const unchanged=(a,b)=>{for(const key of ['goal','backup','decision','tasks','planVersion'])assert.deepEqual(b[key],a[key],key);};
const settled=(control,yellow)=>control.evaluate((el,yellow)=>new Promise((resolve,reject)=>{
 const until=performance.now()+2500,cover=el.querySelector('.plan-wave-cover');
 const frame=()=>{
  const transform=getComputedStyle(cover).transform,m=new DOMMatrixReadOnly(transform==='none'?undefined:transform);
  const expected=yellow?0:-cover.getBoundingClientRect().width;
  const moving=el.getAnimations({subtree:true}).some(a=>a.transitionProperty==='transform'&&a.playState==='running');
  if(Math.abs(m.e-expected)<.1&&!moving)resolve();
  else if(performance.now()>until)reject(Error('Status animation did not settle'));
  else requestAnimationFrame(frame);
 };
 frame();
}),yellow);
async function sampleClick(control){
 await control.evaluate(el=>{
  const cover=el.querySelector('.plan-wave-cover'),content=el.querySelector('.plan-wave-content');
  const label=el.querySelector('.plan-wave-label'),count=el.querySelector('.plan-summary-count');
  const matrix=node=>{
   const transform=getComputedStyle(node).transform;
   return new DOMMatrixReadOnly(transform==='none'?undefined:transform);
  };
  el.statusClickSample=new Promise((resolve,reject)=>el.addEventListener('click',()=>{
   const frames=[],clickTime=performance.now();
   let waveDuration,labelDuration;
   const sample=()=>{
    const waveRect=cover.getBoundingClientRect(),labelRect=label.getBoundingClientRect(),countRect=count.getBoundingClientRect();
    const animations=el.getAnimations({subtree:true}).filter(a=>a.transitionProperty==='transform');
    waveDuration??=animations.find(a=>a.effect.target===cover)?.effect.getTiming().duration;
    labelDuration??=animations.find(a=>a.effect.target===label)?.effect.getTiming().duration;
    const waveX=matrix(cover).e,started=label.hasAttribute('data-wave-covered'),elapsed=performance.now()-clickTime;
    frames.push({elapsed,started,waveX,waveFront:waveRect.left+waveRect.width*303.5/320,
     labelX:labelRect.left,labelRight:labelRect.right,countX:countRect.left,counterError:Math.abs(waveX+matrix(content).e)});
    if(started&&Math.abs(waveX)<.1&&animations.every(a=>a.playState!=='running')){
     if(!Number.isFinite(labelDuration)){
      reject(Error('The moving label never started a transition'));
      return;
     }
     // Sample the active easing at equal time intervals, regardless of browser frame cadence.
     const probe=document.createElement('span');
     probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none';
     document.body.append(probe);
     const motion=probe.animate([{transform:'translateX(0px)'},{transform:'translateX(100px)'}],
      {duration:labelDuration,easing:getComputedStyle(label).transitionTimingFunction,fill:'both'});
     motion.pause();
     const motionPositions=[0,.15,.30,.45,.60,.75].map(progress=>{
      motion.currentTime=labelDuration*progress;
      return matrix(probe).e/100;
     });
     motion.cancel();probe.remove();
     resolve({waveDuration,labelDuration,frames,motionPositions,mask:getComputedStyle(cover).maskImage});
    }else if(elapsed>2000){
     reject(Error('Status animation did not reach its settled state'));
    }else requestAnimationFrame(sample);
   };
   requestAnimationFrame(sample);
  },{once:true}));
 });
 await control.click();
 return control.evaluate(el=>el.statusClickSample.finally(()=>delete el.statusClickSample));
}
function checkClickSample(sample){
 const {frames,waveDuration,labelDuration,motionPositions}=sample,start=frames[0],end=frames.at(-1);
 const covered=frames.findIndex(frame=>frame.waveFront>=start.labelRight);
 const slide=frames.findIndex(frame=>frame.started);
 const move=frames.findIndex(frame=>frame.labelX>start.labelX+.1);
 const peak=frames.reduce((best,frame)=>frame.labelX>best.labelX?frame:best);
 const [early,middle,late]=[0,2,4].map(i=>motionPositions[i+1]-motionPositions[i]);
 assert.equal(waveDuration,360);
 assert.equal(labelDuration,400);
 assert.ok(early>0&&late>0&&middle>1.3*Math.max(early,late),'The label must accelerate from the start and decelerate before the rebound');
 assert.ok(covered>0&&slide>=covered&&slide<=covered+1,'Start sliding as soon as the wave reaches the entire label');
 assert.ok(move>=slide&&frames[move].elapsed-frames[slide].elapsed<=65&&frames[move].waveX<-.1,'Text should start moving while the wave is still travelling');
 assert.ok(frames.slice(0,covered).every(frame=>Math.abs(frame.labelX-start.labelX)<.1),'The label moved before the wave covered it');
 assert.ok(frames.slice(move).every(frame=>frame.labelRight<=frame.waveFront+1),'The moving label must stay within the yellow wave');
 assert.ok(Math.abs(end.waveX)<.1&&frames.every(frame=>frame.counterError<1)&&sample.mask.includes('plan-wave-mask.svg'));
 assert.ok(end.labelX>start.labelX+20&&peak.labelX>end.labelX+.5,'The label must slide right with a small overshoot');
 assert.ok(peak.labelX-end.labelX<=10&&peak.labelRight<=peak.countX,'Bounce should fit before the count');
 assert.ok(frames.every(frame=>Math.abs(frame.countX-start.countX)<.1),'Count should remain fixed');
}
const fixedButton=async(control,expected,state)=>{
 const samples=await control.evaluate(el=>new Promise(resolve=>{
  const frames=[],until=performance.now()+180;
  const sample=()=>{
   const {x,y,width,height}=el.getBoundingClientRect(),style=getComputedStyle(el);
   const matrix=new DOMMatrixReadOnly(style.transform==='none'?undefined:style.transform);
   const motionAnimation=el.getAnimations().some(animation=>animation.id==='button-motion');
   frames.push({bounds:{x,y,width,height},matrixIsIdentity:matrix.isIdentity,scale:style.scale,motionAnimation,hovered:el.matches(':hover'),active:el.matches(':active')});
   if(performance.now()<until)requestAnimationFrame(sample);else resolve(frames);
  };
  sample();
 }));
 for(const {bounds,matrixIsIdentity,scale,motionAnimation,hovered,active} of samples){
  assert.ok(matrixIsIdentity,`${state} transformed the status button`);
  assert.ok(scale==='none'||scale.split(/\s+/).every(value=>Number(value)===1),`${state} scaled the status button`);
  assert.equal(motionAnimation,false,`${state} started the shared button animation`);
  assert.ok(Object.keys(expected).every(key=>Math.abs(bounds[key]-expected[key])<.1),`${state} changed the status button bounds`);
  assert.equal(hovered,true,`${state} should occur with the pointer over the status button`);
  assert.equal(active,state==='press',`${state} should reflect whether the pointer is down`);
 }
};
async function check(name,options,run){
 if(process.env.PLAN_CARD_CASE&&!name.includes(process.env.PLAN_CARD_CASE))return;
 const{context,page}=await setup(options);
 try{const detail=await run(page);results.push({name,status:'pass',...detail});console.log('PASS '+name);}
 catch(error){results.push({name,status:'fail',error:error.stack});console.error('FAIL '+name,error.message);await page.screenshot({path:output+'/实际截图/失败-'+name+'.png',fullPage:true});}
 finally{await context.close();await writeFile(output+'/页面检查结果.json',JSON.stringify({results,errors},null,2));}
}

try{
 await check('扁平基色与小波浪遮罩',{},async page=>{
  assert.equal(await page.locator('.plan-wave-card').count(),ids.length);assert.equal(await page.locator('.plan-flip-inner,.plan-flip-face,.plan-flip-edge').count(),0);
  assert.deepEqual(await counts(page),['0','0','0']);
  const styles=await page.locator('.plan-wave-card[aria-pressed="false"]').evaluateAll(els=>els.map(el=>{const s=getComputedStyle(el),c=getComputedStyle(el.querySelector('.plan-wave-cover'));return{background:s.backgroundColor,image:s.backgroundImage,shadow:s.boxShadow,perspective:s.perspective,transform:s.transform,cover:c.backgroundColor,coverImage:c.backgroundImage};}));
  assert.equal(styles.length,2);
  for(const s of styles)assert.deepEqual(s,{background:'rgb(232, 241, 250)',image:'none',shadow:'none',perspective:'none',transform:'none',cover:'rgb(246, 223, 145)',coverImage:'none'});
  const mask=await page.evaluate(async()=>{const img=new Image();img.src='/illustrations/plan-wave-mask.svg';await img.decode();const canvas=document.createElement('canvas');canvas.width=320;canvas.height=48;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,320,48);const pixels=ctx.getImageData(0,0,320,48).data;const edges=[2,8,12,18,24,30,36,42,46].map(y=>{for(let x=319;x>=0;x--)if(pixels[(y*320+x)*4+3]>=128)return x;return-1;});return{edges,amplitude:Math.max(...edges)-Math.min(...edges)};});
  assert.ok(mask.amplitude>=4&&mask.amplitude<=12,'Wave must remain visible but small');return{styles,mask};
 });
 await check('我的计划独占总览模块',{},async page=>{
  assert.deepEqual(await heading(page).allTextContents(),['我的计划']);
  assert.deepEqual(await page.locator('.plan-context-records [data-plan-card]').evaluateAll(cards=>cards.map(card=>card.dataset.planCard)),ids);
  assert.deepEqual(await page.locator('.plan-context-records .plan-wave-label').allTextContents(),labels);
  for(const removed of ['我的目标','编辑目标并预览','目标制定','目标执行','计划制定','计划执行','调整目标与预算'])assert.equal(await page.getByText(removed,{exact:true}).count(),0,removed);
  assert.equal(await page.locator('.plan-context a[href^="/plan/goals"], .plan-adjustment').count(),0);
  const editor=page.getByRole('link',{name:'编辑计划',exact:true});assert.equal(await editor.getAttribute('href'),'/plan/schedule');
  const layout=await geometry(page),{module,stage}=layout;
  assert.ok(Math.abs(module.width-stage.width)<=2);
  verticalLayout(layout);splitLayout(layout);
  await labelAndCountAlignment(page);
  await selected(page,'actions');
  assert.equal(await preview(page).getByText('当前没有待行动任务。',{exact:true}).count(),1);
  assert.equal(await previewItems(page).count(),0);
  assert.equal(await more(page).count(),0);
  assert.equal(await viewGoals(page).count(),0);
  await page.locator('.plan-context').screenshot({path:output+'/实际截图/全宽计划总览.png'});
  await editor.click();await page.locator('.plan-scheduler').waitFor();await page.waitForURL('**/plan/schedule');return{geometry:layout};
 });
 await check('整卡日历背景与悬停黄描边',{},async page=>{
  await calendarBackground(page);
  const background=page.locator('.plan-context-decoration');assert.equal(await background.count(),1);assert.equal(await background.getAttribute('aria-hidden'),'true');
  assert.equal(await background.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  const patterns=[];
  for(const id of ids){
   const control=card(page,id);assert.equal(await control.locator('.plan-card-pattern').count(),2);
   for(const tone of ['blue','yellow']){
    const pattern=control.locator('.plan-card-pattern-'+tone);
    const info=await pattern.evaluate(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect();return{hidden:el.getAttribute('aria-hidden'),focusable:el.getAttribute('focusable'),pointer:s.pointerEvents,shapeCount:el.querySelectorAll('circle,path').length,fill:getComputedStyle(el.querySelector('circle')).fill,contained:r.width<=p.width+1&&r.height<=p.height+1};});
    assert.equal(info.hidden,'true');assert.equal(info.focusable,'false');assert.equal(info.pointer,'none');assert.ok(info.shapeCount>0);assert.ok(info.contained);patterns.push({id,tone,...info});
   }
   assert.notEqual(patterns.at(-1).fill,patterns.at(-2).fill,'Both states must use their own visible palette');
   await control.hover();await settled(control,false);
   await page.waitForFunction(id=>{
    const control=document.querySelector(`[data-plan-card="${id}"]>.plan-wave-card`);
    const style=getComputedStyle(control),[red,green,blue]=style.borderTopColor.match(/\d+/g).map(Number);
    return style.borderTopWidth==='2px'&&red>=180&&green>=130&&red-blue>=35&&green-blue>=20;
   },id);
   assert.equal(await control.evaluate(el=>{const r=el.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.plan-wave-card')===el;}),true,'Decoration intercepted the control');
   assert.equal(await control.getAttribute('data-wave-active'),'false');
   if(id==='progress')await page.locator('.plan-context').screenshot({path:output+'/实际截图/悬停黄描边.png'});
   await neutral(page);await settled(control,false);
  }
  const footer=await page.locator('.plan-context-button').evaluateAll(els=>els.map(el=>({before:getComputedStyle(el,'::before').content,after:getComputedStyle(el,'::after').content})));for(const item of footer){assert.notEqual(item.before,'none');assert.notEqual(item.after,'none');}
  return{patterns,footer};
 });
 await check('点击后波浪先覆盖文字再右滑回弹',{},async page=>{
  const before=await geometry(page),samples=[];
  for(const id of ids){
   const control=card(page,id),sample=await sampleClick(control);
   checkClickSample(sample);
   await selected(page,id);
   assert.equal(await control.getAttribute('data-wave-active'),'true');
   await settled(control,true);
   for(const other of ids.filter(item=>item!==id))await settled(card(page,other),false);
   await neutral(page);
   await settled(control,true);
   assert.deepEqual(await geometry(page),before);
   if(id==='actions')await page.locator('.plan-context').screenshot({path:output+'/实际截图/点击黄色选中.png'});
   samples.push({id,sample});
  }
  return{samples};
 });
 await check('状态按钮悬停按下与点击时尺寸稳定',{},async page=>{
  for(const id of ['progress','completed','actions']){
   const control=card(page,id);
   await neutral(page);
   await control.scrollIntoViewIfNeeded();
   const bounds=await control.boundingBox();
   assert.ok(bounds);
   await control.hover();
   await fixedButton(control,bounds,'hover');
   await page.mouse.down();
   try{await fixedButton(control,bounds,'press');}
   finally{await page.mouse.up();}
   await fixedButton(control,bounds,'click');
   await selected(page,id);
  }
 });
 await check('覆盖中切换与详情焦点返回',{planned:true},async page=>{
  const before=await read(page),control=card(page,'progress');
  await card(page,'actions').click();
  await card(page,'completed').click();
  await control.click();await stageReady(page,'overview');
  await selected(page,'progress');
  const task=previewItems(page).first();
  await task.click();await stageReady(page,'progress');
  const toggle=page.locator('[data-stage-detail="progress"] [data-stage-task="task-demo"] .plan-detail-item-toggle');
  assert.equal(await toggle.evaluate(el=>el===document.activeElement),true);
  await returnOverview(page,'progress');
  await selected(page,'progress');assert.equal(await task.evaluate(el=>el===document.activeElement),true);unchanged(before,await read(page));
  await settled(control,true);
  for(const id of ['actions','completed'])await settled(card(page,id),false);
 });
 await check('真实状态清单及数量',{planned:true},async page=>{
  assert.deepEqual(await counts(page),['3','2','2']);
  const before=await read(page),url=page.url();
  const tasks=[['next','blocked'],['task-demo'],['done']];
  for(const [index,id] of ids.entries()){
   await card(page,id).click();await stageReady(page,'overview');await selected(page,id);
   assert.equal(await previewItems(page).count(),tasks[index].length);
   assert.equal(await more(page).count(),0);
   await viewGoals(page).click();await stageReady(page,id);
   const detail=page.locator(`[data-stage-detail="${id}"]`);
   assert.equal(await detail.locator('h2').innerText(),labels[index]);
   assert.deepEqual(await detail.locator('[data-stage-task]').evaluateAll(items=>items.map(item=>item.dataset.stageTask)),tasks[index]);
   assert.equal(await detail.locator('[data-stage-goal]').count(),1);
   assert.equal(page.url(),url);await returnOverview(page,id);
  }
  unchanged(before,await read(page));
 });
 await check('有目标但没有任务也可查看目标',{planned:true,pendingTaskCount:0},async page=>{
  await selected(page,'actions');
  assert.deepEqual(await counts(page),['1','2','2']);
  assert.equal(await previewItems(page).count(),0);
  assert.equal(await more(page).count(),0);
  await viewGoals(page).click();await stageReady(page,'actions');
  assert.equal(await page.locator('[data-stage-detail="actions"] [data-stage-goal]').count(),1);
 });
 await check('恰好三项任务时隐藏查看更多',{planned:true,pendingTaskCount:3},async page=>{
  await selected(page,'actions');
  assert.equal((await counts(page))[0],'4','Goals remain part of the status count');
  assert.equal(await previewItems(page).count(),3);
  assert.equal(await more(page).count(),0,'Only tasks count toward the overflow threshold');
  assert.equal(await viewGoals(page).count(),1);
 });
 await check('超过三项只预览前三项并可查看完整清单',{planned:true,pendingTaskCount:4},async page=>{
  const before=await read(page);
  await selected(page,'actions');
  await calendarBackground(page);
  assert.equal((await counts(page))[0],'5');
  assert.equal(await previewItems(page).count(),3);
  for(const title of ['记录岗位需求','核对行动材料','整理行动记录'])assert.equal(await previewTask(page,title).count(),1);
  assert.equal(await previewTask(page,'更新实践清单').count(),0);
  const panelBounds=await preview(page).boundingBox(),buttonBounds=await more(page).boundingBox(),lastTaskBounds=await previewItems(page).last().boundingBox();
  assert.ok(buttonBounds.x+buttonBounds.width>panelBounds.x+panelBounds.width/2&&buttonBounds.y>=lastTaskBounds.y+lastTaskBounds.height);
  await page.locator('.plan-context').screenshot({path:output+'/实际截图/待行动-三项预览与查看更多.png'});
  await more(page).click();await stageReady(page,'actions');
  const detail=page.locator('[data-stage-detail="actions"]');
  assert.deepEqual(await detail.locator('[data-stage-task]').evaluateAll(items=>items.map(item=>item.dataset.stageTask)),['next','blocked','third','fourth']);
  await returnOverview(page,'actions');await selected(page,'actions');
  assert.equal(await more(page).evaluate(el=>el===document.activeElement),true);
  await card(page,'progress').click();await selected(page,'progress');
  assert.equal(await previewItems(page).count(),1);assert.equal(await more(page).count(),0);
  await card(page,'completed').click();await selected(page,'completed');
  assert.equal(await previewItems(page).count(),1);assert.equal(await more(page).count(),0);
  await page.reload();await page.locator('.plan-wave-card').first().waitFor();await selected(page,'actions');
  unchanged(before,await read(page));
 });
 await check('开始及完成行动时同步状态与数量',{planned:true,reducedMotion:'reduce'},async page=>{
  await previewTask(page,'记录岗位需求').click();await stageReady(page,'actions');
  const pendingTask=page.locator('[data-stage-detail="actions"] [data-stage-task="next"]');
  await pendingTask.getByRole('button',{name:'开始执行',exact:true}).click();
  await pendingTask.waitFor({state:'detached'});
  await returnOverview(page,'actions');assert.deepEqual(await counts(page),['2','3','2']);
  assert.equal(await previewTask(page,'记录岗位需求').count(),0);
  assert.equal(await card(page,'actions').evaluate(el=>el===document.activeElement),true);
  await card(page,'progress').click();await previewTask(page,'记录岗位需求').click();await stageReady(page,'progress');
  const activeTask=page.locator('[data-stage-detail="progress"] [data-stage-task="next"]');
  await activeTask.getByRole('button',{name:'查看与记录',exact:true}).click();
  await activeTask.getByRole('button',{name:'完成任务',exact:true}).click();
  await activeTask.waitFor({state:'detached'});
  await returnOverview(page,'progress');assert.deepEqual(await counts(page),['2','2','3']);
  await selected(page,'progress');assert.equal(await previewTask(page,'记录岗位需求').count(),0);
  await card(page,'completed').click();await previewTask(page,'记录岗位需求').click();await stageReady(page,'completed');
  await page.locator('[data-stage-detail="completed"] [data-stage-task="next"]').waitFor();
 });
 await check('键盘与快速移入移出',{},async page=>{
  const control=card(page,'progress');await card(page,'actions').focus();await page.keyboard.press('Tab');await settled(control,false);assert.notEqual(await control.evaluate(el=>getComputedStyle(el).outlineStyle),'none');await page.keyboard.press('Enter');await stageReady(page,'overview');await selected(page,'progress');await heading(page).click();
  for(const id of [...ids,...ids])await card(page,id).hover();
  await neutral(page);for(const id of ids)await settled(card(page,id),id==='progress');
 });
 for(const[name,width,language]of[['中文窄桌面',1024,'zh'],['英文窄桌面',1024,'en'],['宽桌面',1920,'zh'],['中文窄屏',390,'zh'],['英文窄屏',390,'en']])await check(name,{width,language,planned:true,pendingTaskCount:4},async page=>{
  const before=await geometry(page);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);for(const id of ids){const el=card(page,id);assert.ok(await el.locator('.plan-wave-base').evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert.ok(await el.locator('.plan-wave-content').evaluate(e=>e.scrollWidth<=e.clientWidth+1));}
  verticalLayout(before);
  await labelAndCountAlignment(page);
  if(width===390){
   assert.ok(before.preview.y>=before.records.y+before.records.height,'Preview must stack below the status cards on narrow screens');
  }else splitLayout(before);
  await calendarBackground(page,width===390);
  const control=card(page,'actions'),sample=await sampleClick(control);
  checkClickSample(sample);await settled(control,true);await neutral(page);assert.deepEqual(await geometry(page),before);await page.locator('.plan-context').screenshot({path:output+'/实际截图/'+name+'.png'});
  if(language==='en'){
   assert.equal(await heading(page).innerText(),'My plan');
   assert.deepEqual(await page.locator('.plan-context-records .plan-wave-label').allTextContents(),['Pending actions','In progress','Completed']);
   assert.equal(await page.locator('.plan-context-next a').innerText(),'Edit plan');
   for(const id of ids)assert.ok(!/[\u3400-\u9fff]/.test(await card(page,id).getAttribute('aria-label')));
   assert.equal(await viewGoals(page,'en').count(),1);
   await more(page,'en').click();await stageReady(page,'actions');assert.equal(await page.locator('[data-stage-detail="actions"] h2').innerText(),'Pending actions');
  }return{geometry:before,sample};
 });
 await check('减少动态效果',{reducedMotion:'reduce'},async page=>{
  const before=await geometry(page);
  for(const id of ids){
   const control=card(page,id);
   await control.hover();await settled(control,false);
   await control.click();await selected(page,id);await settled(control,true);
   const motion=await control.evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.transitionProperty==='transform').length);
   assert.equal(motion,0);
   await neutral(page);
  }
  assert.deepEqual(await geometry(page),before);
  await page.locator('.plan-context').screenshot({path:output+'/实际截图/减少动态效果.png'});
 });
}finally{await writeFile(output+'/页面检查结果.json',JSON.stringify({results,errors},null,2));await browser.close();}
assert.deepEqual(errors,[]);assert.ok(results.length>0);assert.ok(results.every(r=>r.status==='pass'),'Some summary-card cases failed');
