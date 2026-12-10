import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve, sep} from 'node:path';
import test from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {createAuthServer} from '../server/auth-server.mjs';
import {createAgentService} from '../server/agent/service.mjs';
import {createAssessmentExample} from '../src/assessment-example-model.js';
import {AUTH_POLICY} from '../src/auth-contract.js';
import {interestWorkStyles} from '../src/interest-quiz-model.js';

const route = '/api/reports/work-style-summary';
const origin = 'https://work-style.test';
const password = 'Work style test fixture 2026!';
const savedResult = createAssessmentExample().preferences.interestAssessment;
const modelResult = index => ({output: {summary: `你倾向于先整理步骤，再定期收集反馈。示例 ${index} 也体现了你对协作的偏好。`}});
const englishResult = {output: {summary: 'You tend to organize your steps before starting. Regular feedback helps you adjust your work.'}};

async function fixture(t, {respond = modelResult, allowedUserIds = null} = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'career-work-style-'));
  const calls = [];
  const provider = {configuredModel: 'test-fixture', async respond(payload) {
    calls.push(payload);
    return respond(calls.length, payload);
  }};
  let server;
  async function start() {
    server = await createAuthServer({
      database: join(directory, 'auth.sqlite'), knowledgeDatabase: join(directory, 'absent-knowledge.sqlite'),
      origin, production: true, trustProxy: true,
      agentFactory: business => createAgentService({business, provider, enabled: true, allowedUserIds}),
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
  }
  async function stop() {
    if (server?.listening) await new Promise(done => server.close(done));
  }
  t.after(async () => {
    await stop();
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep));
    await rm(directory, {recursive: true, force: true});
  });
  await start();

  function client() {
    const cookies = new Map();
    let csrf = '', actorId = '';
    async function request(path, {method = 'GET', body, headers = {}} = {}) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
        method,
        headers: {
          Origin: origin, 'X-Forwarded-Proto': 'https',
          Cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join('; '),
          ...(actorId ? {'X-Account-Id': actorId} : {}), ...(method === 'GET' ? {} : {'X-CSRF-Token': csrf}),
          ...(body === undefined ? {} : {'Content-Type': 'application/json'}), ...headers,
        },
        ...(body === undefined ? {} : {body: JSON.stringify(body)}),
      });
      for (const header of response.headers.getSetCookie()) {
        const [name, value] = header.split(';')[0].split('=');
        cookies.set(name, value);
      }
      const payload = await response.text();
      const data = payload ? JSON.parse(payload) : {};
      csrf = data.csrfToken ?? csrf;
      actorId = data.user?.id ?? actorId;
      return {status: response.status, data};
    }
    async function register(email) {
      await request('/api/auth/session');
      const result = await request('/api/auth/register', {
        method: 'POST', body: {email, password, agree: true, termsVersion: AUTH_POLICY.termsVersion},
      });
      assert.equal(result.status, 201, JSON.stringify(result.data));
      const login = await request('/api/auth/login', {method: 'POST', body: {email, password}});
      assert.equal(login.status, 200, JSON.stringify(login.data));
    }
    const workspace = async () => (await request('/api/workspace')).data;
    async function save(updatePreferences) {
      const {revision, state} = await workspace();
      const result = await request('/api/workspace', {method: 'PUT', body: {
        actorId, baseVersion: revision, mutationId: randomUUID(),
        state: {...state, preferences: updatePreferences(state.preferences)},
      }});
      assert.equal(result.status, 200, JSON.stringify(result.data));
    }
    const summary = (language = 'zh', enable = false) => request(route, {
      method: 'POST', body: enable ? {language, enable} : {language},
    });
    return {request, register, workspace, save, summary};
  }
  return {client, calls, async restart() { await stop(); await start(); }};
}

function assertError(result, status, code) {
  assert.equal(result.status, status, JSON.stringify(result.data));
  if (code) assert.equal(result.data.code, code);
}

function assertSummary(result, expected) {
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.summary, (typeof expected === 'number' ? modelResult(expected) : expected).output.summary);
  assert.match(result.data.source, /^work-style-v1:/);
  return result.data;
}

function updatedStyle(result) {
  const [first, ...remaining] = result.workStyles;
  return {...result, workStyles: [{...first, value: first.value === 2 ? -2 : 2}, ...remaining]};
}

async function waitForCalls(calls, count) {
  for (let attempt = 0; calls.length < count && attempt < 100; attempt++) await delay(20);
  assert.equal(calls.length, count);
}

test('work style summaries require a saved assessment and scoped consent; account and language caches stay isolated', async t => {
  const {client, calls, restart} = await fixture(t, {respond: async (index, {messages}) => {
    await delay(30);
    return messages[0].content.includes('Answer in English') ? englishResult : modelResult(index);
  }});
  const alice = client(), bob = client();
  assertError(await alice.summary(), 401);
  await alice.register('work-style-alice@example.test');
  await bob.register('work-style-bob@example.test');
  assertError(await alice.request(route, {method: 'POST', body: {language: 'zh', enable: true}, headers: {'X-CSRF-Token': 'invalid'}}), 403, 'CSRF_REJECTED');
  assertError(await alice.summary('zh', true), 409, 'WORK_STYLE_RESULT_REQUIRED');
  const privateInterest = 'PRIVATE_FREE_TEXT_MUST_NOT_REACH_PROVIDER';
  await alice.save(preferences => ({...preferences, interest: privateInterest, interestAssessment: savedResult}));
  await bob.save(preferences => ({...preferences, interestAssessment: savedResult}));
  assertError(await alice.summary(), 403, 'WORK_STYLE_CONSENT_REQUIRED');
  assertError(await alice.request(route, {method: 'POST', body: {language: 'zh', enable: true, interestAssessment: savedResult}}), 400);
  assert.equal(calls.length, 0);

  const workspace = await alice.workspace();
  const [first, concurrent] = await Promise.all([alice.summary('zh', true), alice.summary('zh', true)]);
  const summary = assertSummary(first, 1);
  assert.deepEqual(concurrent, first);
  assert.equal(calls.length, 1);
  assert.doesNotMatch(JSON.stringify(calls[0]), /PRIVATE_FREE_TEXT_MUST_NOT_REACH_PROVIDER|work-style-alice@example\.test/);
  const choices = JSON.parse(calls[0].messages[1].content);
  assert.deepEqual(choices.map(({topic}) => topic), interestWorkStyles.map(item => item.topic.zh));
  assert.ok(choices.every(item => Object.keys(item).sort().join(',') === 'preference,strength,topic'));
  assert.deepEqual(await alice.workspace(), workspace);

  assert.equal(assertSummary(await alice.summary('en'), englishResult).source, summary.source);
  assert.match(calls[1].messages[0].content, /Answer in English/);
  assert.deepEqual(JSON.parse(calls[1].messages[1].content).map(({topic}) => topic), interestWorkStyles.map(item => item.topic.en));
  assertError(await bob.summary(), 403, 'WORK_STYLE_CONSENT_REQUIRED');
  assert.equal(assertSummary(await bob.summary('zh', true), 3).source, summary.source);
  await restart();
  assert.deepEqual(assertSummary(await alice.summary(), 1), summary);
  assertSummary(await alice.summary('en'), englishResult);
  assertSummary(await bob.summary(), 3);
  assert.equal(calls.length, 3);
});

test('saved work style updates generate a fresh paragraph and revocation clears it', async t => {
  const {client, calls} = await fixture(t);
  const alice = client();
  await alice.register('work-style-update@example.test');
  await alice.save(preferences => ({...preferences, interestAssessment: savedResult}));
  const first = assertSummary(await alice.summary('zh', true), 1);
  await alice.save(preferences => ({...preferences, interest: 'updated general interest', interestAssessment: {
    ...savedResult, skills: savedResult.skills.map(row => ({...row, rating: (row.rating + 1) % 5})),
    workStyles: [...savedResult.workStyles].reverse(),
  }}));
  assert.deepEqual(assertSummary(await alice.summary(), 1), first);
  assert.equal(calls.length, 1);

  await alice.save(preferences => ({...preferences, interestAssessment: updatedStyle(savedResult)}));
  await waitForCalls(calls, 2);
  const updated = assertSummary(await alice.summary(), 2);
  assert.notEqual(updated.source, first.source);
  assert.notDeepEqual(calls[1].messages, calls[0].messages);
  const exported = (await alice.request('/api/workspace/export')).data.workStyleSummary;
  assert.deepEqual(exported, {enabled: true, summaries: [{language: 'zh', ...updated}]});
  const revoked = await alice.request(route, {method: 'DELETE'});
  assert.ok([200, 204].includes(revoked.status), JSON.stringify(revoked.data));
  assert.deepEqual((await alice.request('/api/workspace/export')).data.workStyleSummary, {enabled: false, summaries: []});
  assertError(await alice.summary(), 403, 'WORK_STYLE_CONSENT_REQUIRED');
  await alice.save(preferences => ({...preferences, interestAssessment: savedResult}));
  assertError(await alice.summary(), 403, 'WORK_STYLE_CONSENT_REQUIRED');
  assert.equal(calls.length, 2);
  assert.equal(assertSummary(await alice.summary('zh', true), 3).source, first.source);
});

test('a provider reply for superseded work style answers cannot be delivered or reused', async t => {
  const pending = Promise.withResolvers();
  const {client, calls} = await fixture(t, {respond: async index => {
    if (index === 1) await pending.promise;
    return modelResult(index);
  }});
  const alice = client();
  await alice.register('work-style-concurrent@example.test');
  await alice.save(preferences => ({...preferences, interestAssessment: savedResult}));
  const stale = alice.summary('zh', true);
  try {
    await waitForCalls(calls, 1);
    await alice.save(preferences => ({...preferences, interestAssessment: updatedStyle(savedResult)}));
  } finally {
    pending.resolve();
  }
  assertError(await stale, 409, 'WORK_STYLE_CHANGED');
  assertSummary(await alice.summary(), 2);
  assert.equal(calls.length, 2);
});

test('report work style honors the existing model account allowlist before any request', async t => {
  const {client, calls} = await fixture(t, {allowedUserIds: []});
  const alice = client();
  await alice.register('work-style-denied@example.test');
  await alice.save(preferences => ({...preferences, interestAssessment: savedResult}));
  assertError(await alice.summary('zh', true), 403, 'AI_ACCESS_DENIED');
  assert.equal(calls.length, 0);
});

test('invalid model replies leave no cached summary and allow retry for the same saved answers', async t => {
  const {client, calls} = await fixture(t, {respond: index => index === 1 ? {output: {summary: ' \n '}} : modelResult(index)});
  const alice = client();
  await alice.register('work-style-retry@example.test');
  await alice.save(preferences => ({...preferences, interestAssessment: savedResult}));
  assertError(await alice.summary('zh', true), 502, 'AI_INVALID_RESPONSE');
  assert.deepEqual((await alice.request('/api/workspace/export')).data.workStyleSummary, {enabled: true, summaries: []});
  assertSummary(await alice.summary(), 2);
  assert.equal(calls.length, 2);
});
