import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'vite';
import {createAuthServer} from '../server/auth-server.mjs';
import {createAgentService} from '../server/agent/service.mjs';
import {learningLibraryRoute} from '../shared/learning-library.mjs';
import {AUTH_POLICY} from '../src/auth-contract.js';

const port = Number(process.env.LEARNING_LIBRARY_BROWSER_PORT || 5199);
const origin = `http://127.0.0.1:${port}`;
const databaseDirectory = await mkdtemp(join(tmpdir(),'learning-library-browser-'));
const outputDirectory = new URL('../docs/releases/learning-library-20261204/actual/',import.meta.url);
const auth = await createAuthServer({database:join(databaseDirectory,'auth.sqlite'),origin,agentFactory:business=>createAgentService({business})});
await new Promise(resolve=>auth.listen(0,'127.0.0.1',resolve));
process.env.CAREER_API_PROXY = `http://127.0.0.1:${auth.address().port}`;
process.env.VITE_AUTH_MODE = 'server';
const vite = await createServer({mode:'server',server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});
let browser;
try {
  await vite.listen();
  await mkdir(outputDirectory,{recursive:true});
  browser = await chromium.launch({channel:process.env.CAREER_BROWSER_CHANNEL||'chrome',headless:true});
  const context = await browser.newContext({viewport:{width:1440,height:960},reducedMotion:'reduce'});
  const stopGuide = {enabled:false,neverPrompt:true,active:null,seen:[]};
  await context.addInitScript(value=>localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify(value)),stopGuide);
  const initial = await context.request.get(`${origin}/api/auth/session`);
  const headers = {Origin:origin,'X-CSRF-Token':(await initial.json()).csrfToken};
  const registered = await context.request.post(`${origin}/api/auth/register`,{headers,data:{
    email:'learning-library-browser@example.test',password:'Synthetic library account passphrase!',agree:true,termsVersion:AUTH_POLICY.termsVersion,
  }});
  assert.equal(registered.status(),201);
  const account = await registered.json();
  headers['X-CSRF-Token'] = account.csrfToken;
  const workspace = await (await context.request.get(`${origin}/api/workspace`)).json();
  const saved = await context.request.put(`${origin}/api/workspace`,{headers,data:{
    actorId:account.user.id,state:{...workspace.state,onboard:true,budget:3,goal:'frontend'},baseVersion:workspace.revision,mutationId:randomUUID(),
  }});
  assert.equal(saved.status(),200);
  const capabilities = await (await context.request.get(`${origin}/api/system/capabilities`)).json();
  assert.equal(capabilities.ai,false);

  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const pageErrors = [];
  page.on('pageerror',error=>pageErrors.push(error.message));
  const resource = id=>page.locator(`[data-learning-resource="${id}"]`);
  const tabs = page.locator('main .tabs');
  const initialCatalog = page.waitForResponse(response=>response.url().includes('/api/learning-library?')&&response.ok());
  await page.goto(origin+learningLibraryRoute());
  const catalog = await (await initialCatalog).json();
  assert.equal(catalog.total,34);
  await resource('frontend-html-structure').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await writeFile(new URL('desktop.png',outputDirectory),await page.screenshot({animations:'disabled'}));
  await page.getByRole('link',{name:'下一页',exact:true}).click();
  await page.locator('[data-learning-resource^="skill-guide"]').first().waitFor();
  await tabs.getByRole('link',{name:'资源中心',exact:true}).click();
  await page.locator('.growth-library').waitFor();
  await tabs.getByRole('link',{name:'我的资源',exact:true}).click();
  await page.getByRole('heading',{name:'把完成的项目，留在这里',exact:true}).waitFor();

  await page.goto(`${origin}/career-map?career=frontend&branch=web-core&skill=responsive-css&step=learn`);
  await page.getByRole('link',{name:'查看此技能的学习资料',exact:true}).click();
  await resource('frontend-css-grid').waitFor();
  assert.equal(await resource('frontend-js-functions').count(),0);
  await page.getByRole('searchbox').fill('Flexbox');
  await page.getByRole('button',{name:'搜索资料',exact:true}).click();
  const flexbox = resource('frontend-css-flexbox');
  await flexbox.getByText('先修内容',{exact:true}).click();
  await flexbox.getByRole('link',{name:'CSS 盒模型与卡片样式',exact:true}).click();
  await resource('frontend-css-box').waitFor();
  assert.equal(await page.locator('[data-learning-resource]').count(),1);
  await page.getByRole('searchbox').fill('unpublished-xyz-test');
  await page.getByRole('button',{name:'搜索资料',exact:true}).click();
  await page.getByRole('heading',{name:'没有找到已发布的资料',exact:true}).waitFor();

  await page.setViewportSize({width:390,height:1060});
  await page.evaluate(()=>localStorage.setItem('career-prototype-language','en'));
  await page.goto(origin+learningLibraryRoute({q:'JavaScript',career:'frontend'}));
  await page.getByRole('heading',{name:'Find learning resources',exact:true}).waitFor();
  await resource('frontend-js-functions').waitFor();
  const geometry = await tabs.evaluate(element=>({viewport:innerWidth,page:document.documentElement.scrollWidth,
    tabs:element.clientWidth,tabsContent:element.scrollWidth}));
  assert.ok(geometry.page<=geometry.viewport+1&&geometry.tabsContent<=geometry.tabs+1,JSON.stringify(geometry));
  await page.evaluate(()=>document.fonts.ready);
  await writeFile(new URL('mobile-en.png',outputDirectory),await page.screenshot({animations:'disabled'}));
  assert.deepEqual(pageErrors,[]);
  const report = {mode:'account browser, local non-production',catalogCount:catalog.total,providerEnabled:capabilities.ai,
    existingTabs:true,paging:true,skillMap:true,search:true,prerequisites:true,gap:true,mobile:geometry,pageErrors};
  await writeFile(new URL('browser-results.json',outputDirectory),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
} finally {
  await browser?.close();
  await vite.close();
  await new Promise(resolve=>auth.close(resolve));
  await rm(databaseDirectory,{recursive:true,force:true});
}
