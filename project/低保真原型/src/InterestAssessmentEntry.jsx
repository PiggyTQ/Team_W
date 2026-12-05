import React from 'react';
import ProductIcon from './ProductIcon';
import {interestDimensions} from './interest-quiz-model';
import quizCopy from './i18n/interest-quiz-copy.json';
import InterestTypeIcon from './InterestTypeIcon';
import './interest-assessment-entry.css';

const wheelSections = [['R',-31],['I',26],['A',79],['C',128],['E',232],['S',282]];
const wheelSegment = 'M133 40A150 150 0 0 1 267 40Q275 44 270 52L231 112Q227 118 220 115A65 65 0 0 0 180 115Q173 118 169 112L130 52Q125 44 133 40Z';

function InterestWheel() {
  return <svg className="interest-entry-wheel" viewBox="0 0 400 338" fill="none">
    <circle cx="200" cy="171" r="164" stroke="#f3ce67" strokeWidth="1.5" strokeDasharray="3 7"/>
    {wheelSections.map(([type,angle],index)=>{
      const radians=angle*Math.PI/180;
      return <g key={type}>
        <path d={wheelSegment} transform={`rotate(${angle} 200 171)`} fill={index%2 ? '#e9f4fc' : '#fff1cf'} fillOpacity=".8"/>
        <InterestTypeIcon type={type} x={178+Math.sin(radians)*108} y={149-Math.cos(radians)*108} width="44" height="44"/>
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
          <InterestTypeIcon type={type} className="interest-entry-type-icon"/>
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
