import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {agentFromEnvironment,createAgentService} from './service.mjs';

// Used only by the loopback desktop launcher. The first signed-in account owns
// this local AI connection; new accounts do not inherit paid access.
export function localOwnerAgent(business,{env,ownerFile,factory=agentFromEnvironment}) {
  let owner=existsSync(ownerFile)?JSON.parse(readFileSync(ownerFile,'utf8')).userId:null;
  if(owner!==null&&!/^[-a-zA-Z0-9]{1,120}$/.test(owner))throw Error('LOCAL_AI_OWNER_INVALID');
  let agent=owner?factory(business,{...env,AI_ACCESS_MODE:'allowlist',AI_ALLOWED_USER_IDS:owner}):null;
  const disabled=createAgentService({business});
  function get(userId) {
    if(!agent&&env.AI_ENABLED==='1'&&env.DEEPSEEK_API_KEY&&/^[-a-zA-Z0-9]{1,120}$/.test(userId||'')) {
      mkdirSync(dirname(ownerFile),{recursive:true});
      try {writeFileSync(ownerFile,JSON.stringify({userId})+'\n',{flag:'wx',mode:0o600});owner=userId;}
      catch(error) {if(error.code!=='EEXIST')throw error;owner=JSON.parse(readFileSync(ownerFile,'utf8')).userId;}
      agent=factory(business,{...env,AI_ACCESS_MODE:'allowlist',AI_ALLOWED_USER_IDS:owner});
    }
    return agent||disabled;
  }
  return {capabilities:id=>get(id).capabilities(id),respond:(id,...args)=>get(id).respond(id,...args),
    summarizeWorkStyle:(id,...args)=>get(id).summarizeWorkStyle(id,...args),
    rewriteResume:(id,...args)=>get(id).rewriteResume(id,...args),close:()=>agent?.close()};
}
