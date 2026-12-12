import test from 'node:test';
import assert from 'node:assert/strict';
import {createSuggestionsController,personalSignalKey} from '../src/personal-suggestions-controller.js';
const response=()=>({providerCalled:false,automaticModelCalls:false,adviceKey:'basis',suggestions:[{id:'one',status:'new'}]});
test('suggestions wait for persistence, deduplicate ordinary drafts and preserve feedback across draft saves',async()=>{
 let calls=0;const c=createSuggestionsController({request:async()=>{calls++;return response();},onChange:()=>{}});
 const s={goal:'data',claims:[],tasks:[],claimDraft:{text:'draft'}};const key=personalSignalKey(s);
 assert.equal(key,personalSignalKey({...s,claimDraft:{text:'typing'},reading:{a:2},conversations:[{messages:['private']}]}));
 await c.update('a',key,false);assert.equal(calls,0);await c.update('a',key,true);assert.equal(calls,1);
 await c.feedback('one','dismissed');assert.equal(calls,2);await c.update('a',key,false);assert.equal(c.current().data,null);
 await c.update('a',key,true);assert.equal(calls,2);assert.equal(c.current().data.suggestions[0].status,'dismissed');
 await c.update('a',personalSignalKey({...s,goal:'front'}),true);assert.equal(calls,3);c.destroy();
});
test('account switch and a newer save discard late responses even if transport ignores abort',async()=>{
 const jobs=[];const c=createSuggestionsController({request:()=>new Promise(r=>jobs.push(r)),onChange:()=>{}});
 const a=c.update('a','v1',true),b=c.update('b','v1',true);jobs[1]({...response(),adviceKey:'b'});await b;jobs[0]({...response(),adviceKey:'a'});await a;
 assert.equal(c.current().owner,'b');assert.equal(c.current().data.adviceKey,'b');c.destroy();assert.equal(c.current().data,null);
});
test('a manual refresh keeps the current suggestions visible only for the same saved records',async()=>{
 const jobs=[];
 const c=createSuggestionsController({request:()=>new Promise(resolve=>jobs.push(resolve)),onChange:()=>{}});
 const initial=c.update('a','key',true);
 jobs[0](response());await initial;
 const refresh=c.update('a','key',true,{force:true});
 assert.equal(c.current().status,'loading');
 assert.equal(c.current().data.suggestions[0].id,'one');
 const newRecords=c.update('a','next',true);
 assert.equal(c.current().data,null);
 jobs[1](response());await refresh;
 assert.equal(c.current().data,null);
 jobs[2]({...response(),adviceKey:'new basis'});await newRecords;
 assert.equal(c.current().data.adviceKey,'new basis');c.destroy();
});
test('supplemental dismissals use only local ID metadata and stay bound to the account and advice key',async()=>{
 const stored=new Map(),storage={getItem:key=>stored.get(key),setItem:(key,value)=>stored.set(key,value)};
 const requests=[],views=[];
 let data=response();
 const make=()=>createSuggestionsController({request:async path=>{requests.push(path);return data;},onChange:view=>views.push(view),storage});
 const first=make();
 await first.update('a','key',true);
 first.dismissSupplemental('one');
 first.dismissSupplemental('private record text');
 assert.equal(stored.size,0);
 first.dismissSupplemental('preview-practice');
 assert.deepEqual(views.at(-1).supplementalDismissed,['preview-practice']);
 assert.deepEqual([...stored.values()],['["preview-practice"]']);
 assert.deepEqual(requests,['/api/agent/suggestions']);
 await first.update('a','key',true,{force:true});
 assert.deepEqual(first.current().supplementalDismissed,['preview-practice']);
 first.destroy();

 const reload=make();
 data={...data,suggestions:[...data.suggestions,{id:'preview-practice',status:'new'}]};
 await reload.update('a','key',true);
 assert.deepEqual(reload.current().supplementalDismissed,['preview-practice']);
 await reload.update('b','key',true);
 assert.deepEqual(reload.current().supplementalDismissed,[]);
 data={...data,adviceKey:'new-basis'};
 await reload.update('a','new-key',true);
 assert.deepEqual(reload.current().supplementalDismissed,[]);
 assert.ok(requests.every(path=>path==='/api/agent/suggestions'));
 reload.destroy();
});
test('unavailable browser storage keeps supplemental dismissals for the current controller',async()=>{
 const unavailable=()=>{throw Error('unavailable');};
 const c=createSuggestionsController({request:async()=>response(),onChange:()=>{},storage:{getItem:unavailable,setItem:unavailable}});
 await c.update('a','key',true);
 c.dismissSupplemental('preview-practice');
 assert.deepEqual(c.current().supplementalDismissed,['preview-practice']);
 await c.update('a','key',true,{force:true});
 assert.deepEqual(c.current().supplementalDismissed,['preview-practice']);
 await c.update('b','key',true);
 assert.deepEqual(c.current().supplementalDismissed,[]);
 c.destroy();
});
test('stale feedback forces a fresh basis and a failed read requires an explicit retry',async()=>{
 let calls=0;const c=createSuggestionsController({request:async(path)=>{calls++;if(path.endsWith('feedback'))throw {code:'AI_CONTEXT_CHANGED'};return response();},onChange:()=>{}});
 await c.update('a','key',true);await c.feedback('one','not_relevant');assert.equal(calls,3);assert.equal(c.current().status,'ready');
});
