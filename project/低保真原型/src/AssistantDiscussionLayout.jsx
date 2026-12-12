import React from 'react';
import AssistantSymbol from './AssistantSymbols';
import {useLanguage} from './i18n/render';

export function AssistantDiscussionLayout({context, actions, evidence, composer, children}) {
  const en = useLanguage() === 'en';
  return <><div className="assistant-discussion-layout assistant-reading-layout" data-evidence={evidence ? 'open' : undefined}>
    <section className="assistant-discussion-thread" aria-labelledby="assistant-thread-heading">
      <h2 className="sr-only" id="assistant-thread-heading">{en ? 'Conversation' : '对话记录'}</h2>
      {children}
      {composer&&<div className="assistant-reading-composer">{composer}</div>}
    </section>
    {evidence&&<div className="assistant-reading-evidence">{evidence}</div>}
    {context&&<aside className="assistant-discussion-context">{context}</aside>}
    {actions && <aside className="assistant-discussion-actions">{actions}</aside>}
  </div><div id="assistant-discussion-guide-dock"/></>;
}

export function DiscussionContext({status, children}) {
  const en = useLanguage() === 'en';
  return <>
    <div className="assistant-context-heading">
      <AssistantSymbol name="files" size={22}/>
      <h2>{en ? 'Discussion sources' : '本次资料'}</h2>
    </div>
    <p className="assistant-context-status">{status}</p>
    {children}
  </>;
}
