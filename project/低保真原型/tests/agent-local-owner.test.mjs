import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {localOwnerAgent} from '../server/agent/local-owner.mjs';

test('local launcher binds first signed-in account and preserves that owner across restarts',t=>{
  const dir=mkdtempSync(join(tmpdir(),'local-ai-owner-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const ownerFile=join(dir,'owner.json'),calls=[];
  const factory=(_business,env)=>{
    calls.push(env);
    return {capabilities:id=>({enabled:id===env.AI_ALLOWED_USER_IDS}),respond:id=>id===env.AI_ALLOWED_USER_IDS?'real-path':Promise.reject({code:'AI_ACCESS_DENIED'}),close(){}};
  };
  const options={env:{AI_ENABLED:'1',DEEPSEEK_API_KEY:'test-only'},ownerFile,factory};
  const agent=localOwnerAgent({},options);
  assert.equal(agent.capabilities(undefined).enabled,false);
  assert.equal(agent.capabilities('account-a').enabled,true);
  assert.equal(agent.capabilities('account-b').enabled,false);
  assert.equal(agent.respond('account-a'),'real-path');
  agent.close();
  const restarted=localOwnerAgent({},options);
  assert.equal(restarted.capabilities('account-b').enabled,false);
  assert.equal(restarted.capabilities('account-a').enabled,true);
  assert.deepEqual(JSON.parse(readFileSync(ownerFile,'utf8')),{userId:'account-a'});
  assert.equal(calls.length,2);
  assert.ok(calls.every(c=>c.AI_ACCESS_MODE==='allowlist'&&c.AI_ALLOWED_USER_IDS==='account-a'));
  restarted.close();
});

test('disabled local AI does not claim an account or silently switch to a mock provider',t=>{
  const dir=mkdtempSync(join(tmpdir(),'local-ai-disabled-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const agent=localOwnerAgent({},{env:{AI_ENABLED:'0'},ownerFile:join(dir,'owner.json'),factory:()=>assert.fail('must not create provider')});
  assert.equal(agent.capabilities('account-a').enabled,false);
  agent.close();
});
