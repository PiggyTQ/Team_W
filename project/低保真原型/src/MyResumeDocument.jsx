import React, {useEffect, useId, useRef, useState} from 'react';
import {useLanguage} from './i18n/render';
import english from './i18n/my-resume-en.json';
import {hasMyResumeContent} from './my-resume-model';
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

function Fields({fields, data, change, language, prefix = ''}) {
  return <div className="my-resume-fields">{fields.map(([key, label, long]) => {
    const props = {
      name: prefix + key,
      value: data[key] ?? '',
      onChange: event => change(key, event.target.value),
    };
    return <label className={long ? 'my-resume-field-wide' : undefined} key={key}>
      <span translate="no">{caption(label, language)}</span>
      {long ? <textarea {...props} rows={key === 'summary' ? 4 : 2}/> :
        <input {...props} type={key === 'phone' ? 'tel' : 'text'} inputMode={key === 'email' ? 'email' : undefined}/>}
    </label>;
  })}</div>;
}

function EntryList({rows, fields, section, sectionTitle, rowTitle, addLabel, language, onChange}) {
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
  return <section ref={list} className="my-resume-editor-section" data-resume-section={section} tabIndex={-1}>
    <h3 translate="no">{caption(sectionTitle, language)}</h3>
    {rows.map((row, index) => <fieldset data-edit-row={row.id} key={row.id}>
      <legend translate="no">{caption(rowTitle, language)} {index + 1}</legend>
      <Fields fields={fields} data={row} prefix={row.id + '-'} language={language} change={(key, value) =>
        onChange(rows.map(item => item.id === row.id ? {...item, [key]: value} : item))}/>
      <button type="button" className="my-resume-remove" onClick={() => remove(row.id, index)} translate="no">
        <ProductIcon name="trash" size={15} accent={false}/>{caption('移除', language)}<span className="sr-only"> {caption(rowTitle, language)} {index + 1}</span>
      </button>
    </fieldset>)}
    <button type="button" className="my-resume-add" ref={addButton} onClick={add} translate="no">
      <ProductIcon name="plus" size={16}/>{caption(addLabel, language)}
    </button>
  </section>;
}

export function MyResumeForm({document: resume, onSave, onCancel, onSaved, templateLanguage, initialSection, focusName, renderHeader, renderAfterForm}) {
  const siteLanguage = useLanguage();
  const title = label => caption(label, siteLanguage);
  const formId = useId();
  const [edit, setEdit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const saveLock = useRef(false);
  const form = useRef(null);
  const errorMessage = useRef(null);
  const draft = edit?.draft || resume;

  useEffect(() => {
    if (initialSection) {
      const section = Array.from(form.current.querySelectorAll('[data-resume-section]'))
        .find(element => element.dataset.resumeSection === initialSection);
      section?.scrollIntoView({block: 'start'});
      section?.focus({preventScroll: true});
    } else if (focusName) {
      form.current.elements.namedItem('name')?.focus({preventScroll: true});
    }
  }, [focusName, initialSection]);
  useEffect(() => {
    if (error) errorMessage.current?.focus();
  }, [error]);

  function change(key, value) {
    setEdit(previous => ({
      original: previous?.original || resume,
      language: previous?.language || templateLanguage,
      draft: {...(previous?.draft || resume), [key]: value},
    }));
    setSaved(false);
    setError('');
  }

  function cancel() {
    setEdit(null);
    setSaved(false);
    setError('');
    onCancel?.();
  }

  async function save(event) {
    event.preventDefault();
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError('');
    try {
      await onSave(draft, edit?.original || resume, edit?.language || templateLanguage);
      setEdit(null);
      setSaved(true);
      onSaved?.();
    } catch (failure) {
      setError(failure?.message || '简历保存失败，请重试。');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  const actions = <>
    <button type="button" disabled={saving} onClick={cancel} translate="no">{title('取消编辑')}</button>
    <button type="submit" className="primary" disabled={saving} form={formId} translate="no">{title(saving ? '正在保存' : '保存修改')}</button>
  </>;

  return <>
    {renderHeader?.(actions)}
    <form ref={form} id={formId} onSubmit={save} className="my-resume-form" aria-label={title('编辑简历内容')} translate="no">
      <fieldset className="my-resume-form-body" disabled={saving}>
        <section className="my-resume-editor-section" data-resume-section="profile" tabIndex={-1}>
          <h3 translate="no">{title('基本信息')}</h3>
          <Fields fields={contactFields} data={draft} language={siteLanguage} change={change}/>
        </section>
        <EntryList rows={draft.education} section="education" sectionTitle="教育背景" rowTitle="教育经历" fields={educationFields}
          addLabel="添加教育经历" language={siteLanguage} onChange={rows => change('education', rows)}/>
        <EntryList rows={draft.projects} section="projects" sectionTitle="项目" rowTitle="项目经历" fields={projectFields}
          addLabel="添加项目" language={siteLanguage} onChange={rows => change('projects', rows)}/>
        <section className="my-resume-editor-section" data-resume-section="skills" tabIndex={-1}>
          <h3 translate="no">{title('技能')}</h3><Fields fields={skillsFields} data={draft} language={siteLanguage} change={change}/>
        </section>
        <section className="my-resume-editor-section" data-resume-section="summary" tabIndex={-1}>
          <h3 translate="no">{title('个人简介')}</h3>
          <textarea aria-label={title('个人简介')} name="summary" value={draft.summary} rows={4} onChange={event => change('summary', event.target.value)} translate="no"/>
        </section>
      </fieldset>
      {error && <p className="notice" ref={errorMessage} tabIndex={-1} role="alert">{error}</p>}
      <div className="my-resume-form-footer">
        {!onSaved && <span className="my-resume-status" role="status" translate="no">{saved ? title('修改已保存') : ''}</span>}
        {actions}
      </div>
    </form>
    {renderAfterForm?.(draft, edit?.language || templateLanguage)}
  </>;
}

export default function MyResumeDocument({document: resume, onSave, templateLanguage, onLanguageChange, importLink, versionLink}) {
  const siteLanguage = useLanguage();
  const language = templateLanguage || siteLanguage;
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const editButton = useRef(null);
  const returnFocus = useRef(false);
  const empty = !hasMyResumeContent(resume);

  function start() {
    setSaved(false);
    setEditing(true);
  }
  function stop() {
    returnFocus.current = true;
    setEditing(false);
  }
  useEffect(() => {
    if (!editing && returnFocus.current) {
      returnFocus.current = false;
      editButton.current?.focus({preventScroll: true});
    }
  }, [editing]);

  const renderHeader = actions => <header className="my-resume-page-head">
    <h1>我的简历</h1>
    <div className="my-resume-actions">{actions}</div>
  </header>;

  return <div className="my-resume-page">
    {editing ? <MyResumeForm document={resume} onSave={onSave} onCancel={stop}
      onSaved={() => {setSaved(true); stop();}} templateLanguage={language} focusName renderHeader={renderHeader}/> : <>
      {renderHeader(<>{importLink}{versionLink}
        <button className="primary" type="button" ref={editButton} onClick={start}>
          <ProductIcon name="edit" size={17} accent={false}/>编辑简历
        </button>
      </>)}
      <div className="my-resume-options">
        <div className="my-resume-language" role="group" aria-label="模板语言">
          <span>模板语言</span>
          {['zh', 'en'].map(value => <button type="button" key={value}
            aria-label={value === 'zh' ? '中文模板' : '英文模板'}
            aria-pressed={language === value} onClick={() => onLanguageChange(value)}>
            <span translate="no" lang={value === 'zh' ? 'zh-CN' : 'en'}>{value === 'zh' ? '中文' : 'English'}</span>
          </button>)}
        </div>
        <span className="my-resume-status" role="status">{saved ? '修改已保存' : ''}</span>
      </div>
      {empty && <p className="my-resume-help">先上传并核对你的资料，或直接编辑简历。</p>}
      <MyResumePaper document={resume} language={language} showEmptySections/>
    </>}
  </div>;
}
