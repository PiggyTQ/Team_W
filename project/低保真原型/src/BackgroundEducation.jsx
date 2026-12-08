import React, {useEffect, useRef} from 'react';
import {assessmentEducationPath, assessmentSectionLink} from './assessment-hub-model';
import {educationEntryFields, educationEntryValue} from './completion-model';
import {displayPublicText} from './i18n/render';
import ProductIcon from './ProductIcon';

export default function BackgroundEducation({selections, records = [], link}) {
  const saved = records.filter(record => record.status === '已确认');
  const legacy = Object.keys(educationEntryFields).map(id =>
    ({id,summary:educationEntryValue(selections,id,displayPublicText).trim()})).filter(row=>row.summary);
  const edit = '/assessment?tab=资料经历&resumeSection=education#resume-education-source';
  const rowLink = (to, content) => link(to,<><ProductIcon name="graduation" size={24} accent={false}/>
    <span className="education-summary-text">{content}</span><ProductIcon name="chevron" size={16} accent={false}/></>,'education-summary-link');
  return <section className="background-education" aria-labelledby="background-education-title">
    <h3 id="background-education-title">学历背景</h3>
    <ul className="education-summary-list">
      {saved.map(record=><li key={record.id}>{rowLink(edit,<><bdi translate="no">{record.school}</bdi>{record.degree&&<> · {record.degree}</>}{record.ongoing&&<> · {'在读'}</>}</>)}</li>)}
      {legacy.map(({id,summary})=><li key={id}>{rowLink(assessmentEducationPath+'?field='+id,<bdi translate="no">{summary}</bdi>)}</li>)}
      {!saved.length&&!legacy.length&&<li>{rowLink(edit,'添加教育经历')}</li>}
    </ul>
    {!!legacy.length&&link(assessmentEducationPath,'编辑原有学历备注 →')}
  </section>;
}

export function EducationBackgroundEditor({selections, update, link, field}) {
  const heading = useRef(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const input = Object.hasOwn(educationEntryFields, field) ? document.getElementById('education-' + field) : null;
      (input || heading.current)?.focus({preventScroll: true});
    });
    return () => cancelAnimationFrame(frame);
  }, [field]);

  return <div className="education-editor-page">
    <header className="screen-heading">
      <div>
        <h1 ref={heading} tabIndex={-1}>填写学历</h1>
        <p>输入内容会自动保存。</p>
      </div>
    </header>
    <section className="panel education-background-editor" aria-label="学历背景">
      {Object.entries(educationEntryFields).map(([id, label]) => <label className="field" key={id}>
        <span>{label}</span>
        <input type="text" id={'education-' + id} name={id} translate="no" value={educationEntryValue(selections, id, displayPublicText)}
          onChange={event => {
            const value = event.currentTarget.value;
            update(previous => ({...previous, educationBackground: {...previous.educationBackground, [id]: value}}));
          }}/>
      </label>)}
      <div className="education-editor-actions">
        {link(assessmentSectionLink('review'), '返回背景评估', 'button primary')}
      </div>
    </section>
  </div>;
}
