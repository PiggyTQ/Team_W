import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import BrandLogo from './BrandLogo';
import LanguageSwitch from './i18n/LanguageSwitch';
import {useLanguage} from './i18n/render';
import quizCopy from './i18n/interest-quiz-copy.json';
import {
  getInterestAssessmentResult,
  interestActivities,
  interestActivityLimit,
  interestDimensions,
  interestPathPairs,
  interestQuickPairs,
  interestScenes,
  interestSkills,
  interestWorkStyles,
  normalizeInterestAnswers,
  scoreInterestAssessment,
} from './interest-quiz-model';
import {ActivityGrid, InterestIcon, PairRound, SceneRound, SkillRound, StyleSliders} from './InterestQuizStages';
import './interest-assessment.css';

const steps = [
  {label: 'activities', icon: 'grid'},
  {label: 'styles', icon: 'sliders'},
  {label: 'paths', icon: 'compare'},
  {label: 'skills', icon: 'target'},
  {label: 'scenes', icon: 'compass'},
];
const pages = ['activities', 'styles', 'quick', 'paths', 'skills', 'scenes'];
const resultPage = pages.length;

function counts(answers) {
  return [
    [answers.activityIds.length, interestActivityLimit],
    [Object.keys(answers.workStyles).length, interestWorkStyles.length],
    [Object.keys(answers.quickPairs).length, interestQuickPairs.length],
    [Object.keys(answers.pathPairs).length, interestPathPairs.length],
    [Object.keys(answers.skills).length, interestSkills.length],
    [Object.keys(answers.scenes).length, interestScenes.length],
  ];
}

function readDraft(key, attempt) {
  const blank = {page: 0, answers: normalizeInterestAnswers()};
  try {
    const draft = JSON.parse(sessionStorage.getItem(key));
    if (draft?.attempt !== attempt) return blank;
    const answers = normalizeInterestAnswers(draft.answers);
    const incomplete = counts(answers).findIndex(([done, total]) => done !== total);
    const maxPage = incomplete < 0 ? resultPage : incomplete;
    const page = Number.isInteger(draft.page) ? Math.max(0, Math.min(draft.page, maxPage)) : 0;
    return {page, answers};
  } catch {
    return blank;
  }
}

function QuizProgress({step, t}) {
  return <ol className="iq-progress" aria-label={t('progress')}>
    {steps.map((item, index) => <li key={item.label} aria-current={step === index ? 'step' : undefined} data-complete={index < step}>
      <span className="iq-step-icon"><InterestIcon name={index < step ? 'check' : item.icon}/></span>
      <span>{t(item.label)}</span>
    </li>)}
  </ol>;
}

const confetti = Array.from({length: 24}, (_, index) => ({
  x: (index * 67 % 100) + '%',
  drift: (index * 41 % 180 - 90) + 'px',
  lag: (index * 29 % 370) + 'ms',
  angle: (index * 87 % 520 - 260) + 'deg',
  color: ['#eab33c', '#6095d0', '#16365e', '#c7805e', '#559c86'][index % 5],
}));

function InterestResult({result, t, language, celebrate}) {
  const primary = interestDimensions[result.code[0]];
  const ratedSkills = [...result.skills].filter(({rating}) => rating >= 3).sort((a, b) => b.rating - a.rating).slice(0, 3);
  return <section className="iq-result">
    {celebrate && <div className="iq-confetti" aria-hidden="true">{confetti.map((bit, index) => <i key={index} style={{'--x': bit.x, '--drift': bit.drift, '--lag': bit.lag, '--angle': bit.angle, '--color': bit.color}}/>)}</div>}
    <div className="iq-result-hero">
      <div className="iq-result-code" aria-label={result.code}>{[...result.code].map(letter => <b key={letter}>{letter}</b>)}</div>
      <div><h2>{primary.label[language]}</h2><p>{primary.description[language]}</p></div>
    </div>
    <div className="iq-result-body">
      <section><h2>{t('scoreTitle')}</h2><p>{t('scoreNote')}</p>
        <ul className="iq-scores">
          {Object.entries(interestDimensions).map(([key, item]) => <li key={key}>
            <span>{key} · {item.label[language]}</span><strong>{result.scores[key]} / 100</strong>
            <span className="iq-score-track" aria-hidden="true"><i style={{width: result.scores[key] + '%', background: item.color}}/></span>
          </li>)}
        </ul>
      </section>
      <section><h2>{t('directionsTitle')}</h2>
        <ul className="iq-directions">{primary.directions.map(item => <li key={item.en}><InterestIcon name="arrow"/>{item[language]}</li>)}</ul>
        {ratedSkills.length > 0 && <><h3>{t('skillResult')}</h3><ul className="iq-directions">{ratedSkills.map(item => <li key={item.id}><InterestIcon name="check"/>{interestSkills.find(skill => skill.id === item.id).label[language]}</li>)}</ul></>}
      </section>
    </div>
  </section>;
}

export default function InterestAssessment({draftOwner, link, returnTo, savedResult, onComplete}) {
  const language = useLanguage();
  const t = key => quizCopy[key][language === 'en' ? 1 : 0];
  const draftKey = 'avemly-interest-quiz-v1:' + draftOwner;
  const [attempt] = useState(() => history.state?.interestQuizAttempt || crypto.randomUUID());
  const [{page, answers}, setDraft] = useState(() => readDraft(draftKey, attempt));
  const result = page === resultPage ? scoreInterestAssessment(answers) : null;
  const alreadySaved = !!result && JSON.stringify(result) === JSON.stringify(getInterestAssessmentResult(savedResult));
  const [save, setSave] = useState(() => alreadySaved ? 'saved' : 'idle');
  const [analyzing, setAnalyzing] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [sceneReviewed, setSceneReviewed] = useState(false);
  const [roundBusy, setRoundBusy] = useState(false);
  const heading = useRef(null);
  const initialPage = useRef(true);
  const finishing = useRef(false);

  useEffect(() => {
    history.replaceState({...history.state, interestQuizAttempt: attempt}, '');
  }, [attempt]);

  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({attempt, page, answers}));
    } catch {
      // Draft storage is optional. This run can still be completed in memory.
    }
  }, [draftKey, attempt, page, answers]);

  useLayoutEffect(() => {
    if (!initialPage.current) window.scrollTo(0, 0);
    heading.current?.focus({preventScroll: true});
    initialPage.current = false;
  }, [page, analyzing]);

  useEffect(() => {
    if (!analyzing) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => {
      setAnalyzing(false);
      setCelebrate(true);
    }, reduced ? 0 : 650);
    return () => clearTimeout(timer);
  }, [analyzing]);

  async function persist(value) {
    if (finishing.current) return;
    finishing.current = true;
    setSave('saving');
    try {
      await onComplete(value);
      setSave('saved');
    } catch {
      setSave('error');
    } finally {
      finishing.current = false;
    }
  }

  function setAnswer(section, id, value) {
    setDraft(previous => ({...previous, answers: {...previous.answers, [section]: {...previous.answers[section], [id]: value}}}));
  }

  function toggleActivity(id) {
    setDraft(previous => {
      const {activityIds} = previous.answers;
      if (!activityIds.includes(id) && activityIds.length >= interestActivityLimit) return previous;
      return {...previous, answers: {...previous.answers, activityIds: activityIds.includes(id) ? activityIds.filter(item => item !== id) : [...activityIds, id]}};
    });
  }

  function goTo(next) {
    if (next !== resultPage - 1) setSceneReviewed(false);
    setRoundBusy(false);
    setDraft(previous => ({...previous, page: next}));
  }

  function advance() {
    if (page < resultPage - 1) {
      goTo(page + 1);
      return;
    }
    const next = scoreInterestAssessment(answers);
    if (!next) return;
    setAnalyzing(true);
    goTo(resultPage);
    void persist(next);
  }

  const step = page <= 1 ? page : Math.min(page - 1, steps.length);
  const name = pages[page];
  const [done, total] = counts(answers)[page] || [0, 0];
  return <main id="main" className="interest-quiz" data-button-motion="off" aria-labelledby="interest-quiz-title">
    <header className="iq-header"><div className="iq-header-inner">
      <div className="iq-brand"><BrandLogo/><span>{t('title')}</span></div>
      <div className="iq-header-actions"><LanguageSwitch/>{link(returnTo, <><InterestIcon name="close"/><span>{t('return')}</span></>, 'iq-exit')}</div>
    </div></header>
    <div className="iq-layout">
      <aside><QuizProgress step={step} t={t}/></aside>
      <div className="iq-content">
        <div className="iq-heading">
          <h1 id="interest-quiz-title" ref={heading} tabIndex={-1}>{analyzing ? t('analyzing') : result ? t('resultTitle') : t(name + 'Title')}</h1>
          {!result && <p>{t(name + 'Help')}</p>}
        </div>
        {analyzing ? <div className="iq-loading" role="status" aria-label={t('analyzing')}><InterestIcon name="spark"/></div> : result ?
          <InterestResult result={result} t={t} language={language} celebrate={celebrate}/> :
          <div className="iq-stage" key={page}>
            {name === 'activities' && <ActivityGrid items={interestActivities} selected={answers.activityIds} limit={interestActivityLimit} choose={toggleActivity} language={language} t={t}/>}
            {name === 'styles' && <StyleSliders items={interestWorkStyles} values={answers.workStyles} choose={(id, value) => setAnswer('workStyles', id, value)} language={language} t={t}/>}
            {name === 'quick' && <PairRound items={interestQuickPairs} values={answers.quickPairs} choose={(id, value) => setAnswer('quickPairs', id, value)} language={language} t={t} onAnimating={setRoundBusy}/>}
            {name === 'paths' && <PairRound illustrated items={interestPathPairs} values={answers.pathPairs} choose={(id, value) => setAnswer('pathPairs', id, value)} language={language} t={t} onAnimating={setRoundBusy}/>}
            {name === 'skills' && <SkillRound items={interestSkills} values={answers.skills} choose={(id, value) => setAnswer('skills', id, value)} language={language} t={t} onAnimating={setRoundBusy}/>}
            {name === 'scenes' && <SceneRound items={interestScenes} values={answers.scenes} choose={(id, value) => setAnswer('scenes', id, value)} language={language} t={t} onReview={setSceneReviewed}/>}
          </div>}
      </div>
    </div>
    {!analyzing && <div className="iq-footer"><div className="iq-footer-inner">
      {result ? <>
        <button type="button" className="iq-secondary" onClick={() => goTo(resultPage - 1)} disabled={save === 'saving'}>{t('review')}</button>
        <div className="iq-footer-status">
          {save === 'error' && <span role="alert">{t('saveFailed')}</span>}
          {save === 'saving' && <span role="status">{t('savePending')}</span>}
        </div>
        {save === 'saved' || alreadySaved ? link(returnTo, <>{t('return')}<InterestIcon name="arrow"/></>, 'iq-primary') :
          <button type="button" className="iq-primary" disabled={save === 'saving'} onClick={() => persist(result)}>{t(save === 'error' ? 'saveRetry' : 'saveResult')}</button>}
      </> : <>
        {page > 0 ? <button type="button" className="iq-secondary" onClick={() => goTo(page - 1)}><InterestIcon name="arrowBack"/>{t('back')}</button> :
          link(returnTo, <><InterestIcon name="arrowBack"/>{t('back')}</>, 'iq-secondary')}
        <div className="iq-footer-status" role="status"><b>{t('step')} {step + 1} / {steps.length}</b><span>{name === 'activities' ? t('selected') : t('answered')} {done} / {total}</span></div>
        <button type="button" className="iq-primary" disabled={done < total || roundBusy || name === 'scenes' && !sceneReviewed} onClick={advance}>{page === resultPage - 1 ? t('view') : t('next')}<InterestIcon name="arrow"/></button>
      </>}
    </div></div>}
  </main>;
}
