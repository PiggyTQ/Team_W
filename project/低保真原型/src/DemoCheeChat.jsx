import React, {useEffect, useRef} from 'react';
import {ChatFileDraft, ChatFileNames, ChatFilePicker} from './ChatAttachments';
import {useLanguage} from './i18n/render';
import CheeWelcome from './CheeWelcome';

export default function DemoCheeChat({conv, draft, setDraft, send, chatFiles, waiting, options, proposal, prompts=[]}) {
  const en = useLanguage() === 'en';
  const log = useRef(null);
  const input = useRef(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = !waiting && conv?.messages.length ? log.current.scrollHeight : 0;
  }, [conv?.id, conv?.messages.length, waiting]);
  const canSend = !waiting && !chatFiles.pending && (draft.trim() || chatFiles.files.length);
  return <div className="chee-demo-thread">
    <div className="chee-demo-log" ref={log} role="log" aria-live="polite">
      {waiting ? <CheeWelcome description={en ? 'Choose a career on the page to discuss it. You can draft your question here.' : '先在页面选一个职业，就可以提问。你可以先写下问题。'}/> :
        <>{conv.messages.length === 0 && <CheeWelcome prompts={draft.trim()||chatFiles.pending?[]:prompts} onSelect={text=>{setDraft(text);input.current?.focus({preventScroll:true});}}/>}
          {conv.messages.map(message => <article key={message.id} className={message.role === 'user' ? 'user-message' : 'assistant-message'}>
            <small>{message.role === 'user' ? (en ? 'You' : '你') : 'Chee'}</small>
            <ChatFileNames names={message.attachmentNames}/><p translate="no">{message.text}</p>
          </article>)}{proposal}</>}
    </div>
    <form className="chee-demo-composer" onSubmit={event => {event.preventDefault(); if (canSend) send();}}>
      {!waiting && <ChatFileDraft attachments={chatFiles} demo/>}
      <textarea ref={input} value={draft} rows={2} maxLength={4000} aria-label={en ? 'Your question' : '当前问题'}
        placeholder={en ? 'Ask Chee…' : '问问 Chee…'} onChange={event => setDraft(event.target.value)}
        onKeyDown={event => {if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
          event.preventDefault(); if (canSend) send();
        }}}/>
      <div className="actions">{!waiting && <ChatFilePicker attachments={chatFiles}/>}
        <button className="primary" type="submit" disabled={!canSend}>{en ? 'Send' : '发送'}</button>
      </div>
      {!waiting && options}
      {!waiting && <small>{en ? 'Offline demo · Prerecorded responses' : '本机演示 · 预录回答'}</small>}
    </form>
  </div>;
}
