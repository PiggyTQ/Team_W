import React, {useEffect, useId, useRef, useState} from 'react';
import {useLanguage} from './i18n/render';
import english from './i18n/my-resume-en.json';
import {uid} from './model';
import ProductIcon from './ProductIcon';
import './my-resume-document.css';

const educationFields = [
  ['school', '学校'], ['dates', '就读时间'], ['degree', '学历'], ['major', '专业'],
  ['details', '课程与其他教育信息', true],
];
const projectFields = [
  ['title', '项目名称'], ['goal', '项目目标或问题', true],
  ['contribution', '本人贡献、方法或工具', true], ['result', '成果', true],
];
const contactFields = [
  ['name', '姓名'], ['target', '求职意向'], ['phone', '电话'], ['email', '邮箱'], ['portfolio', '微信或个人主页'],
];
const skillsFields = [
  ['skills', '专业技能或工具', true], ['languages', '语言及熟练程度', true], ['certifications', '证书或资格', true],
];

const caption = (label, language) => language === 'en' ? english[label] : label;
const filled = value => typeof value === 'string' && Boolean(value.trim());
const rowFilled = row => Object.entries(row).some(([key, value]) => key !== 'id' && filled(value));
const lines = value => (value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);

function Bullets({items}) {
  if (!items.length) return null;
  return <ul className="my-resume-bullets" translate="no">{items.map((item, index) =>
    <li key={index} translate="no">{item}</li>)}</ul>;
}

/** The same document is used for the workspace view and the saved, printable copy. */
export function MyResumePaper({document: resume, language = 'zh', showEmptySections = false}) {
  const title = label => caption(label, language);
  const contacts = [resume.phone, resume.email, resume.portfolio].filter(filled);
  const education = resume.education.filter(rowFilled);
  const projects = resume.projects.filter(rowFilled);
  const skills = [resume.skills, resume.languages, resume.certifications].filter(filled);
  function section(label, content, hasContent) {
    if (!hasContent && !showEmptySections) return null;
    return <section className="my-resume-paper-section">
      <h3 translate="no">{title(label)}</h3>
      {hasContent ? content : <span className="my-resume-empty-line" aria-hidden="true">—</span>}
    </section>;
  }
  return <article className="my-resume-paper" lang={language === 'en' ? 'en' : 'zh-CN'} translate="no">
    <header className="my-resume-paper-head">
      {(filled(resume.name) || showEmptySections) && <h2 translate="no">{resume.name || title('姓名待填写')}</h2>}
      {filled(resume.target) && <p className="my-resume-target" translate="no">
        {title('求职意向')}{language === 'en' ? ': ' : '：'}{resume.target}
      </p>}
      {contacts.length > 0 && <p className="my-resume-contacts" translate="no">{contacts.join(' | ')}</p>}
    </header>
    {section('教育背景', education.map(row => <div key={row.id} className="my-resume-entry">
      <div className="my-resume-school-line">
        <strong translate="no">{row.school}</strong>
        {filled(row.dates) && <span translate="no">{row.dates}</span>}
      </div>
      {(filled(row.degree) || filled(row.major)) && <p translate="no">{[row.degree, row.major].filter(filled).join(' | ')}</p>}
      <Bullets items={lines(row.details)}/>
    </div>), education.length > 0)}
    {section('项目', projects.map(row => <div key={row.id} className="my-resume-entry">
      {filled(row.title) && <strong translate="no">{row.title}</strong>}
      <Bullets items={[row.goal, row.contribution, row.result].filter(filled)}/>
    </div>), projects.length > 0)}
    {section('技能', <Bullets items={skills}/>, skills.length > 0)}
    {section('个人简介', <p translate="no">{resume.summary}</p>, filled(resume.summary))}
  </article>;
}

function Fields({fields, data, change, prefix = ''}) {
  return <div className="my-resume-fields">{fields.map(([key, label, long]) => {
    const props = {
      name: prefix + key,
      value: data[key] ?? '',
      onChange: event => change(key, event.target.value),
    };
    return <label className={long ? 'my-resume-field-wide' : undefined} key={key}>
      <span>{label}</span>
      {long ? <textarea {...props} rows={key === 'summary' ? 4 : 2}/> :
        <input {...props} type={key === 'phone' ? 'tel' : 'text'} inputMode={key === 'email' ? 'email' : undefined}/>}
    </label>;
  })}</div>;
}

function EntryList({rows, fields, sectionTitle, rowTitle, addLabel, onChange}) {
  const list = useRef(null);
  const addButton = useRef(null);
  const focusId = useRef(null);
  useEffect(() => {
    if (!focusId.current) return;
    const target = [...list.current.querySelectorAll('[data-edit-row]')]
      .find(row => row.dataset.editRow === focusId.current);
    (target?.querySelector('input') || addButton.current)?.focus();
    focusId.current = null;
  }, [rows]);

  function add() {
    const id = uid('manual');
    focusId.current = id;
    onChange([...rows, {id, ...Object.fromEntries(fields.map(([key]) => [key, '']))}]);
  }
  function remove(id, index) {
    focusId.current = rows[index + 1]?.id || rows[index - 1]?.id || 'add';
    onChange(rows.filter(row => row.id !== id));
  }
  return <section ref={list} className="my-resume-editor-section">
    <h3>{sectionTitle}</h3>
    {rows.map((row, index) => <fieldset data-edit-row={row.id} key={row.id}>
      <legend>{rowTitle} {index + 1}</legend>
      <Fields fields={fields} data={row} prefix={row.id + '-'} change={(key, value) =>
        onChange(rows.map(item => item.id === row.id ? {...item, [key]: value} : item))}/>
      <button type="button" className="my-resume-remove" onClick={() => remove(row.id, index)}>
        <ProductIcon name="trash" size={15} accent={false}/>移除<span className="sr-only"> {rowTitle} {index + 1}</span>
      </button>
    </fieldset>)}
    <button type="button" className="my-resume-add" ref={addButton} onClick={add}>
      <ProductIcon name="plus" size={16}/>{addLabel}
    </button>
  </section>;
}

export default function MyResumeDocument({document: resume, onSave, templateLanguage, onLanguageChange, importLink, versionLink}) {
  const siteLanguage = useLanguage();
  const language = templateLanguage || siteLanguage;
  const formId = useId();
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const original = useRef(null);
  const originalLanguage = useRef(language);
  const saveLock = useRef(false);
  const editButton = useRef(null);
  const form = useRef(null);
  const errorMessage = useRef(null);
  const editing = Boolean(draft);
  const empty = !Object.values(resume).some(value => Array.isArray(value) ? value.some(rowFilled) : filled(value));

  function start() {
    original.current = resume;
    originalLanguage.current = language;
    setDraft(resume);
    setSaved(false);
    setError('');
  }
  useEffect(() => {
    if (editing) form.current?.elements.namedItem('name')?.focus({preventScroll: true});
    else if (original.current) {
      editButton.current?.focus({preventScroll: true});
      original.current = null;
    }
  }, [editing]);
  useEffect(() => {
    if (error) errorMessage.current?.focus();
  }, [error]);

  function change(key, value) {
    setDraft(previous => ({...previous, [key]: value}));
    setError('');
  }
  async function save(event) {
    event.preventDefault();
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError('');
    try {
      await onSave(draft, original.current, originalLanguage.current);
      setDraft(null);
      setSaved(true);
    } catch (failure) {
      setError(failure?.message || '简历保存失败，请重试。');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }
  return <div className="my-resume-page">
    <header className="my-resume-page-head">
      <h1>我的简历</h1>
      <div className="my-resume-actions">
        {!editing && <>{importLink}{versionLink}</>}
        {editing ? <>
          <button type="button" disabled={saving} onClick={() => {setDraft(null); setError('');}}>取消编辑</button>
          <button type="submit" className="primary" disabled={saving} form={formId}>{saving ? '正在保存' : '保存修改'}</button>
        </> : <button className="primary" type="button" ref={editButton} onClick={start}>
          <ProductIcon name="edit" size={17} accent={false}/>编辑简历
        </button>}
      </div>
    </header>
    {!editing && <div className="my-resume-options">
      <div className="my-resume-language" role="group" aria-label="模板语言">
        <span>模板语言</span>
        {['zh', 'en'].map(value => <button type="button" key={value} disabled={saving}
          aria-label={value === 'zh' ? '中文模板' : '英文模板'}
          aria-pressed={language === value} onClick={() => onLanguageChange(value)}>
          <span translate="no" lang={value === 'zh' ? 'zh-CN' : 'en'}>{value === 'zh' ? '中文' : 'English'}</span>
        </button>)}
      </div>
      <span className="my-resume-status" role="status">{saved ? '修改已保存' : ''}</span>
    </div>}
    {!editing && <>
      {empty && <p className="my-resume-help">先上传并核对你的资料，或直接编辑简历。</p>}
      <MyResumePaper document={resume} language={language} showEmptySections/>
    </>}
    {editing && <form ref={form} id={formId} onSubmit={save} className="my-resume-form" aria-label="编辑简历内容">
      <fieldset className="my-resume-form-body" disabled={saving}>
        <section className="my-resume-editor-section">
          <h3>基本信息</h3>
          <Fields fields={contactFields} data={draft} change={change}/>
        </section>
        <EntryList rows={draft.education} sectionTitle="教育背景" rowTitle="教育经历" fields={educationFields}
          addLabel="添加教育经历" onChange={rows => change('education', rows)}/>
        <EntryList rows={draft.projects} sectionTitle="项目" rowTitle="项目经历" fields={projectFields}
          addLabel="添加项目" onChange={rows => change('projects', rows)}/>
        <section className="my-resume-editor-section">
          <h3>技能</h3><Fields fields={skillsFields} data={draft} change={change}/>
        </section>
        <section className="my-resume-editor-section">
          <h3>个人简介</h3>
          <textarea aria-label="个人简介" name="summary" value={draft.summary} rows={4} onChange={event => change('summary', event.target.value)}/>
        </section>
      </fieldset>
      {error && <p className="notice" ref={errorMessage} tabIndex={-1} role="alert">{error}</p>}
      <div className="my-resume-form-footer">
        <button type="button" disabled={saving} onClick={() => {setDraft(null); setError('');}}>取消编辑</button>
        <button type="submit" className="primary" disabled={saving}>{saving ? '正在保存' : '保存修改'}</button>
      </div>
    </form>}
  </div>;
}
