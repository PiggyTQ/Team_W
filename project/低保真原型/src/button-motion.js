const controlSelector = [
  'button', 'input:is([type="button"],[type="submit"],[type="reset"],[type="image"])',
  'summary', '[role="button"]', '[role="tab"]', '[role="switch"]',
  'a[href]:is(.button,.primary,.secondary)', '.segmented-control > a[href]',
  '.sidebar-links a[href]',
].join(',');

const motion = {
  hover: {scale: '1.012', duration: 180, easing: 'cubic-bezier(.2,.7,.3,1)'},
  press: {scale: '.97', duration: 85, easing: 'cubic-bezier(.25,.65,.4,1)'},
  release: {scale: '1', duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)'},
};

function pointerPressScale(control, event) {
  const box = control.getBoundingClientRect();
  const edgeX = Math.min(event.clientX - box.left, box.right - event.clientX);
  const edgeY = Math.min(event.clientY - box.top, box.bottom - event.clientY);
  // Keep the hit area under the pointer when a press starts near the edge.
  return edgeX < box.width * .025 + 1 || edgeY < box.height * .025 + 1 ? '1.024' : motion.press.scale;
}

export function installButtonMotion(root) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const options = {capture: true, signal: listeners.signal};
  const effects = new Map();
  let hovered, pointerPress, keyPress;

  const enabled = control => control?.isConnected && !control.matches(':disabled,[aria-disabled="true"]');
  const controlAt = target => {
    const control = target instanceof Element && target.closest(controlSelector);
    return enabled(control) && root.contains(control) && !control.matches('summary,[aria-expanded],[data-disclosure-trigger]') &&
      !control.closest('[data-button-motion="off"]') ? control : null;
  };

  function update(control, released = false) {
    if (!control) return;
    const previous = effects.get(control);
    if (!enabled(control)) {
      previous?.animation.cancel();
      effects.delete(control);
      return;
    }
    const state = pointerPress?.control === control || keyPress?.control === control ? 'press' :
      hovered === control ? 'hover' : 'release';
    if (previous?.state === state || (!previous && state === 'release')) return;

    if (released && previous?.state === 'press' && previous.animation.playState === 'running') {
      previous.animation.onfinish = () => update(control);
      return;
    }

    // Animate the individual scale so components can retain their own transforms.
    const scale = getComputedStyle(control).scale;
    previous?.animation.cancel();
    const timing = motion[released ? 'release' : state];
    const targetScale = state === 'press' && pointerPress?.control === control ? pointerPress.scale : motion[state].scale;
    const animation = control.animate([{scale}, {scale: targetScale}], {
      id: 'button-motion', fill: 'forwards', duration: timing.duration, easing: timing.easing,
    });
    effects.set(control, {state, animation});
    if (state === 'release') animation.onfinish = () => {
      animation.cancel();
      effects.delete(control);
    };
  }

  function setHovered(control) {
    if (hovered === control) return;
    const previous = hovered;
    hovered = control;
    update(previous);
    update(control);
  }

  function releasePointer(event) {
    if (pointerPress?.id !== event.pointerId) return;
    const {control} = pointerPress;
    pointerPress = null;
    update(control, event.type === 'pointerup');
  }

  function releaseKey(event) {
    if (!keyPress || (event.type === 'keyup' && keyPress.key !== event.key)) return;
    const {control} = keyPress;
    keyPress = null;
    update(control, event.type === 'keyup');
  }

  function reset() {
    hovered = pointerPress = keyPress = null;
    for (const {animation} of effects.values()) animation.cancel();
    effects.clear();
  }

  root.addEventListener('pointerover', event => {
    if (!reduced.matches && event.pointerType === 'mouse') setHovered(controlAt(event.target));
  }, options);
  root.addEventListener('pointerout', event => {
    if (!reduced.matches && event.pointerType === 'mouse') setHovered(controlAt(event.relatedTarget));
  }, options);
  root.addEventListener('pointerdown', event => {
    if (reduced.matches || pointerPress || !event.isPrimary || event.button !== 0) return;
    const control = controlAt(event.target);
    if (!control) return;
    pointerPress = {control, id: event.pointerId, scale: pointerPressScale(control, event)};
    update(control);
  }, options);
  root.addEventListener('keydown', event => {
    if (reduced.matches || keyPress || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        (event.key !== 'Enter' && event.key !== ' ')) return;
    const control = controlAt(event.target);
    if (!control || event.target !== control || (event.key === ' ' && control.matches('a[href]:not([role])'))) return;
    keyPress = {control, key: event.key};
    update(control);
  }, options);
  root.addEventListener('focusout', releaseKey, options);
  window.addEventListener('pointerup', releasePointer, options);
  window.addEventListener('pointercancel', releasePointer, options);
  window.addEventListener('keyup', releaseKey, options);
  window.addEventListener('blur', reset, {signal: listeners.signal});
  reduced.addEventListener('change', reset, {signal: listeners.signal});

  return () => {
    listeners.abort();
    reset();
  };
}
