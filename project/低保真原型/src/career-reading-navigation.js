export const careerReadingSections=[['overview','职业详情','Career details'],['work','工作案例','Work case'],['preparation','技能准备','Skills'],['growth','成长与协作','Growth and collaboration'],['practice','入门练习','Introductory exercise'],['sources','资料来源','Sources']];
const valid=id=>careerReadingSections.some(([key])=>key===id);
export function readingAnchorSection(hash=''){
 const id=hash.replace(/^#/,'');
 if(id.startsWith('career-source-'))return 'sources';
 if(id==='career-deliverables')return 'work';
 if(id.startsWith('trial-source-'))return 'practice';
 return careerReadingSections.find(([key])=>id==='career-'+key)?.[0]||null;
}
export function careerReadingPosition(url){
 const parsed=new URL(url,'https://avemly.invalid'),section=parsed.searchParams.get('section');
 return {active:readingAnchorSection(parsed.hash)||(valid(section)?section:'overview'),hash:parsed.hash,invalidSection:Boolean(section&&!valid(section))};
}
export function careerReadingSectionUrl(url,section,hash=''){
 const next=new URL(url,'https://avemly.invalid');
 next.searchParams.set('section',valid(section)?section:'overview');
 next.hash=hash;
 return next.pathname+next.search+next.hash;
}
