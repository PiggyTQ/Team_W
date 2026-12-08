import React,{useEffect,useState} from 'react';
import DetailDrawer from './DetailDrawer';
import PhasedPlan from './PhasedPlan';
import './plan-structure-disclosure.css';

export default function PlanStructureDisclosure({s,update,precheck,startTask,link}){
 const [opened,setOpened]=useState(()=>location.hash==='#phase-actions');
 useEffect(()=>{
  const openLinkedSection=()=>{if(location.hash==='#phase-actions')setOpened(true);};
  window.addEventListener('hashchange',openLinkedSection);
  return()=>window.removeEventListener('hashchange',openLinkedSection);
 },[]);
 return opened?<DetailDrawer title="阶段与优先级" onClose={()=>setOpened(false)} className="plan-structure-drawer"><PhasedPlan s={s} update={update} precheck={precheck} startTask={startTask} link={link}/></DetailDrawer>:null;
}
