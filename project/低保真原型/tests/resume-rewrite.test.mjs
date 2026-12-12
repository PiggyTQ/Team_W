import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import test from 'node:test';
import {createAuthServer} from '../server/auth-server.mjs';
import {createBudgetLedger} from '../server/agent/budget.mjs';
import {createDeepSeekClient,DEEPSEEK_CHAT_ENDPOINT} from '../server/agent/deepseek.mjs';
import {localOwnerAgent} from '../server/agent/local-owner.mjs';
import {createAgentService} from '../server/agent/service.mjs';
import {AUTH_POLICY} from '../src/auth-contract.js';

const route = '/api/resume/rewrite';
const origin = 'https://resume-rewrite.test';

function client(base) {
  const cookies = new Map();
  let csrf = '', actor = '';
  async function request(path, {body, headers, method = body ? 'POST' : 'GET'} = {}) {
    const response = await fetch(base + path, {method, headers: {
      Origin: origin, 'X-Forwarded-Proto': 'https',
      Cookie: [...cookies].map(([key,value]) => key + '=' + value).join('; '),
      ...(actor ? {'X-Account-Id': actor} : {}),
      ...(body ? {'Content-Type': 'application/json', 'X-CSRF-Token': csrf} : {}), ...headers,
    }, ...(body ? {body: JSON.stringify(body)} : {})});
    for (const cookie of response.headers.getSetCookie()) {
      const [key,value] = cookie.split(';')[0].split('=');
      cookies.set(key,value);
    }
    const data = await response.json();
    csrf = data.csrfToken ?? csrf;
    actor = data.user?.id ?? actor;
    return {status: response.status, data};
  }
  async function register(email) {
    await request('/api/auth/session');
    const password = 'Resume rewrite fixture 2026!';
    const result = await request('/api/auth/register', {body: {
      email,password,agree: true,termsVersion: AUTH_POLICY.termsVersion,
    }});
    assert.equal(result.status,201,JSON.stringify(result.data));
    const login = await request('/api/auth/login', {body: {email,password}});
    assert.equal(login.status,200,JSON.stringify(login.data));
  }
  return {request,register,rewrite: (body,headers) => request(route,{body,headers})};
}

function assertError(result,status,code) {
  assert.equal(result.status,status,JSON.stringify(result.data));
  assert.equal(result.data.code,code);
}

test('resume rewrite sends only the selected field, keeps workspaces read-only and charges the owner’s existing AI path', async t => {
  const directory = await mkdtemp(join(tmpdir(),'career-resume-rewrite-'));
  const calls = [];
  const budget = createBudgetLedger({
    database: join(directory,'budget.sqlite'),budgetId: 'resume-rewrite-fixture',now: () => Date.parse('2026-12-09T00:00:00Z'),
  });
  const provider = createDeepSeekClient({
    apiKey: 'test-only',model: 'deepseek-flash',budget,
    async fetchImpl(url,{body}) {
      assert.equal(url,DEEPSEEK_CHAT_ENDPOINT);
      const payload = JSON.parse(body);
      calls.push(payload);
      const {text} = JSON.parse(payload.messages[1].content);
      const output = text === 'invalid test' ? {text: 'Unexpected keys',extra: true}
        : text === 'metric 12%' ? {text: 'Metric increased by 25%'}
        : text === 'change −12%' ? {text: 'Change: 12%'}
        : {text: text.replace('Draft','Reviewed')};
      return Response.json({
        model: 'deepseek-flash',choices: [{finish_reason: 'stop',message: {role: 'assistant',content: JSON.stringify(output)}}],
        usage: {prompt_tokens: 50,completion_tokens: 15},
      });
    },
  });
  const server = await createAuthServer({
    database: join(directory,'auth.sqlite'),knowledgeDatabase: join(directory,'missing-knowledge.sqlite'),
    origin,production: true,trustProxy: true,mailTransport: null,
    agentFactory: business => localOwnerAgent(business,{
      ownerFile: join(directory,'owner.json'),env: {AI_ENABLED: '1',DEEPSEEK_API_KEY: 'test-only'},
      factory: (business,env) => createAgentService({business,provider,enabled: true,allowedUserIds: [env.AI_ALLOWED_USER_IDS]}),
    }),
  });
  t.after(async () => {
    await new Promise(done => server.close(done));
    budget.close();
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep));
    await rm(directory,{recursive: true,force: true});
  });
  await new Promise(done => server.listen(0,'127.0.0.1',done));
  const base = 'http://127.0.0.1:' + server.address().port;
  const owner = client(base), other = client(base);
  const input = {field: 'goal',text: 'Draft problem'};

  assert.equal((await owner.request('/api/ready')).data.resumeRewriteVersion,'resume-rewrite-v1');
  assertError(await owner.rewrite(input),401,'SESSION_EXPIRED');
  await owner.register('owner-resume-fixture@example.test');
  assert.equal((await owner.request('/api/system/capabilities')).data.agent.enabled,true);
  await other.register('other-resume-fixture@example.test');
  assertError(await other.rewrite(input),403,'AI_ACCESS_DENIED');
  assertError(await owner.rewrite(input,{'X-CSRF-Token': 'invalid'}),403,'CSRF_REJECTED');
  assertError(await owner.rewrite(input,{'X-Account-Id': 'another-account'}),409,'ACCOUNT_CHANGED');
  assertError(await owner.rewrite({...input,field: '__proto__'}),400,'AI_INVALID_REQUEST');
  assertError(await owner.rewrite({...input,prompt: 'Client-supplied instructions'}),400,'AI_INVALID_REQUEST');
  assertError(await owner.rewrite({...input,text: '字'.repeat(4001)}),400,'AI_INVALID_REQUEST');
  assert.equal(calls.length,0);

  const before = await owner.request('/api/workspace');
  for (const [field,label] of [
    ['goal','项目目标或问题'],['contribution','本人贡献、方法或工具'],['result','成果'],['summary','个人简介'],
  ]) {
    const text = 'Draft excerpt for ' + field;
    const result = await owner.rewrite({field,text: '  ' + text + '  '});
    assert.deepEqual(result,{status: 200,data: {text: text.replace('Draft','Reviewed')}});
    const {messages,response_format} = calls.at(-1);
    assert.deepEqual(messages.map(message => message.role),['system','user']);
    assert.ok(messages[0].content.includes(label));
    assert.match(messages[0].content,/preserving facts, attribution/);
    assert.deepEqual(JSON.parse(messages[1].content),{text});
    assert.deepEqual(response_format,{type: 'json_object'});
  }
  assert.equal(new Set(calls.map(call => call.messages[0].content)).size,4);
  assertError(await owner.rewrite({field:'result',text:'metric 12%'}),502,'AI_UNSUPPORTED_FACT');
  assertError(await owner.rewrite({field:'result',text:'change −12%'}),502,'AI_UNSUPPORTED_FACT');
  assertError(await owner.rewrite({field:'goal',text:'invalid test'}),502,'AI_INVALID_RESPONSE');
  assertError(await owner.rewrite(input),429,'RATE_LIMITED');
  assert.deepEqual(await owner.request('/api/workspace'),before);
  assert.equal(calls.length,7);
  assert.equal(budget.summary().reservations,7);
});

test('resume rewrite discards late results and shares the existing provider access and concurrency guard', async () => {
  let unblock;
  const wait = new Promise(done => {unblock = done;});
  const provider = {async respond() {await wait; return {output: {text: 'Revised contribution'}};}};
  const service = createAgentService({provider,enabled: true,allowedUserIds: ['author']});
  const body = {field:'contribution',text:'Original contribution'};
  let authorized = true;
  const pending = service.rewriteResume('author',body,{stillAuthorized: () => authorized});
  await assert.rejects(service.rewriteResume('author',body),{code:'AI_BUSY'});
  await assert.rejects(service.rewriteResume('other',body),{code:'AI_ACCESS_DENIED'});
  await assert.rejects(createAgentService().rewriteResume('author',body),{code:'AI_NOT_CONFIGURED'});
  authorized = false;
  unblock();
  await assert.rejects(pending,{code:'SESSION_EXPIRED'});
  await assert.rejects(service.rewriteResume('author',body,{signal: AbortSignal.abort()}),{code:'AI_CANCELLED'});
  assert.deepEqual(await service.rewriteResume('author',body),{text:'Revised contribution'});
});
