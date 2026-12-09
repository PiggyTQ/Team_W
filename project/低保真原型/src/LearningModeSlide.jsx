import React,{useLayoutEffect,useRef} from 'react';
import useHorizontalPaneSlide from './useHorizontalPaneSlide';

const modes=['centre','resources'];

export default function LearningModeSlide({mode,url,centre,resources}){
 const {stage,panels,panes,direction}=useHorizontalPaneSlide(mode,modes,'learning-mode-slide');
 const lastRoutes=useRef({});
 useLayoutEffect(()=>{lastRoutes.current[mode]=url;},[mode,url]);

 return <div ref={stage} className="learning-mode-stage horizontal-pane-stage" data-page-reveal-group=""
  data-learning-slide={direction} data-pane-sliding={direction?'':undefined}>
  {modes.filter(id=>panes.includes(id)).map(id=>{
   // Keep the departing page's filters and task context until it is off screen.
   const paneUrl=id===mode?url:lastRoutes.current[id];
   return <div key={id} ref={node=>{panels.current[id]=node;}} data-learning-mode={id} data-slide-pane=""
    data-page-reveal-group="" inert={id!==mode} aria-hidden={id!==mode||undefined}>
    {id==='centre'?centre(paneUrl,id===mode):resources(paneUrl)}
   </div>;
  })}
 </div>;
}
