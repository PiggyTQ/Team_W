import { defineConfig } from 'vite';
import {realpath,rm} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {isWithdrawnPractice,withdrawnPracticeVersions} from './shared/practice-delivery.js';

const practiceDirectories=['practice-bundles','practice-projects'];
function blockWithdrawnPractice(req,res,next){
  let requestPath;
  try{requestPath=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{return next();}
  const match=requestPath.match(/^\/(practice-bundles|practice-projects)\/([a-z-]+)\/(\d+)(?:\/|$)/i);
  if(!match||!isWithdrawnPractice(match[2].toLowerCase(),Number(match[3])))return next();
  res.statusCode=404;
  res.end();
}
function practiceDeliveryAssets(){
  let config;
  return {
    name:'practice-delivery-assets',
    configResolved(value){config=value;},
    configureServer(server){server.middlewares.use(blockWithdrawnPractice);},
    configurePreviewServer(server){server.middlewares.use(blockWithdrawnPractice);},
    async writeBundle(options){
      const output=await realpath(resolve(config.root,options.dir||config.build.outDir));
      for(const directory of practiceDirectories){
        for(const [id,versions] of Object.entries(withdrawnPracticeVersions)){
          for(const version of versions){
            const target=await realpath(resolve(output,directory,id,String(version))).catch(error=>{
              if(error.code==='ENOENT')return null;
              throw error;
            });
            if(!target)continue;
            if(!target.startsWith(output+sep))throw Error('Invalid output asset directory');
            await rm(target,{recursive:true,force:true});
          }
        }
      }
    }
  };
}

const apiProxy=process.env.CAREER_API_PROXY;
if(apiProxy&&!/^http:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}$/.test(apiProxy))throw new Error('CAREER_API_PROXY must be a local HTTP origin');
// Prebundle the SQLite worker and PDF libraries before users begin editing.
export default defineConfig({plugins:[practiceDeliveryAssets()],optimizeDeps:{include:['sql.js','pdf-lib','@pdf-lib/fontkit']},esbuild:{jsxFactory:'localizedElement',jsxFragment:'React.Fragment',jsxInject:'import {localizedElement} from "/src/i18n/render.js";'},server:{port:5184,strictPort:true,fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/server/**','**/deploy/**','**/checks/**','**/检查记录/**','**/.deploy-*/**','**/*.sqlite','**/*.sqlite-*']},watch:{ignored:['**/checks/**','**/检查记录/**']},...(apiProxy?{proxy:{'/api':{target:apiProxy}}}:{})},preview:{port:4173,strictPort:true},build:{rollupOptions:{output:{manualChunks:{react:['react','react-dom','react-dom/client'],translations:['./src/i18n/site-complete-en.json']}}}}});
