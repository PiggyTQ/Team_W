import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createReviewedKnowledge} from './knowledge.mjs';
export const defaultKnowledgeFile=new URL('../../knowledge/authored-guidance-v1.json',import.meta.url);
export function loadGuidance(file=defaultKnowledgeFile){
  try{const pack=JSON.parse(readFileSync(file,'utf8'));if(!pack||!Array.isArray(pack.sources)||!Array.isArray(pack.chunks)||!Array.isArray(pack.standards))throw new Error();return pack;}
  catch{throw Object.assign(new Error('KNOWLEDGE_UNAVAILABLE'),{code:'KNOWLEDGE_UNAVAILABLE',status:503});}
}
const lessonGuideFile=new URL('../../knowledge/public-lesson-guide-v1.json',import.meta.url);
const baselineVersion='authored-guidance-20261201-v2';

// Custom installation files are complete managed packs. The bundled
// supplement applies only to the bundled baseline and follows its head.
export function loadGuidanceBaseline(file){
  const previous=loadGuidance(file);
  if(file!==undefined&&String(file)!==String(defaultKnowledgeFile))return {pack:previous};

  const lessonGuide=JSON.parse(readFileSync(lessonGuideFile,'utf8'));
  const sources=[...previous.sources],chunks=[...previous.chunks];
  for(const item of lessonGuide.items){
    const {career,branch,skill,lessonVersion}=item;
    for(const language of ['zh','en']){
      const id='public-lesson-'+career+'-'+skill+'-'+language;
      const content=item.excerpt[language];
      const sourceUrl='/career-map?'+new URLSearchParams({career,branch,skill,step:'learn'});
      sources.push({
        id,title:item.title[language],content,sourceUrl,version:lessonGuide.version,
        status:'published',reviewStatus:'approved',purposes:['agent_advice'],
        origin:{collection:'public_skill_lessons',career,branch,skill,lessonVersion,language},
        reviewer:'Avemly engineering and AI-assisted editorial review',
        reviewedAt:lessonGuide.reviewedAt,
        review:{method:'Public lesson summaries and terminology checked against their linked lesson',humanApprovalClaimed:false},
      });
      chunks.push({
        id,sourceId:id,sourceVersion:lessonGuide.version,start:0,end:[...content].length,
        sha256:createHash('sha256').update(content,'utf8').digest('hex'),
        career,market:'CN',language,skill,aliases:item.aliases[language],
      });
    }
  }
  return {pack:{...previous,version:baselineVersion,sources,chunks},replaces:previous};
}

export function reviewedLibrary(file){
  return createReviewedKnowledge({loadPack:typeof file==='function'?file:()=>loadGuidanceBaseline(file).pack});
}
