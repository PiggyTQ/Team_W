import React, {useId, useState} from 'react';
import './registration-practice.css';
import {readPracticeRecord} from './registration-practice';

function existingDesign(text) {
  const [url = '', ...detail] = readPracticeRecord(text, 'external-design').split('\n');
  return {url, detail:detail.join('\n')};
}

export default function DesignPracticeReturn({language, savedText = '', onSave, button, busy, next, note}) {
  const en = language === 'en', tx = (zh, english) => en ? english : zh;
  const [draft, setDraft] = useState(() => existingDesign(savedText));
  const [error, setError] = useState('');
  const [written, setWritten] = useState(false);
  const message = useId();
  const hasSaved = Boolean(existingDesign(savedText).url);
  function edit(patch) {
    setDraft(current => ({...current, ...patch}));
    setError('');
    setWritten(false);
  }
  function save(event) {
    event.preventDefault();
    let url;
    try {
      url = new URL(draft.url.trim());
      if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 600) throw Error();
    } catch {
      setError(tx('请输入完整的 HTTPS 作品链接。', 'Enter a complete HTTPS link to your work.'));
      return;
    }
    if (!draft.detail.trim()) {
      setError(tx('请简述你制作了哪些状态，以及如何验证它们。','Describe the states you created and how you verified them.'));
      return;
    }
    const record = url.href + '\n' + draft.detail.trim().replaceAll('<!--', '&lt;!--');
    if (onSave(record) !== false) setWritten(true);
  }
  return <details className="applied-practice design-practice" data-i18n="off">
    <summary>{tx('站外扩展：设计报名原型', 'Optional: design a registration prototype')} {hasSaved && <small>{tx('已记录链接','Link recorded')}</small>}</summary>
    <ol>
      <li>{tx('用 Penpot 画出填写、错误与提交结果，连接失败后的重试路径。','In Penpot, design the entry, error and result screens. Connect the retry path after failure.')}</li>
      <li>{tx('复制可分享的作品链接。回到本页，记录你做了什么及如何核对。','Copy a shareable link. Return here to record what you made and how you reviewed it.')}</li>
    </ol>
    <div className="applied-practice-actions">
      <a href="https://design.penpot.app/" target="_blank" rel="noopener noreferrer">{tx('打开 Penpot（新标签页）', 'Open Penpot in a new tab')}</a>
      <a href="https://help.penpot.dev/user-guide/prototyping-testing/testing-view-mode/" target="_blank" rel="noopener noreferrer">{tx('如何分享链接', 'How to share a link')}</a>
    </div>
    {onSave ? <form onSubmit={save} noValidate aria-describedby={note ? message : undefined}>
      <label className="registration-field"><span>{tx('作品链接','Work link')}</span>
        <input type="url" value={draft.url} maxLength={600} placeholder="https://..." onChange={event => edit({url:event.target.value})}/>
      </label>
      <label className="registration-field"><span>{tx('制作与核对说明','What you built and checked')}</span>
        <textarea value={draft.detail} maxLength={650} rows={3} onChange={event => edit({detail:event.target.value})}/>
      </label>
      {note && <p className="registration-note" id={message}>{note}</p>}
      {error && <p role="alert" className="registration-issue">{error}</p>}
      <div className="applied-practice-actions"><button className="primary" disabled={busy} type="submit">{button}</button>{(hasSaved || written) && next}</div>
    </form> : note && <p className="registration-note">{note}</p>}
  </details>;
}
