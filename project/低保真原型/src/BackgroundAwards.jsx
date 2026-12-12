import React, {useEffect, useId, useRef, useState} from 'react';
import {addClaim, canRejectClaim} from './model';
import DisclosureContent from './DisclosureContent';

export default function BackgroundAwards({claims, update}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const trigger = useRef(null);
  const titleInput = useRef(null);
  const awards = claims.filter(claim => claim.type === '荣誉奖项' &&
    (claim.status === '已确认' || canRejectClaim(claim)));

  useEffect(() => {
    if (editing) titleInput.current?.focus();
  }, [editing]);

  function closeEditor() {
    setEditing(false);
    trigger.current?.focus();
  }

  function saveAward(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const title = fields.get('title').trim();
    const details = fields.get('details').trim();
    update(previous => addClaim(previous, {
      title, text: details || title, type: '荣誉奖项', skill: '未知', contribution: '', aid: '无',
    }));
    setSaved(true);
    closeEditor();
  }

  return <section className="background-awards" aria-labelledby={id + '-heading'}>
    <header className="award-heading">
      <h3 id={id + '-heading'}>获奖经历</h3>
      <button className="award-entry-trigger" type="button" ref={trigger} aria-expanded={editing}
        aria-controls={id + '-editor'} onClick={() => {
          setSaved(false);
          setEditing(!editing);
        }}>填写曾获奖项</button>
    </header>
    {awards.length ? <ul className="award-summary-list">
      {awards.map(award => <li key={award.id}>
        {award.title?.trim() ? <bdi translate="no">{award.title}</bdi> : <span>未命名奖项</span>}
        {award.status !== '已确认' && <small>{award.status}</small>}
      </li>)}
    </ul> : <p className="award-empty">暂无获奖记录</p>}
    <DisclosureContent id={id + '-editor'} open={editing}>
      <form className="award-editor" onSubmit={saveAward}>
        <label><span>奖项名称</span><input name="title" ref={titleInput} required pattern=".*\S.*" translate="no"/></label>
        <label><span>获奖说明（选填）</span><textarea name="details" rows={2} translate="no"/></label>
        <div className="award-editor-actions">
          <button className="primary" type="submit">保存奖项</button>
          <button type="button" data-disclosure-trigger="" onClick={closeEditor}>取消</button>
        </div>
      </form>
    </DisclosureContent>
    <p role="status" className="award-save-status">{saved ? '奖项已保存，待核对。' : ''}</p>
  </section>;
}
