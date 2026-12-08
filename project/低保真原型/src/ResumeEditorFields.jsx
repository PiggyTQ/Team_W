import React from 'react';
import {assessmentEducationPath} from './assessment-hub-model';
import {educationBackgroundNotes, educationFacts} from './completion-model';
import {contactFields} from './material-review-model';
import {confirmedResumeProfile, resumeFactSection, resumeModules} from './resume-content-model';
import {orderedResumeFacts, selectResumeFact} from './report-studio-model';
import {displayPublicText, useLanguage} from './i18n/render';

const contactDetails = Object.entries(contactFields);
const experienceSections = resumeModules.filter(({id}) => id !== 'profile' && id !== 'education');

export function ResumePersonalFields({s, draft, change, link, job}) {
  const profile = confirmedResumeProfile(s);
  return <div className="resume-personal-fields">
    <div className="resume-field-grid">
      <label className="field">
        <span>简历显示姓名</span>
        <input name="name" autoComplete="off" value={draft.name}
          placeholder={(draft.includeProfile && profile?.name) || '填写姓名'}
          onChange={event => change({name: event.target.value})}/>
      </label>
      <label className="field">
        <span>目标岗位</span>
        <select name="target" value={draft.target} title={job?.title} onChange={event => change({target: event.target.value, tailoring: {}})}>
          <option value="">通用简历</option>
          {draft.target && !job && <option value={draft.target}>原岗位已不可用，请重新选择</option>}
          {s.jobs.map(item => <option key={item.id} value={item.id} translate="no">{item.title}</option>)}
        </select>
      </label>
    </div>
    <section className="resume-field-card" aria-label="简历联系资料">
      <header className="resume-field-card-header">
        <h4>简历联系资料</h4>
        <div className="resume-source-tools">
          {link('/assessment?tab=资料经历&resumeSection=profile', profile ? '修改联系资料 →' : '补充联系资料 →')}
        </div>
      </header>
      <label className="check resume-contact-choice">
        <input type="checkbox" checked={Boolean(profile && draft.includeProfile)} disabled={!profile}
          onChange={event => change({includeProfile: event.target.checked})}/>
        <span>使用已确认的联系资料</span>
      </label>
      <dl className="resume-profile-details">
        {contactDetails.filter(([key]) => key !== 'name' || profile?.name).map(([key, label]) => <div key={key}>
          <dt>{label}</dt>
          <dd>{profile?.[key] ? <span translate="no">{profile[key]}</span> : '未提供'}</dd>
        </div>)}
      </dl>
    </section>
  </div>;
}

export function ResumeEducationFields({s, draft, change, link}) {
  const education = educationFacts(s);
  const notes = educationBackgroundNotes(s.educationBackground, displayPublicText);
  return <div className="resume-education-fields">
    <div className="resume-field-card-header">
      <h4>已确认学历记录</h4>
      <div className="resume-source-tools">
        {link('/assessment?tab=资料经历&resumeSection=education', education.length ? '管理学历资料 →' : '添加学历资料 →')}
      </div>
    </div>
    {education.length ? <ul className="resume-material-list">
      {education.map(item => <li className="resume-material-card" key={item.id}>
        <label className="resume-material-choice">
          <input type="checkbox" name="education" value={item.id} checked={draft.educationIds.includes(item.id)}
            onChange={event => change({educationIds: event.target.checked
              ? [...draft.educationIds, item.id]
              : draft.educationIds.filter(id => id !== item.id)})}/>
          <span>
            <strong translate="no">{item.school}</strong>
            <small>{item.major ? <span translate="no">{item.major}</span> : '专业未提供'}{' · '}{item.degree || '学历未提供'}</small>
            {(item.start || item.end || item.ongoing) && <small>{item.start || '时间未知'} — {item.ongoing ? '在读' : item.end || '时间未知'}</small>}
          </span>
        </label>
      </li>)}
    </ul> : <div className="resume-empty-fields">
      <p>暂无已确认的学历记录。核对学校、专业和就读时间后，即可选入简历。</p>
    </div>}
    {notes.length > 0 && <div className="resume-empty-fields resume-education-notes">
      <div className="resume-field-card-header">
        <h4>个人评估中的学历备注</h4>
        {link(assessmentEducationPath, '编辑原有学历备注 →')}
      </div>
      <ul>{notes.map(({id, summary}) => <li key={id}><bdi translate="no">{summary}</bdi></li>)}</ul>
      <p>请核对备注并添加为教育经历，即可选入简历。</p>
    </div>}
  </div>;
}

export function ResumeProjectFields({s, draft, change, link, onInspect, onReorder}) {
  const en = useLanguage() === 'en';
  const experiences = orderedResumeFacts(s, draft);
  const selected = new Set(draft.claimIds);
  const groups = new Map();
  for (const experience of experiences) {
    if (!selected.has(experience.id)) continue;
    const section = resumeFactSection(experience, draft.placements);
    const preceding = groups.get(section) || [];
    groups.set(section, [...preceding, experience.id]);
  }

  return <div className="resume-project-fields">
    <div className="resume-field-card-header">
      <h4>已确认经历</h4>
      <div className="resume-source-tools">
        {link('/assessment?tab=资料经历&resumeSection=projects&resumeType=课程项目', '补充项目经历 →')}
      </div>
    </div>
    {experiences.length ? <ul className="resume-material-list">
      {experiences.map(experience => {
        const checked = selected.has(experience.id);
        const section = resumeFactSection(experience, draft.placements);
        const siblings = groups.get(section) || [];
        const position = siblings.indexOf(experience.id);
        return <li className="resume-material-card" key={experience.id}>
          <label className="resume-material-choice">
            <input type="checkbox" name="claims" value={experience.id} checked={checked}
              onChange={event => {
                const {claimIds, tailoring} = selectResumeFact(draft, experience.id, event.target.checked);
                change({claimIds, tailoring});
              }}/>
            <span>
              <strong translate="no">{experience.title}</strong>
              {experience.type && <small>{experience.type}</small>}
            </span>
          </label>
          {experience.contribution && <p className="resume-project-contribution" translate="no">{experience.contribution}</p>}
          {checked && <div className="resume-material-tools">
            <label className="field">
              <span>归入板块</span>
              <select aria-label={(en ? 'Place in section: ' : '归类：') + experience.title} value={section}
                onChange={event => change({placements: {...draft.placements, [experience.id]: event.target.value}})}>
                {experienceSections.map(({id, title}) => <option key={id} value={id}>{title}</option>)}
              </select>
            </label>
            <div className="resume-project-actions">
              <button type="button" onClick={event => onInspect(experience.id, event)}>查看原文依据</button>
              {siblings.length > 1 && <div className="output-resume-order">
                <button type="button" aria-label={(en ? 'Move experience up: ' : '上移经历：') + experience.title} disabled={position === 0}
                  onClick={() => onReorder(experience.id, -1)}>上移</button>
                <button type="button" aria-label={(en ? 'Move experience down: ' : '下移经历：') + experience.title} disabled={position === siblings.length - 1}
                  onClick={() => onReorder(experience.id, 1)}>下移</button>
              </div>}
            </div>
          </div>}
        </li>;
      })}
    </ul> : <div className="resume-empty-fields">
      <p>暂无已确认的项目或实践经历。材料确认后即可选入简历。</p>
    </div>}
  </div>;
}
