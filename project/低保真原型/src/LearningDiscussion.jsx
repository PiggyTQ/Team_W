import React, {createContext, useContext, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import DiscussionWorkbench from './DiscussionWorkbench';
import CheeSidebar from './CheeSidebar';
import {matchesLearningDiscussion, refKey, startDiscussion} from './discussion-contract';
import {discussionRoute} from './assistant-task-model';
import {useLanguage} from './i18n/render';
import AskCheeButton from './AskCheeButton';
import {authMessage} from './auth-contract';
import {learningPrompts} from './learning-tutor-copy';

export const DiscussionEnvironment = createContext(null);

const launcherLabels = {
  lesson: ['问本课', 'Ask about this lesson'],
  step: ['问这一步', 'Ask about this step'],
  project: ['问这个项目', 'Ask about this project'],
  resources: ['问学习资料', 'Ask about learning resources'],
};

export default function LearningDiscussion({context, contextLabel, launcherKind, disabled=false, children}) {
  const env = useContext(DiscussionEnvironment);
  const language = useLanguage();
  const en = language === 'en';
  const kind = launcherKind || (context.refs.some(ref => ref.kind === 'skill') ? 'lesson' : 'step');
  const label = launcherLabels[kind][en ? 1 : 0];
  const owner = env?.user?.id;
  const enabled = Boolean(owner && !disabled && context.refs.length && context.returnStep !== 'check');
  const [openFor, setOpenFor] = useState(null);
  const visible = enabled && openFor === owner;
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const [slot, setSlot] = useState(null);
  const trigger = useRef(null);
  const latest = useRef(null);
  const binding = useRef(null);
  const returnKey = 'avemly-discussion-return:' + owner;
  const position = JSON.stringify([context.refs.map(refKey).sort(), context.returnStep,
    context.practiceMode, context.tutor?.skillId, context.tutor?.section]);
  const identity = JSON.stringify([owner, position, context.tutor?.worksheetStep]);
  latest.current = enabled ? identity : null;

  useLayoutEffect(() => {
    if (enabled) {
      latest.current = identity;
      setSlot(document.getElementById('learning-tutor-slot'));
    }
    return () => { latest.current = null; };
  }, [enabled]);

  useLayoutEffect(() => {
    if (!enabled) {
      setOpenFor(null);
      setOpening(false);
      binding.current = null;
    }
  }, [enabled, owner]);

  useLayoutEffect(() => {
    if (!visible || !enabled || binding.current === identity) return;
    env.liveAgent.cancel();
    binding.current = identity;
    setError('');
    env.update(state => startDiscussion(state, context, '', contextLabel || label));
  }, [visible, enabled, identity]);

  useLayoutEffect(() => {
    if (!visible || !enabled) return;
    env.setTutorActive?.(true);
    return () => env.setTutorActive?.(false);
  }, [visible, enabled, env?.setTutorActive]);

  useLayoutEffect(() => {
    if (!enabled) return;
    let frame = 0;
    try {
      const memory = JSON.parse(sessionStorage.getItem(returnKey));
      if (memory?.objectKey === position) {
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            const main = document.getElementById('main');
            if (main) main.scrollTop = memory.main;
            window.scrollTo(0, memory.window);
            sessionStorage.removeItem(returnKey);
          });
        });
      }
    } catch { /* The lesson is usable without session storage. */ }
    return () => cancelAnimationFrame(frame);
  }, [enabled, position, returnKey]);

  async function begin() {
    if (opening || !latest.current) return;
    const snapshot = latest.current;
    setError('');
    setOpening(true);
    try {
      await env.workspace.flush();
      if (snapshot !== latest.current) return;
      env.closeQuickChee?.();
      binding.current = null;
      setOpenFor(owner);
    } catch (error) {
      if (snapshot === latest.current) setError(authMessage(error.code,language));
    } finally {
      if (latest.current) setOpening(false);
    }
  }

  function close() {
    env.liveAgent.cancel();
    setOpenFor(null);
    binding.current = null;
  }

  const active = env?.state.conversations.find(item => item.id === env.state.conversationId);
  const thread = active && matchesLearningDiscussion(active, context) ? active : null;
  async function expand() {
    if (!thread) return;
    const snapshot = latest.current;
    try {
      await env.workspace.flush();
      if (snapshot !== latest.current) return;
      try {
        sessionStorage.setItem(returnKey, JSON.stringify({objectKey:position,
          main:document.getElementById('main')?.scrollTop||0, window:window.scrollY}));
      } catch { /* Opening the workspace is independent of scroll restoration. */ }
      env.liveAgent.prepareHandoff();
      env.update({aiReturn:location.pathname+location.search+location.hash});
      window.history.pushState({},'',discussionRoute(thread));
      window.dispatchEvent(new PopStateEvent('popstate'));
    } catch (error) {
      if (snapshot === latest.current) setError(authMessage(error.code,language));
    }
  }

  if (!enabled || !slot) return children;
  const expanded = visible && enabled;
  return <>
    {children}
    {createPortal(<span className="learning-tutor-launcher">
      <AskCheeButton data-learning-discussion-trigger="" ref={trigger} disabled={opening}
        expanded={expanded} controls="learning-tutor-panel" onClick={expanded ? close : begin}>
        {label}
      </AskCheeButton>
      {!expanded && error && <span className="learning-tutor-error" role="alert">{error}</span>}
    </span>, slot)}
    {expanded && createPortal(<CheeSidebar id="learning-tutor-panel" triggerRef={trigger} onClose={close}
      onExpand={thread ? expand : undefined} contextLabel={contextLabel || label} language={language}>
      {error && <p role="alert">{error}</p>}
      {thread && <DiscussionWorkbench key={thread.id} {...env} conv={thread} replySurface="sidebar"
        tutorSources={context.refs} quickPrompts={learningPrompts(kind,language)} showTopicTitle={false}/>}
    </CheeSidebar>, document.getElementById('root'))}
  </>;
}
