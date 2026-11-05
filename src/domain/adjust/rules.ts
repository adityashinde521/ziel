import type { Intensity, ISODate, Plan, PlannedSession, ValidationViolation } from '../types';
import { daysBetween, mondayOf } from './dates';

/**
 * Plan-change constants. Ported from docs/reference/ziel/ANDROID_HANDOFF.md §5.2 / §5.5 and
 * PlanModel.swift `PlanRules`. Values marked needs_review are product choices without a source.
 */
export const ADJUST = {
  /** ENDUR-0023 min_gap_days (adults; masters use 2). Two hard days must be MORE than this many days apart. */
  minHardGapDays: 1,
  /** ENDUR-0015 hard_definition.duration_min_over. */
  hardDurationMin: 90,
  /** ENDUR-0010: no hard session in the last 4 days before the race. */
  noHardDaysBeforeRace: 4,
  /** ENDUR-0003 adult weekly growth max (+10%). */
  weekGrowthMax: 0.1,
  /** "Goal unaffected" needs ≥ 60% of the week's load. needs_review (N-15): no source yet. */
  goalLoadFloor: 0.6,
  /** Re-entry after time away (§5.5). */
  backAfterDays: 7,
  backFactor: 0.9,
  backLongAfterDays: 14,
  backLongFactor: 0.75,
  backLongNoHardDays: 3,
  /** How long the re-entry factor applies. needs_review: the handoff gives no duration. */
  reentryWindowDays: 7,
  /** "Something easier" = 70% of the minutes, easy intensity. needs_review. */
  easierFactor: 0.7,
  easierMinMinutes: 20,
} as const;

const INTENSITY_RANK: Record<Intensity, number> = { rest: 0, easy: 1, moderate: 2, hard: 3, race: 4 };

export function intensityRank(i: Intensity): number {
  return INTENSITY_RANK[i];
}

/** Counts towards load and spacing (not a rest day, not dropped). */
export function isTraining(s: PlannedSession): boolean {
  return s.status !== 'skipped' && s.discipline !== 'rest' && s.intensity !== 'rest';
}

/** ENDUR-0015: hard if intensity is hard (or race) or it lasts more than 90 min. */
export function isHard(s: PlannedSession): boolean {
  return isTraining(s) && (s.intensity === 'hard' || s.intensity === 'race' || s.minutes > ADJUST.hardDurationMin);
}

export function isRace(plan: Pick<Plan, 'raceDate'>, s: PlannedSession): boolean {
  return s.intensity === 'race' || (s.key && s.date === plan.raceDate);
}

export function isTaper(s: PlannedSession): boolean {
  return s.phase === 'taper' || s.phase === 'race';
}

/** Training minutes in the ISO week starting `monday`. Load proxy = minutes (product choice). */
export function weekLoad(sessions: readonly PlannedSession[], monday: ISODate): number {
  let sum = 0;
  for (const s of sessions) if (isTraining(s) && mondayOf(s.date) === monday) sum += s.minutes;
  return sum;
}

/** True when a hard session on `day` keeps the ENDUR-0023 gap to every other hard session. */
export function spacingOk(sessions: readonly PlannedSession[], day: ISODate, ignoreIds: ReadonlySet<string>): boolean {
  for (const o of sessions) {
    if (ignoreIds.has(o.id) || !isHard(o)) continue;
    if (Math.abs(daysBetween(o.date, day)) <= ADJUST.minHardGapDays) return false;
  }
  return true;
}

/** ENDUR-0010: a hard session may not sit in the last N days before the race. */
export function preRaceOk(raceDate: ISODate, day: ISODate): boolean {
  const d = daysBetween(day, raceDate);
  return d <= 0 || d > ADJUST.noHardDaysBeforeRace;
}

/**
 * Small rule check over a plan after a change, compared with the plan before it.
 * Rules: spacing (ENDUR-0023), no hard in the last days (ENDUR-0010), race fixed (RACE-FIXED),
 * taper never harder (ENDUR-0009), and the change never grows a week by more than +10% (ENDUR-0003).
 */
export function checkPlan(after: Plan, before: Plan): ValidationViolation[] {
  const out: ValidationViolation[] = [];
  const hard = after.sessions.filter((s) => isHard(s) && !isRace(after, s)).sort((a, b) => a.date.localeCompare(b.date));
  const allHard = after.sessions.filter(isHard).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  for (let i = 1; i < allHard.length; i++) {
    const prev = allHard[i - 1]!;
    const cur = allHard[i]!;
    if (daysBetween(prev.date, cur.date) <= ADJUST.minHardGapDays) {
      out.push({ ruleId: 'ENDUR-0023', sessionId: cur.id, message: 'Two hard sessions without a day between them.' });
    }
  }
  for (const s of hard) {
    if (!preRaceOk(after.raceDate, s.date)) {
      out.push({ ruleId: 'ENDUR-0010', sessionId: s.id, message: 'Hard session in the last days before the race.' });
    }
  }

  const afterById = new Map(after.sessions.map((s) => [s.id, s]));
  if (after.raceDate !== before.raceDate) out.push({ ruleId: 'RACE-FIXED', message: 'The race date changed.' });
  for (const b of before.sessions) {
    const a = afterById.get(b.id);
    if (isRace(before, b) && (!a || a.date !== b.date || a.status === 'skipped')) {
      out.push({ ruleId: 'RACE-FIXED', sessionId: b.id, message: 'The race session moved or was dropped.' });
    }
    if (a && isTaper(b) && isTraining(a) && (intensityRank(a.intensity) > intensityRank(b.intensity) || a.minutes > b.minutes)) {
      out.push({ ruleId: 'ENDUR-0009', sessionId: b.id, message: 'A taper session became harder.' });
    }
  }

  const weeks = new Set([...before.sessions, ...after.sessions].map((s) => mondayOf(s.date)));
  for (const w of weeks) {
    const lb = weekLoad(before.sessions, w);
    const la = weekLoad(after.sessions, w);
    if (la > lb * (1 + ADJUST.weekGrowthMax) + 1e-9) {
      out.push({ ruleId: 'ENDUR-0003', message: `Week of ${w} grew by more than 10%.` });
    }
  }
  return out;
}

/** Violations present after the change that were not there before it. */
export function newViolations(after: Plan, before: Plan): ValidationViolation[] {
  const key = (v: ValidationViolation) => `${v.ruleId}|${v.sessionId ?? ''}|${v.message}`;
  const existing = new Set(checkPlan(before, before).map(key));
  return checkPlan(after, before).filter((v) => !existing.has(key(v)));
}
