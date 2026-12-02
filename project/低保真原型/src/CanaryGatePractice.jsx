import React, {useId, useRef, useState} from 'react';
import {canaryGateWorksheetPatch, canaryRate, canaryText, canaryWindows, evaluateCanaryGate} from './canary-gate-practice.js';
import './canary-gate-practice.css';

const windowLabels = {
  observed: '本次独立任务',
  boundary: '对照窗口 A',
  lowCount: '对照窗口 B',
  slowControl: '对照窗口 C'
};
const decisionLabels = {
  pause: '暂停扩大，通知负责人',
  insufficient: '暂缓扩大，补充证据',
  review: '进入业务复核'
};
const recordLabels = {
  recorded: '已写入工作纸。请补充恢复证据。',
  already: '工作纸已包含这两项结果。',
  full: '原作答接近字数上限，请整理后再写入。'
};

export default function CanaryGatePractice({task, onChange, language}) {
  const t = text => canaryText(language, text);
  const [windowId, setWindowId] = useState('observed');
  const [attempts, setAttempts] = useState({});
  const [recordStatus, setRecordStatus] = useState('');
  const [needsDecision, setNeedsDecision] = useState(false);
  const decisionRef = useRef(null), decisionHint = useId();
  const observation = canaryWindows[windowId];
  const result = evaluateCanaryGate(observation);
  const attempt = attempts[windowId] || {};
  const correct = attempt.checked && attempt.decision === result.decision;
  const update = patch => setAttempts(previous => ({...previous, [windowId]: {...previous[windowId], ...patch}}));
  const checkDecision = () => {
    if (!attempt.decision) {
      setNeedsDecision(true);
      decisionRef.current?.focus();
      return;
    }
    update({calculated: true, checked: true});
  };
  const record = () => {
    const change = canaryGateWorksheetPatch(task, language);
    if (change.patch) onChange(change.patch);
    setRecordStatus(change.status);
  };

  return <section className="canary-practice" aria-labelledby="canary-practice-title" data-canary-practice>
    <h3 id="canary-practice-title">{t('灰度门槛核对')}</h3>
    <p className="canary-policy">{t('观察满 10 分钟，每组至少 100 件同类任务。任一组失败率超过 3% 或完成 p95 超过 8 秒时暂停扩大。')}</p>
    <div className="canary-actions">
      <label>{t('合成观察窗')}<select value={windowId} onChange={event => {setWindowId(event.target.value);setRecordStatus('');setNeedsDecision(false);}}>
        {Object.entries(windowLabels).map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
      </select></label>
      <button className="skill-control" type="button" onClick={() => update({calculated: true})}>{t('计算分组失败率')}</button>
    </div>
    <table className="canary-cohorts">
      <caption>{t('观察时长')}{' · '}{observation.minutes}{t(' 分钟')}</caption>
      <thead><tr>{['分组', '失败／任务', '失败率', '完成 p95'].map(text => <th key={text} scope="col">{t(text)}</th>)}</tr></thead>
      <tbody aria-live="polite">
        {result.cohorts.map(({version, failures, tasks, p95, rate}) => <tr key={version}>
          <th scope="row">{version === 'v2' ? t('候选 v2') : t('对照 v1')}</th>
          <td>{failures}/{tasks}</td><td>{attempt.calculated ? canaryRate(rate) : '—'}</td><td>{p95}{t(' 秒')}</td>
        </tr>)}
        {attempt.calculated && <tr className="canary-combined"><th scope="row">{t('合计')}</th><td>{result.combined.failures}/{result.combined.tasks}</td><td>{canaryRate(result.combined.rate)}</td><td>—</td></tr>}
      </tbody>
    </table>
    <div className="canary-actions">
      <label>{t('灰度决策')}<select ref={decisionRef} value={attempt.decision || ''}
        aria-invalid={needsDecision||undefined} aria-describedby={needsDecision?decisionHint:undefined}
        onChange={event => {update({decision: event.target.value, checked: false});setRecordStatus('');setNeedsDecision(false);}}>
        <option value="">{t('选择灰度决策')}</option>
        {Object.entries(decisionLabels).map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
      </select></label>
      <button className="skill-control" type="button" onClick={checkDecision}>{t('核对灰度决策')}</button>
    </div>
    {needsDecision&&<p id={decisionHint} role="status" className="canary-input-error">{t('请先选择一项决策。')}</p>}
    {attempt.checked && <div className="canary-feedback" role="status" data-check-pass={correct}>
      <strong>{correct ? t('判断符合本题门槛') : t('再核对样本量和各组门槛')}</strong>
      <p>{decisionReason(windowId, t)}</p>
    </div>}
    {windowId === 'observed' && correct && <button className="skill-control skill-primary" type="button" onClick={record}>{t('将结果写入独立工作纸')}</button>}
    {recordStatus && <p role="status">{t(recordLabels[recordStatus])}</p>}
  </section>;
}

function decisionReason(windowId, t) {
  return t({
    observed: 'v2 的失败率超过 3%。合计失败率会稀释候选组的异常；p95 达标也不会抵消失败率触发项。',
    boundary: '两组达到最低样本量，候选组恰好达到 3% 与 8 秒。规则只在超过时触发，下一步是业务复核。',
    lowCount: '候选组只有 99 件，未达到 100 件，当前证据不足以据此扩大。',
    slowControl: '对照组完成 p95 超过 8 秒。规则适用于两组，须暂停扩大并调查对照异常。'
  }[windowId]);
}
