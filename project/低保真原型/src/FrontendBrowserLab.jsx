import React, {useEffect, useRef, useState} from 'react';
import labs from '../practice-labs/manifest.json';

export function frontendBrowserLab(projectId, version) {
  const lab = Object.hasOwn(labs, projectId) && labs[projectId];
  return lab && lab.courseVersion === version
    ? '/practice-labs/' + projectId + '/' + lab.version
    : '';
}

export default function FrontendBrowserLab({projectId, base, language, acceptsHtml, html, onSave}) {
  const frame = useRef(null);
  const current = useRef(null);
  const [height,setHeight] = useState(null);
  current.current = {html, onSave};
  const en = language === 'en';
  const text = (zh, english) => en ? english : zh;
  const title = text('前端浏览器实验','Front-end browser lab');

  useEffect(() => {
    function receive(event) {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow ||
          event.data?.lab !== projectId) return;
      if (event.data.type === 'practice-lab-height' && Number.isInteger(event.data.height)) {
        setHeight(Math.min(4800,Math.max(320,event.data.height+2)));
        return;
      }
      if (event.data.type !== 'practice-lab-save' || typeof event.data.html !== 'string') return;
      const saved = current.current.onSave?.(event.data.html) === true;
      event.source.postMessage({type:'practice-lab-saved',lab:projectId,saved},location.origin);
    }
    window.addEventListener('message',receive);
    return () => window.removeEventListener('message',receive);
  }, [projectId]);

  const connect = event => event.currentTarget.contentWindow.postMessage({
    type:'practice-lab-init', lab:projectId, editable:Boolean(current.current.onSave), html:current.current.html,
  },location.origin);

  return <section id="project-browser-lab" className="growth-materials" data-project-tutor-view="practice">
    <header>
      <h2 className="growth-section-title">{title}</h2>
      <p>{text('编辑页面代码，在浏览器中运行并核对交互。也可下载同一实验和项目材料到本机完成。',
        'Edit the page code and check its interactions in the browser. Download the same lab and materials to work locally.')}</p>
      <p>{acceptsHtml
        ? text('安排任务后可将 HTML 保存到任务草稿。其余文件在产物提交区填写或导入。',
          'After scheduling a task, you can save the HTML to its draft. Enter or import the other files in the deliverables area.')
        : text('下载你的 HTML 留存代码，把检查结果和需要交接的内容填入任务要求的文件。',
          'Download your HTML to keep the code. Record checks and handoff details in the requested deliverable files.')}</p>
      <div className="growth-actions">
        <a href={base+'/browser-lab.zip'} download className="button">{text('下载浏览器实验离线包','Download offline browser lab')}</a>
      </div>
    </header>
    <iframe ref={frame} onLoad={connect} src={base+'/lab.html?lang='+language} title={title}
      className="growth-browser-lab-frame" style={height===null?undefined:{height,minHeight:0}} loading="lazy"/>
  </section>;
}
