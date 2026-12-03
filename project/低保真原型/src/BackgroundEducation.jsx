import React from 'react';
import {educationStages, educationStageStatuses} from './completion-model';

export default function BackgroundEducation({selections, onChange}) {
  return <section className="background-education" aria-labelledby="background-education-title" aria-describedby="background-education-help">
    <h3 id="background-education-title">学历背景</h3>
    <p id="background-education-help">按就读顺序选择各阶段的状态，可跳过不适用的阶段。</p>
    <div className="education-stage-list">
      {Object.entries(educationStages).map(([stage, label]) => <label className="education-stage" key={stage}>
        <span>{label}</span>
        <select value={selections?.[stage] ?? ''} onChange={event => onChange(stage, event.target.value)}>
          {Object.entries(educationStageStatuses).map(([status, text]) => <option key={status} value={status}>{text}</option>)}
        </select>
      </label>)}
    </div>
  </section>;
}
