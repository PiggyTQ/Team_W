import React from 'react';
import './interest-result-theme.css';

const scenes = {
  R: <g data-scene="workshop">
    <g transform="translate(195 4)">
      <rect x="2" y="3" width="119" height="84" rx="8" fill="var(--interest-scene-wall)"/>
      <rect x="9" y="10" width="105" height="70" rx="4" fill="var(--interest-scene-light)" stroke="none"/>
      <path d="M17 20h90M17 33h90M17 46h90M17 59h90M17 72h90" strokeDasharray="0 12" opacity=".56"/>
      <path d="M43 17c-8 1-12 13-6 18l2 2v28a4 4 0 0 0 8 0V37c7-5 9-15 1-20v10h-5z" fill="#a9c5de"/>
      <path d="M63 20h7v28h-7zM92 31h5v20h-5z" fill="#fdfcff"/>
      <rect x="60" y="43" width="13" height="27" rx="4" fill="#ebad41"/>
      <rect x="88" y="47" width="13" height="23" rx="4" fill="#9cbfda"/>
    </g>
    <g transform="translate(214 114)">
      <rect x="5" y="9" width="89" height="65" rx="4" fill="var(--interest-scene-wall)"/>
      <path d="M51 18v54m1-30h42m-28-11h14m-14 23h14"/>
      <rect x="0" y="2" width="100" height="13" rx="4" fill="#f8d58c"/>
    </g>
    <g transform="translate(35 151)">
      <path d="M16 13V8a5 5 0 0 1 5-5h16a5 5 0 0 1 5 5v5"/>
      <rect x="1" y="13" width="57" height="36" rx="6" fill="#f7cd70"/>
      <path d="M1 27h57m-49 9v7m41-7v7"/>
      <rect x="24" y="23" width="11" height="9" rx="2" fill="var(--interest-scene-light)"/>
    </g>
    <path d="M50 99v12m-6-6h12m23 15v8m-4-4h8" opacity=".7"/>
  </g>,
  I: <g data-scene="laboratory">
    <g transform="translate(185 4)">
      <rect x="1" y="4" width="131" height="85" rx="8" fill="var(--interest-scene-wall)"/>
      <rect x="9" y="12" width="115" height="69" rx="4" fill="var(--interest-scene-light)" stroke="none"/>
      <path d="m27 50 16-13 18 11 18-12m-52 14 5 17 19 3 10-22m29 2h23m-23 11h23m-23 11h16"/>
      <circle cx="27" cy="50" r="4.5" fill="#bdd6f5"/>
      <circle cx="43" cy="37" r="4.5" fill="#8dbce8"/>
      <circle cx="61" cy="48" r="4.5" fill="#bdd6f5"/>
      <circle cx="79" cy="36" r="4.5" fill="#8dbce8"/>
      <circle cx="32" cy="67" r="4" fill="#bdd6f5"/>
      <circle cx="51" cy="70" r="4" fill="#bdd6f5"/>
    </g>
    <g transform="translate(233 115)">
      <path d="M41 4h12m-10 2v17L29 47a4 4 0 0 0 4 6h28a4 4 0 0 0 4-6L51 23V6" fill="var(--interest-scene-light)"/>
      <path d="M37 40q7-6 13 0t10 0l5 8q1 5-4 5H33q-5 0-3-5z" fill="#ffdc79" stroke="none"/>
      <path d="M35 50h26M59 19h.1M63 11h.1" strokeWidth="2.6"/>
      <rect x="20" y="57" width="55" height="9" rx="3" fill="#a9cae9"/>
      <path d="M25 66v19m44-19v19"/>
    </g>
    <g transform="translate(26 145)">
      <path d="M10 11h11m-9 2v23a3.5 3.5 0 0 0 7 0V13m8-8h11m-9 2v29a3.5 3.5 0 0 0 7 0V7m8 8h11m-9 2v19a3.5 3.5 0 0 0 7 0V17" fill="var(--interest-scene-light)"/>
      <path d="M15.5 27v8m17-16v16m17-9v9" stroke="#eab748" strokeWidth="3"/>
      <rect x="4" y="40" width="57" height="9" rx="3" fill="#b6d3ee"/>
      <path d="M10 49v10m45-10v10"/>
    </g>
  </g>,
  A: <g data-scene="studio">
    <g transform="translate(33 -9)">
      <path d="M81 65c12-15 40-28 60-26 15 2 10 13-6 20-26 13-33 6-53 16-7 3-7-4-1-10z" fill="#ffc2bb" stroke="none"/>
      <path d="M162 69c15-13 41-21 48-17 9 5-5 9-22 15-8 2-23 11-27 9-3 0-3-4 1-7z" fill="#f8ce6c" stroke="none"/>
      <path d="M113 33q9-4 16-4m80 46 8-4" stroke="#9ec4e0" strokeWidth="4.5" opacity=".75"/>
    </g>
    <g transform="translate(229 13)">
      <path d="M54 16l3-13h9v13M27 101 9 169h8l21-68m27 0 16 68h8l-13-68m-45 44h44" fill="#f7d58d"/>
      <path d="M31 14h58l-13 80H17z" fill="var(--interest-scene-light)"/>
      <path d="m24 84 22-29 12 13 11-10 6 26z" fill="#f9df95" stroke="none"/>
      <circle cx="64" cy="39" r="7" fill="#f7c960" stroke="none"/>
      <rect x="12" y="94" width="72" height="9" rx="3" fill="#f7cf74"/>
      <path d="m79 21-2 13" stroke="#d2b981"/>
    </g>
    <g transform="translate(30 118)">
      <rect x="1" y="2" width="45" height="46" rx="5" fill="var(--interest-scene-light)"/>
      <g stroke="none">
        <rect x="8" y="9" width="12" height="12" rx="2" fill="#ffadad"/>
        <rect x="26" y="9" width="12" height="12" rx="2" fill="#f8d189"/>
        <rect x="8" y="27" width="12" height="12" rx="2" fill="#ecca61"/>
        <rect x="26" y="27" width="12" height="12" rx="2" fill="#9bc4e3"/>
      </g>
      <path d="M52 52l-4-16m10 16 4-21m1 21 8-12m-23 12h25l-3 25H51z" fill="#d3e6f6"/>
    </g>
  </g>,
  S: <g data-scene="community">
    <g transform="translate(197 4)">
      <rect x="2" y="4" width="117" height="78" rx="10" fill="var(--interest-scene-wall)"/>
      <rect x="11" y="13" width="99" height="60" rx="6" fill="var(--interest-scene-light)" stroke="none"/>
      <g fill="#8ebec1" stroke="none">
        <circle cx="59" cy="33" r="10"/><circle cx="36" cy="37" r="7"/><circle cx="82" cy="37" r="7"/>
        <path d="M44 61v-6a15 15 0 0 1 30 0v6zm-19 0v-5a11 11 0 0 1 17-9c-2 4-2 9-2 14zm55 0c0-5 0-10-2-14a11 11 0 0 1 16 9v5z"/>
      </g>
    </g>
    <path d="M40 84h42a10 10 0 0 1 10 10v13a10 10 0 0 1-10 10H63l-13 9v-9H40a10 10 0 0 1-10-10V94a10 10 0 0 1 10-10z" fill="var(--interest-scene-light)"/>
    <path d="M46 101h.1m14 0h.1m14 0h.1" strokeWidth="4.5"/>
    <path d="M263 128h34a9 9 0 0 1 9 9v15a9 9 0 0 1-9 9h-9l-10 8v-8h-15a9 9 0 0 1-9-9v-15a9 9 0 0 1 9-9z" fill="#ffeaad"/>
    <path d="M267 140h27m-27 9h19"/>
    <g transform="translate(56 143)">
      <path d="M15 35c-1-11 2-22 10-33m-9 30C8 22 4 20-1 19m17 11c6-6 10-8 16-10"/>
      <path d="M18 20C13 13 22 2 29 0c2 8-3 17-11 20zm-4 10C4 30-2 24-3 17c9-1 15 4 17 13zm4 1c5-8 11-12 19-11-2 8-11 13-19 11z" fill="#7dbda7" stroke="none"/>
      <path d="M3 34h25l-5 19H8z" fill="#d4e9ef"/>
    </g>
  </g>,
  E: <g data-scene="presentation">
    <g transform="translate(186 6)">
      <path d="M26 102 16 168m64-66 16 66m-40-66v58" strokeWidth="4.5"/>
      <rect x="10" y="11" width="113" height="93" rx="5" fill="var(--interest-scene-light)"/>
      <rect x="5" y="7" width="123" height="10" rx="4" fill="var(--interest-scene-wall)"/>
      <rect x="5" y="102" width="123" height="8" rx="4" fill="var(--interest-scene-wall)"/>
      <path d="M25 85h85" opacity=".4"/>
      <path d="M49 85V73h12v12m9 0V61h13v24m9 0V48h13v37" fill="#f9cf65" stroke="#e6ad43"/>
      <path d="M35 66q33-6 63-38m-12 2 12-2-2 12" fill="none" stroke="#dba13a" strokeWidth="3"/>
    </g>
    <g transform="translate(43 145)">
      <rect x="5" y="38" width="47" height="20" rx="4" fill="#aac8e0"/>
      <path d="M14 41h29m-28 9h11"/>
      <path d="m29 3 6 11 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z" fill="#f9ce64" stroke="#d59b33"/>
      <path d="m29 11 3 6 7 1-5 4" stroke="#fff2b7"/>
    </g>
    <path d="M48 84v12m-6-6h12m22 23h.1" strokeWidth="2.5" opacity=".68"/>
  </g>,
  C: <g data-scene="planner">
    <g transform="translate(228 7)">
      <rect x="3" y="5" width="84" height="67" rx="8" fill="var(--interest-scene-light)"/>
      <path d="M11 5h68a8 8 0 0 1 8 8v12H3V13a8 8 0 0 1 8-8z" fill="var(--interest-scene-wall)"/>
      <path d="M23 1v11m44-11v11" strokeWidth="3.5"/>
      <path d="M16 39h7m13 0h7m13 0h7m-47 13h7m13 0h7m13 0h7m13 0h2" stroke="#a3bbdf" strokeWidth="5"/>
      <path d="m54 51 4 4 8-9" stroke="#dba936" strokeWidth="2.4"/>
    </g>
    <g transform="translate(248 124)">
      <path d="M1 74h58" strokeWidth="3"/>
      <rect x="4" y="8" width="15" height="66" rx="4" fill="#9bbfe5"/>
      <rect x="21" y="5" width="15" height="69" rx="4" fill="#c1d8f1"/>
      <rect x="38" y="11" width="15" height="63" rx="4" fill="#ffe099"/>
      <path d="M11.5 19v23m17-26v23m17-17v23" stroke="#fff" strokeWidth="5"/>
      <path d="M11.5 63h.1m17 0h.1m17 0h.1" strokeWidth="3.5"/>
    </g>
    <g transform="translate(26 110)">
      <rect x="21" y="2" width="58" height="66" rx="6" fill="var(--interest-scene-light)"/>
      <path d="m28 18 3 3 6-7m-9 19 3 3 6-7m-9 19 3 3 6-7" stroke="#dca738"/>
      <path d="M44 19h25m-25 15h25m-25 15h25"/>
      <rect x="3" y="64" width="58" height="32" rx="5" fill="var(--interest-scene-wall)"/>
      <path d="M3 80h58m-34-8h9m-9 16h9"/>
    </g>
  </g>,
};

export default function InterestResultBackdrop({type}) {
  return <div className="interest-summary-backdrop" aria-hidden="true">
    <svg className="interest-summary-floor" viewBox="0 0 640 90" preserveAspectRatio="none">
      <path d="M0 47C143 94 283 22 447 14c73-4 132 2 193 20v56H0z" opacity=".52"/>
      <path d="M0 79C133 50 222 78 359 69 477 62 548 28 640 45v45H0z" opacity=".56"/>
    </svg>
    <svg className="interest-summary-scene" viewBox="0 0 320 230" focusable="false">
      <g fill="none" stroke="var(--interest-scene-line)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
        {scenes[type]}
      </g>
    </svg>
  </div>;
}

export function InterestResultMascot({type, className}) {
  return <img className={className} src={`/mascot/interest-results/${type.toLowerCase()}.webp`}
    width="512" height="512" alt="" decoding="async"/>;
}
