import React, {useEffect, useMemo} from 'react';
import AssessmentRecommendations from './AssessmentRecommendations';
import CapabilityPuzzle from './CapabilityPuzzle';
import InterestAssessmentSummary from './InterestAssessmentSummary';
import ProductIcon from './ProductIcon';
import {createAssessmentExample} from './assessment-example-model.js';
import {hubSections} from './assessment-hub-model';
import {assessmentRecommendations} from './assessment-recommendations.js';
import {useLanguage} from './i18n/render';
import {getInterestAssessmentResult} from './interest-quiz-model';
import {cname, confirmed} from './model';
import './assessment-example.css';

const exampleSectionIds = ['recommendation', 'review', 'profile', 'analysis'].map(key => hubSections[key].id);
const focusSection = id => document.getElementById(id)?.focus({preventScroll: true});

export default function AssessmentExample({link, backTo}) {
  const language = useLanguage();
  const {example, result, interests, claims} = useMemo(() => {
    const example = createAssessmentExample(language);
    return {example, result: assessmentRecommendations(example),
      interests: getInterestAssessmentResult(example.preferences.interestAssessment), claims: confirmed(example)};
  }, [language]);

  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!exampleSectionIds.includes(id)) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({block: 'start'});
      focusSection(id);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  function jump(key, label, className) {
    const {id} = hubSections[key];
    return <a href={'#' + id} className={className} onClick={event => {
      if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) focusSection(id);
    }}>{label}</a>;
  }

  return <div className="assessment-hub assessment-example">
    <header className="screen-heading assessment-example-heading">
      <div>
        <h1>综合评估示例</h1>
        <p>三项评估均使用固定示例数据。点击任一项可查看对应依据。</p>
      </div>
      {link(backTo, <><ProductIcon name="arrowBack" size={18}/>返回我的综合评估</>, 'button assessment-example-back')}
    </header>
    <AssessmentRecommendations result={result} section={hubSections.recommendation} jump={jump} link={link}/>
    <section className="hub-section assessment-example-background" id={hubSections.review.id} tabIndex={-1} aria-labelledby="assessment-example-background-title">
      <header><h2 id="assessment-example-background-title">背景评估</h2></header>
      <ul className="hub-recommendation-list" role="list">
        {claims.map(claim => <li className="hub-recommendation-card" key={claim.id}>
          <h3 data-i18n="public">{claim.title}</h3>
          <p data-i18n="public">{claim.text}</p>
          <dl><dt>本人贡献</dt><dd data-i18n="public">{claim.contribution}</dd></dl>
        </li>)}
      </ul>
    </section>
    <section className="hub-section hub-profile" id={hubSections.profile.id} tabIndex={-1} aria-label="爱好评估">
      <InterestAssessmentSummary result={interests} link={link} readOnly/>
    </section>
    <section className="hub-section hub-analysis" id={hubSections.analysis.id} tabIndex={-1} aria-labelledby="assessment-example-ability-title">
      <header><h2 id="assessment-example-ability-title">能力评估</h2></header>
      <CapabilityPuzzle careerId={example.assessmentCareer} preferences={example.preferences} readOnly
        careerPicker={<p className="assessment-example-career"><span>职业方向</span><strong>{cname(example.assessmentCareer)}</strong></p>}/>
    </section>
  </div>;
}
