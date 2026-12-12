import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import ProductIcon from './ProductIcon';
import {careers} from './model.js';
import {
  careerAnswerLimits, careerQuestionPoints, careerSimulationQuestions, careerSimulationScore,
  gradeCareerAnswer, hasCareerAnswer, sameCareerAnswer, scoreCareerSimulation,
} from './career-simulation-model.js';
import {displayPublicText, useLanguage} from './i18n/render.js';
import copy from './i18n/career-simulation-copy.json';
import './career-simulation.css';

function formatProgress(template, current, total) {
  return template.replace('{current}', current).replace('{total}', total);
}

const questionFormat = type => type === 'sql' ? 'code' : type;

function AssessmentSetup({career, questions, t, setCareerId, start}) {
  const questionCount = questions.length;
  const formats = new Set(questions.map(({type}) => questionFormat(type)));
  return <>
    <div className="career-sim-setup">
      <section className="career-sim-card career-sim-selection" aria-labelledby="career-sim-start-title">
        <h2 id="career-sim-start-title">
          <span className="career-sim-icon"><ProductIcon name="target" size={22} accent={false}/></span>
          {t.setupHeading}
        </h2>
        <p>{t.intro}</p>
        <div className="career-sim-selection-controls">
          <label htmlFor="career-sim-role">{t.career}</label>
          <div className="career-sim-select">
            <select id="career-sim-role" value={career.id} onChange={event => setCareerId(event.target.value)}>
              {careers.map(item => <option key={item.id} value={item.id}>{displayPublicText(item.name)}</option>)}
            </select>
            <ProductIcon name="chevronDown" size={17}/>
          </div>
          <button className="primary career-sim-start-button" type="button" onClick={start} disabled={!questionCount}>
            {t.start}<ProductIcon name="arrow" size={23}/>
          </button>
        </div>
        <p className="career-sim-note"><ProductIcon name="info" size={18}/>
          <span>{questionCount ? t.setupNote : t.unavailable}</span>
        </p>
      </section>
      <section className="career-sim-card career-sim-coverage" aria-labelledby="career-sim-coverage-title">
        <div className="career-sim-coverage-heading">
          <span className="career-sim-icon"><ProductIcon name="shield" size={25} accent={false}/></span>
          <div><h2 id="career-sim-coverage-title">{t.coverage}</h2>
            <p>{t.questionCount.replace('{total}', questionCount).replace('{maximum}', questionCount * careerQuestionPoints)}</p>
          </div>
        </div>
        {questionCount > 0 && <>
          <p className="career-sim-formats"><ProductIcon name="book" size={23} accent={false}/>
            {Object.entries(t.types).filter(([id]) => formats.has(id)).map(([, label]) => label).join(' · ')}
          </p>
          <ul className="career-sim-skills">
            {questions.map(({skillId}) => <li key={skillId}>{displayPublicText(skillId)}</li>)}
          </ul>
          <p className="career-sim-scoring">{t.scoring.replace('{points}', careerQuestionPoints)}</p>
        </>}
      </section>
    </div>
    {questionCount > 0 && <div className="career-sim-sync">
      <span className="career-sim-icon"><ProductIcon name="puzzle" size={23} accent={false}/></span>
      <strong>{t.syncNotice}</strong>
    </div>}
  </>;
}

function AssessmentScore({score, maximum, feedback, t}) {
  const [displayed, setDisplayed] = useState(score);
  useLayoutEffect(() => {
    if (!feedback?.delta || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplayed(score);
      return;
    }

    let startedAt;
    let frame;
    setDisplayed(feedback.previous);
    const animate = time => {
      startedAt ??= time;
      const fraction = Math.min((time - startedAt) / 360, 1);
      const eased = 1 - (1 - fraction) ** 3;
      setDisplayed(Math.round(feedback.previous + feedback.delta * eased));
      if (fraction < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [score, feedback]);

  const tone = feedback ? feedback.correct ? 'correct' : 'incorrect' : undefined;
  return <div className="career-sim-live-score" data-feedback={tone} data-score={score}>
    <span className="career-sim-live-label">{t.score}</span>
    <div className="career-sim-live-value" aria-hidden="true">
      <strong className="career-sim-points" key={feedback?.id ?? 'initial'}>{displayed}</strong>
      <span> / {maximum}</span>
    </div>
    <span className="sr-only" role="status">
      {formatProgress(t.scoreStatus, score, maximum)}{feedback && ' ' + (feedback.correct ? t.correctFeedback : t.incorrectFeedback)}
    </span>
  </div>;
}

function AssessmentAnswer({question, answer, choose, disabled, t}) {
  if (question.type === 'single' || question.type === 'multiple') {
    const multiple = question.type === 'multiple';
    const selection = Array.isArray(answer) ? answer : [];
    function toggle(index) {
      if (!multiple) choose(index);
      else if (selection.includes(index)) choose(selection.filter(value => value !== index));
      else choose([...selection, index].sort((left, right) => left - right));
    }

    return <fieldset className="career-sim-options" aria-labelledby="career-sim-question" aria-describedby={multiple ? 'career-sim-options-hint' : undefined} disabled={disabled}>
      {multiple && <p id="career-sim-options-hint" className="career-sim-options-hint">{t.multipleHint}</p>}
      {question.options.map((option, index) => <label className="career-sim-option" key={index}>
        <input type={multiple ? 'checkbox' : 'radio'} name="career-simulation-answer" value={index}
          checked={multiple ? selection.includes(index) : answer === index} onChange={() => toggle(index)}/>
        <span className="career-sim-option-letter" aria-hidden="true">{'ABCD'[index]}</span>
        <span>{option}</span>
      </label>)}
    </fieldset>;
  }

  if (question.type === 'number') {
    return <div className="career-sim-entry">
      <label htmlFor="career-sim-answer">{t.numericAnswer}</label>
      <div className="career-sim-number">
        <input id="career-sim-answer" type="text" inputMode="decimal" value={answer ?? ''} disabled={disabled}
          maxLength={careerAnswerLimits.number} onChange={event => choose(event.target.value)}/>
        {question.unit && <span aria-hidden="true">{question.unit}</span>}
      </div>
    </div>;
  }

  return <div className="career-sim-entry">
    <div className="career-sim-code-example">
      <span>{question.syntax}</span>
      <pre id="career-sim-code-context" translate="no"><code>{question.snippet}</code></pre>
    </div>
    <label htmlFor="career-sim-answer">{question.type === 'sql' ? t.sqlAnswer : t.codeAnswer}</label>
    <textarea id="career-sim-answer" className="career-sim-code-input" rows={question.type === 'sql' ? 5 : 2}
      aria-describedby="career-sim-code-context" value={answer ?? ''} disabled={disabled} translate="no"
      spellCheck={false} autoCapitalize="off" autoComplete="off" maxLength={careerAnswerLimits[question.type]}
      onChange={event => choose(event.target.value)}/>
  </div>;
}

function AssessmentQuestion({career, question, answer, step, total, score, answered, currentCheck, feedback,
  t, heading, busy, error, choose, previous, submit}) {
  const last = step === total - 1;
  const advanceLabel = last ? t.submit : t.next;
  const actionLabel = busy ? t[busy] : currentCheck ? advanceLabel : t.check;
  const delta = feedback?.delta;
  return <form className="career-sim-card career-sim-quiz" onSubmit={submit}>
    <div className="career-sim-quiz-bar">
      <div className="career-sim-progress">
        <span className="career-sim-progress-icon"><ProductIcon name={career.id} size={32} accent={false}/></span>
        <div className="career-sim-progress-copy">
          <div><strong>{displayPublicText(career.name)}</strong><span>{formatProgress(t.count, answered, total)}</span></div>
          <progress aria-label={t.progress} max={total} value={answered}/>
        </div>
      </div>
      <AssessmentScore score={score} maximum={total * careerQuestionPoints} feedback={feedback} t={t}/>
    </div>
    <div className="career-sim-question-body">
      <div className="career-sim-question-meta">
        <span>{formatProgress(t.position, step + 1, total)}</span>
        <span><ProductIcon name="puzzle" size={17} accent={false}/>{displayPublicText(question.skillId)}</span>
        <span>{t.types[questionFormat(question.type)]}</span>
      </div>
      <h2 id="career-sim-question" className="career-sim-question" tabIndex={-1} ref={heading}>{question.prompt}</h2>
      <AssessmentAnswer key={question.skillId} question={question} answer={answer} choose={choose} disabled={Boolean(busy)} t={t}/>
      {currentCheck && <p className="career-sim-verdict" data-correct={currentCheck.correct}>
        <span aria-hidden="true">{currentCheck.correct ? '✓' : '×'}</span>
        {currentCheck.correct ? t.correctFeedback : t.incorrectFeedback}
        {Boolean(delta) && <span className="career-sim-delta" aria-hidden="true">{delta > 0 ? '+' : '−'}{Math.abs(delta)}</span>}
      </p>}
      {error && <p className="career-sim-error" role="alert">{t[error]}</p>}
    </div>
    <div className="career-sim-actions">
      <button type="button" className="career-sim-secondary" disabled={step === 0 || Boolean(busy)} onClick={previous}>
        <ProductIcon name="arrowBack" size={18}/>{t.previous}
      </button>
      <button type="submit" className="primary career-sim-quiz-primary" disabled={Boolean(busy) || !hasCareerAnswer(question, answer)}>
        {actionLabel}<ProductIcon name="arrow" size={19}/>
      </button>
    </div>
  </form>;
}

function AnswerContent({question, value}) {
  switch (question.type) {
    case 'single':
      return question.options[value];
    case 'multiple':
      return <ul>{value.map(index => <li key={index}>{question.options[index]}</li>)}</ul>;
    case 'code':
    case 'sql':
      return <pre translate="no"><code>{Array.isArray(value) ? value[0] : value}</code></pre>;
    case 'number':
      return typeof value === 'number' ? String(value) + question.unit : value;
  }
}

function AssessmentResult({career, questions, result, t, heading, onBack, reset}) {
  const practice = result.skills.filter(({correct}) => !correct).slice(0, 3);
  return <div className="career-sim-results">
    <section className="career-sim-card career-sim-summary" aria-labelledby="career-sim-result-title">
      <div className="career-sim-score">
        <div><div className="career-sim-score-value">
          <span className="career-sim-score-number">{result.score}</span> / {result.maxScore}
        </div><span>{t.totalScore}</span></div>
        <div><p className="career-sim-result-role">{displayPublicText(career.name)}</p>
          <h2 id="career-sim-result-title" tabIndex={-1} ref={heading}>{t.result}</h2>
          <p className="career-sim-result-count">{formatProgress(t.correct, result.correctCount, result.total)}</p>
          <p>{t.updated}</p>
        </div>
      </div>
      <div className="career-sim-actions">
        <button type="button" className="primary" onClick={onBack}>{t.viewPuzzle}<ProductIcon name="arrow" size={18}/></button>
        <button type="button" className="career-sim-secondary" onClick={reset}>{t.restart}</button>
      </div>
    </section>
    <section className="career-sim-card career-sim-breakdown" aria-labelledby="career-sim-breakdown-title">
      <h2 id="career-sim-breakdown-title">{t.breakdown}</h2>
      <ul className="career-sim-groups">
        {result.groups.map(({level, correct, total}) => <li key={level}>
          <div><strong>{displayPublicText(level)}</strong><span>{correct} / {total}</span></div>
          <progress aria-label={displayPublicText(level)} value={correct} max={total}/>
        </li>)}
      </ul>
      {practice.length > 0 && <div className="career-sim-priority">
        <h3>{t.priority}</h3>
        <ul className="career-sim-skills">{practice.map(({skillId}) => <li key={skillId}>{displayPublicText(skillId)}</li>)}</ul>
      </div>}
    </section>
    <section className="career-sim-card career-sim-review" aria-labelledby="career-sim-review-title">
      <h2 id="career-sim-review-title">{t.details}</h2>
      {result.skills.map(({skillId, answer, correct}, index) => {
        const question = questions[index];
        return <details className="career-sim-result-row" key={skillId} data-skill-id={skillId} data-correct={correct}>
          <summary>
            <strong>{displayPublicText(skillId)}</strong>
            <span className="career-sim-result-status"><i aria-hidden="true"/>{correct ? t.mastered : t.practice}</span>
            <ProductIcon name="chevronDown" size={16}/>
          </summary>
          <div className="career-sim-explanation">
            <p><strong>{question.prompt}</strong></p>
            <dl><dt>{t.answer}</dt><dd><AnswerContent question={question} value={answer}/></dd>
              <dt>{t.expected}</dt><dd><AnswerContent question={question} value={question.solution}/></dd></dl>
            <p>{question.explanation}</p>
          </div>
        </details>;
      })}
    </section>
  </div>;
}

export default function CareerSimulationPage({careerId, language, onComplete, onBack}) {
  const currentLanguage = useLanguage();
  const locale = (language ?? currentLanguage) === 'en' ? 'en' : 'zh';
  const t = copy[locale];
  const [selectedId, setSelectedId] = useState(careerId);
  const [step, setStep] = useState(null);
  const [answers, setAnswers] = useState({});
  const [checks, setChecks] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const heading = useRef(null);
  const working = useRef(false);
  const feedbackId = useRef(0);
  const career = careers.find(item => item.id === selectedId) ?? careers[0];
  const questions = useMemo(() => careerSimulationQuestions(career.id, locale), [career.id, locale]);
  const phase = result ? 'result' : step === null ? 'setup' : 'quiz';
  const question = questions[step];
  const answer = answers[question?.skillId];
  const recorded = checks[question?.skillId];
  const currentCheck = recorded && sameCareerAnswer(answer, recorded.answer) ? recorded : null;

  useLayoutEffect(() => {
    heading.current?.focus({preventScroll: true});
    if (phase !== 'setup') heading.current?.scrollIntoView({block: 'nearest'});
  }, [phase, step]);

  function choose(value) {
    setError('');
    setFeedback(null);
    setAnswers(previous => ({...previous, [question.skillId]: value}));
  }

  function goToQuestion(next) {
    setError('');
    setFeedback(null);
    setStep(next);
  }

  async function checkAnswer() {
    working.current = true;
    setBusy('checking');
    setError('');
    try {
      const correct = await gradeCareerAnswer(question, answer);
      if (correct === null) return;
      const next = {...checks, [question.skillId]: {answer, correct}};
      const previous = careerSimulationScore(checks);
      setChecks(next);
      setFeedback({id: ++feedbackId.current, previous, delta: careerSimulationScore(next) - previous, correct});
    } catch {
      setError('checkError');
    } finally {
      working.current = false;
      setBusy('');
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (working.current || !hasCareerAnswer(question, answer)) return;
    if (!currentCheck) {
      await checkAnswer();
      return;
    }
    if (step < questions.length - 1) {
      goToQuestion(step + 1);
      return;
    }

    const nextResult = scoreCareerSimulation(questions, checks);
    if (!nextResult) {
      setError('saveError');
      return;
    }
    working.current = true;
    setError('');
    setBusy('saving');
    try {
      await onComplete(career.id, nextResult.skills.map(({skillId, correct}) => ({skillId, correct})));
      setResult(nextResult);
    } catch {
      setError('saveError');
    } finally {
      working.current = false;
      setBusy('');
    }
  }

  function reset() {
    goToQuestion(null);
    setAnswers({});
    setChecks({});
    setResult(null);
  }

  return <article className="career-simulation" data-phase={phase} aria-labelledby="career-sim-title">
    <header className="career-sim-header">
      {phase === 'setup' && <img className="career-sim-hero-illustration" src="/illustrations/workbench/assessment-empty-desk.webp"
        width="960" height="284" alt=""/>}
      <button className="career-sim-back" type="button" onClick={onBack} disabled={Boolean(busy)}>
        <ProductIcon name="arrowBack" size={18}/>{t.back}
      </button>
      <h1 id="career-sim-title" tabIndex={-1} ref={phase === 'setup' ? heading : null}>
        {phase === 'quiz' ? <span className="career-sim-title-text">{t.title}</span> : t.title}
      </h1>
      {phase === 'quiz' && <>
        <p className="career-sim-quiz-intro">{t.quizIntro}</p>
        <img className="career-sim-quiz-art" src="/illustrations/workbench/assessment-empty-desk.webp"
          width="960" height="284" alt=""/>
      </>}
    </header>
    {phase === 'setup' && <AssessmentSetup career={career} questions={questions} t={t} setCareerId={setSelectedId} start={() => goToQuestion(0)}/>}
    {phase === 'quiz' && <AssessmentQuestion career={career} question={question} answer={answer} step={step} total={questions.length}
      score={careerSimulationScore(checks)} answered={Object.keys(checks).length} currentCheck={currentCheck} feedback={feedback}
      t={t} heading={heading} busy={busy} error={error} choose={choose} previous={() => goToQuestion(step - 1)} submit={submit}/>}
    {phase === 'result' && <AssessmentResult career={career} questions={questions} result={result} t={t} heading={heading}
      onBack={onBack} reset={reset}/>}
  </article>;
}
