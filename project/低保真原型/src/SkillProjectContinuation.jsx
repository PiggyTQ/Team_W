import React from 'react';
import links from './skill-project-links.json';
import {projectRoute} from './practice-project-model';
export const hasSkillProject=key=>!!links[key]?.length;

export default function SkillProjectContinuation({skillKey,language='zh',compact=false}){
 const en=language==='en',ix=en?1:0,tx=(z,e)=>en?e:z;
 const projects=links[skillKey]?.slice().sort((a,b)=>(a.level==='integrated'?4:a.level)-(b.level==='integrated'?4:b.level)).slice(0,2);
 if(!projects?.length)return null;
 return <section className={compact?'lesson-material-projects':'skill-related'} data-skill-projects={skillKey}>
  <h4>{compact?tx('关联项目与扩展','Related projects and further study'):tx('将本课方法用到综合实践','Use this method in a project')}</h4>
  {projects.map(project=><div key={project.id}>
   <p><a href={projectRoute(project.id)}>{project.title[ix]} →</a></p>
   {!compact&&<><p>{project.outputs[ix]}</p><p className="depth-scope">{tx('带上这些产物继续核对：','Continue with these artifacts: ')}{project.files.join(' · ')}</p></>}
  </div>)}
  {!compact&&<p className="depth-scope">{skillKey==='frontend:form-errors'?tx('可在表单项目内制作、检查并提交，或下载项目包另做。','Build, check and submit in the form project, or work from the downloadable pack.'):tx('解压项目包后，按 START-HERE.md 操作并保留运行记录。','Extract the project pack, follow START-HERE.md and keep your run records.')}</p>}
 </section>;
}
