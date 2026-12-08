import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';
import {assistantReplyBlocks} from './assistant-reply-model.js';

// A delivered reply can be remounted while its sources are revalidated.
const startedReveals=new WeakSet();

function inlineText(parts,text,visible) {
  return parts.map(({tag,start,end})=>{
    if(start>=visible)return null;
    const content=text.slice(start,Math.min(end,visible));
    return tag?React.createElement(tag,{key:start},content):content;
  });
}

function ReplyBlock({block,text,visible}) {
  if(block.kind==='ordered'||block.kind==='bullets'){
    const List=block.kind==='ordered'?'ol':'ul';
    return <List className="assistant-reply-list" start={block.items[0].number}>{block.items.filter(item=>item.start<visible).map(item=>
      <li key={item.start} value={item.number}>{inlineText(item.parts,text,visible)}</li>)}</List>;
  }
  if(block.kind==='code')return <pre className="assistant-reply-code"><code>{text.slice(block.start,Math.min(block.end,visible))}</code></pre>;
  if(block.kind==='fact')return <p className="assistant-reply-verbatim">{text.slice(block.start,Math.min(block.end,visible))}</p>;
  const content=inlineText(block.parts,text,visible);
  return block.kind==='heading'?<h3 className="assistant-reply-heading">{content}</h3>:
    <p className={block.indent?'has-chinese-indent':undefined}>{content}</p>;
}

export default function AssistantReply({text,statements,reveal,onProgress,english=false}) {
  const animationFrame=useRef(null);
  const [visible,setVisible]=useState(text.length);
  const blocks=useMemo(()=>assistantReplyBlocks(text,statements),[text,statements]);
  useLayoutEffect(()=>{
    if(!reveal||startedReveals.has(reveal)){setVisible(text.length);return;}
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      startedReveals.add(reveal);
      setVisible(text.length);
      return;
    }
    setVisible(0);
    const offsets=[0];
    for(const character of text)offsets.push(offsets.at(-1)+character.length);
    const length=offsets.length-1,duration=Math.min(6500,Math.max(900,length*14));
    let start;
    const tick=time=>{
      if(start===undefined){
        if(startedReveals.has(reveal)){setVisible(text.length);return;}
        startedReveals.add(reveal);
        start=time;
      }
      const count=Math.min(length,Math.ceil((time-start)/duration*length));
      setVisible(offsets[count]);
      onProgress?.();
      if(count<length)animationFrame.current=requestAnimationFrame(tick);
    };
    animationFrame.current=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(animationFrame.current);
  },[text,reveal,onProgress]);
  const showFullAnswer=()=>{
    if(reveal)startedReveals.add(reveal);
    cancelAnimationFrame(animationFrame.current);
    setVisible(text.length);
  };
  const typing=visible<text.length;
  return <div className="assistant-rich-reply" translate="no">
    <div aria-hidden={typing||undefined}>{blocks.filter(block=>block.start<visible).map(block=>
      <ReplyBlock key={block.start} {...{block,text,visible}}/>)}{typing&&<span className="assistant-typing-caret"/>}</div>
    {typing&&<><span className="sr-only">{text}</span><button type="button" className="assistant-show-answer" onClick={showFullAnswer}>{english?'Show full answer':'显示全文'}</button></>}
  </div>;
}
