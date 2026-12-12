import {practiceWorksheet, worksheetFields, writeWorksheetStep} from './skill-practice-workbook.js';
import copy from './i18n/canary-gate-practice-en.json' with {type:'json'};

export const canaryText = (language, text) => language === 'en' ? copy[text] : text;

export const canaryPolicy = {minMinutes: 10, minTasks: 100, maxFailurePercent: 3, maxP95: 8};

export const canaryWindows = {
  observed: {minutes: 10, candidate: {tasks: 120, failures: 6, p95: 7}, control: {tasks: 200, failures: 2, p95: 5}},
  boundary: {minutes: 10, candidate: {tasks: 100, failures: 3, p95: 8}, control: {tasks: 100, failures: 1, p95: 5}},
  lowCount: {minutes: 10, candidate: {tasks: 99, failures: 3, p95: 7}, control: {tasks: 200, failures: 2, p95: 5}},
  slowControl: {minutes: 10, candidate: {tasks: 120, failures: 3, p95: 7}, control: {tasks: 200, failures: 2, p95: 9}}
};

export function evaluateCanaryGate({minutes, candidate, control}) {
  const {minMinutes, minTasks, maxFailurePercent, maxP95} = canaryPolicy;
  const cohorts = [['v2', candidate], ['v1', control]].map(([version, cohort]) => ({
    version,
    ...cohort,
    rate: cohort.tasks ? cohort.failures * 100 / cohort.tasks : null,
    eligible: cohort.tasks >= minTasks,
    failureExceeded: cohort.failures * 100 > maxFailurePercent * cohort.tasks,
    latencyExceeded: cohort.p95 > maxP95
  }));
  const eligible = minutes >= minMinutes && cohorts.every(cohort => cohort.eligible);
  const exceeds = cohorts.some(cohort => cohort.failureExceeded || cohort.latencyExceeded);
  const tasks = candidate.tasks + control.tasks;
  const failures = candidate.failures + control.failures;
  return {
    cohorts,
    combined: {tasks, failures, rate: tasks ? failures * 100 / tasks : null},
    decision: !eligible ? 'insufficient' : exceeds ? 'pause' : 'review'
  };
}

export const canaryRate = value => value === null ? '—' : `${Number(value.toFixed(2))}%`;

function observationReceipt(result, language) {
  const [candidate, control] = result.cohorts;
  const formula = ({version, failures, tasks, rate}) => `${version} ${failures}/${tasks} = ${canaryRate(rate)}`;
  const rates = `${formula(candidate)} · ${formula(control)}`;
  return [
    canaryText(language, '{rates}。两组在完整10分钟内均达到100件。').replace('{rates}', rates),
    canaryText(language, '暂停扩大并通知发布负责人。v2失败率{rate} > 3%，v2完成p95为{candidate}秒，v1为{control}秒。')
      .replace('{rate}', canaryRate(candidate.rate)).replace('{candidate}', String(candidate.p95)).replace('{control}', String(control.p95))
  ];
}

export function canaryGateWorksheetPatch(task, language) {
  const packet = practiceWorksheet('ops:canary-gate', 'independent');
  const fields = worksheetFields(packet, task);
  const result = evaluateCanaryGate(canaryWindows.observed);
  const notes = observationReceipt(result, language);
  const alternate = observationReceipt(result, language === 'en' ? 'zh' : 'en');
  let patch;
  for (const [index, note] of notes.entries()) {
    const previous = fields[`answer${index + 1}`] || '';
    if (previous.includes(note) || previous.includes(alternate[index])) continue;
    const next = previous.trim() ? `${previous}\n\n${note}` : note;
    if (next.length > 1000) return {status: 'full'};
    patch = writeWorksheetStep(packet, {...task, ...patch}, index, next);
  }
  return patch ? {status: 'recorded', patch} : {status: 'already'};
}
