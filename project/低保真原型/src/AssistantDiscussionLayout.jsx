import React from 'react';
import AssistantSymbol from './AssistantSymbols';
import {useLanguage} from './i18n/render';

export function AssistantDiscussionLayout({context, actions, children}) {
  const en = useLanguage() === 'en';
  return <><div className={'assistant-discussion-layout'+(context?'':' assistant-discussion-layout--single')}>
    {context&&<aside className="assistant-discussion-context">{context}</aside>}
    <section className="assistant-discussion-thread" aria-labelledby="assistant-thread-heading">
      <header className="assistant-thread-heading">
        <AssistantSymbol name="identity" size={22}/>
        <h2 id="assistant-thread-heading">{en ? 'Conversation' : '对话记录'}</h2>
      </header>
      {children}
    </section>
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
