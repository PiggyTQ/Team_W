import {isPlanDate} from './plan-budget.js';

const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const isId = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 120 &&
  !/[\u0000-\u001f]/.test(value) && !['__proto__', 'constructor', 'prototype'].includes(value);
const isText = (value, limit) => typeof value === 'string' && value.length <= limit;
const isTimestamp = value => isText(value, 40) && Number.isFinite(Date.parse(value));
const invalid = () => { throw new TypeError('Invalid account plan records'); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const isScheduleTime = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
export const emptyAccountPlanRecords = () => ({version:1, revision:0, goals:[], taskMeta:{}, removedGoalIds:[]});

function goalRecord(goal) {
  if (!isObject(goal) || !isId(goal.id) || !Number.isSafeInteger(goal.version) || goal.version < 1 ||
    !['week','month','year'].includes(goal.period) || !isPlanDate(goal.periodStart) || !isPlanDate(goal.due) ||
    !isText(goal.title, 500) || !goal.title.trim() || !['高','中','低'].includes(goal.priority) ||
    !Number.isFinite(goal.progress) || goal.progress < 0 || goal.progress > 100 ||
    !isText(goal.notes ?? '', 4000) || !Array.isArray(goal.milestones) || goal.milestones.length > 500) invalid();
  const milestones = goal.milestones.map(item => {
    if (!isObject(item) || !isId(item.id) || !isText(item.title, 4000) || typeof item.done !== 'boolean') invalid();
    return {id:item.id, title:item.title, done:item.done};
  });
  const schedule = goal.schedule ?? null;
  if (schedule !== null && (!isObject(schedule) || !isPlanDate(schedule.date) ||
    (schedule.time !== undefined && schedule.time !== '' && !isScheduleTime(schedule.time)))) invalid();
  if (goal.updatedAt !== undefined && !isTimestamp(goal.updatedAt) ||
    goal.recommendationId !== undefined && !isId(goal.recommendationId)) invalid();
  return {id:goal.id, version:goal.version, period:goal.period, periodStart:goal.periodStart,
    title:goal.title, priority:goal.priority, due:goal.due, progress:goal.progress, notes:goal.notes ?? '', milestones,
    ...(goal.updatedAt ? {updatedAt:goal.updatedAt} : {}),
    ...(goal.recommendationId ? {recommendationId:goal.recommendationId} : {}),
    ...(schedule ? {schedule:{date:schedule.date, time:schedule.time ?? ''}} : {})};
}

function taskMetadata(value) {
  if (!isObject(value)) invalid();
  const {goalId, completedAt, review} = value;
  if (goalId !== undefined && goalId !== '' && !isId(goalId) || completedAt !== undefined && !isTimestamp(completedAt)) invalid();
  if (review !== undefined && (!isObject(review) || !isText(review.signature, 500) ||
      !['通过','调整'].includes(review.decision) || !isTimestamp(review.date))) invalid();
  return {...(goalId ? {goalId} : {}), ...(completedAt ? {completedAt} : {}),
    ...(review ? {review:{signature:review.signature, decision:review.decision, date:review.date}} : {})};
}

export function normalizeAccountPlanRecords(value = emptyAccountPlanRecords()) {
  if (!isObject(value) || value.version !== 1 || !Number.isSafeInteger(value.revision) || value.revision < 0 ||
    !Array.isArray(value.goals) || value.goals.length > 1000 || !isObject(value.taskMeta) ||
    Object.keys(value.taskMeta).length > 1000 || !Array.isArray(value.removedGoalIds) ||
    value.removedGoalIds.length > 2000 || value.removedGoalIds.some(id => !isId(id))) invalid();
  const goals = value.goals.map(goalRecord), goalIds = new Set(goals.map(goal => goal.id));
  const removedGoalIds = [...new Set(value.removedGoalIds)];
  if (goalIds.size !== goals.length || removedGoalIds.some(id => goalIds.has(id))) invalid();
  const taskMeta = Object.fromEntries(Object.entries(value.taskMeta).flatMap(([id, raw]) => {
    if (!isId(id)) invalid();
    const record = taskMetadata(raw);
    if (record.goalId && !goalIds.has(record.goalId)) invalid();
    return Object.keys(record).length ? [[id, record]] : [];
  }));
  return {version:1, revision:value.revision, goals, taskMeta, removedGoalIds};
}

export function changeAccountPlanRecords(previous, changes) {
  const kept = new Set(changes.goals?.map(goal => goal?.id));
  const removedGoalIds = [...new Set([...previous.removedGoalIds, ...previous.goals.filter(goal => !kept.has(goal.id)).map(goal => goal.id)])];
  return normalizeAccountPlanRecords({version:1, revision:previous.revision+1,
    goals:changes.goals, taskMeta:changes.taskMeta, removedGoalIds});
}

export function accountPlanForReport(value) {
  return {goals:(value?.goals ?? []).slice(-200)};
}

export function readLegacyAccountPlan(records) {
  return {goals:records.goals, taskMeta:Object.fromEntries(Object.entries(records.taskMeta).flatMap(([id, raw]) => {
    if (!isId(id) || !isObject(raw)) return [];
    const {review, goalId, completedAt, time} = raw;
    const meta = taskMetadata({...(isId(goalId) ? {goalId} : {}),
      ...(isTimestamp(completedAt) ? {completedAt} : {}),
      ...(isObject(review) && isText(review.signature, 500) && ['通过','调整'].includes(review.decision) && isTimestamp(review.date) ? {review} : {})});
    return isScheduleTime(time) || Object.keys(meta).length ? [[id, {...meta, ...(isScheduleTime(time) ? {time} : {})}]] : [];
  }))};
}

export function mergeLegacyAccountPlan(previous, legacy, tasks) {
  if (!isObject(legacy) || !Array.isArray(legacy.goals) || legacy.goals.length > 1000 ||
    !isObject(legacy.taskMeta) || Object.keys(legacy.taskMeta).length > 1000) invalid();
  const goals = [...previous.goals], goalsById = new Map(goals.map(goal => [goal.id, goal]));
  const taskMeta = {...previous.taskMeta}, tasksById = new Map(tasks.map(task => [task.id, task]));
  const taskTimes = new Map();
  let importedGoals = 0, importedTasks = 0, conflicts = 0;
  for (const raw of legacy.goals) {
    const goal = goalRecord(raw), current = goalsById.get(goal.id);
    if (current || previous.removedGoalIds.includes(goal.id)) {
      if (!same(goal, current)) conflicts++;
      continue;
    }
    goalsById.set(goal.id, goal);
    goals.push(goal);
    importedGoals++;
  }
  for (const [id, raw] of Object.entries(legacy.taskMeta)) {
    const task = tasksById.get(id), meta = taskMetadata(raw), prior = taskMeta[id] ?? {};
    if (!task || meta.goalId && !goalsById.has(meta.goalId) ||
      Object.keys(meta).some(key => Object.hasOwn(prior, key) && !same(prior[key], meta[key])) ||
      raw.time !== undefined && (!isScheduleTime(raw.time) || !isPlanDate(task.due) ||
        task.scheduleTime !== undefined && task.scheduleTime !== raw.time)) {
      conflicts++;
      continue;
    }
    const merged = {...prior, ...meta};
    const newTime = !!raw.time && task.scheduleTime === undefined;
    if (newTime) taskTimes.set(id, raw.time);
    if (newTime || !same(prior, merged)) importedTasks++;
    if (Object.keys(merged).length) taskMeta[id] = merged;
  }
  const changes = {goals, taskMeta};
  return {records:importedGoals || importedTasks ? changeAccountPlanRecords(previous, changes) : previous,
    taskTimes, counts:{goals:importedGoals, tasks:importedTasks, conflicts}};
}
