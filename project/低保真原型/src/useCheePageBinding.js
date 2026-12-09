import {useLayoutEffect, useRef, useState} from 'react';
import {activateCheePageDiscussion, cheePageContext, setCheeDraft} from './chee-page-context';

// Bind only while the panel is in use. Browsing alone should never create discussions.
export default function useCheePageBinding({url, state, language, owner, open, setOpen, update}) {
  const context = cheePageContext(url, state, language);
  const group = context ? 'career-discussion' : url;
  const origin = useRef(null);
  const previous = useRef(null);
  const [unbound, setUnbound] = useState(null);
  const visible = Boolean(open && origin.current && origin.current.owner === owner && origin.current.group === group);
  const waiting = context?.kind === 'compare' && context.ids.length === 0;
  const draft = unbound && unbound.owner === owner ? unbound.text : '';

  function show() {
    origin.current = {owner, group};
    previous.current = null;
    setOpen(true);
  }

  useLayoutEffect(() => {
    if (!open) return;
    if (!visible) { setOpen(false); return; }
    if (!context || previous.current?.key === context.key) return;
    const before = previous.current;
    previous.current = context;
    if (waiting) {
      if (before?.ids.length) {
        const active = state.conversations.find(item => item.id === state.conversationId);
        setUnbound({owner, text: active?.discussion?.question ?? state.aiDraft ?? ''});
      }
      return;
    }
    update(current => {
      const next = activateCheePageDiscussion(current, context, {carryDraft: Boolean(before?.ids.length)});
      if (before?.ids.length !== 0 || !draft) return next;
      const active = next.conversations.find(item => item.id === next.conversationId);
      if (!active?.discussion || active.discussion.question) return next;
      return setCheeDraft(next, draft);
    });
    if (before?.ids.length === 0) setUnbound(null);
  }, [open, visible, context?.key]);

  useLayoutEffect(() => { setUnbound(null); }, [owner]);
  return {visible, context, waiting, draft, show, setDraft:text=>setUnbound({owner,text})};
}
