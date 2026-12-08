import {useEffect, useRef, useState} from 'react';
import {disclosureMotion, disclosureMotionQuery, hasNativeDisclosureMotion} from './disclosure-motion';

export default function useLazyDisclosure(initialOpen = false) {
  const [open, setOpen] = useState(initialOpen);
  const [present, setPresent] = useState(initialOpen);
  const pending = useRef(null);
  useEffect(() => () => clearTimeout(pending.current), []);

  function onToggle(event) {
    if (event.target !== event.currentTarget) return;
    const expanded = event.currentTarget.open;
    clearTimeout(pending.current);
    setOpen(expanded);
    if (expanded) setPresent(true);
    else if (event.currentTarget.hasAttribute('data-disclosure-managed') || !hasNativeDisclosureMotion() || matchMedia(disclosureMotionQuery).matches) setPresent(false);
    else pending.current = setTimeout(() => setPresent(false), disclosureMotion.duration);
  }

  return {open, present, onToggle};
}
