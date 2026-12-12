import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/model.js';
import {hasExternalConsent,hasDiscussionExternalConsent} from '../src/agent-contract.js';
import {createDiscussionSender} from '../src/discussion-send.js';
function fixture({personal=false}={}) {
 let current={ownerId:'owner',workspaceRevision:0,context:{workspace:'U11',career:'data'},state:{...fresh(),conversationId:'topic',conversations:[{id:'topic',mode:'职业咨询',messages:[],discussion:{intent:'direction',career:'data',refs:personal?[{kind:'plan',id:'current'}]:[]}}]}};
 let sent=0,basis='a'.repeat(64),beforeReview=()=>{};
 const sender=createDiscussionSender({getCurrent:()=>current,commit:f=>{current={...current,state:f(current.state)};},flush:async()=>{current.workspaceRevision++;},review:async()=>{await beforeReview();return {basis,sources:personal?[{personal:true,label:'当前计划'}]:[]};},send:async()=>{sent++;assert.ok(hasExternalConsent(current.state));assert.ok(hasDiscussionExternalConsent(current.state,current.state.conversations[0].discussion,basis));return {ok:true};}});
 return {sender,get state(){return current.state;},get sent(){return sent;},changeBasis:()=>basis='b'.repeat(64),switchAccount:()=>current={...current,ownerId:'other'},beforeReview:f=>beforeReview=f};
}
test('ordinary first question prepares public context and sends without source selection',async()=>{
 const f=fixture();assert.equal(hasExternalConsent(f.state),false);
 await f.sender.send('我喜欢设计，有哪些方向？');
 assert.equal(f.sent,1);assert.deepEqual(f.state.conversations[0].discussion.refs,[]);
 assert.equal(f.state.conversations[0].discussion.publicSearch,true);
 assert.deepEqual(f.state.aiClaimRefs,[]);
 const grant=f.state.aiExternalConsent.grantId;await f.sender.send('继续');assert.equal(f.sent,2);assert.equal(f.state.aiExternalConsent.grantId,grant);
});
test('continuing an existing discussion preserves the source basis of its replies',async()=>{
 const f=fixture();
 await f.sender.send('先建立授权');
 const conversation=f.state.conversations[0];
 delete conversation.discussion.publicSearch;
 conversation.messages.push({role:'assistant',text:'Earlier reply'});
 await f.sender.send('请继续');
 assert.equal(f.sent,2);
 assert.equal(f.state.conversations[0].discussion.publicSearch,undefined);
});
test('personal records require one confirmation of the exact current source basis',async()=>{
 const f=fixture({personal:true});const first=await f.sender.send('帮我看看计划');assert.equal(f.sent,0);
 assert.equal(hasExternalConsent(f.state),false);assert.equal(first.confirmation.sources[0].label,'当前计划');
 f.changeBasis();const changed=await f.sender.send('帮我看看计划',{confirmedBasis:first.confirmation.basis});assert.equal(f.sent,0);assert.notEqual(changed.confirmation.basis,first.confirmation.basis);
 await f.sender.send('帮我看看计划',{confirmedBasis:changed.confirmation.basis});assert.equal(f.sent,1);
 await f.sender.send('继续');assert.equal(f.sent,2);
});
test('cancellation and account changes during preparation prevent sending and granting consent',async()=>{
 for(const action of ['cancel','switchAccount']){
  const f=fixture();f.beforeReview(()=>action==='cancel'?f.sender.cancel():f.switchAccount());
  await assert.rejects(f.sender.send('测试'),{code:action==='cancel'?'AI_CANCELLED':'AI_CONTEXT_CHANGED'});assert.equal(f.sent,0);assert.equal(hasExternalConsent(f.state),false);
 }
});
