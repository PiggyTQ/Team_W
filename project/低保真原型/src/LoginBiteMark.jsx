import React, {useEffect, useId, useRef} from 'react';

const bites = [
  {time:115, x:469, y:35, path:'M458-20C432-14 418 9 437 30 410 29 400 48 411 62 390 71 394 95 415 104 408 123 423 143 445 153H560V-20Z'},
  {time:293, x:353, y:62, path:'M350-20C313-5 307 13 323 28 294 34 296 53 311 64 285 79 294 101 313 106 313 129 327 147 348 153H560V-20Z'},
  {time:475, x:226, y:48, path:'M228-20C198-5 192 13 208 29 179 34 174 55 191 70 168 81 169 104 192 111 185 132 201 150 223 153H560V-20Z'},
  {time:656, x:124, y:76, path:'M111-20C86-13 73 9 89 26 66 25 57 47 71 65 46 69 43 93 64 106 54 129 69 150 93 153H560V-20Z'},
  {time:840, x:39, y:89, path:'M-29-20C-52-13-65 8-49 23-72 26-81 48-66 62-90 71-90 98-69 107-76 130-59 150-34 153H560V-20Z'},
];

export default function LoginBiteMark({onPlaybackFinished}) {
  const biteMask = useId();
  const mark = useRef(null);

  useEffect(()=>{
    let disposed = false;
    const animations = mark.current.getAnimations?.({subtree:true}) ?? [];
    // CSS owns the timing, including the final crumbs and reduced-motion cancellation.
    Promise.allSettled(animations.map(animation=>animation.finished)).then(()=>{
      if (!disposed) onPlaybackFinished(true);
    });
    return ()=>{disposed = true;};
  },[onPlaybackFinished]);

  return <svg ref={mark} className="auth-bite-mark" viewBox="-48 -52 608 237" width="608" height="237" role="img" aria-label="chee" focusable="false">
    <defs>
      <mask id={biteMask} maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="133">
        <rect width="512" height="133" fill="white"/>
        {bites.map(({time,path})=><path key={time} className="auth-bite-cut" style={{'--bite-time':`${time}ms`}} d={path} fill="black"/>)}
      </mask>
    </defs>
    <image href="/brand/chee-wordmark.png" width="512" height="133" mask={`url(#${biteMask})`}/>
    {bites.map(({time,x,y})=><g key={time} className="auth-bite-crumbs" style={{'--bite-time':`${time}ms`}} transform={`translate(${x} ${y})`} aria-hidden="true">
      <path d="M-10-1Q-12-3-9-4L-3-9Q0-11 1-7L4 0Q5 3 2 4L-7 5Q-10 5-10 2Z" fill="#f7b900"/>
      <rect x="9" y="-1" width="9" height="8" rx="2" fill="#ffc94d"/>
      <circle cx="2" cy="13" r="3.4" fill="#c47e20"/>
    </g>)}
  </svg>;
}
