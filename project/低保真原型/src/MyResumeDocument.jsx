import React, {useCallback, useEffect, useId, useLayoutEffect, useRef, useState} from 'react';
import {apiRequest, SERVER_AUTH} from './auth-client';
import {authMessage} from './auth-contract';
import {useLanguage} from './i18n/render';
import english from './i18n/my-resume-en.json';
import {hasMyResumeContent} from './my-resume-model';
import {resumeContactFields} from './resume-contact-fields';
import {diffResumeText} from './resume-text-diff';
import {readResumePhoto} from './resume-photo-upload';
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
  ['skills', '专业技能', true], ['certifications', '证书或资格', true],
];

const caption = (label, language) => language === 'en' ? english[label] : label;
const filled = value => typeof value === 'string' && Boolean(value.trim());
const rewriteTextLimit = 4000;
const staleRewrite = {status: 'notice', message: '你已编辑此项，本次润色结果未应用。'};
const rowFilled = row => Object.entries(row).some(([key, value]) => key !== 'id' && filled(value));
const lines = value => (value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);

function Bullets({items}) {
  if (!items.length) return null;
  return <ul className="my-resume-bullets" translate="no">{items.map((item, index) =>
    <li key={index} translate="no">{item}</li>)}</ul>;
}

function ResumePhoto({photo, language}) {
  return <div className="my-resume-photo" translate="no">
    {photo ? <img src={photo} alt={caption('个人照片', language)} width={240} height={320}/> :
      <span>{caption('待上传照片', language)}</span>}
  </div>;
}

/** The same document is used for the workspace view and the saved, printable copy. */
export function MyResumePaper({document: resume, language = 'zh', showEmptySections = false}) {
  const title = label => caption(label, language);
  const contacts = resumeContactFields(resume);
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
      {contacts.length > 0 && <dl className="my-resume-contacts">
        {contacts.map(({key, label, icon, value}) => <div key={key} data-contact={key}>
          <dt translate="no"><ProductIcon name={icon} size={15} accent={false}/>{title(label)}</dt>
          <dd translate="no">{value}</dd>
        </div>)}
      </dl>}
      {(resume.photo || showEmptySections) && <ResumePhoto photo={resume.photo} language={language}/>}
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

function ResumeRewritePreview({id, changes, label, description, previewRef}) {
  return <div ref={previewRef} className="my-resume-rewrite-preview" id={id} role="region" tabIndex={0}
    aria-label={label} aria-describedby={description} translate="no">
    {changes.map(({kind, text}, index) => {
      if (kind === 'removed') return <del key={index} translate="no">{text}</del>;
      if (kind === 'added') return <ins key={index} translate="no">{text}</ins>;
      return <span key={index} translate="no">{text}</span>;
    })}
  </div>;
}

function ResumeRewriteField({name, value, field, label, language, onChange, trackRewrite, rows = 2, showLabel = true}) {
  const id = useId();
  const [view, setView] = useState({});
  const request = useRef(null);
  const input = useRef(null);
  const wand = useRef(null);
  const preview = useRef(null);
  const nextFocus = useRef(null);
  const fieldLabel = caption(label, language);
  const action = caption('AI 润色', language);
  const statusId = id + '-rewrite-status';
  const previewId = id + '-rewrite-preview';
  const pending = view.status === 'pending';
  const proposal = view.proposal?.original === value ? view.proposal : null;
  const message = view.code ? authMessage(view.code, language) : caption(view.message, language);
  const quietStatus = proposal || view.status === 'done' || view.status === 'rejected';

  useLayoutEffect(() => {
    nextFocus.current?.current?.focus();
    nextFocus.current = null;
  }, [proposal]);

  useEffect(() => () => {
    const active = request.current;
    if (!active) return;
    request.current = null;
    active.controller.abort();
    trackRewrite(active, false);
  }, [trackRewrite]);

  useEffect(() => {
    if (view.proposal && !proposal) setView(current => current === view ? staleRewrite : current);
  }, [proposal, view]);

  async function rewrite() {
    if (request.current || proposal) return;
    const text = input.current?.value ?? value;
    if (!filled(text)) {
      setView({status: 'notice', message: '请先填写此项内容。'});
      return;
    }
    if (!SERVER_AUTH) {
      setView({status: 'notice', message: '请在完整网站中使用 AI 润色。'});
      return;
    }
    if (text.trim().length > rewriteTextLimit) {
      setView({status: 'notice', message: '此项内容超过 4000 字符，请缩短后再试。'});
      return;
    }

    const active = {controller: new AbortController(), edited: false};
    request.current = active;
    trackRewrite(active, true);
    setView({status: 'pending', message: '正在润色…'});
    try {
      const result = await apiRequest('/api/resume/rewrite', {data: {field, text}, signal: active.controller.signal});
      if (active.controller.signal.aborted) return;
      if (active.edited || input.current?.value !== text) {
        setView(staleRewrite);
        return;
      }
      if (!filled(result?.text) || result.text.trim().length > rewriteTextLimit) {
        setView({status: 'error', message: '润色失败，原文已保留。'});
        return;
      }
      const revised = result.text.trim();
      if (revised === text.trim()) {
        setView({status: 'notice', message: '润色前后内容一致。'});
        return;
      }
      if (document.activeElement === wand.current || document.activeElement === input.current) nextFocus.current = preview;
      setView({status: 'review', message: '删除文字带删除线，新增文字以绿色标出。',
        proposal: {original: value, text, revised, changes: diffResumeText(text, revised)}});
    } catch (error) {
      if (active.controller.signal.aborted) return;
      if (error.code === 'AI_UNSUPPORTED_FACT') {
        setView({status: 'error', message: '润色结果含有原文不支持的数字，原文已保留。'});
      } else if (error.code === 'AI_INVALID_RESPONSE') {
        setView({status: 'error', message: '润色失败，原文已保留。'});
      } else if (error.status === 404) setView({status: 'error', message: '简历润色服务暂不可用，请更新网站服务后重试。'});
      else setView({status: 'error', code: error.code || 'SERVICE_UNAVAILABLE'});
    } finally {
      if (request.current === active) {
        request.current = null;
        trackRewrite(active, false);
      }
    }
  }

  function edit(event) {
    if (request.current) request.current.edited = true;
    else if (view.proposal) setView(staleRewrite);
    else if (view.status) setView({});
    onChange(event.target.value);
  }

  function applyRewrite() {
    nextFocus.current = input;
    if (!proposal || input.current?.value !== proposal.text) {
      setView(staleRewrite);
    } else {
      onChange(current => current === proposal.original ? proposal.revised : current);
      setView({status: 'done', message: '已应用润色。'});
    }
  }

  function rejectRewrite() {
    nextFocus.current = wand;
    setView({status: 'rejected', message: '已保留原文。'});
  }

  function handleReviewKey(event) {
    if (!proposal || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    rejectRewrite();
  }

  return <div className="my-resume-field-wide my-resume-guided-field" translate="no">
    <label htmlFor={id} className={showLabel ? undefined : 'sr-only'} translate="no">{fieldLabel}</label>
    <div className="my-resume-guided-input" onKeyDown={handleReviewKey}>
      <div className="my-resume-rewrite-input">
        <textarea ref={input} id={id} name={name} value={value} onChange={edit} rows={rows}
          aria-hidden={proposal ? true : undefined} aria-describedby={message ? statusId : undefined} translate="no"/>
        {proposal && <ResumeRewritePreview id={previewId} changes={proposal.changes} previewRef={preview}
          label={fieldLabel + ' · ' + caption('润色对比', language)} description={statusId}/>}
      </div>
      {proposal ? <div className="my-resume-rewrite-actions">
        <button type="button" data-rewrite-action="accept" aria-controls={previewId}
          aria-label={caption('应用润色', language)} title={caption('应用润色', language)} translate="no" onClick={applyRewrite}>
          <ProductIcon name="check" size={20} accent={false}/>
        </button>
        <button type="button" data-rewrite-action="reject" aria-controls={previewId}
          aria-label={caption('保留原文', language)} title={caption('保留原文', language)} translate="no" onClick={rejectRewrite}>
          <ProductIcon name="close" size={20} accent={false}/>
        </button>
      </div> : <button ref={wand} type="button" className="my-resume-field-wand" aria-label={action + ' · ' + fieldLabel}
          title={caption('将此字段发送给 DeepSeek 润色', language)} aria-busy={pending} aria-disabled={pending}
          translate="no" onClick={rewrite}>
          <ProductIcon name="wand" size={20} accent={false}/>
        </button>}
    </div>
    <p className={'my-resume-field-status' + (quietStatus ? ' sr-only' : '')} id={statusId} role="status" data-status={view.status}
      translate="no">{message}</p>
  </div>;
}

function Fields({fields, data, change, language, prefix = '', trackRewrite}) {
  return <div className="my-resume-fields">{fields.map(([key, label, long]) => {
    if (trackRewrite && long) {
      return <ResumeRewriteField key={key} name={prefix + key} field={key} label={label}
        language={language} value={data[key] ?? ''} onChange={value => change(key, value)} trackRewrite={trackRewrite}/>;
    }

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

function EntryList({rows, fields, section, sectionTitle, rowTitle, addLabel, language, onChange, trackRewrite}) {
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
    onChange(current => [...current, {id, ...Object.fromEntries(fields.map(([key]) => [key, '']))}]);
  }
  function remove(id, index) {
    focusId.current = rows[index + 1]?.id || rows[index - 1]?.id || 'add';
    onChange(current => current.filter(row => row.id !== id));
  }
  return <section ref={list} className="my-resume-editor-section" data-resume-section={section} tabIndex={-1}>
    <h3 translate="no">{caption(sectionTitle, language)}</h3>
    {trackRewrite && SERVER_AUTH && <p className="my-resume-rewrite-note" translate="no">
      {caption('点击魔法棒，会将对应文本发送给 DeepSeek 润色。', language)}
    </p>}
    {rows.map((row, index) => <fieldset data-edit-row={row.id} key={row.id}>
      <legend translate="no">{caption(rowTitle, language)} {index + 1}</legend>
      <Fields fields={fields} data={row} prefix={row.id + '-'} language={language} trackRewrite={trackRewrite}
        change={(key, value) => onChange(current => current.map(item => item.id === row.id ?
          {...item, [key]: typeof value === 'function' ? value(item[key]) : value} : item))}/>
      <button type="button" className="my-resume-remove" onClick={() => remove(row.id, index)} translate="no">
        <ProductIcon name="trash" size={15} accent={false}/>{caption('移除', language)}<span className="sr-only"> {caption(rowTitle, language)} {index + 1}</span>
      </button>
    </fieldset>)}
    <button type="button" className="my-resume-add" ref={addButton} onClick={add} translate="no">
      <ProductIcon name="plus" size={16}/>{caption(addLabel, language)}
    </button>
  </section>;
}

function MyResumeForm({document: resume, onSave, onSaved, templateLanguage, initialSection, renderHeader, renderDownload}) {
  const siteLanguage = useLanguage();
  const title = label => caption(label, siteLanguage);
  const formId = useId();
  const [edit, setEdit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [pendingRewrites, setPendingRewrites] = useState(0);
  const rewriteRequests = useRef(new Set());
  const trackRewrite = useCallback((request, active) => {
    if (active) rewriteRequests.current.add(request);
    else rewriteRequests.current.delete(request);
    setPendingRewrites(rewriteRequests.current.size);
  }, []);
  const saveLock = useRef(false);
  const photoLock = useRef(false);
  const photoInput = useRef(null);
  const form = useRef(null);
  const errorMessage = useRef(null);
  const draft = edit?.draft || resume;

  useEffect(() => {
    if (initialSection) {
      const section = Array.from(form.current.querySelectorAll('[data-resume-section]'))
        .find(element => element.dataset.resumeSection === initialSection);
      section?.scrollIntoView({block: 'start'});
      section?.focus({preventScroll: true});
    }
  }, [initialSection]);
  useEffect(() => {
    if (error) errorMessage.current?.focus();
  }, [error]);

  function change(key, value) {
    setEdit(previous => {
      const current = previous?.draft || resume;
      const next = typeof value === 'function' ? value(current[key]) : value;
      if (next === current[key]) return previous;
      return {original: previous?.original || resume, language: previous?.language || templateLanguage,
        draft: {...current, [key]: next}};
    });
    setError('');
  }

  async function uploadPhoto(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || photoLock.current || saveLock.current) return;
    photoLock.current = true;
    setLoadingPhoto(true);
    setPhotoError('');
    try {
      change('photo', await readResumePhoto(file));
    } catch (failure) {
      setPhotoError(failure?.message || '无法读取这张照片，请换一张图片。');
    } finally {
      photoLock.current = false;
      setLoadingPhoto(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    if (saveLock.current || photoLock.current || rewriteRequests.current.size) return;
    saveLock.current = true;
    setSaving(true);
    setError('');
    try {
      await onSave(draft, edit?.original || resume, edit?.language || templateLanguage);
      setEdit(null);
      onSaved();
    } catch (failure) {
      setError(failure?.message || '简历保存失败，请重试。');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  const disabled = saving || loadingPhoto;
  const saveButton = <button type="submit" className="primary resume-save-and-view" disabled={disabled || pendingRewrites > 0} form={formId} translate="no">
    {title(saving ? '正在保存' : '保存修改并查看简历')}
  </button>;
  const uploadButton = <button type="button" disabled={disabled} onClick={() => photoInput.current?.click()} translate="no">
    {title(loadingPhoto ? '正在读取照片…' : '上传个人照片')}
  </button>;

  return <>
    {renderHeader(<>{uploadButton}{saveButton}{renderDownload(draft, edit?.language || templateLanguage, loadingPhoto || pendingRewrites > 0)}</>)}
    <form ref={form} id={formId} onSubmit={save} className="my-resume-form" aria-label={title('编辑简历内容')} translate="no">
      <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        hidden disabled={disabled} data-resume-photo-input="" onChange={uploadPhoto}/>
      <fieldset className="my-resume-form-body" disabled={saving}>
        <section className="my-resume-editor-section" data-resume-section="profile" tabIndex={-1}>
          <h3 translate="no">{title('基本信息')}</h3>
          <div className="my-resume-contact-grid">
            <Fields fields={contactFields} data={draft} language={siteLanguage} change={change}/>
            <div className="my-resume-portrait">
              <ResumePhoto photo={draft.photo} language={siteLanguage}/>
              {draft.photo && <button className="my-resume-remove-photo" type="button" disabled={disabled} translate="no"
                onClick={() => {change('photo', ''); setPhotoError('');}}>{title('移除照片')}</button>}
            </div>
          </div>
          {photoError && <p className="my-resume-photo-error" role="alert" translate="no">
            {title(photoError) || title('无法读取这张照片，请换一张图片。')}
          </p>}
        </section>
        <EntryList rows={draft.education} section="education" sectionTitle="教育背景" rowTitle="教育经历" fields={educationFields}
          addLabel="添加教育经历" language={siteLanguage} onChange={rows => change('education', rows)}/>
        <EntryList rows={draft.projects} section="projects" sectionTitle="项目" rowTitle="项目经历" fields={projectFields}
          addLabel="添加项目" language={siteLanguage} onChange={rows => change('projects', rows)} trackRewrite={trackRewrite}/>
        <section className="my-resume-editor-section" data-resume-section="skills" tabIndex={-1}>
          <h3 translate="no">{title('技能')}</h3><Fields fields={skillsFields} data={draft} language={siteLanguage} change={change}/>
        </section>
        <section className="my-resume-editor-section" data-resume-section="summary" tabIndex={-1}>
          <h3 translate="no">{title('个人简介')}</h3>
          <ResumeRewriteField name="summary" field="summary" label="个人简介" language={siteLanguage}
            value={draft.summary} rows={4} showLabel={false} onChange={value => change('summary', value)} trackRewrite={trackRewrite}/>
        </section>
      </fieldset>
      {error && <p className="notice" ref={errorMessage} tabIndex={-1} role="alert">{error}</p>}
    </form>
  </>;
}

export default function MyResumeDocument({document: resume, onSave, templateLanguage, onLanguageChange,
  importLink, versionLink, headingRef, editing, onEdit, onCloseEditor, initialSection, renderDownload}) {
  const siteLanguage = useLanguage();
  const language = templateLanguage || siteLanguage;
  const [saved, setSaved] = useState(false);
  const returnFocus = useRef(false);
  const empty = !hasMyResumeContent(resume);

  function start() {
    setSaved(false);
    onEdit();
  }
  function stop() {
    returnFocus.current = true;
    onCloseEditor();
  }
  useEffect(() => {
    if (!editing && returnFocus.current) {
      returnFocus.current = false;
      headingRef.current?.focus({preventScroll: true});
    }
  }, [editing, headingRef]);

  const renderHeader = actions => <div className="my-resume-actions my-resume-page-head">{actions}</div>;

  return <div className="my-resume-page" data-resume-view={editing?'edit':'paper'}>
    {editing ? <MyResumeForm document={resume} onSave={onSave}
      onSaved={() => {setSaved(true); stop();}} templateLanguage={language} initialSection={initialSection}
      renderHeader={actions=>renderHeader(<>{importLink}{actions}</>)} renderDownload={renderDownload}/> : <>
      {renderHeader(<>{importLink}{versionLink}
        <button className="primary" type="button" onClick={start}>
          <ProductIcon name="edit" size={17} accent={false}/>编辑简历
        </button>
      </>)}
      <div className="my-resume-options">
        <div className="my-resume-language" role="group" aria-label="模板语言">
          <span>模板语言</span>
          {['zh', 'en'].map(value => <button type="button" key={value}
            aria-label={value === 'zh' ? '中文模板' : '英文模板'}
            aria-pressed={language === value} onClick={() => onLanguageChange(value)}>
            <span translate="no" lang={value === 'zh' && siteLanguage === 'zh' ? 'zh-CN' : 'en'}>
              {value === 'en' ? 'English' : siteLanguage === 'en' ? 'Chinese' : '中文'}
            </span>
          </button>)}
        </div>
        <span className="my-resume-status" role="status">{saved ? '修改已保存' : ''}</span>
      </div>
      {empty && <p className="my-resume-help">先上传并核对你的资料，或直接编辑简历。</p>}
      <MyResumePaper document={resume} language={language} showEmptySections/>
    </>}
  </div>;
}
