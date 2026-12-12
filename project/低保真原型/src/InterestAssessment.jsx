import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import BrandLogo from './BrandLogo';
import {useLanguage} from './i18n/render';
import quizCopy from './i18n/interest-quiz-copy.json';
import {
  getInterestAssessmentResult,
  interestActivities,
  interestActivityLimit,
  interestDimensions,
  interestQuickPairs,
  interestScenes,
  interestSkills,
  interestTaskPairs,
  interestWorkStyles,
  normalizeInterestAnswers,
  scoreInterestAssessment,
} from './interest-quiz-model';
import {ActivityGrid, InterestIcon, PairRound, SceneRound, SkillRound, StyleSliders} from './InterestQuizStages';
import InterestResultBackdrop, {InterestResultMascot} from './InterestResultBackdrop';
import InterestTypeIcon from './InterestTypeIcon';
import './interest-assessment.css';

const steps = [
  {label: 'activities', icon: 'grid'},
  {label: 'styles', icon: 'sliders'},
  {label: 'paths', icon: 'compare'},
  {label: 'skills', icon: 'target'},
  {label: 'scenes', icon: 'compass'},
];
const pages = [...steps.map(({label}) => label), 'result'];
const resultPage = steps.length;
// Drafts stored before the merge used numeric pages for two separate choice rounds.
const legacyDraftPages = ['activities', 'styles', 'paths', 'paths', 'skills', 'scenes', 'result'];

function counts(answers) {
  return [
    [answers.activityIds.length, interestActivityLimit],
    [Object.keys(answers.workStyles).length, interestWorkStyles.length],
    [Object.keys(answers.quickPairs).length + Object.keys(answers.pathPairs).length, interestTaskPairs.length],
    [Object.keys(answers.skills).length, interestSkills.length],
    [Object.keys(answers.scenes).length, interestScenes.length],
  ];
}

function unlockedPage(progress) {
  const incomplete = progress.findIndex(([done, total]) => done !== total);
  return incomplete < 0 ? resultPage : incomplete;
}

function readDraft(key, attempt) {
  const blank = {page: 0, answers: normalizeInterestAnswers()};
  try {
    const draft = JSON.parse(sessionStorage.getItem(key));
    if (draft?.attempt !== attempt) return blank;
    const answers = normalizeInterestAnswers(draft.answers);
    const maxPage = unlockedPage(counts(answers));
    const legacyIndex = Number.isInteger(draft.page) ? Math.max(0, Math.min(draft.page, legacyDraftPages.length - 1)) : 0;
    const stage = draft.stage ?? legacyDraftPages[legacyIndex];
    const page = Math.max(0, Math.min(pages.indexOf(stage), maxPage));
    return {page, answers};
  } catch {
    return blank;
  }
}

function QuizStepGlyph({name}) {
  return <svg className="iq-step-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <g fill="currentColor" opacity="0.2">
      <ellipse cx="15.5" cy="14.5" rx="6.2" ry="6.5"/>
      <circle cx="17" cy="12" r="5.5" opacity="0.72"/>
    </g>
    <use href={`/icons/roundline/${name}.svg#outline`} fill="none" stroke="currentColor"
      strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

function QuizProgress({step, maxPage, showStep, blocked, choose, t}) {
  return <nav aria-label={t('progress')}>
    <ol className="iq-progress">
      {steps.map((item, index) => {
        const complete = index < maxPage;
        return <li key={item.label} data-current={step === index} data-complete={complete}
          data-locked={index > maxPage} data-reached={index <= maxPage}>
          <button type="button" className="iq-step" disabled={blocked} onClick={() => choose(index)} aria-current={step === index ? 'step' : undefined}>
            <span className="iq-step-icon">
              {complete && step !== index ? <InterestIcon name="check"/> : <QuizStepGlyph name={item.icon}/>}
            </span>
            <span className="iq-step-label">{t(item.label)}</span>
          </button>
        </li>;
      })}
    </ol>
    {showStep && <p className="iq-unlock-hint" role="status">{t('unlockStage').replace('{stage}', t(showStep.label))}</p>}
  </nav>;
}

function AnswerProgress({done, total, label}) {
  const description = `${label} ${done} / ${total}`;
  return <>
    <div className="iq-answer-progress" role="progressbar" aria-label={label} aria-valuemin={0}
      aria-valuenow={done} aria-valuemax={total} aria-valuetext={description}>
      <span className="iq-answer-ring" aria-hidden="true">
        <svg viewBox="0 0 48 48" fill="none" focusable="false">
          <circle className="iq-answer-track" cx="24" cy="24" r="20"/>
          <circle className="iq-answer-fill" cx="24" cy="24" r="20" pathLength="1"
            strokeDasharray="1" strokeDashoffset={1 - done / total} opacity={done > 0 ? 1 : 0}/>
        </svg>
        <span>{done}/{total}</span>
      </span>
      <span className="iq-answer-unit" aria-hidden="true">{label}</span>
    </div>
    <span className="sr-only" role="status">{description}</span>
  </>;
}

const confetti = Array.from({length: 24}, (_, index) => ({
  x: (index * 67 % 100) + '%',
  drift: (index * 41 % 180 - 90) + 'px',
  lag: (index * 29 % 370) + 'ms',
  angle: (index * 87 % 520 - 260) + 'deg',
  color: ['#eab33c', '#6095d0', '#16365e', '#c7805e', '#559c86'][index % 5],
}));

function InterestResult({result, t, language, celebrate}) {
  const type = result.code[0];
  const primary = interestDimensions[type];
  const ratedSkills = [...result.skills].filter(({rating}) => rating >= 3).sort((a, b) => b.rating - a.rating).slice(0, 3);
  return <section className="iq-result">
    {celebrate && <div className="iq-confetti" aria-hidden="true">{confetti.map((bit, index) => <i key={index} style={{'--x': bit.x, '--drift': bit.drift, '--lag': bit.lag, '--angle': bit.angle, '--color': bit.color}}/>)}</div>}
    <div className="iq-result-hero interest-result-theme" data-interest-type={type}>
      <InterestResultBackdrop type={type}/>
      <div className="iq-result-code"><span className="sr-only">{result.code}</span>{[...result.code].map(letter => <b key={letter} aria-hidden="true">{letter}</b>)}</div>
      <div className="iq-result-intro"><h2>{primary.label[language]}</h2><p>{primary.description[language]}</p></div>
      <InterestResultMascot type={type} className="iq-result-mascot"/>
    </div>
    <div className="iq-result-body">
      <section className="iq-result-scores">
        <header className="iq-result-section-head">
          <span className="iq-result-section-icon"><InterestTypeIcon type="E"/></span>
          <div><h2>{t('scoreTitle')}</h2><p>{t('scoreNote')}</p></div>
        </header>
        <ul className="iq-scores">
          {Object.entries(interestDimensions).map(([key, item]) => <li key={key}>
            <span>{key} · {item.label[language]}</span><strong>{result.scores[key]} / 100</strong>
            <span className="iq-score-track" aria-hidden="true"><i style={{width: result.scores[key] + '%', '--iq-result-score-color': item.color}}/></span>
          </li>)}
        </ul>
      </section>
      <div className="iq-result-aside">
        <section className="iq-result-detail iq-result-directions">
          <header className="iq-result-section-head">
            <span className="iq-result-section-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="12" cy="12" r="9"/><path d="m16 8-2.3 5.7L8 16l2.3-5.7Z" fill="currentColor" strokeLinejoin="round"/>
              </svg>
            </span>
            <h2>{t('directionsTitle')}</h2>
          </header>
          <ul className="iq-directions">{primary.directions.map(item => <li key={item.en}><InterestIcon name="arrow"/>{item[language]}</li>)}</ul>
        </section>
        {ratedSkills.length > 0 && <section className="iq-result-detail iq-result-skills">
          <header className="iq-result-section-head">
            <span className="iq-result-section-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.8l6.5-.9z" fill="#efa725" stroke="#efa725" strokeWidth="1.5" strokeLinejoin="round"/>
              </svg>
            </span>
            <h2>{t('skillResult')}</h2>
          </header>
          <ul className="iq-directions">{ratedSkills.map(item => <li key={item.id}><span className="iq-result-check"><InterestIcon name="check"/></span>{interestSkills.find(skill => skill.id === item.id).label[language]}</li>)}</ul>
        </section>}
      </div>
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
  const [showStep, setShowStep] = useState(null);
  const heading = useRef(null);
  const initialPage = useRef(true);
  const finishing = useRef(false);

  useEffect(() => {
    history.replaceState({...history.state, interestQuizAttempt: attempt}, '');
  }, [attempt]);

  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({attempt, stage: pages[page], answers}));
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

  function chooseTask(id, value) {
    const section = interestQuickPairs.some(pair => pair.id === id) ? 'quickPairs' : 'pathPairs';
    setAnswer(section, id, value);
  }

  function toggleActivity(id) {
    setDraft(previous => {
      const {activityIds} = previous.answers;
      if (!activityIds.includes(id) && activityIds.length >= interestActivityLimit) return previous;
      return {...previous, answers: {...previous.answers, activityIds: activityIds.includes(id) ? activityIds.filter(item => item !== id) : [...activityIds, id]}};
    });
  }

  function goTo(next) {
    setShowStep(null);
    setCelebrate(false);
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

  const name = pages[page];
  const progress = counts(answers);
  const maxPage = unlockedPage(progress);
  const [done, total] = progress[page] || [0, 0];
  const navigationBusy = analyzing || save === 'saving';
  function chooseStep(next) {
    if (next > maxPage) {
      setShowStep(next);
    } else if (next !== page) {
      goTo(next);
    } else {
      setShowStep(null);
    }
  }

  const pageHeading = <div className="iq-heading">
    {name === 'styles' && <>
      <div className="iq-style-context">
        <img src="/mascot/cheese-mark.svg" width="27" height="27" alt=""/>
        <BrandLogo/>
        <span>{t('title')} / {t('styles')}</span>
      </div>
      <div className="iq-style-heading-art" aria-hidden="true">
        <img className="iq-style-heading-objects" src="/illustrations/interest-work-style-chart-books.webp" width="540" height="585" alt="" decoding="async"/>
        <img className="iq-style-heading-cup" src="/illustrations/interest-work-style-hot-water.webp" width="240" height="266" alt="" decoding="async"/>
        <img className="iq-style-heading-mascot" src="/illustrations/interest-work-style-mascot-smile.webp" width="720" height="683" alt="" decoding="async"/>
      </div>
    </>}
    <h1 id="interest-quiz-title" ref={heading} tabIndex={-1}>{analyzing ? t('analyzing') : result ? t('resultTitle') : t(name + 'Title')}</h1>
    {!result && !(name === 'scenes' && sceneReviewed) && <p>{t(name + 'Help')}</p>}
  </div>;

  return <main id="main" className="interest-quiz" data-quiz-page={name} data-button-motion="off" aria-labelledby="interest-quiz-title">
    <header className="iq-header"><div className="iq-header-inner">
      <div className="iq-brand"><BrandLogo/><span>{t('title')}</span></div>
      <div className="iq-header-actions">{link(returnTo, <><InterestIcon name="close"/><span>{t('return')}</span></>, 'iq-exit')}</div>
    </div></header>
    <div className="iq-layout">
      <aside className="iq-sidebar">
        <div className="iq-progress-heading">
          <h2>{t('progress')}</h2>
          {total > 0 && <AnswerProgress done={done} total={total} label={t(name === 'activities' ? 'selected' : 'answered')}/>}
        </div>
        <QuizProgress step={page} maxPage={maxPage} showStep={showStep > maxPage ? steps[maxPage] : null}
          blocked={navigationBusy} choose={chooseStep} t={t}/>
        {!analyzing && <div className="iq-sidebar-actions">
          {result ? <>
            {save === 'error' && <p role="alert">{t('saveFailed')}</p>}
            {save === 'saving' && <p role="status">{t('savePending')}</p>}
            {save === 'saved' || alreadySaved ? link(returnTo, <>{t('return')}<InterestIcon name="arrow"/></>, 'iq-primary') :
              <button type="button" className="iq-primary" disabled={save === 'saving'} onClick={() => persist(result)}>{t(save === 'error' ? 'saveRetry' : 'saveResult')}</button>}
            <button type="button" className="iq-secondary" onClick={() => goTo(resultPage - 1)} disabled={save === 'saving'}>{t('review')}</button>
          </> : <>
            <button type="button" className="iq-primary" disabled={done < total || roundBusy || name === 'scenes' && !sceneReviewed} onClick={advance}>{page === resultPage - 1 ? t('view') : t('next')}<InterestIcon name="arrow"/></button>
            {page > 0 && <button type="button" className="iq-secondary" onClick={() => goTo(page - 1)}><InterestIcon name="arrowBack"/>{t('back')}</button>}
          </>}
        </div>}
      </aside>
      <div className="iq-content">
        {name !== 'paths' && pageHeading}
        {analyzing ? <div className="iq-loading" role="status" aria-label={t('analyzing')}><InterestIcon name="spark"/></div> : result ?
          <InterestResult result={result} t={t} language={language} celebrate={celebrate}/> :
          <div className="iq-stage" key={page}>
            {name === 'activities' && <ActivityGrid items={interestActivities} selected={answers.activityIds} limit={interestActivityLimit} choose={toggleActivity} language={language} t={t}/>}
            {name === 'styles' && <StyleSliders items={interestWorkStyles} values={answers.workStyles} choose={(id, value) => setAnswer('workStyles', id, value)} language={language} t={t}/>}
            {name === 'paths' && <PairRound heading={pageHeading} items={interestTaskPairs} values={{...answers.quickPairs, ...answers.pathPairs}} choose={chooseTask} language={language} t={t} onAnimating={setRoundBusy}/>}
            {name === 'skills' && <SkillRound items={interestSkills} values={answers.skills} choose={(id, value) => setAnswer('skills', id, value)} language={language} t={t} onAnimating={setRoundBusy}/>}
            {name === 'scenes' && <SceneRound items={interestScenes} values={answers.scenes} choose={(id, value) => setAnswer('scenes', id, value)} language={language} t={t} onReview={setSceneReviewed}/>}
          </div>}
      </div>
    </div>
  </main>;
}
