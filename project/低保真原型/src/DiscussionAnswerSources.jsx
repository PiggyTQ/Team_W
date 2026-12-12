import React, {useLayoutEffect, useRef, useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import AssistantSymbol from './AssistantSymbols';
import {useLanguage} from './i18n/render';
import './discussion-answer-sources.css';

const mobileQuery = '(max-width: 1050px)';
const isNarrow = () => window.matchMedia(mobileQuery).matches;
function subscribeToWidth(listener) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

const sourceLabels = {
  approved_knowledge: ['本次获准知识', 'Knowledge approved for this request'],
  saved_plan_estimates: ['已保存的计划估计', 'Saved plan estimates'],
  user_confirmed_unverified: ['本人确认，未独立核验', 'Personally confirmed, not independently verified'],
};
const citationsOf = response => Array.isArray(response?.citations)
  ? response.citations.filter(citation => citation && typeof citation.id === 'string' && typeof citation.text === 'string') : [];
const titleOf = (citation, index, sourceWord) => (typeof citation.sourceTitle === 'string' && citation.sourceTitle.trim()) || `${sourceWord} ${index + 1}`;
const allowedSourceRoute = /^\/(?:career-map|careers|learning|plan|assessment|reports)(?:[/?#]|$)/;

function citationContent(text) {
  try { return JSON.parse(text); }
  catch { return text; }
}

export function DiscussionAnswerReferences({response, activeSourceId, isOpen, onOpen, railId}) {
  const en = useLanguage() === 'en';
  const citations = citationsOf(response);
  if (!citations.length) return null;
  const selected = isOpen && (activeSourceId === undefined ? citations[0].id : activeSourceId);
  const title = en ? 'Sources for this response' : '本次回答依据';
  const sourceWord = en ? 'Source' : '来源';
  return <div className="discussion-answer-references">
    <button type="button" className="answer-reference-opener" data-disclosure-trigger aria-expanded={isOpen} aria-controls={isOpen ? railId : undefined}
      onClick={event => onOpen(undefined, event.currentTarget)}>
      <AssistantSymbol name="files" size={16}/><span>{title}</span><span className="answer-reference-count">{citations.length}</span>
    </button>
    <ol className="answer-reference-previews" aria-label={title}>
      {citations.slice(0, 3).map((citation, index) => <li key={citation.id}>
        <button type="button" data-disclosure-trigger aria-current={selected === citation.id ? 'true' : undefined} aria-controls={isOpen ? railId : undefined}
          onClick={event => onOpen(citation.id, event.currentTarget)}>
          <span className="answer-reference-number" aria-hidden="true">{index + 1}</span>
          <span className="answer-reference-title" translate="no">{titleOf(citation, index, sourceWord)}</span>
        </button>
      </li>)}
    </ol>
  </div>;
}

export default function DiscussionAnswerSources({id, response, activeSourceId, onSelect, onClose, returnFocus, renderSource, link}) {
  const en = useLanguage() === 'en';
  const narrow = useSyncExternalStore(subscribeToWidth, isNarrow, () => false);
  const citations = citationsOf(response);
  const selected = activeSourceId === undefined ? citations[0]?.id : activeSourceId;
  const limits = Array.isArray(response?.limitations) ? response.limitations.filter(limit => typeof limit === 'string' && limit.trim()) : [];
  const title = en ? 'Sources for this response' : '本次回答依据';
  const sourceWord = en ? 'Source' : '来源';
  const dialog = useRef(null);
  const heading = useRef(null);
  const scroller = useRef(null);
  const activeCard = useRef(null);
  const close = useRef(onClose);
  const trigger = useRef(returnFocus);
  close.current = onClose;
  trigger.current = returnFocus;

  useLayoutEffect(() => {
    const modal = dialog.current;
    const rail = heading.current?.closest('.discussion-answer-sources');
    const fallback = document.activeElement;
    if (narrow && modal && !modal.open) modal.showModal();
    heading.current?.focus({preventScroll: true});

    const escape = event => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog:modal,[popover]:popover-open')) return;
      event.preventDefault();
      close.current();
    };
    if (!modal) document.addEventListener('keydown', escape);
    return () => {
      const restore = rail?.contains(document.activeElement) || document.activeElement === document.body;
      if (modal?.open) modal.close();
      if (!modal) document.removeEventListener('keydown', escape);
      const origin = trigger.current || fallback;
      if (restore && origin?.isConnected) origin.focus({preventScroll: true});
    };
  }, [narrow]);

  useLayoutEffect(() => {
    const card = activeCard.current;
    const content = scroller.current;
    if (card && content) {
      const offset = card.getBoundingClientRect().top - content.getBoundingClientRect().top;
      if (offset < 0 || offset + card.offsetHeight > content.clientHeight) content.scrollTop += offset - 12;
    }
  }, [selected, narrow]);

  const contents = <>
    <header className="answer-sources-heading">
      <div><AssistantSymbol name="files" size={20}/><h2 id={`${id}-title`} ref={heading} tabIndex={-1}>{title}</h2><span className="answer-reference-count">{citations.length}</span></div>
      <button type="button" className="answer-sources-close" data-disclosure-trigger onClick={onClose} aria-label={en ? 'Close sources' : '收起资料'}>
        <AssistantSymbol name="close" size={19}/>
      </button>
    </header>
    <div className="answer-sources-scroll" ref={scroller}>
      <ol className="answer-sources-list" aria-label={title}>
        {citations.map((citation, index) => {
          const expanded = selected === citation.id;
          const label = sourceLabels[citation.sourceType]?.[en ? 1 : 0];
          const version = typeof citation.sourceVersion === 'string' ? citation.sourceVersion.trim() : '';
          const contentId = `${id}-source-${index}`;
          return <li key={citation.id} ref={expanded ? activeCard : null} className="answer-source-card" data-selected={expanded || undefined}>
            <button type="button" className="answer-source-toggle" data-disclosure-trigger aria-expanded={expanded} aria-controls={contentId}
              onClick={() => onSelect(expanded ? null : citation.id)}>
              <span className="answer-reference-number">{index + 1}</span>
              <span className="answer-source-title"><strong translate="no">{titleOf(citation, index, sourceWord)}</strong>
                {(label || version) && <small>{label}{label && version && ' · '}{version}</small>}
              </span>
              <AssistantSymbol name={expanded ? 'chevronDown' : 'chevron'} size={15}/>
            </button>
            <div id={contentId} className="answer-source-content" hidden={!expanded}>
              {expanded && <>
                <div className="answer-source-excerpt">{renderSource ? renderSource(citationContent(citation.text)) : citation.text}</div>
                {typeof citation.sourceUrl === 'string' && allowedSourceRoute.test(citation.sourceUrl) && link?.(citation.sourceUrl, en ? 'Open source' : '打开来源')}
              </>}
            </div>
          </li>;
        })}
      </ol>
      {limits.length > 0 && <details className="answer-sources-limits">
        <summary>{en ? 'Limits and items to check' : '局限与待核对'}</summary>
        <ul>{limits.map((limit, index) => <li key={index} translate="no">{limit}</li>)}</ul>
      </details>}
    </div>
  </>;
  const attributes = {id, className: 'discussion-answer-sources', 'aria-labelledby': `${id}-title`, 'data-i18n': 'off'};

  function keepTabInSources(event) {
    if (event.key !== 'Tab' || event.defaultPrevented) return;
    const controls = [...event.currentTarget.querySelectorAll('button:not([disabled]),a[href],summary')]
      .filter(control => control.getClientRects().length);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && (event.target === first || event.target === heading.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  if (narrow) return createPortal(<dialog {...attributes} ref={dialog} onKeyDown={keepTabInSources}
    onCancel={event => {event.preventDefault();onClose();}}>{contents}</dialog>, document.body);
  return <aside {...attributes}>{contents}</aside>;
}
