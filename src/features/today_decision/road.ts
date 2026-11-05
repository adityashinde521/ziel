/** Presentation helpers for the road-to-race chart and week headers. Reads the plan; computes nothing new. */
import { addDays, daysBetween, mondayOf } from '@/domain/plan/rules';
import type { ISODate, Phase, Plan, PlannedSession } from '@/domain/types';

export interface PlanWeek {
  /** 1-based week number from the plan's first Monday. */
  no: number;
  monday: ISODate;
  minutes: number;
  phase?: Phase;
  sessions: PlannedSession[];
}

/** Week number of a date, 1-based from the plan's first Monday. */
export function weekNumber(plan: Plan, date: ISODate): number {
  return daysBetween(mondayOf(plan.anchorDate), mondayOf(date)) / 7 + 1;
}

export function totalWeeks(plan: Plan): number {
  return weekNumber(plan, plan.raceDate);
}

/** Every plan week, Monday to Sunday, with its planned minutes. */
export function planWeeks(plan: Plan): PlanWeek[] {
  const first = mondayOf(plan.anchorDate);
  const n = totalWeeks(plan);
  const weeks: PlanWeek[] = Array.from({ length: Math.max(n, 0) }, (_, i) => ({
    no: i + 1,
    monday: addDays(first, i * 7),
    minutes: 0,
    sessions: [],
  }));
  for (const s of plan.sessions) {
    const w = weeks[weekNumber(plan, s.date) - 1];
    if (!w) continue;
    w.sessions.push(s);
    w.minutes += s.minutes;
    w.phase ??= s.phase;
  }
  for (const w of weeks) w.sessions.sort((a, b) => (a.date < b.date ? -1 : 1));
  return weeks;
}

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function parts(d: ISODate): [number, number, number] {
  const [y = 1970, m = 1, day = 1] = d.split('-').map(Number);
  return [y, m, day];
}

/** "11–17 January" or "29 December – 4 January". */
export function weekRange(monday: ISODate): string {
  const [, m1, d1] = parts(monday);
  const [, m2, d2] = parts(addDays(monday, 6));
  return m1 === m2 ? `${d1}–${d2} ${MONTH[m2 - 1]}` : `${d1} ${MONTH[m1 - 1]} – ${d2} ${MONTH[m2 - 1]}`;
}

/** "Sun 1 March" for the race date. */
export function shortDate(d: ISODate): string {
  const [y, m, day] = parts(d);
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
  return `${wd} ${day} ${MONTH[m - 1]}`;
}
