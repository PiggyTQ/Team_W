import React, {useEffect, useId, useState} from 'react';
import {interestCareerDirections} from './assessment-recommendations';
import {getInterestGroup, getInterestType, interestGroups, interestTraits} from './interest-assessment-model';
import './interest-assessment.css';

const sectorCount = interestGroups.length;
const sectorAngle = 360 / sectorCount;
const tones = ['blue', 'yellow', 'mist', 'gold'];
const sectorIndex = turn => (turn % sectorCount + sectorCount) % sectorCount;

function turnToSector(turn, index) {
  const clockwise = sectorIndex(index - turn);
  return turn + (clockwise <= sectorCount / 2 ? clockwise : clockwise - sectorCount);
}

function arcPath(index, radius = 112) {
  const point = angle => [160 + radius * Math.cos(angle * Math.PI / 180), 160 + radius * Math.sin(angle * Math.PI / 180)];
  const startAngle = -90 + index * sectorAngle;
  const start = point(startAngle + 4), end = point(startAngle + sectorAngle - 4);
  return `M ${start.join(' ')} A ${radius} ${radius} 0 0 1 ${end.join(' ')}`;
}

export default function InterestAssessment({preferences = {}, onChange, link}) {
  const savedType = getInterestType(preferences.interestType);
  const savedGroup = savedType?.group || getInterestGroup(preferences.interestGroup);
  const savedIndex = interestGroups.findIndex(group => group.id === savedGroup?.id);
  const [turn, setTurn] = useState(Math.max(0, savedIndex));
  const uid = useId(), detailId = uid + '-detail', typesId = uid + '-types';
  const activeIndex = sectorIndex(turn);
  const active = interestGroups[activeIndex];
  const currentType = savedType?.group.id === active.id ? savedType.id : '';
  const directions = interestCareerDirections(active.id);

  useEffect(() => {
    setTurn(previous => turnToSector(previous, Math.max(0, savedIndex)));
  }, [savedIndex, savedType?.id]);

  function selectSector(index) {
    setTurn(previous => turnToSector(previous, index));
  }

  return <section className="interest-assessment" aria-labelledby={uid + '-title'}>
    <header className="interest-heading">
      <h2 id={uid + '-title'}>爱好评估</h2>
      <div className="interest-heading-actions">
        <span className="interest-status" role="status">{savedType ? <>我的 MBTI · {savedType.id}</> : savedGroup ? <>已选分组 · {savedGroup.id}</> : '尚未选择'}</span>
        {link('/assessment/mbti', '测一测', 'button interest-test-link')}
      </div>
    </header>
    <div className="interest-layout">
      <figure className="interest-ring">
        <svg viewBox="0 0 320 320" role="group" aria-labelledby={uid + '-chart-title ' + uid + '-chart-desc'} data-button-motion="off">
          <title id={uid + '-chart-title'}>四类兴趣偏好</title>
          <desc id={uid + '-chart-desc'}>选择 MBTI 大类，右侧显示对应的四个具体类型。</desc>
          <circle cx="160" cy="160" r="85" className="interest-ring-guide"/>
          {interestGroups.map((group, index) => <g key={group.id} data-interest-type={group.id} className="interest-sector" role="button" tabIndex="0" aria-label={group.id + ' ' + group.name} aria-pressed={activeIndex === index} aria-controls={typesId + ' ' + detailId} onClick={() => selectSector(index)} onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {event.preventDefault(); selectSector(index);}
          }}>
            <path d={arcPath(index)} className="interest-sector-hit"/>
            <path d={arcPath(index)} className="interest-sector-arc"/>
            <text x={[266, 266, 54, 54][index]} y={[58, 272, 272, 58][index]} textAnchor="middle" className="interest-sector-code" aria-hidden="true">{group.id}</text>
          </g>)}
          <path d={arcPath(0, 128)} className="interest-sector-selection" data-interest-tone={tones[activeIndex]} style={{transform: `rotate(${turn * sectorAngle}deg)`}} aria-hidden="true"/>
          <text x="160" y="153" textAnchor="middle" className="interest-ring-code">{active.id}</text>
          <text x="160" y="184" textAnchor="middle" className="interest-ring-name">{active.name}</text>
        </svg>
      </figure>
      <div className="interest-reader">
        <div className="interest-type-heading" aria-live="polite"><span>{active.id} · {active.name}</span><span>选择具体 MBTI 类型</span></div>
        <div className="interest-cards" id={typesId} role="group" aria-label="选择具体 MBTI 类型">
          {active.types.map((type, index) => <button key={type} type="button" className="interest-card" data-interest-type={active.id} data-interest-tone={tones[index]} data-mbti-type={type} aria-label={type} aria-pressed={currentType === type} aria-controls={detailId} onClick={() => {
            if (currentType !== type) onChange({interestGroup: active.id, interestType: type});
          }}>
            <span className="interest-card-main"><span className="interest-mbti-badge"><strong>{type}</strong></span><span className="interest-card-state">{currentType === type && '我的人格'}<span aria-hidden="true">{currentType === type ? ' ✓' : ' →'}</span></span></span>
            <span className="interest-traits">{interestTraits[type].map(trait => <span className="interest-trait" key={trait}>{trait}</span>)}</span>
          </button>)}
        </div>
      </div>
    </div>
    <section className="interest-detail" id={detailId} aria-labelledby={uid + '-detail-title'}>
      <div aria-live="polite" aria-atomic="true">
        <h3 id={uid + '-detail-title'}><span className="interest-detail-type">{currentType || active.id}</span>{active.title}</h3>
        <p className="interest-description">{active.description}</p>
        <p className="interest-preference">{active.preference}</p>
      </div>
      <div className="interest-detail-bottom">
        <div className="interest-directions">
          <h4>可能感兴趣的方向</h4>
          <ul className="interest-tags">{directions.map(career => <li key={career.id} data-i18n="public">{career.name}</li>)}</ul>
        </div>
        {(savedType || savedGroup) && <button type="button" className="interest-clear" onClick={() => onChange({interestGroup: '', interestType: ''})}>清除选择</button>}
      </div>
    </section>
  </section>;
}
