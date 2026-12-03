import React,{useEffect,useMemo,useRef,useState} from 'react';

const paragraphBreak=/\n\s*\n/;

function needsChineseIndent(paragraph) {
  if(paragraph.startsWith('\u3000\u3000'))return false;
  const hanCount=paragraph.match(/\p{Script=Han}/gu)?.length??0;
  const letterCount=paragraph.match(/\p{L}/gu)?.length??0;
  return hanCount*2>letterCount;
}

function InlineText({text}) {
  return text.split(/(\*\*[^*\n]+\*\*|==[^=\n]+==)/g).map((part,index)=>
    part.startsWith('**')&&part.endsWith('**')?<strong key={index}>{part.slice(2,-2)}</strong>:
    part.startsWith('==')&&part.endsWith('==')?<mark key={index}>{part.slice(2,-2)}</mark>:part);
}

export default function AssistantReply({text,animate=false,onProgress,english=false}) {
  const animationFrame=useRef(null);
  const [visible,setVisible]=useState(animate?0:text.length);
  const paragraphIndents=useMemo(()=>text.split(paragraphBreak).filter(Boolean).map(needsChineseIndent),[text]);
  useEffect(()=>{
    if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches){setVisible(text.length);return;}
    const characters=Array.from(text),duration=Math.min(6500,Math.max(900,characters.length*14));
    let frame,start;
    const tick=time=>{
      start??=time;
      const count=Math.min(characters.length,Math.ceil((time-start)/duration*characters.length));
      setVisible(characters.slice(0,count).join('').length);
      onProgress?.();
      if(count<characters.length)animationFrame.current=frame=requestAnimationFrame(tick);
    };
    animationFrame.current=frame=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(frame);
  },[text,animate]);
  const typing=visible<text.length,content=text.slice(0,visible);
  return <div className="assistant-rich-reply" translate="no">
    <div aria-hidden={typing||undefined}>{content.split(paragraphBreak).filter(Boolean).map((paragraph,index)=>{
      const lines=paragraph.split('\n');
      return lines.every(line=>/^\s*(?:[-•]|\d+[.)、])\s+/.test(line))?
        <ul key={index}>{lines.map((line,i)=><li key={i}><InlineText text={line.replace(/^\s*(?:[-•]|\d+[.)、])\s+/,'')}/></li>)}</ul>:
        <p key={index} className={paragraphIndents[index]?'has-chinese-indent':undefined}><InlineText text={paragraph}/></p>;
    })}{typing&&<span className="assistant-typing-caret"/>}</div>
    {typing&&<><span className="sr-only">{text}</span><button type="button" className="assistant-show-answer" onClick={()=>{cancelAnimationFrame(animationFrame.current);setVisible(text.length);}}>{english?'Show full answer':'显示全文'}</button></>}
  </div>;
}
