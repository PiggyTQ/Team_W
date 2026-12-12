export const DEFAULT_PLAN_TIME_ZONE = 'Asia/Shanghai';

const releasedStatuses = new Set(['取消', '跳过', '延期']);

export function isPlanTimeZone(value) {
  if (typeof value !== 'string' || !/^[A-Za-z_][A-Za-z0-9_+./-]{0,79}$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function planTimeZone(state) {
  return isPlanTimeZone(state?.planTimeZone) ? state.planTimeZone : DEFAULT_PLAN_TIME_ZONE;
}

export function planDateAt(timestamp = Date.now(), timeZone = DEFAULT_PLAN_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, calendar: 'gregory', numberingSystem: 'latn', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(timestamp);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year.padStart(4, '0')}-${values.month}-${values.day}`;
}

function utcPlanDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

export function isPlanDate(value) {
  return utcPlanDate(value) !== null;
}

export function addPlanDays(value, days) {
  const date = utcPlanDate(value);
  if (!date || !Number.isInteger(days)) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function planWeekStart(value) {
  const date = utcPlanDate(value);
  if (!date) return null;
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
}

export function planMinutes(hours) {
  const value = Number(hours);
  return Number.isFinite(value) && value > 0 ? Math.max(1, Math.round(value * 60)) : 0;
}

const isWeekStart = date => typeof date === 'string' && planWeekStart(date) === date;
const isBudgetHours = hours => typeof hours === 'number' && Number.isFinite(hours) && hours >= 0 && hours <= 168;
const budgetHoursForWeek = (state, weekStart) =>
  weekStart && Object.hasOwn(state?.weekBudgets ?? {}, weekStart) ? state.weekBudgets[weekStart] : state?.budget;

export function planBudgetHours(state, date) {
  return budgetHoursForWeek(state, planWeekStart(date));
}

export function normalizePlanWeekBudgets(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Invalid weekly budgets');
  const entries = Object.entries(value);
  if (entries.some(([weekStart, hours]) => !isWeekStart(weekStart) || !isBudgetHours(hours))) {
    throw new TypeError('Invalid weekly budgets');
  }
  return Object.fromEntries(entries);
}

export function countsTowardPlanBudget(task) {
  return !releasedStatuses.has(task.status) && (task.status !== '完成' || isPlanDate(task.due));
}

export function planBudgetAllocations(state) {
  const buckets = new Map([[null, 0]]);
  for (const task of state?.tasks || []) {
    if (!countsTowardPlanBudget(task)) continue;
    const weekStart = planWeekStart(task.due);
    const allocated = buckets.get(weekStart) ?? 0;
    buckets.set(weekStart, allocated + planMinutes(task.hours));
  }
  return buckets;
}

export function weeklyPlanBudget(state, date = planDateAt(Date.now(), planTimeZone(state))) {
  const weekStart = planWeekStart(date);
  const buckets = planBudgetAllocations(state);
  const budgetMinutes = planMinutes(budgetHoursForWeek(state, weekStart));
  const allocatedMinutes = weekStart ? buckets.get(weekStart) ?? 0 : 0;
  return {
    weekStart, weekEnd: addPlanDays(weekStart, 6), budgetMinutes, allocatedMinutes,
    remainingMinutes: budgetMinutes - allocatedMinutes, undatedMinutes: buckets.get(null),
  };
}

export function planBudgetOverage(previous, next) {
  const previousBuckets = planBudgetAllocations(previous);
  for (const [weekStart, allocatedMinutes] of planBudgetAllocations(next)) {
    const previousBudgetMinutes = planMinutes(budgetHoursForWeek(previous, weekStart));
    const budgetMinutes = planMinutes(budgetHoursForWeek(next, weekStart));
    const previousAllocatedMinutes = previousBuckets.get(weekStart) ?? 0;
    const previousOverage = Math.max(0, previousAllocatedMinutes - previousBudgetMinutes);
    // An existing over-capacity week remains editable so long as the change reduces or preserves its overage.
    if (allocatedMinutes - budgetMinutes > previousOverage) {
      return { weekStart, budgetMinutes, allocatedMinutes, previousAllocatedMinutes };
    }
  }
  return null;
}

export function applyPlanWeekBudget(state, {weekStart, hours, planVersion}) {
  const fail = (code, status) => {
    throw Object.assign(new Error(code), {code, status});
  };
  if (state.planVersion !== planVersion) fail('VERSION_CONFLICT', 409);
  if (!isWeekStart(weekStart)) fail('INVALID_REQUEST', 400);
  if (!isBudgetHours(hours)) fail('INVALID_BUDGET', 400);
  const next = {
    ...state,
    weekBudgets: {...state.weekBudgets, [weekStart]: hours},
    planVersion: state.planVersion + 1,
    scenario: state.scenario ? {...state.scenario, stale: true} : null,
    proposal: null,
  };
  if (planBudgetOverage(state, next)) fail('BUDGET_EXCEEDED', 409);
  return next;
}
