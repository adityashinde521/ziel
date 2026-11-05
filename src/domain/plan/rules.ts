/**
 * Plan rules (handoff §5.1–5.2, PlanModel.swift `PlanRules`). Shared by the engine and the validator so both read
 * one source. Each constant names its rule. Pure TypeScript: no React Native imports.
 */
import type { AthleteProfile, EventId, ISODate, Intensity, Level, PlannedSession } from '../types';

/* ───────── Dates (UTC day numbers, so local time zones never shift a day) ───────── */

const DAY_MS = 86_400_000;

export function dayNumber(d: ISODate): number {
  const [y, m, dd] = d.split('-').map(Number);
  return Math.round(Date.UTC(y ?? 1970, (m ?? 1) - 1, dd ?? 1) / DAY_MS);
}

export function fromDayNumber(n: number): ISODate {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(d: ISODate, days: number): ISODate {
  return fromDayNumber(dayNumber(d) + days);
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return dayNumber(b) - dayNumber(a);
}

/** 0 = Monday … 6 = Sunday. */
export function weekday(d: ISODate): number {
  return (new Date(dayNumber(d) * DAY_MS).getUTCDay() + 6) % 7;
}

export function mondayOf(d: ISODate): ISODate {
  return addDays(d, -weekday(d));
}

export function addMonths(d: ISODate, months: number): ISODate {
  const [y, m, dd] = d.split('-').map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1 + months, dd ?? 1));
  return date.toISOString().slice(0, 10);
}

/** Local calendar day of a JS Date ("today" on the phone). */
export function localISODate(now: Date = new Date()): ISODate {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/* ───────── Constants ───────── */

export const SPIKE_CAP_RATIO = 1.1; // ENDUR-0001 max_ratio vs longest_30d_same_sport
export const SPIKE_WINDOW_DAYS = 30; // ENDUR-0001 "30-day longest"
export const NOVICE_RUN_FLOOR_KM = 3; // ENDUR-0029 / ENDUR-0028
export const HARD_DURATION_MIN = 90; // ENDUR-0015 hard_definition.duration_min_over
export const TAPER_VOLUME_CUT: [number, number] = [0.41, 0.6]; // ENDUR-0008
export const DOWN_WEEK_CUT: [number, number] = [0.25, 0.35]; // ENDUR-0004
export const DOWN_WEEK_EVERY = 4; // ENDUR-0004: every 4th week
export const NO_HARD_DAYS_BEFORE_RACE = 4; // ENDUR-0010
export const YOUTH_GROWTH_MAX = 0.05; // ENDUR-0043
export const MASTERS_GROWTH_MAX = 0.07; // ENDUR-0044
export const ADULT_GROWTH_MAX = 0.1; // ENDUR-0003
export const POSTPARTUM_NO_IMPACT_MONTHS = 3; // SAFE-0019
export const TAPER_WEEK_MAX_SHARE = 0.7; // ENDUR-0009
export const HEALTH_FLAG_MAX_MIN = 90; // health flag: nothing over 90 min (don't #12)

/**
 * ENDUR-0005: long run ≤ 30% of the week (beginners) / 35% (others). With three or fewer sessions in a week that
 * rule would make the long run the shortest session, so those weeks use a wider share. *needs_review* (product choice).
 */
export function longShareMax(level: Level, sessionsInWeek: number): number {
  if (sessionsInWeek <= 2) return 0.6;
  if (sessionsInWeek === 3) return 0.45;
  return level === 'beginner' ? 0.3 : 0.35;
}

/* ───────── Athlete ───────── */

export function level(p: Pick<AthleteProfile, 'currentTraining' | 'longestKm'>): Level {
  if (p.currentTraining === 'none' || p.currentTraining === '1-2' || p.longestKm < 5) return 'beginner';
  if (p.currentTraining === '5+' && p.longestKm >= 15) return 'advanced';
  return 'intermediate';
}

export function ageAt(p: Pick<AthleteProfile, 'birthYear'>, d: ISODate): number {
  return Number(d.slice(0, 4)) - p.birthYear;
}

export const isYouth = (age: number) => age < 18;
export const isMasters = (age: number) => age >= 50;

/** ENDUR-0023: hard days must be more than this many days apart (2 for masters, ENDUR-0044). */
export function minHardGapDays(age: number): number {
  return isMasters(age) ? 2 : 1;
}

/** ENDUR-0022 / -0043 / -0044: most training days a week. */
export function maxTrainingDays(age: number): number {
  return isYouth(age) || isMasters(age) ? 5 : 6;
}

export function growthMax(age: number): { max: number; ruleId: string } {
  if (isYouth(age)) return { max: YOUTH_GROWTH_MAX, ruleId: 'ENDUR-0043' };
  if (isMasters(age)) return { max: MASTERS_GROWTH_MAX, ruleId: 'ENDUR-0044' };
  return { max: ADULT_GROWTH_MAX, ruleId: 'ENDUR-0003' };
}

/** At most 2 hard sessions a week, 3 for advanced adults (handoff §5.2 "2–3"). */
export function maxHardPerWeek(lvl: Level, age: number): number {
  return lvl === 'advanced' && !isYouth(age) && !isMasters(age) ? 3 : 2;
}

/** Default run pace, min/km. *needs_review* (APP-LEVEL-DEFAULTS). */
export function paceMinPerKm(l: Level): number {
  return l === 'beginner' ? 7.0 : l === 'intermediate' ? 6.5 : 5.75;
}

/** Default ride speed, km/h. *needs_review*. */
export function rideSpeedKmh(l: Level): number {
  return l === 'beginner' ? 20 : l === 'intermediate' ? 24 : 28;
}

/** Recreational finish-time estimate, only used to pick the ENDUR-0009 taper band. */
export function eventDurationHours(event: EventId, l: Level): number {
  const pace = paceMinPerKm(l);
  switch (event) {
    case 'marathon':
      return (42.2 * pace) / 60;
    case 'half_marathon':
      return (21.1 * pace) / 60;
    case '10k':
      return (10 * pace) / 60;
    case '5k':
      return (5 * pace) / 60;
    case 'hyrox':
      return l === 'advanced' ? 1.2 : 1.5;
    case 'sprint_triathlon':
      return 1.5;
    case 'olympic_triathlon':
      return 2.8;
    case 'cycling':
      return 3.0;
  }
}

/** ENDUR-0009 bands: ≤ 1 h → 7–10 days, ≤ 3 h → 10–14 days, > 3 h → 14–21 days. */
export function taperBand(hours: number): [number, number] {
  return hours <= 1 ? [7, 10] : hours <= 3 ? [10, 14] : [14, 21];
}

/** ENDUR-0009: beginners take the upper bound, others the midpoint. */
export function taperDaysFor(event: EventId, l: Level): number {
  const [lo, hi] = taperBand(eventDurationHours(event, l));
  return l === 'beginner' ? hi : Math.floor((lo + hi) / 2);
}

const MIN_BUILD_WEEKS: Record<EventId, [number, number, number]> = {
  marathon: [16, 12, 8],
  half_marathon: [10, 8, 6],
  '10k': [6, 4, 3],
  '5k': [4, 3, 2],
  hyrox: [8, 6, 4],
  sprint_triathlon: [8, 6, 4],
  olympic_triathlon: [12, 10, 6],
  cycling: [6, 4, 3],
};

/** Shortest sensible build in weeks (product rule, *needs_review*). */
export function minBuildWeeks(event: EventId, l: Level): number {
  const i = l === 'beginner' ? 0 : l === 'intermediate' ? 1 : 2;
  return MIN_BUILD_WEEKS[event][i];
}

export function shortBuild(event: EventId, l: Level, availableDays: number): boolean {
  return availableDays < minBuildWeeks(event, l) * 7;
}

/** Taper length; on a short build at most a quarter of the plan (at least 7 days, or the whole plan). */
export function taperDays(event: EventId, l: Level, availableDays: number): number {
  const d = taperDaysFor(event, l);
  if (!shortBuild(event, l, availableDays)) return d;
  return Math.max(Math.min(d, Math.floor(availableDays / 4)), Math.min(7, availableDays));
}

/** ENDUR-0015 (+ race day): hard if intensity is hard/race or it lasts more than 90 min. */
export function isHard(s: Pick<PlannedSession, 'intensity' | 'minutes'>): boolean {
  return s.intensity === 'hard' || s.intensity === 'race' || s.minutes > HARD_DURATION_MIN;
}

export function isRace(s: Pick<PlannedSession, 'intensity'>): boolean {
  return s.intensity === 'race';
}

export const INTENSITY_RANK: Record<Intensity, number> = { rest: 0, easy: 1, moderate: 2, hard: 3, race: 4 };

/* ───────── Flags ───────── */

export function healthFlag(p: Pick<AthleteProfile, 'health'>): boolean {
  const h = p.health;
  return h.heartLungMetabolicCondition || h.chestPainFaintingPalpitations || h.heartOrBloodPressureMedicine;
}

/**
 * Last day (exclusive) of the no-impact window for a postpartum athlete (< 3 months since birth).
 * Unknown months count as 0. Pregnant (adaptive answer) → no impact for the whole plan.
 * Returns undefined when there is no window.
 */
export function noImpactUntil(p: AthleteProfile, start: ISODate): ISODate | undefined {
  if (!p.needs.includes('pregnant_postpartum')) return undefined;
  if (p.adaptive['postpartum.currently_pregnant'] === true) return '9999-12-31';
  const months = p.postpartumMonths ?? 0;
  if (months >= POSTPARTUM_NO_IMPACT_MONTHS) return undefined;
  return addMonths(start, POSTPARTUM_NO_IMPACT_MONTHS - months);
}

/** Impact disciplines (running and HYROX); rides, swims, strength and walks are low impact. */
export function isImpact(s: Pick<PlannedSession, 'discipline'>): boolean {
  return s.discipline === 'run' || s.discipline === 'hyrox';
}

/** Training days the engine may use: the athlete's days, capped by the rest-day minimum. */
export function usableTrainingDays(p: AthleteProfile, today: ISODate): number[] {
  const cap = maxTrainingDays(ageAt(p, today));
  let days = [...new Set(p.trainingDays.filter((d) => d >= 0 && d <= 6))].sort((a, b) => a - b);
  if (days.length === 0) days = [0, 2, 4];
  const dropOrder = [2, 4, 0, 1, 3, 5, 6];
  for (const d of dropOrder) {
    if (days.length <= cap) break;
    days = days.filter((x) => x !== d);
  }
  return days;
}

/** Long-run (or long-ride) caps per event, as minutes at the athlete's pace. *needs_review*. */
export function longCapMinutes(event: EventId, l: Level): number {
  const pace = paceMinPerKm(l);
  switch (event) {
    case 'marathon':
      return Math.min(32 * pace, 210);
    case 'half_marathon':
      return 19 * pace;
    case '10k':
      return 14 * pace;
    case '5k':
      return 10 * pace;
    case 'hyrox':
      return Math.min(15 * pace, 90);
    case 'sprint_triathlon':
      return 100;
    case 'olympic_triathlon':
      return 150;
    case 'cycling':
      return 240;
  }
}
