import {useCallback,useEffect,useRef} from 'react';

export default function useDiscussionScroll(log, reading) {
 const following=useRef(true);
 const scrollTarget=useCallback(()=>{
  const transcript=log.current;
  if(!transcript)return null;
  const workspace=reading&&transcript.closest('main.workspace');
  return workspace?{node:workspace,thread:transcript.closest('.assistant-discussion-thread')}:{node:transcript};
 },[log,reading]);
 const distance=({node,thread})=>thread?thread.getBoundingClientRect().bottom-node.getBoundingClientRect().bottom:
  node.scrollHeight-node.scrollTop-node.clientHeight;

 useEffect(()=>{
  const target=scrollTarget();
  if(!target)return;
  const scrolled=()=>{following.current=distance(target)<80;};
  target.node.addEventListener('scroll',scrolled,{passive:true});
  return()=>target.node.removeEventListener('scroll',scrolled);
 },[scrollTarget]);

 const follow=useCallback(()=>{
  const target=scrollTarget();
  if(target&&following.current)target.node.scrollTop+=distance(target);
 },[scrollTarget]);
 return {follow,following};
}
