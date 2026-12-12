import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {localBusinessHarness} from './helpers/local-business-harness.mjs';
import {signInAfterRegistration} from './helpers/auth-browser-fixture.mjs';
const production=process.env.PLATFORM_TEST_PRODUCTION==='1';
const out=path.resolve('checks/backend-completeness-20261030'+(production?'/production':''));await mkdir(out,{recursive:true});
const report={localOnly:!production,production,syntheticOnly:true,realProviderCalls:0,checks:[],pageErrors:[],passed:false};let harness,browser,page,registered=false,reads=0,modelCalls=0;
const email='suggestions-'+randomUUID()+'@example.invalid',password='Synthetic suggestions 2026!';
const check=s=>report.checks.push(s),saved=()=>page.locator('.server-save-status[data-status="saved"]').waitFor();
try{
 harness=production?{base:'https://47.250.133.180',close:async()=>{}}:await localBusinessHarness({seedCoursePack:false,practiceTrials:false,mailTransport:null});browser=await chromium.launch({channel:'msedge',headless:true,args:['--no-proxy-server']});const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 await context.addInitScript(()=>localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({active:null,seen:[],enabled:false,neverPrompt:true})));
 await context.route('**/*',route=>{const url=new URL(route.request().url());return ['http:','https:'].includes(url.protocol)&&url.origin!==harness.base?route.abort():route.continue();});
 page=await context.newPage();page.on('response',r=>{if(r.url().endsWith('/api/auth/register')&&r.status()===201)registered=true;});page.on('pageerror',e=>report.pageErrors.push(e.message));page.on('request',req=>{if(req.url().endsWith('/api/agent/suggestions'))reads++;if(req.url().endsWith('/api/agent/respond'))modelCalls++;});
 page.setDefaultTimeout(20000);await page.goto(harness.base+'/auth');await page.locator('.auth-switch button').click();await page.locator('#auth-email').fill(email);await page.locator('#auth-password').fill(password);await page.locator('[name=agree]').check();await page.locator('.auth-submit:not(:disabled)').click();
 await signInAfterRegistration(page,password);await page.waitForURL(harness.base+'/app');await saved();
 const panel=page.locator('.personal-suggestions'),rows=panel.locator(':scope > .personal-suggestion-list > li');
 const assertPushpins=async(links,expected)=>{
  const counts=await links.evaluateAll(elements=>elements.map(link=>
   link.querySelectorAll('[data-product-icon="pushpin"][aria-hidden="true"]').length));
  assert.deepEqual(counts,Array(expected).fill(1));
 };
 const assertBenefits=async(links,expected)=>{
  const details=await links.evaluateAll(elements=>elements.map(link=>{
   const benefit=link.querySelector('.personal-suggestion-benefit');
   const label=document.getElementById(link.getAttribute('aria-labelledby'));
   const arrow=link.querySelector(':scope > [data-product-icon="arrow"]');
   return {text:benefit?.textContent.trim(),
    described:Boolean(benefit?.id&&link.getAttribute('aria-describedby')===benefit.id),
    ordered:Boolean(label&&link.contains(label)&&benefit&&arrow&&!label.contains(benefit)
     &&(label.compareDocumentPosition(benefit)&Node.DOCUMENT_POSITION_FOLLOWING)
     &&(benefit.compareDocumentPosition(arrow)&Node.DOCUMENT_POSITION_FOLLOWING)),
    visible:Boolean(benefit?.getClientRects().length&&getComputedStyle(benefit).visibility==='visible'),
    colorSeparated:Boolean(benefit&&label&&getComputedStyle(benefit).color!==getComputedStyle(label).color)};
  }));
  assert.equal(details.length,expected);
  assert.equal(new Set(details.map(detail=>detail.text)).size,expected);
  for(const detail of details){
   assert.ok(detail.text&&detail.described&&detail.ordered&&detail.visible&&detail.colorSeparated,JSON.stringify(detail));
  }
 };
 await panel.getByRole('heading',{name:'行动建议',exact:true}).waitFor();await rows.first().waitFor();
 assert.equal(await panel.locator(':scope > header svg').count(),1);
 const surfaceStyle=await panel.evaluate(element=>{
  const surface=getComputedStyle(element);
  const backdrop=getComputedStyle(element,'::before');
  return {border:surface.borderTopColor,background:surface.backgroundImage,
   decoration:backdrop.backgroundImage,decorationPointerEvents:backdrop.pointerEvents};
 });
 assert.equal(surfaceStyle.border,await page.locator('.home-growth-board').evaluate(element=>getComputedStyle(element).borderTopColor));
 assert.match(surfaceStyle.background,/linear-gradient\(/);
 assert.match(surfaceStyle.decoration,/radial-gradient\(/);
 assert.equal(surfaceStyle.decorationPointerEvents,'none');
 check('the heading has no decorative icon and the pale backdrop does not intercept controls');
 if(!production){
  const suggestionUrl=harness.base+'/api/agent/suggestions';
  const legacyAdviceKey=randomUUID();
  let feedbackPosts=0;
  const observeFeedback=request=>{
   if(request.method()==='POST'&&request.url()===suggestionUrl+'/feedback')feedbackPosts++;
  };
  let issuedRows;
  const serveLegacySuggestions=async route=>{
   if(route.request().method()!=='GET')return route.fallback();
   const response=await route.fetch({maxRedirects:0});
   if(!response.ok())return route.fulfill({response});
   const data=await response.json();
   issuedRows=data.suggestions.slice(0,2);
   await route.fulfill({response,json:{...data,adviceKey:legacyAdviceKey,suggestions:issuedRows}});
  };
  const dismissButtons=rows.getByRole('button',{name:'忽略此建议',exact:true});
  const interest=rows.getByRole('link',{name:'梳理职业兴趣',exact:true});
  const assertDismissed=async()=>{
   await interest.waitFor({state:'hidden'});
   await rows.getByRole('link',{name:'查看技能先修',exact:true}).waitFor();
   assert.equal(await rows.count(),5);
   assert.equal(await dismissButtons.count(),5);
   await assertPushpins(rows.getByRole('link'),5);
   await assertBenefits(rows.getByRole('link'),5);
  };
  page.on('request',observeFeedback);
  await page.route(suggestionUrl,serveLegacySuggestions);
  try{
   await page.reload();await saved();await rows.first().waitFor();
   assert.equal(issuedRows?.length,2);
   assert.equal(await rows.count(),5);
   const links=await rows.getByRole('link').evaluateAll(elements=>elements.map(element=>element.getAttribute('href')));
   assert.equal(new Set(links).size,5);
   assert.deepEqual(links.slice(0,2),issuedRows.map(row=>row.action.route));
   assert.equal(await dismissButtons.count(),5);
   await assertPushpins(rows.getByRole('link'),5);
   await assertBenefits(rows.getByRole('link'),5);
   await interest.waitFor();
   await panel.screenshot({path:path.join(out,'suggestions-legacy-desktop.png'),animations:'disabled'});
   check('an older API issuing two rows still renders five distinct actions with five dismiss controls');
   const interestRow=rows.filter({has:page.getByRole('link',{name:'梳理职业兴趣',exact:true})});
   await interestRow.getByRole('button',{name:'忽略此建议',exact:true}).click();
   await assertDismissed();
   const refreshed=page.waitForResponse(response=>response.url()===suggestionUrl&&response.ok());
   await panel.getByRole('button',{name:'刷新建议',exact:true}).click();
   await refreshed;
   await page.locator('.personal-suggestions[data-status="ready"]').waitFor();
   await assertDismissed();
   await page.reload();await saved();await rows.first().waitFor();
   await assertDismissed();
   assert.equal(feedbackPosts,0);
   check('dismissing a supplemental row replaces it and persists through refresh and reload without a feedback POST');
  }finally{
   await page.unroute(suggestionUrl,serveLegacySuggestions);
   page.off('request',observeFeedback);
  }
  await page.reload();await saved();await rows.first().waitFor();
 }
 assert.equal(await rows.count(),5);
 const destinations=await rows.getByRole('link').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
 assert.equal(new Set(destinations).size,5);
 assert.equal(await panel.getByRole('button',{name:'与我无关',exact:true}).count(),0);
 await assertPushpins(rows.getByRole('link'),5);
 await assertBenefits(rows.getByRole('link'),5);
 check('five distinct actions are visible without an unrelated-feedback button');
 check('each visible action has its own accessible development benefit');
 const first=rows.first(),basis=first.getByRole('button',{name:'查看建议依据',exact:true});
 await first.getByRole('link',{name:'比较职业方向',exact:true}).waitFor();
 assert.equal(await basis.getAttribute('aria-expanded'),'false');
 assert.equal(await first.locator('.personal-suggestion-basis').isVisible(),false);
 await basis.click();
 assert.equal(await basis.getAttribute('aria-expanded'),'true');
 await first.getByText('尚未选择主目标，可以先比较工作内容，不需要立即定方向。',{exact:true}).waitFor();
 await basis.click();check('each suggestion surfaces its action and reveals its rationale on demand');
 const refresh=panel.getByRole('button',{name:'刷新建议',exact:true});
 assert.equal((await refresh.innerText()).trim(),'');
 await refresh.locator('[data-product-icon="refresh"]').waitFor();
 const response=page.waitForResponse(r=>r.url().endsWith('/api/agent/suggestions')&&r.ok());
 await refresh.press('Enter');await response;await rows.nth(4).waitFor();
 check('the labelled refresh icon reloads suggestions by keyboard');
 const more=panel.locator('.personal-suggestion-more');
 await more.locator('summary').click();
 const expandedSuggestion=more.getByRole('link',{name:'查看技能先修',exact:true});
 await expandedSuggestion.waitFor();
 await assertPushpins(expandedSuggestion,1);
 await assertBenefits(expandedSuggestion,1);
 await more.locator('summary').click();check('additional suggestions can be expanded');
 await page.locator('.toast.show').waitFor({state:'hidden'});
 await panel.screenshot({path:path.join(out,'suggestions-desktop.png'),animations:'disabled'});
 if(!production){
  const actionSelector='.personal-suggestion-list a.personal-suggestion-action.plan-wave-card';
  const action=first.locator('a.personal-suggestion-action.plan-wave-card');
  const cover=action.locator(':scope > .plan-wave-cover');
  const content=cover.locator(':scope > .plan-wave-content');
  const transitionDurations=layer=>layer.evaluate(element=>
   getComputedStyle(element).transitionDuration.split(',').map(value=>Number.parseFloat(value)));
  const waitForCover=shown=>page.waitForFunction(({selector,shown})=>{
   const layer=document.querySelector(selector);
   if(!layer)return false;
   const transform=getComputedStyle(layer).transform;
   const offset=transform==='none'?0:new DOMMatrixReadOnly(transform).m41;
   return shown?Math.abs(offset)<0.5:offset<=1-layer.getBoundingClientRect().width;
  },{selector:actionSelector+' > .plan-wave-cover',shown},{timeout:3000});

  await page.emulateMedia({reducedMotion:'no-preference'});
  try{
   await panel.scrollIntoViewIfNeeded();
   await page.mouse.move(0,0);
   await action.locator(':scope > .plan-card-pattern-blue').waitFor();
   await content.waitFor({state:'attached'});
   await waitForCover(false);
   assert.ok((await transitionDurations(cover)).some(duration=>duration>0));
   const box=await action.boundingBox();
   assert.ok(box);
   await action.hover({position:{x:Math.floor(box.width*0.85),y:Math.floor(box.height/2)}});
   await waitForCover(true);
   await panel.screenshot({path:path.join(out,'suggestions-hover.png'),animations:'disabled'});
   await page.mouse.move(0,0);
   await waitForCover(false);
   await page.keyboard.press('Tab');
   await action.focus();
   await waitForCover(true);
   assert.ok(await action.evaluate(element=>{
    const style=getComputedStyle(element);
    return element.matches(':focus-visible')&&style.outlineStyle!=='none'&&parseFloat(style.outlineWidth)>0;
   }));
   assert.equal(await basis.getAttribute('aria-expanded'),'false');
   await page.emulateMedia({reducedMotion:'reduce'});
   for(const layer of [cover,content]){
    assert.ok((await transitionDurations(layer)).every(duration=>duration===0));
   }
   check('the suggestion wave reveals on hover and keyboard focus, retracts on leave, and respects reduced motion');
  }finally{
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.evaluate(selector=>document.querySelector(selector)?.blur(),actionSelector);
   await page.mouse.move(0,0);
  }
 }
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});await panel.scrollIntoViewIfNeeded();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(await rows.count(),5);
 }
 await panel.screenshot({path:path.join(out,'suggestions-mobile.png'),animations:'disabled'});
 check('five suggestions fit both narrow mobile widths');
 await panel.getByRole('link',{name:'预览一次小实践',exact:true}).click();
 await page.waitForURL(harness.base+'/learning');
 await page.getByRole('heading',{name:'学习与实践中心',exact:true}).waitFor();
 await page.goBack();await rows.first().getByRole('link',{name:'比较职业方向',exact:true}).waitFor();
 await panel.getByRole('link',{name:'梳理职业兴趣',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/assessment'&&url.hash==='#assessment-profile');
 await page.locator('#assessment-profile').waitFor();
 await page.goBack();await rows.first().getByRole('link',{name:'比较职业方向',exact:true}).waitFor();
 check('fallback suggestions open the real learning and interest assessment pages');
 const issuedFeedback=page.waitForResponse(response=>
  response.url()===harness.base+'/api/agent/suggestions/feedback'&&response.request().method()==='POST');
 await rows.first().getByRole('button',{name:'忽略此建议',exact:true}).click();
 const feedbackReply=await issuedFeedback;
 assert.ok(feedbackReply.ok());
 assert.equal(feedbackReply.request().postDataJSON().suggestionId,'explore-goal');
 await panel.getByRole('link',{name:'比较职业方向',exact:true}).waitFor({state:'hidden'});
 await rows.getByRole('link',{name:'查看技能先修',exact:true}).waitFor();
 assert.equal(await rows.count(),5);check('dismissing an action promotes a replacement');
 await rows.getByRole('link',{name:'查看技能先修',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/career-map'&&url.searchParams.get('view')==='overview');
 await page.locator('#skill-map-title').waitFor();
 await page.goBack();await rows.nth(4).waitFor();
 check('the replacement action opens the skill map');
 await page.reload();await saved();await rows.nth(4).waitFor();
 assert.equal(await panel.getByRole('link',{name:'比较职业方向',exact:true}).count(),0);
 assert.equal(await rows.count(),5);check('dismissal and the replacement survive reload');
 const before=reads;await page.waitForTimeout(1100);assert.equal(reads,before);check('idle page does not poll');
 await page.getByRole('button',{name:'Use English',exact:true}).first().click();
 await panel.getByRole('heading',{name:'Suggested actions',exact:true}).waitFor();
 await panel.getByRole('button',{name:'Refresh',exact:true}).waitFor();
 const englishAction=rows.getByRole('link',{name:'Preview a short practice',exact:true});
 await englishAction.waitFor();
 await assertBenefits(englishAction,1);
 assert.match((await englishAction.locator('.personal-suggestion-benefit').innerText()).trim(),/[a-z]/i);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 check('English suggestions and the refresh label fit on mobile');
 await page.setViewportSize({width:1440,height:1000});await panel.screenshot({path:path.join(out,'suggestions-desktop-en.png'),animations:'disabled'});
 assert.equal(modelCalls,0);assert.deepEqual(report.pageErrors,[]);report.passed=true;
}catch(e){report.error={message:e.message};process.exitCode=1;if(page)await page.screenshot({path:path.join(out,'suggestions-failure.png')}).catch(()=>{});}
finally{if(production&&registered&&page)try{const result=await page.evaluate(async({email,password})=>{const session=await(await fetch('/api/auth/session')).json();const r=await fetch('/api/auth/delete-account',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrfToken},body:JSON.stringify({email,currentPassword:password,confirmation:'DELETE_ACCOUNT'})});return {status:r.status,body:await r.json()};},{email,password});assert.equal(result.status,200);assert.equal(result.body.deleted,true);report.syntheticAccountDeleted=true;}catch(e){report.cleanupFailure=e.message;report.passed=false;process.exitCode=1;}await browser?.close();await harness?.close();report.modelRequests=modelCalls;report.suggestionReads=reads;await writeFile(path.join(out,'suggestions-browser.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));}
