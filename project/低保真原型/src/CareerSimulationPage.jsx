import React, {useLayoutEffect, useRef, useState} from 'react';
import ProductIcon from './ProductIcon';
import {careers} from './model.js';
import {capabilitySkills} from './capability-puzzle-model.js';
import {careerSimulationQuestions, scoreCareerSimulation} from './career-simulation-model.js';
import {displayPublicText, useLanguage} from './i18n/render.js';
import copy from './i18n/career-simulation-copy.json';
import './career-simulation.css';

function formatProgress(template, current, total) {
  return template.replace('{current}', current).replace('{total}', total);
}

function AssessmentSetup({career, questionCount, t, setCareerId, start}) {
  const skills = capabilitySkills(career.id);
  return <div className="career-sim-setup">
    <section className="career-sim-card career-sim-selection" aria-labelledby="career-sim-select-label">
      <p>{t.intro}</p>
      <label id="career-sim-select-label" htmlFor="career-sim-role">{t.career}</label>
      <div className="career-sim-select">
        <select id="career-sim-role" value={career.id} onChange={event => setCareerId(event.target.value)}>
          {careers.map(item => <option key={item.id} value={item.id}>{displayPublicText(item.name)}</option>)}
        </select>
        <ProductIcon name="chevronDown" size={17}/>
      </div>
      <button className="primary" type="button" onClick={start} disabled={!questionCount}>
        {t.start}<ProductIcon name="arrow" size={18}/>
      </button>
      <p className="career-sim-note">{questionCount ? t.setupNote : t.unavailable}</p>
    </section>
    <section className="career-sim-card career-sim-coverage" aria-labelledby="career-sim-coverage-title">
      <div className="career-sim-coverage-heading">
        <span className="career-sim-icon"><ProductIcon name={career.id} size={22} accent={false}/></span>
        <div><h2 id="career-sim-coverage-title">{t.coverage}</h2><p>{t.questionCount.replace('{total}', questionCount)}</p></div>
      </div>
      <ul className="career-sim-skills">
        {skills.map(skill => <li key={skill.id}>{displayPublicText(skill.name)}</li>)}
      </ul>
    </section>
  </div>;
}

function AssessmentQuestion({career, questions, answers, step, t, heading, saving, error, choose, previous, advance}) {
  const question = questions[step];
  const answered = Object.keys(answers).length;
  const chosen = answers[question.skillId];
  const last = step === questions.length - 1;

  return <form className="career-sim-card career-sim-quiz" onSubmit={advance}>
    <div className="career-sim-progress">
      <div><strong>{displayPublicText(career.name)}</strong><span>{formatProgress(t.count, answered, questions.length)}</span></div>
      <progress aria-label={t.progress} max={questions.length} value={answered}/>
    </div>
    <div className="career-sim-question-meta">
      <span>{formatProgress(t.position, step + 1, questions.length)}</span>
      <span>{displayPublicText(question.skillId)}</span>
    </div>
    <h2 id="career-sim-question" className="career-sim-question" tabIndex={-1} ref={heading}>{question.prompt}</h2>
    <fieldset className="career-sim-options" aria-labelledby="career-sim-question" disabled={saving}>
      {question.options.map((option, index) => <label className="career-sim-option" key={index}>
        <input type="radio" name="career-simulation-answer" value={index} checked={chosen === index} onChange={() => choose(index)}/>
        <span className="career-sim-option-letter" aria-hidden="true">{'ABCD'[index]}</span>
        <span>{option}</span>
      </label>)}
    </fieldset>
    {error && <p className="career-sim-error" role="alert">{t.saveError}</p>}
    <div className="career-sim-actions">
      <button type="button" className="career-sim-secondary" disabled={step === 0 || saving} onClick={previous}>
        <ProductIcon name="arrowBack" size={18}/>{t.previous}
      </button>
      <button type="submit" className="primary" disabled={chosen === undefined || saving}>
        {saving ? t.saving : last ? t.submit : t.next}<ProductIcon name={last ? 'check' : 'arrow'} size={18}/>
      </button>
    </div>
  </form>;
}

function AssessmentResult({career, questions, result, t, heading, onBack, reset}) {
  return <div className="career-sim-results">
    <section className="career-sim-card career-sim-summary" aria-labelledby="career-sim-result-title">
      <div className="career-sim-score">
        <div><div className="career-sim-score-value">
          <span className="career-sim-score-number">{result.correctCount}</span> / {result.total}
        </div><span>{t.correct}</span></div>
        <div><p className="career-sim-result-role">{displayPublicText(career.name)}</p><h2 id="career-sim-result-title" tabIndex={-1} ref={heading}>{t.result}</h2><p>{t.updated}</p></div>
      </div>
      <div className="career-sim-actions">
        <button type="button" className="primary" onClick={onBack}>{t.viewPuzzle}<ProductIcon name="arrow" size={18}/></button>
        <button type="button" className="career-sim-secondary" onClick={reset}>{t.restart}</button>
      </div>
    </section>
    <section className="career-sim-card career-sim-review" aria-labelledby="career-sim-review-title">
      <h2 id="career-sim-review-title">{t.details}</h2>
      {result.skills.map(({skillId, answerIndex, correctIndex, correct}, index) => {
        const question = questions[index];
        return <details className="career-sim-result-row" key={skillId} data-skill-id={skillId} data-correct={correct}>
          <summary>
            <strong>{displayPublicText(skillId)}</strong>
            <span className="career-sim-result-status"><i aria-hidden="true"/>{correct ? t.mastered : t.practice}</span>
            <ProductIcon name="chevronDown" size={16}/>
          </summary>
          <div className="career-sim-explanation">
            <p><strong>{question.prompt}</strong></p>
            <dl><dt>{t.answer}</dt><dd>{question.options[answerIndex]}</dd>
              <dt>{t.expected}</dt><dd>{question.options[correctIndex]}</dd></dl>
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
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const heading = useRef(null);
  const committing = useRef(false);
  const career = careers.find(item => item.id === selectedId) ?? careers[0];
  const questions = careerSimulationQuestions(career.id, locale);
  const phase = result ? 'result' : step === null ? 'setup' : 'quiz';

  useLayoutEffect(() => {
    heading.current?.focus({preventScroll: true});
    if (phase !== 'setup') heading.current?.scrollIntoView({block: 'nearest'});
  }, [phase, step]);

  function choose(index) {
    setError(false);
    setAnswers(previous => ({...previous, [questions[step].skillId]: index}));
  }

  async function advance(event) {
    event.preventDefault();
    if (committing.current || answers[questions[step].skillId] === undefined) return;
    if (step < questions.length - 1) {
      setStep(step + 1);
      return;
    }

    const nextResult = scoreCareerSimulation(questions, answers);
    if (!nextResult) {
      setError(true);
      return;
    }
    committing.current = true;
    setError(false);
    setSaving(true);
    try {
      await onComplete(career.id, nextResult.skills.map(({skillId, correct}) => ({skillId, correct})));
      setResult(nextResult);
    } catch {
      setError(true);
    } finally {
      committing.current = false;
      setSaving(false);
    }
  }

  function reset() {
    setStep(null);
    setAnswers({});
    setResult(null);
    setError(false);
  }

  return <article className="career-simulation" data-phase={phase} aria-labelledby="career-sim-title">
    <header className="career-sim-header">
      <button className="career-sim-back" type="button" onClick={onBack} disabled={saving}>
        <ProductIcon name="arrowBack" size={18}/>{t.back}
      </button>
      <h1 id="career-sim-title" tabIndex={-1} ref={phase === 'setup' ? heading : null}>{t.title}</h1>
    </header>
    {phase === 'setup' && <AssessmentSetup career={career} questionCount={questions.length} t={t} setCareerId={setSelectedId} start={() => setStep(0)}/>}
    {phase === 'quiz' && <AssessmentQuestion career={career} questions={questions} answers={answers} step={step} t={t}
      heading={heading} saving={saving} error={error} choose={choose} previous={() => setStep(step - 1)} advance={advance}/>}
    {phase === 'result' && <AssessmentResult career={career} questions={questions} result={result} t={t} heading={heading}
      onBack={onBack} reset={reset}/>}
  </article>;
}
