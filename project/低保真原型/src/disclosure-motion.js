export const disclosureMotion = {
  duration: 320,
  easing: 'cubic-bezier(.42,0,.35,1)',
  fill: 'both',
};
export const disclosureMotionQuery = '(prefers-reduced-motion: reduce)';

const boxProperties = ['height', 'paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth', 'marginTop', 'marginBottom'];
export const collapsedDisclosureBox = Object.fromEntries(boxProperties.map(property => [property, '0px']));

export function disclosureBox(element) {
  const style = getComputedStyle(element);
  return Object.fromEntries(boxProperties.map(property => [property, style[property]]));
}

const overlayDetails = '.public-mobile-menu,.workspace-utilities,.account-avatar-picker,.chat-demo-menu,.assistant-management-menu,.assistant-route-menu';
const interactive = 'a[href],button,input,select,textarea,label,[role="button"],[contenteditable]';

export function detailsDisclosureOpen(details) {
  const requested = details.getAttribute('data-disclosure-open');
  return requested === null ? details.open : requested === 'true';
}

export function hasNativeDisclosureMotion() {
  return CSS.supports('selector(details::details-content)') && CSS.supports('interpolate-size: allow-keywords') &&
    CSS.supports('transition-behavior: allow-discrete');
}

// Animate inline disclosures independently of native intrinsic-size transition support.
// Named groups and floating menus retain their browser-managed layout.
export function installDetailsMotion(root) {
  const reduced = matchMedia(disclosureMotionQuery);
  const effects = new Map();

  function finish(details, effect) {
    if (effects.get(details) !== effect) return;
    effects.delete(details);
    effect.stopWatching?.();
    details.open = effect.open;
    effect.animation.cancel();
    details.removeAttribute('data-disclosure-moving');
    details.removeAttribute('data-disclosure-open');
  }

  function animate(details, effect, start, end, duration) {
    effect.end = end;
    const animation = details.animate([{height: start}, {height: end}], {...disclosureMotion, duration});
    animation.id = 'details-disclosure';
    effect.animation = animation;
    animation.finished.then(() => {
      if (effect.animation === animation) finish(details, effect);
    }, () => {});
  }

  function watchOpening(details, effect) {
    if (typeof ResizeObserver !== 'function') return;
    const retarget = () => {
      if (effects.get(details) !== effect || !details.getClientRects().length) return;
      const moving = effect.animation;
      const start = getComputedStyle(details).height;
      const height = details.style.getPropertyValue('height');
      const priority = details.style.getPropertyPriority('height');
      // Measured height is currently supplied by the animation. Restore natural
      // layout just for this read so a lazy mount or a wrapped line can retarget it.
      details.style.setProperty('height', 'auto', 'important');
      const end = getComputedStyle(details).height;
      details.style.setProperty('height', height, priority);
      if (end === effect.end) return;
      const remaining = moving.effect.getTiming().duration - (moving.currentTime ?? 0);
      moving.cancel();
      animate(details, effect, start, end, Math.max(140, remaining));
    };
    const sizes = new ResizeObserver(retarget);
    const observeChildren = () => {
      sizes.disconnect();
      for (const child of details.children) sizes.observe(child);
    };
    const children = new MutationObserver(() => {observeChildren();retarget();});
    children.observe(details, {childList: true});
    observeChildren();
    effect.stopWatching = () => {children.disconnect();sizes.disconnect();};
  }

  function toggle(event) {
    if (event.defaultPrevented || event.button !== 0 || reduced.matches || !(event.target instanceof Element)) return;
    const summary = event.target.closest('summary');
    const details = summary?.parentElement;
    if (!details?.matches('details') || details.querySelector(':scope > summary') !== summary ||
        !details.animate || details.matches(overlayDetails + ',[name]') || !root.contains(details)) return;
    const innerControl = event.target.closest(interactive);
    if (innerControl && summary.contains(innerControl)) return;

    const previous = effects.get(details);
    const open = !(previous?.open ?? details.open);
    const start = getComputedStyle(details).height;
    previous?.stopWatching?.();
    previous?.animation.cancel();
    details.removeAttribute('data-disclosure-moving');
    details.setAttribute('data-disclosure-managed', '');

    // Measure the closed box without toggling the existing open state during a collapse.
    const style = getComputedStyle(details);
    const heading = getComputedStyle(summary);
    const size = property => parseFloat(property) || 0;
    const edges = style.boxSizing === 'border-box'
      ? [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth].reduce((total, value) => total + size(value), 0)
      : 0;
    const closedHeight = Math.max(size(style.minHeight), summary.offsetHeight + size(heading.marginTop) + size(heading.marginBottom) + edges);
    details.open = true;
    const end = open ? getComputedStyle(details).height : `${closedHeight}px`;
    const duration = Math.abs(parseFloat(end) - parseFloat(start)) >= 450 ? 380 : disclosureMotion.duration;
    event.preventDefault();
    details.setAttribute('data-disclosure-moving', '');
    details.setAttribute('data-disclosure-open', String(open));
    const effect = {open};
    effects.set(details, effect);
    animate(details, effect, start, end, duration);
    if (open) watchOpening(details, effect);
  }

  const settle = () => { for (const [details, effect] of effects) finish(details, effect); };
  root.addEventListener('click', toggle);
  reduced.addEventListener('change', settle);
  window.addEventListener('beforeprint', settle);
  return () => {
    root.removeEventListener('click', toggle);
    reduced.removeEventListener('change', settle);
    window.removeEventListener('beforeprint', settle);
    settle();
    for (const details of root.querySelectorAll('details[data-disclosure-managed]')) {
      details.removeAttribute('data-disclosure-managed');
    }
  };
}
