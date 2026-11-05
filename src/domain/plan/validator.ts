/**
 * Plan validator (handoff §5.2). Every plan the engine writes must return 0 violations for the persona matrix.
 * It re-derives everything it needs from the plan and the profile; it does not trust engine internals.
 */
import type { AthleteProfile, Plan, PlannedSession, ValidationViolation } from '../types';
import { hasTemplate, template } from './library';
import { DOWN_WEEK_RULE, historyValue, isDownWeek, seedHistory, sessionsByWeek, spikeCapMinutes, weekTotals, type HistoryEntry } from './load';
import {
  DOWN_WEEK_CUT,
  HEALTH_FLAG_MAX_MIN,
  NO_HARD_DAYS_BEFORE_RACE,
  SPIKE_CAP_RATIO,
  TAPER_WEEK_MAX_SHARE,
  addDays,
  ageAt,
  dayNumber,
  daysBetween,
  growthMax,
  healthFlag,
  isHard,
  isImpact,
  isRace,
  level,
  longShareMax,
  maxHardPerWeek,
  maxTrainingDays,
  minHardGapDays,
  mondayOf,
  noImpactUntil,
  taperDays,
  usableTrainingDays,
  weekday,
} from './rules';

const EPS = 1e-6;

export function validatePlan(plan: Plan, profile: AthleteProfile): ValidationViolation[] {
  const out: ValidationViolation[] = [];
  const v = (ruleId: string, message: string, sessionId?: string) => out.push({ ruleId, message, sessionId });

  const anchor = plan.anchorDate;
  const race = plan.raceDate;
  const lvl = level(profile);
  const age = ageAt(profile, anchor);
  const sessions = [...plan.sessions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (daysBetween(anchor, race) < 0) return out;

  const available = daysBetween(anchor, race);
  const taperStart = addDays(race, -taperDays(profile.event, lvl, available));
  const days = new Set(usableTrainingDays(profile, anchor));
  const hf = healthFlag(profile);
  const noImpactEnd = noImpactUntil(profile, anchor);

  /* APP-SOURCED, APP-DAYS */
  const seen = new Set<string>();
  let races = 0;
  for (const s of sessions) {
    if (s.sourceIds.length === 0) v('APP-SOURCED', 'Session has no source', s.id);
    if (s.templateId && !hasTemplate(s.templateId)) v('APP-SOURCED', `Unknown template ${s.templateId}`, s.id);
    if (seen.has(s.date)) v('APP-DAYS', `Two sessions on ${s.date}`, s.id);
    seen.add(s.date);
    if (s.date < anchor || s.date > race) v('APP-DAYS', 'Session outside the plan window', s.id);
    if (isRace(s)) {
      races++;
      if (s.date !== race) v('APP-DAYS', 'Race session is not on race day', s.id);
    } else if (!days.has(weekday(s.date))) v('APP-DAYS', 'Session on a day the athlete did not choose', s.id);
  }
  if (races !== 1) v('APP-DAYS', `Expected one race session, found ${races}`);

  /* ENDUR-0022: rest days */
  const weeks = sessionsByWeek(sessions);
  const maxDays = maxTrainingDays(age);
  for (const [monday, list] of weeks) {
    const n = new Set(list.map((s) => s.date)).size;
    if (n > maxDays) v('ENDUR-0022', `Week of ${monday}: ${n} training days (max ${maxDays})`);
  }

  /* ENDUR-0001: spike cap */
  const history: HistoryEntry[] = seedHistory(profile, anchor, lvl);
  for (const s of sessions) {
    if (isRace(s)) continue;
    const day = dayNumber(s.date);
    const cap = spikeCapMinutes(history, s.discipline, day, lvl);
    if (s.minutes > cap + EPS) v('ENDUR-0001', `${s.minutes} min is over ${SPIKE_CAP_RATIO}× the 30-day longest`, s.id);
    history.push({ day, discipline: s.discipline, value: historyValue(s, lvl) });
  }

  /* Weekly growth, down weeks, taper */
  const totals = weekTotals(sessions);
  const mondays = [...weeks.keys()].sort();
  const isFull = (m: string) => m >= anchor;
  const isLoading = (m: string) => addDays(m, 6) < taperStart;
  const g = growthMax(age);
  let ref: { monday: string; total: number } | undefined;
  let run = 0;
  let prevMonday: string | undefined;
  let peak: number | undefined;
  for (const m of mondays) {
    const total = totals.get(m) ?? 0;
    const list = weeks.get(m) ?? [];
    const consecutive = prevMonday !== undefined && daysBetween(prevMonday, m) === 7;
    if (isFull(m) && isLoading(m)) {
      if (isDownWeek(list)) {
        const prevTotal = prevMonday ? (totals.get(prevMonday) ?? 0) : 0;
        if (consecutive && prevTotal > 0) {
          const ratio = total / prevTotal;
          if (ratio < 1 - DOWN_WEEK_CUT[1] - EPS || ratio > 1 - DOWN_WEEK_CUT[0] + EPS) {
            v(DOWN_WEEK_RULE, `Down week of ${m} is ${Math.round((1 - ratio) * 100)}% lighter (want 25–35%)`);
          }
        }
        run = 0;
      } else {
        if (ref && total > (1 + g.max) * ref.total + EPS) {
          v(g.ruleId, `Week of ${m} grows ${Math.round((total / ref.total - 1) * 100)}% (max ${Math.round(g.max * 100)}%)`);
        }
        ref = { monday: m, total };
        peak = Math.max(peak ?? 0, total);
        run += 1;
        if (run > 3) v(DOWN_WEEK_RULE, `Week of ${m}: more than 3 loading weeks without a down week`);
      }
    } else if (!isLoading(m) && peak !== undefined && total > TAPER_WEEK_MAX_SHARE * peak + EPS) {
      v('ENDUR-0009', `Taper week of ${m} is ${Math.round((total / peak) * 100)}% of the peak week (max 70%)`);
    }
    if (!isFull(m)) ref = undefined;
    prevMonday = m;
  }

  /* ENDUR-0010: nothing hard in the last 4 days */
  const quietFrom = addDays(race, -NO_HARD_DAYS_BEFORE_RACE);
  for (const s of sessions) {
    if (!isRace(s) && s.date >= quietFrom && s.date < race && isHard(s)) v('ENDUR-0010', 'Hard session in the last 4 days before the race', s.id);
  }

  /* ENDUR-0023: spacing; never back-to-back key sessions */
  const gap = minHardGapDays(age);
  const hard = sessions.filter(isHard);
  for (let i = 1; i < hard.length; i++) {
    const diff = dayNumber(hard[i]!.date) - dayNumber(hard[i - 1]!.date);
    if (diff <= gap) v('ENDUR-0023', `Hard days ${diff} day(s) apart (need more than ${gap})`, hard[i]!.id);
  }
  const keys = sessions.filter((s) => s.key);
  for (let i = 1; i < keys.length; i++) {
    if (dayNumber(keys[i]!.date) - dayNumber(keys[i - 1]!.date) <= 1) v('ENDUR-0023', 'Back-to-back key sessions', keys[i]!.id);
  }

  /* Hard sessions per week, long share */
  const maxHard = maxHardPerWeek(lvl, age);
  for (const [m, list] of weeks) {
    const nHard = list.filter(isHard).length;
    if (nHard > maxHard) v('ENDUR-0015', `Week of ${m}: ${nHard} hard sessions (max ${maxHard})`);
    const training = list.filter((s) => !isRace(s));
    const total = training.reduce((a, s) => a + s.minutes, 0);
    if (training.length >= 2) {
      const share = longShareMax(lvl, training.length);
      for (const s of training) {
        if (isLongRole(s) && s.minutes > share * total + EPS) {
          v('ENDUR-0005', `Long session is ${Math.round((s.minutes / total) * 100)}% of the week (max ${Math.round(share * 100)}%)`, s.id);
        }
      }
    }
  }

  /* Health flag: easy only, nothing over 90 min. Postpartum: no impact. */
  for (const s of sessions) {
    if (isRace(s)) continue;
    if (hf && (s.intensity === 'hard' || s.intensity === 'moderate' || s.minutes > HEALTH_FLAG_MAX_MIN)) {
      v('SAFE-HEALTH-FLAG', 'Health flag: only easy sessions up to 90 min', s.id);
    }
    if (noImpactEnd && s.date < noImpactEnd && isImpact(s)) v('SAFE-0019', 'Postpartum: no impact sessions yet', s.id);
  }

  return out;
}

function isLongRole(s: PlannedSession): boolean {
  return !!s.templateId && hasTemplate(s.templateId) && template(s.templateId).role === 'long';
}

/** Monday of the week a date falls in (re-exported for UI week views). */
export { mondayOf };
