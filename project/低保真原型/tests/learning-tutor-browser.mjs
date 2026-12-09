import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {chromium, expect} from '@playwright/test';
import {AUTH_POLICY} from '../src/auth-contract.js';
import {createAgentService} from '../server/agent/service.mjs';
import {importCoursePack} from '../server/course-library.mjs';
import {localBusinessHarness} from './helpers/local-business-harness.mjs';

const output = process.env.LEARNING_TUTOR_OUTPUT;
const received = [];
const harness = await localBusinessHarness({
  distDirectory:process.env.LEARNING_TUTOR_DIST || 'dist',
  agentFactory:business => createAgentService({
    business, enabled:true,
    provider:{configuredModel:'local-tutor-fixture', respond:async ({messages}) => {
      const input = JSON.parse(messages.at(-1).content);
      received.push(input);
      return {output:{statements:[{kind:'suggestion', text:'先用当前资料核对这一步的要求。',
        evidenceIds:[input.evidence[0].id]}], limitations:[]}};
    }},
  }),
});

let browser;
try {
  const seed = new DatabaseSync(harness.database);
  try { importCoursePack(seed, 'course-packs/practice-20261113'); }
  finally { seed.close(); }
  if (output) await mkdir(output,{recursive:true});
  browser = await chromium.launch({channel:'msedge',headless:true});
  const context = await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  await context.route('**/*', route => new URL(route.request().url()).origin === harness.base ? route.continue() : route.abort());
  await context.addInitScript(() => localStorage.setItem('career-prototype-operation-guide-v1',
    JSON.stringify({enabled:false,neverPrompt:true,active:null,seen:[]})));
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const session = await (await context.request.get(harness.base+'/api/auth/session')).json();
  const registration = await context.request.post(harness.base+'/api/auth/register',{
    headers:{Origin:harness.base,'X-CSRF-Token':session.csrfToken},
    data:{email:'learning-tutor@example.invalid',password:'Tutor local check 2026!',agree:true,termsVersion:AUTH_POLICY.termsVersion},
  });
  expect(registration.status()).toBe(201);

  const cases = [
    ['catalogue','/learning?career=data','project-list','catalog','multi-source-analysis'],
    ['public-resource','/learning?tab='+encodeURIComponent('学习资料库')+'&resource=frontend-html-structure','resource','v1','frontend-html-structure'],
    ['course-chapter','/learning/projects/quality?view=reading&chapter=2','project',':reading:2','quality'],
    ['historical-course-practice','/learning/projects/quality?version=1&view=practice&material=assignment','project','v1:practice','quality'],
    ['project-step','/learning/projects/quality?view=practice&step=evidence','project',':practice:evidence','quality'],
    ['growth-project','/learning/projects/multi-source-analysis?view=practice','project',':practice','multi-source-analysis'],
    ['project-handoff','/learning/projects/cross-registration-service?view=practice&step=handoff-2','project',':practice:handoff-2','cross-registration-service'],
  ];
  const records = [];
  for (const [name,path,kind,part,id] of cases) {
    await page.goto(harness.base+path,{waitUntil:'domcontentloaded'});
    const tutor = page.locator('header .workspace-chee-entry [data-learning-discussion-trigger]:visible');
    await expect(tutor).toHaveCount(1);
    const pending = page.waitForResponse(response => response.url().endsWith('/api/agent/discussion-sources') &&
      response.request().postDataJSON().discussion.refs.some(ref => ref.kind === kind && ref.part.endsWith(part)));
    await tutor.click();
    const sourceResponse = await pending;
    expect(sourceResponse.ok(),name).toBe(true);
    const {items} = await sourceResponse.json();
    const attached = items.find(item => item.ref.kind === kind && item.ref.id.includes(id) && item.ref.part.endsWith(part));
    expect(attached?.personal,name).toBe(false);
    const panel = page.locator('#learning-tutor-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByText('已关联当前页面的站内资料，可以直接提问。',{exact:true})).toBeVisible();
    await expect(panel.locator('input[type=file]')).toHaveCount(0);
    if (output && name==='project-step') {
      await panel.locator('.chee-welcome').screenshot({path:join(output,'project-welcome-detail.png')});
      await page.screenshot({path:join(output,'project-step.png')});
    }
    const prompt = panel.locator('.chee-welcome-prompts button').first();
    const question = await prompt.innerText();
    const before = received.length;
    await prompt.click();
    await expect(panel.locator('textarea')).toHaveValue(question);
    expect(received.length).toBe(before);
    await panel.locator('textarea').press('Enter');
    await expect(panel.getByRole('log')).toContainText('先用当前资料核对这一步的要求。');
    const input = received.at(-1);
    expect(input.context.surface).toBe('sidebar');
    expect(received.length).toBe(before+1);
    expect(input.evidence.length).toBeGreaterThan(0);
    expect(input.evidence.every(row=>row.sourceType==='approved_knowledge')).toBe(true);
    const source = input.evidence.find(row=>row.id.endsWith(attached.ref.stamp));
    expect(source?.text,name).toContain(id);
    const includedSample = source.text.includes('"inputExcerpts"');
    if (['historical-course-practice','project-step','growth-project'].includes(name)) expect(includedSample,name).toBe(true);
    records.push({name,source:attached.ref,providerEvidence:input.evidence.length,includedSample});
    console.log('PASS '+name+' · '+attached.label);
  }
  await page.setViewportSize({width:390,height:844});
  await page.goto(harness.base+'/learning/projects/quality?view=reading&chapter=2');
  const mobileTutor = page.locator('[data-learning-discussion-trigger]:visible');
  await mobileTutor.click();
  const panel = page.locator('#learning-tutor-panel');
  await expect(panel).toBeVisible();
  expect(await panel.evaluate(element=>element.matches(':modal'))).toBe(true);
  await expect(panel.getByRole('log')).toContainText('先用当前资料核对这一步的要求。');
  if (output) await page.screenshot({path:join(output,'mobile-chapter.png')});
  await page.keyboard.press('Escape');
  await expect(mobileTutor).toBeFocused();
  await page.goto(harness.base+'/learning?tab='+encodeURIComponent('我的资源'));
  await expect(page.locator('[data-learning-discussion-trigger]:visible')).toHaveCount(0);
  expect(errors).toEqual([]);
  if (output) await writeFile(join(output,'project-browser.json'),
    JSON.stringify({records,providerCalls:received.length,realModelCalls:0,pageErrors:errors},null,2));
} finally {
  await browser?.close();
  await harness.close();
}
