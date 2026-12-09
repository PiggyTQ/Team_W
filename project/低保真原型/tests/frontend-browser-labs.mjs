import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from '@playwright/test';
import {AUTH_POLICY} from '../src/auth-contract.js';
import {practiceRegistry} from '../src/practice-registry.js';
import labs from '../practice-labs/manifest.json' with {type:'json'};
import {localBusinessHarness} from './helpers/local-business-harness.mjs';

const dist = process.env.CAREER_FRONTEND_LAB_BUILD;
if (!dist) throw Error('Set CAREER_FRONTEND_LAB_BUILD to an account-mode Vite build.');
const output = resolve(process.env.CAREER_CHECK_OUTPUT || 'checks/frontend-project-audit-20261209');
const screenshots = join(output, 'actual');
const downloads = join(output, 'downloaded');
await Promise.all([mkdir(screenshots, {recursive:true}), mkdir(downloads, {recursive:true})]);
const projects = practiceRegistry.filter(project => project.career === 'frontend' || project.relatedCareers.includes('frontend'));
const selected = process.env.CAREER_FRONTEND_LAB_PROJECT;
assert.ok(!selected || projects.some(project => project.id === selected));
const harness = await localBusinessHarness({distDirectory:dist, seedCoursePack:false});
const browser = await chromium.launch({channel:'msedge', headless:true, args:['--no-proxy-server']});
const context = await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',acceptDownloads:true});
const page = await context.newPage();
const report = {catalog:[],projects:[],pageErrors:[],external:[]};
page.setDefaultTimeout(18000);
page.on('pageerror', error => report.pageErrors.push(error.message));
page.on('request', request => {
  if (request.url().startsWith('http') && !request.url().startsWith(harness.base+'/')) report.external.push(request.url());
});
await context.addInitScript(() => {
  if (window.top !== window) return;
  localStorage.setItem('career-prototype-language','zh');
  localStorage.setItem('career-prototype-operation-guide-v1',JSON.stringify({active:null,seen:[],enabled:false,neverPrompt:true}));
});

async function request(route, method = 'GET', payload) {
  const session = await (await context.request.get(harness.base+'/api/auth/session')).json();
  const response = await context.request.fetch(harness.base+route, {method,
    headers:{Origin:harness.base,...(session.user?{'X-Account-Id':session.user.id}:{}),
      ...(payload?{'X-CSRF-Token':session.csrfToken}:{})},
    ...(payload?{data:route==='/api/workspace'?{...payload,actorId:session.user.id}:payload}:{})});
  assert.ok(response.ok(), route+' '+await response.text());
  return response.json();
}

async function runChecks(frame, expected) {
  await frame.locator('#check').click();
  await frame.locator('#results li').nth(expected-1).waitFor();
  const pass = await frame.locator('#results [data-pass="true"]').count();
  return {pass,total:await frame.locator('#results li').count()};
}

async function verifyOffline(project, archive, expected) {
  const target = join(downloads, project.id, randomUUID());
  await mkdir(target,{recursive:true});
  execFileSync('python',['-c',[
    'import pathlib,sys,zipfile',
    'archive,target=sys.argv[1],pathlib.Path(sys.argv[2]).resolve()',
    'with zipfile.ZipFile(archive) as pack:',
    ' assert pack.testzip() is None',
    ' assert all(pathlib.Path(n).name==n for n in pack.namelist())',
    ' pack.extractall(target)',
    'with zipfile.ZipFile(target/"base-practice.zip") as base:',
    ' assert base.testzip() is None',
    ' assert all((target/"base"/n).resolve().is_relative_to(target/"base") for n in base.namelist())',
    ' base.extractall(target/"base")',
  ].join('\n'),archive,target]);
  execFileSync(process.execPath,['verify.mjs','--reference'],{cwd:join(target,'base'),encoding:'utf8',timeout:30000});
  const offline = await browser.newContext({viewport:{width:1280,height:900}});
  const tab = await offline.newPage();
  const external = [];
  const errors = [];
  tab.on('pageerror',error=>errors.push(error.message));
  await tab.route(/^https?:/,route=>{external.push(route.request().url());return route.abort();});
  try {
    const url = pathToFileURL(join(target,'lab.html'));
    url.searchParams.set('lang','zh');
    await tab.goto(url.href);
    const starter = await runChecks(tab,expected);
    assert.ok(starter.pass < expected, project.id+' starter should expose work still needed');
    const solved = await readFile(join(target,'reference.html'),'utf8');
    await tab.locator('#source').fill(solved);
    await tab.locator('#run').click();
    const reference = await runChecks(tab,expected);
    assert.deepEqual(reference,{pass:expected,total:expected},
      project.id+' offline DOM checks\n'+(await tab.locator('#results li').allTextContents()).join('\n'));
    const [exported] = await Promise.all([tab.waitForEvent('download'),tab.locator('#download').click()]);
    assert.equal(exported.suggestedFilename(),'index.html');
    assert.equal(await readFile(await exported.path(),'utf8'),solved);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    return {starter,completed:reference,baseReferenceRan:true};
  } finally {
    await offline.close();
  }
}

try {
  await request('/api/auth/register','POST',{
    termsVersion:AUTH_POLICY.termsVersion,email:'frontend-labs-'+randomUUID()+'@example.invalid',
    password:'Synthetic frontend lab password 2026!',agree:true});
  const initial = await request('/api/workspace');
  await request('/api/workspace','PUT',{state:{...initial.state,onboard:true,budget:168,goal:'frontend'},
    baseVersion:initial.revision,mutationId:randomUUID()});
  await page.goto(harness.base+'/learning?career=frontend');
  await page.locator('.growth-project-row').first().waitFor();
  report.catalog = await page.locator('.growth-project-row').evaluateAll(nodes=>nodes.map(node=>node.dataset.learningProject));
  assert.deepEqual(new Set(report.catalog),new Set(projects.map(project=>project.id)));
  for (const project of projects.filter(project=>!selected||project.id===selected)) {
    const {id,version,requiredFiles} = project;
    const lab = labs[id];
    const row = {id,version};
    report.projects.push(row);
    await page.goto(harness.base+'/learning/projects/'+id);
    await page.getByRole('link',{name:'打开浏览器实验',exact:true}).click();
    const [bundle] = await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'下载浏览器实验离线包'}).click()]);
    const archived = join(downloads,id+'.zip');
    await bundle.saveAs(archived);
    const digest = createHash('sha256').update(await readFile(archived)).digest('hex');
    assert.equal(digest,lab.sha256);
    row.downloadSha256 = digest;

    await page.getByRole('button',{name:'预览预算并安排实践',exact:true}).click();
    await page.getByRole('button',{name:'确认任务',exact:true}).click();
    await page.locator('#growth-editor').waitFor();
    const taskId = new URL(page.url()).searchParams.get('task');
    assert.ok(taskId);
    await page.locator('.growth-browser-lab-frame').scrollIntoViewIfNeeded();
    const frame = page.frameLocator('.growth-browser-lab-frame');
    const solved = await readFile(join('practice-labs',id,'1','reference.html'),'utf8');
    await frame.locator('#source').fill(solved);
    await frame.locator('#run').click();
    if (id === 'accessible-form') {
      const preview = frame.frameLocator('#preview');
      await preview.locator('#name').fill('Browser keyboard learner');
      await page.keyboard.press('Tab');
      await preview.locator('#email:focus').waitFor();
      await page.keyboard.press('Enter');
      await preview.locator('#email:focus[aria-invalid=true]').waitFor();
      row.previewKeyboard = true;
    }
    row.online = await runChecks(frame,lab.cases);
    assert.deepEqual(row.online,{pass:lab.cases,total:lab.cases},
      id+' in-site DOM checks\n'+(await frame.locator('#results li').allTextContents()).join('\n'));
    await page.locator('#project-browser-lab').scrollIntoViewIfNeeded();
    await page.screenshot({path:join(screenshots,id+'-site.png')});
    if (requiredFiles.includes('index.html')) {
      await frame.locator('#save').click();
      await frame.locator('#status').filter({hasText:'HTML 已保存到任务草稿。'}).waitFor();
      await page.locator('.growth-file-tabs').getByRole('button',{name:'index.html',exact:true}).click();
      assert.equal(await page.locator('#growth-editor').inputValue(),solved);
      row.savedHTML = true;
    }
    const artifact = JSON.parse(await readFile(join('course-packs/growth',id,String(version),'reference/artifact.json'),'utf8'));
    for (const [name,body] of Object.entries(artifact.files)) {
      if (name==='index.html' && row.savedHTML) continue;
      await page.locator('.growth-file-tabs').getByRole('button',{name,exact:true}).click();
      const note = name==='notes.md' ? body+'\n\n本轮浏览器实作检查 '+lab.cases+' 项通过。\n' : body;
      await page.locator('#growth-editor').fill(note);
    }
    await page.getByLabel('本人贡献',{exact:true}).fill('合成验收。运行本人实现的浏览器实验，核对交付文件并记录模拟交接。');
    await page.getByRole('button',{name:'检查文件与结果',exact:true}).click();
    await page.getByRole('heading',{name:'文件与结果核对通过',exact:true}).waitFor();
    await page.getByRole('button',{name:'提交本次产物',exact:true}).click();
    await page.getByRole('button',{name:'记录本人复核',exact:true}).click();
    await page.getByRole('button',{name:'确认本次范围并归档',exact:true}).click();
    await page.getByRole('heading',{name:'本次产物已归档',exact:true}).waitFor();
    const saved = (await request('/api/workspace')).state.tasks.find(task=>task.id===taskId);
    assert.equal(saved.completed,true);
    assert.equal(saved.projectCheck.masteryGranted,false);
    row.archived = true;
    row.offline = await verifyOffline(project,archived,lab.cases);
    console.log('PASS site, archive and offline',id);
  }
  await page.goto(harness.base+'/learning/projects/frontend-release-delivery');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Use English',exact:true}).click();
  await page.getByRole('link',{name:'Open browser lab',exact:true}).click();
  const mobileFrame = page.frameLocator('.growth-browser-lab-frame');
  await mobileFrame.getByRole('button',{name:'Run checks',exact:true}).waitFor();
  const mobile = await mobileFrame.locator('main').evaluate(main => ({
    width:document.documentElement.clientWidth,
    horizontalOverflow:main.scrollWidth>document.documentElement.clientWidth,
    columns:getComputedStyle(main.querySelector('.workbench')).gridTemplateColumns.split(' ').length,
  }));
  assert.ok(mobile.width<=390);
  assert.equal(mobile.horizontalOverflow,false);
  assert.equal(mobile.columns,1);
  report.englishMobile = mobile;
  await page.screenshot({path:join(screenshots,'release-lab-english-390.png')});
  assert.deepEqual(report.pageErrors,[]);
  assert.deepEqual(report.external,[]);
} finally {
  await writeFile(join(output,'browser-lab-results.json'),JSON.stringify(report,null,2)+'\n');
  await browser.close();
  await harness.close();
}
