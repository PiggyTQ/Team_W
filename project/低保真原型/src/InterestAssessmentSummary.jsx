import React from 'react';
import {useLanguage} from './i18n/render';
import quizCopy from './i18n/interest-quiz-copy.json';
import {interestDimensions, interestSkills, interestWorkStyles} from './interest-quiz-model';
import {interestAssessmentPath} from './assessment-hub-model';
import InterestAssessmentEntry from './InterestAssessmentEntry';
import InterestResultBackdrop, {InterestResultMascot} from './InterestResultBackdrop';
import InterestTypeIcon from './InterestTypeIcon';
import ProductIcon from './ProductIcon';
import './interest-assessment-summary.css';

const directionIcons = {
  R: ['testing','server'], I: ['database','search'], A: ['browser','video'],
  S: ['graduation','collaboration'], E: ['briefcase','graph'], C: ['balance','clipboard'],
};

function DisclosureArt() {
  return <svg className="interest-summary-disclosure-art" viewBox="0 0 198 50" aria-hidden="true">
    <path fill="#e4f0fc" d="M0 50c8-13 21-15 31-10 4-11 13-14 24-11 7-13 23-11 32 1 7-4 16-3 22 4 7-5 21-4 27 4 15-3 28 2 33 12z"/>
    <path d="M32 40c19-20 43 14 68-2 16-10-11-20-10-6 4 18 36 11 57-10" fill="none" stroke="#5a93cc" strokeWidth="1.3" strokeDasharray="3 3"/>
    <path d="m142 17 46-9-26 31-8-13-12-9z" fill="#ffe685" stroke="#164878" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="m154 26 34-18-29 22-3 7-2-11z" fill="#fff3ce" stroke="#164878" strokeWidth="1.4" strokeLinejoin="round"/>
  </svg>;
}

function ResponseDetails({workStyles, skills, language}) {
  const locale = language === 'en' ? 1 : 0;
  return <details className="interest-summary-details">
    <summary data-button-motion="press-only">
      <ProductIcon name="chevron" size={17} className="interest-summary-details-chevron"/>
      <span>查看工作方式与技能自评</span>
      <DisclosureArt/>
    </summary>
    <div className="interest-summary-detail-grid">
      <div>
        <h3>{quizCopy.styles[locale]}</h3>
        <ul className="interest-summary-answers">
          {workStyles.map(({id, value}) => {
            const {left, right} = interestWorkStyles.find(style => style.id === id);
            const strength = Math.abs(value) === 2 ? quizCopy.strong : quizCopy.slight;
            const preference = value === 0 ? quizCopy.equal[locale] : `${strength[locale]} ${(value < 0 ? left : right)[language]}`;
            return <li key={id} className="interest-summary-style">
              <span data-selected={value < 0}>{left[language]}</span>
              <span className="interest-summary-style-scale" aria-hidden="true">
                {[-2, -1, 0, 1, 2].map(step => <i key={step} data-selected={value === step}/>)}
              </span>
              <span data-selected={value > 0}>{right[language]}</span>
              <span className="sr-only">{preference}</span>
            </li>;
          })}
        </ul>
      </div>
      <div>
        <h3>{quizCopy.skills[locale]}</h3>
        <ul className="interest-summary-answers">
          {skills.map(({id, rating}) => {
            const {label} = interestSkills.find(skill => skill.id === id);
            return <li key={id} className="interest-summary-skill"><span>{label[language]}</span><strong>{quizCopy.skillLevels[locale][rating]}</strong></li>;
          })}
        </ul>
      </div>
    </div>
  </details>;
}

export default function InterestAssessmentSummary({result, link, readOnly = false}) {
  const language = useLanguage();
  if (!result) return <InterestAssessmentEntry language={language} assessmentPath={interestAssessmentPath} link={link}/>;

  const {code, scores, workStyles, skills} = result;
  const type = code[0], primary = interestDimensions[type];
  return <div className="interest-summary">
    <div className="interest-summary-grid">
      <div className="interest-summary-primary">
        <header className="interest-summary-header">
          <h2>爱好评估</h2>
          <svg className="interest-summary-rays" viewBox="0 0 28 28" aria-hidden="true">
            <path d="m6 14 3-9m3 12 8-8m-4 13 9-2" fill="none" stroke="#ffbd23" strokeWidth="4" strokeLinecap="round"/>
          </svg>
        </header>
        <div className="interest-summary-overview interest-result-theme" data-interest-type={type}>
          <InterestResultBackdrop type={type}/>
          <div className="interest-summary-overview-copy">
            <p className="interest-summary-caption">霍兰德兴趣代码</p>
            <div className="interest-summary-type">
              <strong>{code}</strong>
              <span>{primary.label[language]}</span>
            </div>
            <p className="interest-summary-description">{primary.description[language]}</p>
            <h3>可探索的方向</h3>
            <ul className="interest-summary-directions">
              {primary.directions.map((direction,index)=><li key={direction.en}>
                <ProductIcon name={directionIcons[type][index]} size={21}/>
                {direction[language]}
              </li>)}
            </ul>
          </div>
          <InterestResultMascot type={type} className="interest-summary-artwork"/>
        </div>
      </div>
      <div className="interest-summary-scores">
        <header className="interest-summary-scores-header">
          <h3><InterestTypeIcon type="E" className="interest-summary-scores-icon"/>六类兴趣得分</h3>
          {!readOnly && link(interestAssessmentPath + '?retake=1', <><ProductIcon name="refresh" size={18}/>重测</>, 'button interest-summary-retake')}
        </header>
        <ul className="interest-summary-score-list">
          {Object.entries(interestDimensions).map(([id, {label}]) => <li key={id} data-score-type={id}>
            <div className="interest-summary-score-label">
              <InterestTypeIcon type={id} className="interest-summary-score-icon"/>
              <b>{id}</b><span>{label[language]}</span>
            </div>
            <div className="interest-summary-score-track" aria-hidden="true"><span style={{width: `${scores[id]}%`}}/></div>
            <strong className="interest-summary-score-value">{scores[id]}%</strong>
          </li>)}
        </ul>
      </div>
    </div>
    <ResponseDetails workStyles={workStyles} skills={skills} language={language}/>
  </div>;
}
