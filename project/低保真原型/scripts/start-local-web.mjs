import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import {createAuthServer} from '../server/auth-server.mjs';
import {localOwnerAgent} from '../server/agent/local-owner.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
if(Number(process.versions.node.split('.')[0])<24)throw Error('需要 Node.js 24。请使用一键预览网站.cmd，或升级 Node.js。');
process.chdir(root);
const dataDirectory=resolve(process.env.LOCAL_WEB_DATA_DIR||resolve(root,'server/data'));
const configFile=resolve(dataDirectory,'local-ai.json');
const config=existsSync(configFile)?JSON.parse(readFileSync(configFile,'utf8')):{};
const env={...process.env,
  AI_ENABLED:'1',DEEPSEEK_MODEL:process.env.DEEPSEEK_MODEL||'deepseek-flash',
  AI_BUDGET_DATABASE:process.env.AI_BUDGET_DATABASE||config.budgetDatabase,
  AI_BUDGET_CNY:process.env.AI_BUDGET_CNY||config.budgetCny,
  AI_BUDGET_ID:process.env.AI_BUDGET_ID||config.budgetId};
const port=Number(process.env.LOCAL_WEB_PORT||5184);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('LOCAL_WEB_PORT_INVALID');
const origin='http://127.0.0.1:'+port;
const previewUrl=origin+'/assistant';
const previewHeader='X-Avemly-Local-Preview';
const previewId=createHash('sha256').update(dataDirectory.toLowerCase()).digest('hex');
const openPreview=!process.argv.includes('--no-open');
let api,web;
async function close(){await web?.close();if(api?.listening)await new Promise(r=>api.close(r));}
async function reusePreview() {
  const response=await fetch(previewUrl,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(1000)}).catch(()=>null);
  if(!response?.ok||response.headers.get(previewHeader)!==previewId)return false;
  console.log('本地网站已在运行：'+previewUrl);
  if(openPreview) {
    const browser=spawn('explorer.exe',[previewUrl],{detached:true,stdio:'ignore',windowsHide:true});
    browser.on('error',()=>console.error('请在浏览器打开 '+previewUrl));
    browser.unref();
  }
  return true;
}
if(await reusePreview())process.exit(0);
try {
  if(!env.DEEPSEEK_API_KEY)throw Error('DEEPSEEK_API_KEY 未配置。请配置 Windows 用户环境变量后重新打开启动文件。');
  if(!env.AI_BUDGET_DATABASE||!env.AI_BUDGET_ID||!env.AI_BUDGET_CNY)throw Error('缺少累计预算配置。请按 README 配置 server/data/local-ai.json。');
  if(!existsSync(env.AI_BUDGET_DATABASE))throw Error('累计预算账本不存在。请恢复原账本，启动器不会新建账本重置用量。');
  // Validate before opening the UI; startup never sends a provider request.
  const {createBudgetLedger}=await import('../server/agent/budget.mjs');
  const ledger=createBudgetLedger({database:env.AI_BUDGET_DATABASE,limitCny:env.AI_BUDGET_CNY,budgetId:env.AI_BUDGET_ID});
  const budget=ledger.summary();
  ledger.close();
  const {createDeepSeekClient}=await import('../server/agent/deepseek.mjs');
  createDeepSeekClient({apiKey:env.DEEPSEEK_API_KEY,model:env.DEEPSEEK_MODEL});
  api=await createAuthServer({database:resolve(dataDirectory,'auth.sqlite'),origin,production:false,trustProxy:false,mailTransport:null,mailKey:'',opsToken:'',
    agentFactory:business=>localOwnerAgent(business,{env,ownerFile:resolve(dataDirectory,'local-ai-owner.json')})});
  await new Promise((yes,no)=>{api.once('error',no);api.listen(0,'127.0.0.1',yes);});
  // Only public frontend settings enter Vite. The API key stays in the backend.
  process.env.VITE_AUTH_MODE='server';
  process.env.CAREER_API_PROXY='http://127.0.0.1:'+api.address().port;
  web=await createServer({root,mode:'server',server:{host:'127.0.0.1',port,strictPort:true,open:openPreview?'/assistant':false,headers:{[previewHeader]:previewId}},logLevel:'warn'});
  await web.listen();
  console.log('完整本地网站：'+previewUrl);
  console.log('DeepSeek 已配置。登录后可直接提问，选用个人资料时会请你确认。');
  console.log(`累计预算 ${budget.limitMicroCny/1e6} 元；已预留 ${budget.reservedMicroCny/1e6} 元。`);
  console.log('保留此窗口，关闭后网站服务停止。离线演示：一键离线演示.cmd');
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>close().then(()=>process.exit(0)));
} catch(error) {
  await close();
  const occupied=error.code==='EADDRINUSE'||error.message===`Port ${port} is already in use`;
  if(!occupied||!await reusePreview()) {
    console.error(occupied?`端口 ${port} 已被其他程序占用。请关闭该程序后重试。`:error.code||error.message);
    process.exitCode=1;
  }
}
