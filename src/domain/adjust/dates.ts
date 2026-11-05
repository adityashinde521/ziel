import type { ISODate } from '../types';

/** Calendar-day maths on ISO dates ("2026-11-07"). UTC under the hood, so DST never shifts a day. */
const DAY_MS = 86_400_000;

function toMs(d: ISODate): number {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, day ?? 1);
}

function fromMs(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isISODate(d: unknown): d is ISODate {
  return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && fromMs(toMs(d)) === d;
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromMs(toMs(d) + n * DAY_MS);
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toMs(b) - toMs(a)) / DAY_MS);
}

/** 0 = Monday … 6 = Sunday (same as the iOS `PlanRules.weekday`). */
export function weekdayOf(d: ISODate): number {
  return (new Date(toMs(d)).getUTCDay() + 6) % 7;
}

/** Monday of the ISO week that contains d: the week key. */
export function mondayOf(d: ISODate): ISODate {
  return addDays(d, -weekdayOf(d));
}

export function weekDays(d: ISODate): ISODate[] {
  const mon = mondayOf(d);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i));
}

/** Inclusive range a..b (empty when b < a). */
export function dateRange(a: ISODate, b: ISODate): ISODate[] {
  const n = daysBetween(a, b);
  const out: ISODate[] = [];
  for (let i = 0; i <= n; i++) out.push(addDays(a, i));
  return out;
}
