import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/model.js';
import {DatabaseSync} from 'node:sqlite';
import {createBusinessStore} from '../server/business-store.mjs';
import {careerContent,careerContentIds} from '../src/career-exploration-model.js';
import {careerReadingSections} from '../src/career-reading-navigation.js';
import {cheePageContext,activateCheePageDiscussion,setCheeDraft,cheeDemoAnswer,cheePublicSource} from '../src/chee-page-context.js';
import {resolveDiscussion} from '../server/agent/discussion-context.mjs';
import {createAgentService} from '../server/agent/service.mjs';
import {createDiscussionSender} from '../src/discussion-send.js';
import {createAgentSession} from '../src/agent-session.js';
import {agentMessageAvailable,agentKnowledgeAvailable} from '../src/agent-contract.js';
import {discussionLocalKey} from '../src/discussion-contract.js';
import {discussionRoute,ensureAssistantConversation} from '../src/assistant-task-model.js';

const active=state=>state.conversations.find(c=>c.id===state.conversationId);
const detail=(id,section='overview')=>'/careers?career='+id+'&section='+section;
const comparison=set=>'/careers?'+new URLSearchParams({tab:'比较',set});
test('the page binding follows the displayed career, reading anchor and actual comparison selection',()=>{
  const state={...fresh(),goal:'ops',compare:['data','security']};
  assert.equal(cheePageContext('/learning',state),null);
  assert.equal(cheePageContext('/careers?career=none',state),null);
  assert.equal(cheePageContext('/careers?career=ai&tab=我的机会',state),null);
  assert.equal(cheePageContext(detail('frontend','work')+'#career-deliverables',state).section,'work');
  assert.equal(cheePageContext(detail('frontend','work')+'#career-source-one',state).section,'sources');
  for(const set of ['', 'ai','data,ops','testing,frontend,engineering']){
    assert.deepEqual(cheePageContext(comparison(set),state).ids,set.split(',').filter(Boolean));
  }
  assert.deepEqual(cheePageContext('/careers?tab=比较',state).ids,state.compare);
  assert.equal(cheePageContext(comparison('ai,ops')+'&case=outputs',state).section,'outputs');
});
test('only a switch in an open panel carries a draft; saved drafts and prior messages stay with their source',()=>{
  const original={...fresh(),aiDraft:'unrelated prior draft'};
  const a=cheePageContext(detail('ai'),original),b=cheePageContext(detail('ops','practice'),original);
  const first=activateCheePageDiscussion(original,a);
  assert.equal(first.aiDraft,'');assert.equal(first.conversations[0].draft,original.aiDraft);
  const withDraft=setCheeDraft(first,'Can you explain the first step?');
  active(withDraft).messages=[{role:'assistant',text:'AI topic only'}];
  const next=activateCheePageDiscussion(withDraft,b,{carryDraft:true});
  assert.equal(next.aiDraft,withDraft.aiDraft);assert.deepEqual(active(next).messages,[]);
  const edited=setCheeDraft(next,'A new operations question');
  const back=activateCheePageDiscussion(edited,a,{carryDraft:true});
  assert.equal(back.aiDraft,withDraft.aiDraft);assert.deepEqual(active(back).messages,active(withDraft).messages);
  assert.equal(activateCheePageDiscussion(back,b).aiDraft,edited.aiDraft);
  assert.equal(activateCheePageDiscussion(back,cheePageContext(comparison(''),back)),back);
});
test('each career and detail chapter exposes real public reading content and a localized demo',()=>{
  for(const id of careerContentIds)for(const [section] of careerReadingSections)for(const lang of ['zh','en']){
    const ref={kind:'career',id,part:'detail-'+section},row=cheePublicSource(ref,lang);
    assert.ok(row.content.summary?.trim(),id+' '+section);
    assert.ok(row.content.details);assert.ok(row.content.version);
    assert.ok(cheeDemoAnswer({refs:[ref]},lang).includes(row.content.summary));
  }
  assert.equal(cheePublicSource({kind:'career',id:'ai',part:'detail-private'}),null);
});
test('case comparison uses the published case steps, real sample output and exercise checks',()=>{
  for(const id of careerContentIds)for(const lang of ['zh','en']){
    const role=careerContent(id,lang),source=section=>cheePublicSource({id,kind:'career',part:'compare-'+section},lang).content.details;
    assert.deepEqual(source('work').workflow,role.workflow);
    assert.deepEqual(source('outputs').sample,role.deliverables[0]);
    assert.deepEqual(source('starting').checks,role.practice.checks);
  }
});
test('public context, private selections, history and draft round trip through the account store in the correct thread',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY);INSERT INTO users VALUES('student')");
  const store=createBusinessStore(db);
  let state=fresh();
  const a=cheePageContext(detail('security','growth'),state),b=cheePageContext(comparison('ai,data,backend'),state);
  state=activateCheePageDiscussion(state,a);
  state=setCheeDraft(state,'What is the next step?');
  const prior=active(state),personal={kind:'plan',id:'current'};
  prior.discussion.refs.push(personal);
  prior.messages=[{id:'msg-one',role:'user',text:'Only on security',scope:[]}];
  state=activateCheePageDiscussion(state,b,{carryDraft:true});
  assert.equal(state.aiDraft,'What is the next step?');
  assert.ok(active(state).discussion.refs.every(ref=>ref.kind==='career'));
  assert.deepEqual(active(state).messages,[]);
  store.save('student',{baseVersion:0,state,mutationId:crypto.randomUUID()});
  const restored=activateCheePageDiscussion(store.read('student').state,a);
  assert.equal(restored.conversationId,prior.id);
  assert.deepEqual(active(restored).discussion.refs.at(-1),personal);
  assert.equal(active(restored).messages[0].text,'Only on security');
  assert.equal(restored.aiDraft,'What is the next step?');
  assert.deepEqual(resolveDiscussion(restored,active(restored).discussion).selected.map(row=>row.personal),[false,true]);
});
test('account review and send deliver all three selected profiles to a controlled provider, excluding private notes and other topics',async()=>{
  let state={...fresh(),goal:'ops',aiDraft:'private unrelated draft',comparisonNotes:{private:'Private marker must never travel'}};
  state.conversations[0].messages=[{role:'user',text:'Other topic message'}];
  const context=cheePageContext(comparison('testing,frontend,engineering'),state);
  state=activateCheePageDiscussion(state,context);
  const snapshot=()=>({revision:1,state});
  let outbound;
  const service=createAgentService({business:{read:snapshot},enabled:true,provider:{
    respond:async request=>{
      outbound=JSON.parse(request.messages[1].content);
      return {output:{statements:[{kind:'question',text:'Which deliverable interests you?',evidenceIds:[]}],limitations:[]}};
    }
  }});
  const agentContext={workspace:'U05',career:context.ids[0],surface:'sidebar'};
  const sender=createDiscussionSender({
    getCurrent:()=>({ownerId:'test',state,context:agentContext,workspaceRevision:1}),
    commit:fn=>{state=fn(state);},flush:async()=>{},
    review:async()=>{const r=resolveDiscussion(state,active(state).discussion);return {sources:r.selected,basis:r.basis};},
    send:message=>service.respond('test',{baseVersion:1,conversationId:state.conversationId,mode:'career_consultation',
      scope:{confirmedClaims:false,currentPlan:false},context:agentContext,message})
  });
  await sender.send('What differs in their work?',{surface:'sidebar'});
  assert.deepEqual(outbound.recentDiscussion,[]);assert.equal(outbound.evidence.length,3);
  assert.deepEqual(outbound.evidence.map(e=>JSON.parse(e.text).career),context.ids.map(id=>cheePublicSource({id,kind:'career',part:'compare-overview'}).content.career));
  assert.ok(outbound.evidence.every(e=>e.sourceType==='approved_knowledge'));
  assert.doesNotMatch(JSON.stringify(outbound),/Private marker|private unrelated draft|Other topic message/);
  assert.equal(active(state).discussion.publicSearch,undefined);
});

test('a sidebar reply remains readable in the same account discussion after saving, refresh and workspace handoff',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY);INSERT INTO users VALUES('student')");
  const store=createBusinessStore(db),user='student';
  const context={workspace:'U05',career:'frontend'};
  let state=activateCheePageDiscussion(fresh(),cheePageContext(detail('frontend','work'),fresh()));
  const id=state.conversationId;
  const current=()=>({ownerId:user,state,context,workspaceRevision:store.read(user).revision});
  const flush=()=>store.save(user,{baseVersion:store.read(user).revision,mutationId:crypto.randomUUID(),state});
  const service=createAgentService({business:store,enabled:true,provider:{respond:async request=>{
    const data=JSON.parse(request.messages[1].content);
    return {output:{statements:[{kind:'suggestion',text:'Trace one interaction through the case.',
      evidenceIds:[data.evidence[0].id]}],limitations:[]}};
  }}});
  const session=createAgentSession({getCurrent:current,flush,request:async payload=>JSON.parse(JSON.stringify(await service.respond(user,payload))),
    onResult:({userMessage,assistantMessage})=>{
      state={...state,conversations:state.conversations.map(c=>c.id===id?{...c,messages:[userMessage,assistantMessage]}:c)};
    }});
  const sender=createDiscussionSender({getCurrent:current,commit:fn=>{state=fn(state);},flush,
    review:async()=>{const saved=store.read(user).state;const r=resolveDiscussion(saved,active(saved).discussion);return {sources:r.selected,basis:r.basis};},
    send:question=>session.send({message:question,mode:'职业咨询',context:{...context,surface:'sidebar'}})
  });
  const response=await sender.send('Explain this case.');flush();
  const saved=store.read(user).state;
  const target=new URL(discussionRoute(active(saved)),'https://chee.invalid').searchParams.get('discussion');
  const opened=ensureAssistantConversation(saved,null,target).state;
  assert.equal(opened.conversationId,id);assert.equal(active(opened).messages.length,2);
  assert.equal(active(opened).messages[1].agentResponse.citations[0].sourceUrl,'/careers?career=frontend&section=work');
  for(const message of active(opened).messages){
    assert.equal(agentMessageAvailable(opened,message),true);
    assert.equal(agentKnowledgeAvailable(message,response.knowledgeDigest),true);
    assert.equal(message.sourceDiscussionKey,discussionLocalKey(opened,active(opened).discussion));
  }
});
