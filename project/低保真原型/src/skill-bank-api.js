import {apiRequest} from './auth-client.js';
const loadLocal=import.meta.env.VITE_AUTH_MODE==='server'?null:()=>import('./local-skill-bank.js');
export const DEMO_BANK_KEY='career-skill-bank-demo-v1:';
export function clearDemoSkillBank(storage=globalThis.localStorage){for(let i=(storage?.length||0)-1;i>=0;i--){const key=storage.key(i);if(key?.startsWith(DEMO_BANK_KEY))storage.removeItem(key);}}
export function createSkillBankApi({live,context,owner}){
 let local,pending=false;
 async function call(action,payload){
  if(live){
   if(pending){await context().workspace.retry();pending=false;}
   if(action==='load')return apiRequest('/api/catalog/skill-bank/'+encodeURIComponent(payload.career)+'/'+encodeURIComponent(payload.skill));
   try{return (await context().workspace.command('skill.bank.'+action,payload)).refs.bank;}catch(error){if(['NETWORK_ERROR','SERVICE_UNAVAILABLE','SESSION_EXPIRED','RATE_LIMITED'].includes(error.code))pending=true;throw error;}
  }
  if(!loadLocal)throw Object.assign(new Error('SERVICE_UNAVAILABLE'),{code:'SERVICE_UNAVAILABLE'});
  local||=loadLocal().then(m=>m.createLocalSkillBank({context,owner,key:DEMO_BANK_KEY+owner}));
  return (await local)[action](payload);
 }
 return Object.fromEntries(['load','start','save','submit'].map(action=>[action,payload=>call(action,payload)]));
}
