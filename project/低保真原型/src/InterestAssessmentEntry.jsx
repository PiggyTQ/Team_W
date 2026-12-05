import React from 'react';
import ProductIcon from './ProductIcon';
import {interestDimensions} from './interest-quiz-model';
import quizCopy from './i18n/interest-quiz-copy.json';
import './interest-assessment-entry.css';

const icons = {
  R: <>
    <path fill="#0a4a81" d="M40 9c-5-2-11 0-14 5-2 3-2 7-1 10L8 41a5 5 0 0 0 7 7l17-17c4 1 9 0 12-3s4-8 3-12l-8 7-6-5z"/>
    <path fill="#8ab4ce" d="M40 9c-5-2-11 0-14 5-2 3-2 7-1 10l7 7c4 1 9 0 12-3s4-8 3-12l-8 7-6-5z"/>
    <path fill="#ffbd23" d="M17 8a9 9 0 0 0-10 1l5 5-3 3-5-5a9 9 0 0 0 11 12l22 23a5 5 0 0 0 7-7L22 18A9 9 0 0 0 17 8z"/>
    <path stroke="#ffdf78" strokeWidth="2" d="m18 23 17 18"/>
  </>,
  I: <>
    <path fill="#fffefa" stroke="#0a4279" strokeWidth="2.8" d="M19 8h16v3h-4v11l14 23c1.6 2.6-.2 5-3 5H12c-2.8 0-4.6-2.4-3-5l14-23V11h-4z"/>
    <path fill="#ffca41" d="M19 35h16l7 12H12z"/>
    <circle fill="#ffe78f" cx="27" cy="39" r="2.3"/><circle fill="#ffbf28" cx="42" cy="10" r="2.7"/><circle fill="#ffbf28" cx="39" cy="18" r="1.8"/>
    <path stroke="#8fb9d7" strokeWidth="1.7" d="M23 26h8"/>
  </>,
  A: <>
    <path fill="#ffcf5d" stroke="#eba339" strokeWidth="1.5" d="M26 7C14 7 6 15 5 27c-1 15 10 23 21 23 8 0 12-3 12-7 0-3-4-4-4-7 0-2 2-3 5-4 6-2 8-6 6-11C42 12 35 7 26 7z"/>
    <circle cx="15" cy="23" r="4" fill="#65ac96"/><circle cx="22" cy="15" r="4" fill="#4b9acc"/>
    <circle cx="33" cy="15" r="4" fill="#e56a63"/><circle cx="13" cy="33" r="3.8" fill="#94aacf"/><circle cx="21" cy="41" r="3.6" fill="#eea126"/>
    <path stroke="#397ca9" strokeWidth="6" d="M32 35 48 10"/><path stroke="#a8c7db" strokeWidth="5" d="m31 36 4-6"/>
    <path fill="#a96d36" d="M32 35c-6 0-8 5-8 9 5 0 9-3 9-7z"/>
  </>,
  S: <>
    <path fill="#deeff9" stroke="#0b4075" strokeWidth="2.7" d="M24 42v-7c0-7 5-12 12-12s12 5 12 12v7z"/>
    <circle fill="#deeff9" stroke="#0b4075" strokeWidth="2.7" cx="36" cy="15" r="8"/>
    <path fill="#deeff9" stroke="#0b4075" strokeWidth="2.7" d="M6 42v-7c0-7 5-12 12-12s12 5 12 12v7z"/>
    <circle fill="#deeff9" stroke="#0b4075" strokeWidth="2.7" cx="18" cy="15" r="8"/>
    <path fill="#ffc32d" stroke="#eba520" strokeWidth="1.1" d="M27 48c-3-2-10-7-10-12a5.4 5.4 0 0 1 10-2.6 5.4 5.4 0 0 1 10 2.6c0 5-7 10-10 12z"/>
  </>,
  E: <>
    <rect fill="#ffd052" x="8" y="34" width="9" height="15" rx="2.5"/><rect fill="#ffc431" x="22" y="26" width="9" height="23" rx="2.5"/>
    <rect fill="#ffbb23" x="36" y="18" width="9" height="31" rx="2.5"/>
    <path stroke="#ec9e03" strokeWidth="3" d="m8 26 13-9 8 2 14-11m-7 0h7v7"/>
  </>,
  C: <>
    <rect x="7" y="11" width="40" height="37" rx="6" fill="#f7fcff" stroke="#8db8d5" strokeWidth="2"/>
    <path fill="#0a467b" d="M13 10h28a7 7 0 0 1 7 7v5H6v-5a7 7 0 0 1 7-7z"/>
    <path stroke="#0a467b" strokeWidth="4" d="M17 7v9M37 7v9"/>
    <g fill="#bddbf0"><circle cx="17" cy="29" r="2.8"/><circle cx="26" cy="29" r="2.8"/><circle cx="17" cy="39" r="2.8"/></g>
    <path stroke="#ffba20" strokeWidth="5" d="m26 37 5 5 9-11"/>
  </>,
};

function TypeIcon({type,...props}) {
  return <svg viewBox="0 0 54 54" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{icons[type]}</svg>;
}

const wheelSections = [['R',-31],['I',26],['A',79],['C',128],['E',232],['S',282]];
const wheelSegment = 'M133 40A150 150 0 0 1 267 40Q275 44 270 52L231 112Q227 118 220 115A65 65 0 0 0 180 115Q173 118 169 112L130 52Q125 44 133 40Z';

function InterestWheel() {
  return <svg className="interest-entry-wheel" viewBox="0 0 400 338" fill="none">
    <circle cx="200" cy="171" r="164" stroke="#f3ce67" strokeWidth="1.5" strokeDasharray="3 7"/>
    {wheelSections.map(([type,angle],index)=>{
      const radians=angle*Math.PI/180;
      return <g key={type}>
        <path d={wheelSegment} transform={`rotate(${angle} 200 171)`} fill={index%2 ? '#e9f4fc' : '#fff1cf'} fillOpacity=".8"/>
        <TypeIcon type={type} x={178+Math.sin(radians)*108} y={149-Math.cos(radians)*108} width="44" height="44"/>
      </g>;
    })}
    <path fill="#ffcf45" d="M26 78c1 12 5 16 16 18-11 1-15 5-16 17-2-12-6-16-17-17 11-2 15-6 17-18zm348-6c1 12 5 17 16 18-11 2-15 6-16 18-2-12-6-16-17-18 11-1 15-6 17-18z"/>
  </svg>;
}

export default function InterestAssessmentEntry({language, assessmentPath, link}) {
  const locale=language==='en' ? 1 : 0;
  return <div className="interest-entry" data-i18n="off">
    <svg className="interest-entry-landscape" viewBox="0 0 1360 370" preserveAspectRatio="none" aria-hidden="true">
      <path fill="#eaf5fd" fillOpacity=".69" d="M398 0h962v294c-130 48-250 72-403 43-122-23-193-56-237-124C673 140 636 65 398 0z"/>
      <path fill="#fff8e6" d="M0 239c80-42 144 30 213 49 78 22 147-5 236 33 80 35 158 25 236-13 73-35 151-26 215 3 123 55 230 9 311-54 66-52 106-37 149-52v165H0z"/>
      <path fill="#ffebaf" fillOpacity=".56" d="M0 324c112-28 152-26 243 13 112 46 174 42 287-1 77-29 122-31 191-8 95 33 158 46 262 24 123-26 241-58 377-11v29H0z"/>
      <path stroke="#f3cd62" fill="none" strokeDasharray="4 8" d="M415 373c123-24 154-17 231-32 80-16 124 8 174 27"/>
    </svg>
    <div className="interest-entry-content">
      <h2 className="interest-entry-title"><span>{quizCopy.entryTitle[locale]}
        <svg className="interest-entry-title-mark" viewBox="0 0 104 42" aria-hidden="true">
          <path d="M4 35c28-9 59-10 88-7M25 38c27-6 48-7 70-6M91 9l4-7m2 14 6-3" fill="none" stroke="#ffbf27" strokeWidth="4" strokeLinecap="round"/>
        </svg>
      </span></h2>
      <ul className="interest-entry-types">
        {Object.entries(interestDimensions).map(([type,{label}])=><li key={type} className="interest-entry-type">
          <TypeIcon type={type} className="interest-entry-type-icon"/>
          <strong>{label[language]}</strong>
          <span>{type} · {quizCopy.entryTopics[type][locale]}</span>
        </li>)}
      </ul>
      {link(assessmentPath,<>{quizCopy.entryAction[locale]}<ProductIcon name="arrow" size={20}/></>,'button primary interest-summary-start interest-entry-start')}
    </div>
    <div className="interest-entry-art" aria-hidden="true">
      <InterestWheel/>
      <img className="interest-entry-cheese" src="/mascot/interest-assessment-cheese.webp" width="1056" height="704" alt="" decoding="async"/>
    </div>
  </div>;
}
