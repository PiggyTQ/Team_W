import React, {useCallback, useLayoutEffect, useRef, useState} from 'react';
import {collapsedDisclosureBox, disclosureBox, disclosureMotion, disclosureMotionQuery} from './disclosure-motion';

export default function DisclosureContent({as: Element = 'div', open, keepMounted = false, ref, children, ...props}) {
  const expanded = Boolean(open);
  const content = useRef(null);
  const previousOpen = useRef(expanded);
  const running = useRef(null);
  const [present, setPresent] = useState(expanded);
  const attach = useCallback(node => {
    content.current = node;
    if (typeof ref === 'function') return ref(node);
    if (ref) ref.current = node;
  }, [ref]);

  if (expanded && !present) setPresent(true);

  useLayoutEffect(() => {
    if (previousOpen.current === expanded) return;
    previousOpen.current = expanded;
    const node = content.current;
    if (!node) return;
    const media = matchMedia(disclosureMotionQuery);
    const prior = running.current;
    const start = prior || !expanded ? disclosureBox(node) : collapsedDisclosureBox;
    prior?.cancel();
    running.current = null;
    node.removeAttribute('data-disclosure-moving');

    if (media.matches || !node.animate || !node.getClientRects().length) {
      if (!expanded) setPresent(false);
      return;
    }

    const end = expanded ? disclosureBox(node) : collapsedDisclosureBox;
    node.setAttribute('data-disclosure-moving', '');
    const animation = node.animate([start, end], disclosureMotion);
    running.current = animation;

    function finish() {
      if (running.current !== animation) return;
      running.current = null;
      animation.cancel();
      node.removeAttribute('data-disclosure-moving');
      if (!expanded) setPresent(false);
    }

    media.addEventListener('change', finish);
    window.addEventListener('beforeprint', finish);
    animation.finished.then(finish, () => {}).finally(() => {
      media.removeEventListener('change', finish);
      window.removeEventListener('beforeprint', finish);
    });
  }, [expanded]);

  useLayoutEffect(() => () => {running.current?.cancel();}, []);

  const renderBody = present || expanded || keepMounted;
  if (!renderBody && !props.id) return null;
  return <Element {...props} ref={attach} className={renderBody ? props.className : undefined}
    data-disclosure-content="" hidden={props.hidden || !present && !expanded} inert={!expanded || props.inert}>
    {renderBody ? children : null}
  </Element>;
}
