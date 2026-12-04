import React, {useEffect, useRef} from 'react';
import {assessmentEducationPath, assessmentSectionLink} from './assessment-hub-model';
import {educationEntryFields, legacyEducationEntryLabels} from './completion-model';
import {displayPublicText} from './i18n/render';
import ProductIcon from './ProductIcon';

const educationValue = (selections, id) =>
  selections?.[id] ?? legacyEducationEntryLabels(selections, id).map(displayPublicText).join(' · ');

export default function BackgroundEducation({selections, link}) {
  return <section className="background-education" aria-labelledby="background-education-title">
    <h3 id="background-education-title">学历背景</h3>
    <ul className="education-summary-list">
      {Object.entries(educationEntryFields).map(([id, label]) => {
        const summary = educationValue(selections, id).trim();
        return <li key={id}>
          {link(assessmentEducationPath + '?field=' + id, <>
            <ProductIcon name="graduation" size={24} accent={false}/>
            {summary
              ? <bdi className="education-summary-text" translate="no">{summary}</bdi>
              : <span className="education-summary-text education-summary-empty">填写学历<span className="sr-only"> · {label}</span></span>}
            <ProductIcon name="chevron" size={16}/>
          </>, 'education-summary-link')}
        </li>;
      })}
    </ul>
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
        <input type="text" id={'education-' + id} name={id} translate="no" value={educationValue(selections, id)}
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
