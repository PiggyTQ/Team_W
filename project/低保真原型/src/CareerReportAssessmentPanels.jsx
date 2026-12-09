import React, {useId, useState} from 'react';
import {
  assessmentEntry, assessmentSectionLink, careerSimulationPath, interestAssessmentPath, mbtiAssessmentPath,
} from './assessment-hub-model';
import {capabilityPuzzleState} from './capability-puzzle-model';
import {educationEntryFields, educationEntryValue, educationFacts} from './completion-model';
import {getInterestGroup, getInterestType} from './interest-assessment-model';
import {getInterestAssessmentResult, interestDimensions, interestSkills} from './interest-quiz-model';
import {displayPublicText, useLanguage} from './i18n/render';
import interestCopy from './i18n/interest-quiz-copy.json';
import {assessmentCareerFor, hasProfileValue} from './profile-insights-model';
import ProductIcon from './ProductIcon';
import ReportWorkStyleSummary from './ReportWorkStyleSummary';

function CardHeading({id, icon, title, action}) {
  return <header>
    <div className="career-report-module-card-title">
      <ProductIcon name={icon} size={21} accent={false}/>
      <h3 id={id}>{title}</h3>
    </div>
    {action}
  </header>;
}

function BackgroundCard({s, link}) {
  const heading = useId();
  const confirmedEducation = educationFacts(s).filter(record => hasProfileValue(record.school));
  const earlierEducation = Object.keys(educationEntryFields).flatMap(id => {
    const value = educationEntryValue(s.educationBackground, id, displayPublicText);
    return hasProfileValue(value) ? [{id, value}] : [];
  });
  const claims = s.claims.filter(claim => claim.status === '已确认'
    && [claim.title, claim.text, claim.contribution].some(hasProfileValue));
  const awards = claims.filter(claim => claim.type === '荣誉奖项');
  const experiences = claims.filter(claim => claim.type !== '荣誉奖项');
  const hasRecords = confirmedEducation.length || earlierEducation.length || claims.length;
  const overflow = [confirmedEducation, awards, experiences].some(records => records.length > 3);

  return <section className="career-report-module-card" data-tone="warm" aria-labelledby={heading}>
    <CardHeading id={heading} icon="graduation" title="教育与经历"
      action={link(assessmentSectionLink('review'), '查看背景评估', 'career-report-module-link')}/>
    {hasRecords ? <div>
      {!!confirmedEducation.length && <dl className="career-report-module-facts">
        <div>
          <dt>已确认教育经历</dt>
          <dd><ul className="career-report-module-list">{confirmedEducation.slice(0, 3).map(record => <li key={record.id}>
            <bdi translate="no">{record.school}</bdi>
            {hasProfileValue(record.major) && <> · <bdi translate="no">{record.major}</bdi></>}
            {hasProfileValue(record.degree) && <> · {displayPublicText(record.degree)}</>}
            {record.ongoing && <> · {'在读'}</>}
          </li>)}</ul></dd>
        </div>
      </dl>}
      {!!earlierEducation.length && <ul className="career-report-module-list career-report-education-notes">
        {earlierEducation.map(({id, value}) => <li key={id}><bdi translate="no">{value}</bdi></li>)}
      </ul>}
      {(awards.length > 0 || experiences.length > 0) && <dl className="career-report-module-facts">
        {!!awards.length && <div>
          <dt>已确认奖项</dt>
          <dd><ul className="career-report-module-list">{awards.slice(0, 3).map(award => <li key={award.id}>
            {hasProfileValue(award.title) ? <bdi translate="no">{award.title}</bdi> : '未命名奖项'}
          </li>)}</ul></dd>
        </div>}
        {!!experiences.length && <div>
          <dt>已确认经历</dt>
          <dd><ul className="career-report-module-list">{experiences.slice(0, 3).map(experience => <li key={experience.id}>
            {hasProfileValue(experience.title) ? <bdi translate="no">{experience.title}</bdi> : '未命名经历'}
            {experience.origin === '合成示例' && <span className="report-status is-demo">演示资料</span>}
          </li>)}</ul></dd>
        </div>}
      </dl>}
    </div> : <div className="career-report-module-empty">
      <p>已确认的教育、奖项和经历会显示在这里。</p>
      {link(assessmentEntry, '添加教育或经历', 'button')}
    </div>}
    {overflow && <footer>{link(assessmentSectionLink('review'), '查看全部背景记录', 'career-report-module-link')}</footer>}
  </section>;
}

function SkillRecordGroup({mastered, skills}) {
  const heading = useId();

  return <section className="career-report-skill-group" data-mastered={mastered} aria-labelledby={heading}>
    <header>
      <h5 id={heading}>
        <ProductIcon name={mastered ? 'check' : 'puzzle'} size={17} accent={false}/>
        <span>{mastered ? '已掌握拼图' : '未掌握拼图'}</span>
      </h5>
      <strong className="career-report-module-count">{skills.length}</strong>
    </header>
    {skills.length ? <ul className="career-report-skill-tiles" role="list">
      {skills.map(({id, name, level}) => <li key={id}>
        <span className="career-report-skill-name">{displayPublicText(name)}</span>
        <span className="career-report-skill-level">{displayPublicText(level)}</span>
      </li>)}
    </ul> : <p>{mastered ? '暂无已掌握技能。' : '此方向的技能均已掌握。'}</p>}
  </section>;
}

function SkillsCard({s, passedSkills, link}) {
  const heading = useId();
  const language = useLanguage();
  const career = assessmentCareerFor(s);
  const {skills, recordedCount} = capabilityPuzzleState(career.id, s.preferences);
  const mastered = skills.filter(skill => skill.selfRating === true);
  const unmastered = skills.filter(skill => skill.selfRating !== true);

  return <section className="career-report-module-card" data-tone="blue" aria-labelledby={heading}>
    <CardHeading id={heading} icon="puzzle" title="技能记录"
      action={link(assessmentSectionLink('analysis'), '查看能力评估', 'career-report-module-link')}/>
    <div className="career-report-skill-heading">
      <h4>能力拼图记录</h4>
      <span>{displayPublicText(career.name)}</span>
    </div>
    <div className="career-report-skill-groups">
      <SkillRecordGroup mastered skills={mastered}/>
      <SkillRecordGroup mastered={false} skills={unmastered}/>
    </div>
    {!!passedSkills.length && <>
      <h4><span>已通过的技能检验</span>{' '}<span className="career-report-module-count">{passedSkills.length}</span></h4>
      <ul className="career-report-module-list">{passedSkills.slice(0, 3).map(skill => <li key={skill.id}>
        {link(skill.to + '&from=report', skill.title[language], 'career-report-module-link')}
        <time dateTime={skill.date}>{skill.date}</time>
      </li>)}</ul>
    </>}
    {!recordedCount && !passedSkills.length && <div className="career-report-module-empty">
      <p>在能力评估记录技能，或到技能树完成检验。</p>
      {link(careerSimulationPath, '开始能力测评', 'button')}
    </div>}
  </section>;
}

export function CareerReportAbilityPanel({s, evidence, link}) {
  return <div className="career-report-module-grid" data-layout="ability">
    <SkillsCard s={s} passedSkills={evidence?.passedSkills || []} link={link}/>
    <BackgroundCard s={s} link={link}/>
  </div>;
}

function InterestDetails({result, language, active, accountId}) {
  const locale = language === 'en' ? 1 : 0;
  const [expanded, setExpanded] = useState(false);
  return <details className="career-report-module-detail" onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>查看工作方式和技能自评</summary>
    <div className="career-report-module-grid">
      <div>
        <h3>{interestCopy.styles[locale]}</h3>
        <ReportWorkStyleSummary {...{result, language, accountId}} active={active && expanded}/>
      </div>
      <div>
        <h3>{interestCopy.skills[locale]}</h3>
        <dl className="career-report-module-facts">{interestSkills.map(({id, label}) => {
          const {rating} = result.skills.find(answer => answer.id === id);
          return <div key={id}>
            <dt>{label[language]}</dt>
            <dd>{interestCopy.skillLevels[locale][rating]}</dd>
          </div>;
        })}</dl>
      </div>
    </div>
  </details>;
}

export function CareerReportInterestPanel({s, link, active, accountId}) {
  const profileHeading = useId();
  const scoresHeading = useId();
  const language = useLanguage();
  const locale = language === 'en' ? 1 : 0;
  const preferences = s.preferences ?? {};
  const result = getInterestAssessmentResult(preferences.interestAssessment);
  const earlierType = !result && getInterestType(preferences.interestType);
  const earlierGroup = !result && (earlierType?.group || getInterestGroup(preferences.interestGroup));
  const hasOwnInterest = hasProfileValue(preferences.interest);
  const primary = result && interestDimensions[result.code[0]];

  return <>
    <div className="career-report-module-grid" data-layout={result ? 'interest' : 'single'}>
      <section className="career-report-module-card" data-tone="warm" aria-labelledby={profileHeading}>
        <CardHeading id={profileHeading} icon="heart" title={interestCopy.resultTitle[locale]}
          action={result && link(assessmentSectionLink('profile'), '查看爱好评估', 'career-report-module-link')}/>
        {primary ? <>
          <p>霍兰德兴趣代码</p>
          <div className="career-report-interest-type"><strong>{result.code}</strong><span>{primary.label[language]}</span></div>
          <p>{primary.description[language]}</p>
          <h4>{interestCopy.directionsTitle[locale]}</h4>
          <ul className="career-report-interest-directions">{primary.directions.map(direction =>
            <li key={direction.en}>{direction[language]}</li>)}</ul>
        </> : <div className="career-report-module-empty">
          <p>还没有保存霍兰德测评结果。</p>
          <p>完成兴趣测评后，可在这里查看六类兴趣得分与工作方式偏好。</p>
          {link(interestAssessmentPath, interestCopy.entryAction[locale], 'button primary')}
        </div>}
        {(hasOwnInterest || earlierGroup) && <dl className="career-report-module-facts">
          {hasOwnInterest && <div><dt>自填兴趣</dt><dd><bdi translate="no">{preferences.interest}</bdi></dd></div>}
          {earlierGroup && <div>
            <dt>以往的工作偏好</dt>
            <dd>{earlierType && <>{earlierType.id} · </>}{displayPublicText(earlierGroup.name)}</dd>
            <dd>{displayPublicText(earlierGroup.preference)}</dd>
            <dd>{link(mbtiAssessmentPath, '查看过往偏好测评', 'career-report-module-link')}</dd>
          </div>}
        </dl>}
      </section>
      {result && <section className="career-report-module-card" data-tone="blue" aria-labelledby={scoresHeading}>
        <CardHeading id={scoresHeading} icon="graph" title="六类兴趣得分"/>
        <ul className="career-report-interest-scores">{Object.entries(interestDimensions).map(([id, dimension]) => <li key={id}
          style={{'--interest-color': dimension.color}}>
          <div><span>{id} · {dimension.label[language]}</span><strong>{result.scores[id]}%</strong></div>
          <div className="career-report-interest-track" aria-hidden="true"><span style={{width: result.scores[id] + '%'}}/></div>
        </li>)}</ul>
      </section>}
    </div>
    {result && <InterestDetails {...{result, language, active, accountId}}/>}
  </>;
}
