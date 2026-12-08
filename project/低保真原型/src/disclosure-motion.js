export const disclosureMotion = {
  duration: 300,
  easing: 'cubic-bezier(.22,.72,.28,1)',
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

// Browsers without intrinsic-size transitions still animate regular native summary clicks.
// The inline fallback leaves controlled navigation, named groups and overlay menus to the browser.
export function installDetailsMotion(root) {
  if (hasNativeDisclosureMotion()) return;
  const reduced = matchMedia(disclosureMotionQuery);
  const effects = new Map();

  function finish(details, effect) {
    if (effects.get(details) !== effect) return;
    effects.delete(details);
    details.open = effect.open;
    effect.animation.cancel();
    details.removeAttribute('data-disclosure-moving');
    details.removeAttribute('data-disclosure-open');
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
    previous?.animation.cancel();
    details.removeAttribute('data-disclosure-moving');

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
    event.preventDefault();
    details.setAttribute('data-disclosure-moving', '');
    details.setAttribute('data-disclosure-open', String(open));
    const animation = details.animate([{height: start}, {height: end}], disclosureMotion);
    const effect = {open, animation};
    effects.set(details, effect);
    animation.finished.then(() => finish(details, effect), () => {});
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
  };
}
