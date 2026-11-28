import React from 'react';
import links from './skill-project-links.json';
import {projectRoute} from './practice-project-model';
export const hasSkillProject=key=>!!links[key]?.length;

export default function SkillProjectContinuation({skillKey,language='zh'}){
 const en=language==='en',ix=en?1:0,tx=(z,e)=>en?e:z;
 const projects=links[skillKey]?.slice().sort((a,b)=>(a.level==='integrated'?4:a.level)-(b.level==='integrated'?4:b.level)).slice(0,2);
 if(!projects?.length)return null;
 return <section className="skill-related" data-skill-projects={skillKey}>
  <h4>{tx('将本课方法用到综合实践','Use this method in a project')}</h4>
  {projects.map(project=><div key={project.id}><p><a href={projectRoute(project.id)}>{project.title[ix]} →</a>{project.localTrial&&<small> · {tx('本地试用项目','Local trial project')}</small>}</p><p>{project.outputs[ix]}</p><p className="depth-scope">{tx('带上这些产物继续核对：','Continue with these artifacts: ')}{project.files.join(' · ')}</p></div>)}
  <p className="depth-scope">{tx('下载项目包，按RUN.md实际操作并保留运行记录。项目页面的文件核对与本机执行记录分别提供证据。','Download the project pack, follow RUN.md and retain run records. File checks on the project page and local execution records provide distinct evidence.')}</p>
 </section>;
}
