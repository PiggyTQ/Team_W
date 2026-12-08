import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';

const reducedMotion = '(prefers-reduced-motion: reduce)';
const modes = ['report', 'resume'];

export default function ReportModeSlide({mode, report, resume}) {
  const [view, setView] = useState({mode, previous: null});
  const stage = useRef(null);
  const panels = useRef({});
  const running = useRef(null);

  if (view.mode !== mode) setView({mode, previous: view.mode});

  useLayoutEffect(() => {
    const next = panels.current[view.mode], prior = panels.current[view.previous];
    const previousAnimations = running.current;
    running.current = null;

    // A quick reversal starts from the position on screen, before cancelling the old motion.
    const origin = stage.current.getBoundingClientRect().left;
    const nextX = previousAnimations && next ? next.getBoundingClientRect().left - origin : null;
    const priorX = previousAnimations && prior ? prior.getBoundingClientRect().left - origin : null;
    previousAnimations?.forEach(animation => animation.cancel());

    if (!prior) return;
    const finish = () => setView(current => current === view ? {mode: view.mode, previous: null} : current);
    if (!next?.animate || matchMedia(reducedMotion).matches) {
      finish();
      return;
    }

    const direction = view.mode === 'resume' ? 1 : -1;
    const timing = {duration: 320, easing: 'cubic-bezier(.22,.7,.25,1)', fill: 'both'};
    const translate = (from, to) => [{transform: `translateX(${from})`}, {transform: `translateX(${to})`}];
    const animations = [
      next.animate(translate(nextX === null ? `${direction * 100}%` : `${nextX}px`, '0px'), timing),
      prior.animate(translate(priorX === null ? '0px' : `${priorX}px`, `${-direction * 100}%`), timing),
    ];
    running.current = animations;
    for (const animation of animations) animation.id = 'report-mode-slide';
    // Hold the final positions until React removes the departing pane.
    Promise.all(animations.map(animation => animation.finished)).then(finish, () => {});
  }, [view]);

  useEffect(() => {
    const preference = matchMedia(reducedMotion);
    const settle = () => setView(current => current.previous === null ? current : {mode: current.mode, previous: null});
    const onPreference = () => { if (preference.matches) settle(); };
    preference.addEventListener('change', onPreference);
    window.addEventListener('resize', settle);
    window.addEventListener('beforeprint', settle);
    return () => {
      preference.removeEventListener('change', onPreference);
      window.removeEventListener('resize', settle);
      window.removeEventListener('beforeprint', settle);
      running.current?.forEach(animation => animation.cancel());
      running.current = null;
    };
  }, []);

  return <div ref={stage} className="report-mode-stage" data-page-reveal-group=""
    data-report-slide={view.previous ? view.mode === 'resume' ? 'left' : 'right' : undefined}>
    {modes.filter(id => id === view.mode || id === view.previous).map(id => <div key={id}
      ref={element => { panels.current[id] = element; }} className="report-mode-pane" data-page-reveal-group=""
      data-report-mode={id} inert={id !== view.mode} aria-hidden={id !== view.mode || undefined}>
      {id === 'report' ? report : resume}
    </div>)}
  </div>;
}
