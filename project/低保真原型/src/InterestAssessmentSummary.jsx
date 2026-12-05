import React from 'react';
import {useLanguage} from './i18n/render';
import quizCopy from './i18n/interest-quiz-copy.json';
import {interestDimensions, interestSkills, interestWorkStyles} from './interest-quiz-model';
import InterestAssessmentEntry from './InterestAssessmentEntry';
import './interest-assessment-summary.css';

const assessmentPath = '/assessment/interest';

function ResponseDetails({workStyles, skills, language}) {
  const locale = language === 'en' ? 1 : 0;
  return <details className="interest-summary-details">
    <summary>查看工作方式与技能自评</summary>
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

export default function InterestAssessmentSummary({result, link}) {
  const language = useLanguage();
  if (!result) return <InterestAssessmentEntry {...{language,assessmentPath,link}}/>;

  const {code, scores, workStyles, skills} = result;
  const primary = interestDimensions[code[0]];
  return <div className="interest-summary">
    <header className="interest-summary-header">
      <h2>爱好评估</h2>
      {link(assessmentPath + '?retake=1', '重测', 'button interest-summary-retake')}
    </header>
    <div className="interest-summary-grid">
      <div className="interest-summary-overview">
        <p className="interest-summary-caption">霍兰德兴趣代码</p>
        <div className="interest-summary-type">
          <strong>{code}</strong>
          <span>{primary.label[language]}</span>
        </div>
        <p className="interest-summary-description">{primary.description[language]}</p>
        <h3>可探索的方向</h3>
        <ul className="interest-summary-directions">
          {primary.directions.map(direction => <li key={direction.en}>{direction[language]}</li>)}
        </ul>
      </div>
      <div className="interest-summary-scores">
        <h3>六类兴趣得分</h3>
        <ul className="interest-summary-score-list">
          {Object.entries(interestDimensions).map(([id, {label, color}]) => <li key={id}>
            <div className="interest-summary-score-label"><span><b>{id}</b> {label[language]}</span><strong>{scores[id]}%</strong></div>
            <div className="interest-summary-score-track" aria-hidden="true"><span style={{width: `${scores[id]}%`, backgroundColor: color}}/></div>
          </li>)}
        </ul>
      </div>
    </div>
    <ResponseDetails workStyles={workStyles} skills={skills} language={language}/>
  </div>;
}
