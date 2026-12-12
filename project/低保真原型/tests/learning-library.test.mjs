import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {loadGuidanceBaseline} from '../server/agent/library.mjs';
import {createAgentService} from '../server/agent/service.mjs';
import {createAuthServer} from '../server/auth-server.mjs';
import {createLearningLibrary,validLearningLibrary} from '../server/learning-library.mjs';
import {learningLibraryRoute} from '../shared/learning-library.mjs';
import {AUTH_POLICY} from '../src/auth-contract.js';
import {normalizeWorkspaceRoute} from '../src/route-model.js';

test('the frontend curriculum has 720 minutes and a searchable path with live source links', () => {
  const pack = loadGuidanceBaseline().pack;
  const library = createLearningLibrary({loadPack:() => pack});
  const rows = library.search({career:'frontend'}).items;
  const schedulable = rows.filter(row => row.kind !== 'reference');
  assert.equal(schedulable.length, 12);
  assert.equal(schedulable.reduce((minutes,row) => minutes + row.minutes, 0), 720);
  const available = new Set();
  for (const row of schedulable) {
    assert.ok(row.prerequisites.every(id => available.has(id)));
    assert.match(row.source.href, /^https:\/\/developer\.mozilla\.org\//);
    assert.ok(row.title.zh && row.title.en && row.deliverable.zh);
    available.add(row.id);
  }
  for (const [query,id] of [['HTML','frontend-html-structure'],['Flexbox','frontend-css-flexbox'],['CSS Grid','frontend-css-grid'],['JavaScript 函数','frontend-js-functions'],['DOM 事件','frontend-dom-event-handling']]) {
    assert.ok(library.search({q:query,career:'frontend'}).items.some(row => row.id === id));
  }
  const skillLink = learningLibraryRoute({career:'frontend',skill:'responsive-css'});
  assert.equal(normalizeWorkspaceRoute(skillLink).invalidTab, false);
  assert.ok(library.search({career:'frontend',skill:'responsive-css'}).items.every(row => row.skillIds.includes('responsive-css')));
  assert.ok(library.search({resource:'frontend-css-flexbox'}).items[0].prerequisiteTitles[0].zh.includes('盒模型'));
  assert.equal(library.search({q:'指数不相关术语',career:'frontend'}).gap.query, '指数不相关术语');
  for (const q of ['React.js','Vue.js','Node.js']) {
    assert.equal(library.search({q,career:'frontend'}).items.filter(row=>row.kind!=='reference').length,0);
  }
  assert.deepEqual(library.search({skill:'unsourced-topic',career:'frontend'}).missingSkillIds, ['unsourced-topic']);
  assert.equal(library.search({career:'frontend',limit:12,offset:12}).items.length, 4);
});

test('validates additions and withdrawals from the published knowledge package', () => {
  const pack = loadGuidanceBaseline().pack;
  const library = createLearningLibrary({loadPack:() => pack});
  const item = {
    ...library.getResource('frontend-css-flexbox'), id:'added-flexbox', version:2,
    sourceId:pack.sources.find(source => source.origin?.skill === 'dom-events').id,
  };
  pack.learningLibrary = {items:[item],withdrawnIds:['frontend-css-grid']};
  assert.equal(validLearningLibrary(pack), true);
  assert.equal(library.getResource(item.id).version, 2);
  assert.equal(library.getResource('frontend-css-grid'), null);
  assert.equal(library.getResource('frontend-css-responsive'), null);
  assert.equal(library.getResource('frontend-mini-project'), null);
  pack.learningLibrary.items = [{...item,href:'http://unverified-source.example.test/'}];
  assert.equal(validLearningLibrary(pack), false);
  pack.learningLibrary.items = [{...item,prerequisites:[item.id]}];
  assert.equal(validLearningLibrary(pack), false);
  pack.learningLibrary.items = [{...item,sourceId:'unknown'}];
  assert.equal(validLearningLibrary(pack), false);
});

test('a logged-in account can search published learning materials with the AI provider disabled', async t => {
  const directory = await mkdtemp(join(tmpdir(),'career-learning-library-'));
  const origin = 'http://127.0.0.1:3999';
  const server = await createAuthServer({database:join(directory,'auth.sqlite'), origin, agentFactory:business => createAgentService({business})});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(async () => {await new Promise(resolve => server.close(resolve));await rm(directory,{recursive:true,force:true});});
  const base = `http://127.0.0.1:${server.address().port}`;
  const cookies = new Map();
  let csrfToken = '';
  async function request(path, input) {
    const response = await fetch(base + path, {method:input ? 'POST' : 'GET', headers:{Origin:origin,
      Cookie:[...cookies].map(([name,value]) => `${name}=${value}`).join('; '),
      ...(input ? {'Content-Type':'application/json','X-CSRF-Token':csrfToken} : {})},
    ...(input ? {body:JSON.stringify(input)} : {})});
    for (const header of response.headers.getSetCookie()) {
      const [name,value] = header.split(';')[0].split('=');
      cookies.set(name,value);
    }
    const data = await response.json();
    csrfToken = data.csrfToken || csrfToken;
    return {status:response.status,data};
  }
  const search = '/api/learning-library?' + new URLSearchParams({career:'frontend',q:'网格布局'});
  assert.equal((await request(search)).status, 401);
  await request('/api/auth/session');
  const credentials = {email:'learning@example.test',password:'Learning library account test 1!'};
  assert.equal((await request('/api/auth/register',{...credentials,agree:true,termsVersion:AUTH_POLICY.termsVersion})).status, 201);
  assert.equal((await request('/api/auth/login',credentials)).status, 200);
  assert.equal((await request('/api/system/capabilities')).data.ai, false);
  const result = await request(search);
  assert.equal(result.status, 200);
  assert.ok(result.data.items.some(row => row.id === 'frontend-css-grid'));
  assert.deepEqual((await request('/api/learning-library?career=frontend&skill=unknown-skill')).data.missingSkillIds, ['unknown-skill']);
});
