import {useEffect, useLayoutEffect, useRef, useState} from 'react';

const reducedMotion = '(prefers-reduced-motion: reduce)';
const timing = {duration: 320, easing: 'cubic-bezier(.22,.7,.25,1)', fill: 'both'};
const settled = active => ({active, panes: [active], direction: 0});

export default function useHorizontalPaneSlide(active, order, animationId, animate = true) {
  const [view, setView] = useState(() => settled(active));
  const stage = useRef(null);
  const panels = useRef({});
  const running = useRef(new Map());

  if (view.active !== active) {
    const direction = Math.sign(order.indexOf(active) - order.indexOf(view.active));
    setView(animate ? {active, panes: [...new Set([...view.panes, active])], direction} : settled(active));
  }

  useLayoutEffect(() => {
    const previous = running.current;
    const animations = new Map();
    running.current = animations;
    const moving = view.panes.length > 1;
    const bounds = moving ? stage.current.getBoundingClientRect() : null;
    const offsets = new Map();
    for (const [id, animation] of previous) {
      const panel = panels.current[id];
      if (bounds && panel && view.panes.includes(id)) offsets.set(id, panel.getBoundingClientRect().left - bounds.left);
      animation.cancel();
    }
    if (!moving) return;

    const finish = () => setView(current => current === view ? settled(view.active) : current);
    if (!panels.current[view.active]?.animate || !bounds.width || matchMedia(reducedMotion).matches) {
      finish();
      return;
    }

    // On interruption, all visible panes travel together from their current positions.
    // A third destination starts just outside the viewport, covering the panes already in motion.
    const incomingX = offsets.get(view.active) ?? view.direction * bounds.width;
    if (Math.abs(incomingX) < .5) {
      finish();
      return;
    }
    for (const id of view.panes) {
      const start = id === view.active ? incomingX : (offsets.get(id) ?? 0);
      const animation = panels.current[id].animate([
        {transform: `translateX(${start}px)`},
        {transform: `translateX(${start - incomingX}px)`},
      ], timing);
      animation.id = animationId;
      animations.set(id, animation);
    }
    Promise.all([...animations.values()].map(animation => animation.finished)).then(finish, () => {});
  }, [view, animationId]);

  useEffect(() => {
    const preference = matchMedia(reducedMotion);
    const settle = () => setView(current => current.direction ? settled(current.active) : current);
    const onPreference = () => { if (preference.matches) settle(); };
    preference.addEventListener('change', onPreference);
    window.addEventListener('resize', settle);
    window.addEventListener('beforeprint', settle);
    return () => {
      preference.removeEventListener('change', onPreference);
      window.removeEventListener('resize', settle);
      window.removeEventListener('beforeprint', settle);
      for (const animation of running.current.values()) animation.cancel();
      running.current.clear();
    };
  }, []);

  return {stage, panels, panes: view.panes, direction: view.direction ? view.direction > 0 ? 'left' : 'right' : undefined};
}
