/**
 * Load bookkeeping shared by the engine and the validator: the rolling 30-day maximum (ENDUR-0001 spike cap),
 * week totals and week classification. One implementation, so the engine and the validator never disagree.
 */
import type { AthleteProfile, Discipline, ISODate, Level, PlannedSession } from '../types';
import {
  NOVICE_RUN_FLOOR_KM,
  SPIKE_CAP_RATIO,
  SPIKE_WINDOW_DAYS,
  dayNumber,
  isRace,
  mondayOf,
  paceMinPerKm,
  rideSpeedKmh,
} from './rules';

export interface HistoryEntry {
  day: number;
  discipline: Discipline;
  /** km for runs, minutes for everything else. */
  value: number;
}

/**
 * The athlete's reported longest session, dated the day before the plan starts so it counts for the first
 * 29 days of the plan. Runs (all events except cycling) in km; cycling as ride minutes.
 */
export function seedHistory(p: AthleteProfile, anchor: ISODate, lvl: Level): HistoryEntry[] {
  if (p.longestKm <= 0) return [];
  const day = dayNumber(anchor) - 1;
  if (p.event === 'cycling') return [{ day, discipline: 'ride', value: (p.longestKm / rideSpeedKmh(lvl)) * 60 }];
  return [{ day, discipline: 'run', value: p.longestKm }];
}

export function historyValue(s: Pick<PlannedSession, 'discipline' | 'minutes'>, lvl: Level): number {
  return s.discipline === 'run' ? s.minutes / paceMinPerKm(lvl) : s.minutes;
}

/**
 * ENDUR-0001: a session is at most 1.1 × the longest session of the same discipline in the previous 30 days.
 * Runs have a 3 km floor (novices); other disciplines with no history are uncapped (the first one sets the baseline).
 * Returned in minutes.
 */
export function spikeCapMinutes(history: readonly HistoryEntry[], discipline: Discipline, day: number, lvl: Level): number {
  let max = 0;
  let found = false;
  for (const e of history) {
    if (e.discipline !== discipline || e.day >= day || day - e.day >= SPIKE_WINDOW_DAYS) continue;
    found = true;
    if (e.value > max) max = e.value;
  }
  if (discipline === 'run') return Math.max(SPIKE_CAP_RATIO * max, NOVICE_RUN_FLOOR_KM) * paceMinPerKm(lvl);
  return found ? SPIKE_CAP_RATIO * max : Number.POSITIVE_INFINITY;
}

/** Non-race training minutes per calendar week, keyed by the week's Monday. */
export function weekTotals(sessions: readonly PlannedSession[]): Map<ISODate, number> {
  const out = new Map<ISODate, number>();
  for (const s of sessions) {
    if (isRace(s)) continue;
    const k = mondayOf(s.date);
    out.set(k, (out.get(k) ?? 0) + s.minutes);
  }
  return out;
}

export function sessionsByWeek(sessions: readonly PlannedSession[]): Map<ISODate, PlannedSession[]> {
  const out = new Map<ISODate, PlannedSession[]>();
  for (const s of sessions) {
    const k = mondayOf(s.date);
    const list = out.get(k) ?? [];
    list.push(s);
    out.set(k, list);
  }
  return out;
}

export const DOWN_WEEK_RULE = 'ENDUR-0004';
export const TAPER_RULE = 'ENDUR-0009';

export function isDownWeek(sessions: readonly PlannedSession[]): boolean {
  return sessions.some((s) => s.sourceIds.includes(DOWN_WEEK_RULE));
}
