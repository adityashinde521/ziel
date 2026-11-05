import type { ISODate, Plan, PlanChangePreview, PlanChangeRequest, PlannedSession } from '../types';
import { daysBetween, mondayOf, weekDays } from './dates';
import { ADJUST, isHard, isRace, isTraining, newViolations, preRaceOk, spacingOk, weekLoad } from './rules';

/**
 * PlanAdjuster (handoff §5.5). Pure: takes a plan and a change request, returns a preview.
 * Numbers come from here, never from the model. Nothing is written until applyChange.
 */

export type AdjustNoteCode =
  | 'nothing_on_day'
  | 'race_kept'
  | 'key_moved'
  | 'key_no_slot'
  | 'easy_dropped'
  | 'shortened'
  | 'made_easier'
  | 'moved'
  | 'moved_to_nearest_valid'
  | 'no_valid_day'
  | 'missing_minutes'
  | 'missing_target'
  | 'reentry'
  | 'reentry_no_hard'
  | 'past_day';

export interface AdjustNote {
  code: AdjustNoteCode;
  sessionId?: string;
  date?: ISODate;
  /** e.g. the re-entry factor or the capped minutes; always computed by code. */
  value?: number;
}

export interface AdjustPreview extends PlanChangePreview {
  planId: string;
  baseVersion: number;
  /** False when the request changes nothing (the UI says so instead of offering Apply). */
  changed: boolean;
  notes: AdjustNote[];
  /** For `move`: the day actually used (moveTo, or the nearest valid day). */
  proposedMoveTo?: ISODate;
  /** Key sessions that kept their intent at reduced volume (short on time). */
  shortenedKeySessionIds: string[];
}

export interface PlanState {
  current: Plan | null;
  previous: Plan | null;
}

const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);
const scaleKm = (km: number | undefined, f: number) => (km == null ? undefined : Math.round(km * f * 10) / 10);

export function previewChange(plan: Plan, req: PlanChangeRequest, today: ISODate): AdjustPreview {
  const work = new Map<string, PlannedSession>(plan.sessions.map((s) => [s.id, { ...s, sourceIds: [...s.sourceIds] }]));
  const touched = new Set<string>();
  const dropped = new Set<string>();
  const intentChanged = new Set<string>();
  const shortenedKeys = new Set<string>();
  const notes: AdjustNote[] = [];
  let proposedMoveTo: ISODate | undefined;

  const all = () => [...work.values()];
  const editable = (s: PlannedSession) =>
    s.date >= today && s.status !== 'done' && s.status !== 'skipped' && isTraining(s) && !isRace(plan, s);
  const onDay = (day: ISODate) =>
    all()
      .filter((s) => s.date === day && isTraining(s))
      .sort((a, b) => Number(b.key) - Number(a.key) || a.id.localeCompare(b.id));
  const update = (id: string, patch: Partial<PlannedSession>) => {
    const s = work.get(id);
    if (!s) return;
    work.set(id, { ...s, ...patch, status: patch.status ?? 'adapted' });
    touched.add(id);
  };
  const drop = (s: PlannedSession) => {
    update(s.id, { status: 'skipped' });
    dropped.add(s.id);
  };

  /** A day `s` may go to: same ISO week, not past, not blocked, before the race, no key/hard occupant, rules kept. */
  const canPlace = (s: PlannedSession, day: ISODate, blocked: ReadonlySet<ISODate>): boolean => {
    if (day < today || blocked.has(day) || day >= plan.raceDate) return false;
    if (mondayOf(day) !== mondayOf(s.date)) return false;
    const occupants = onDay(day).filter((o) => o.id !== s.id);
    if (occupants.some((o) => o.key || isHard(o) || !editable(o))) return false;
    if (isHard(s)) {
      if (!spacingOk(all(), day, new Set([s.id, ...occupants.map((o) => o.id)]))) return false;
      if (!preRaceOk(plan.raceDate, day)) return false;
    }
    return true;
  };

  /** Nearest valid day to `preferred` in the session's week (empty days win ties, then the earlier day). */
  const findSlot = (s: PlannedSession, preferred: ISODate, blocked: ReadonlySet<ISODate>): ISODate | undefined => {
    const candidates = weekDays(s.date).filter((d) => d !== s.date && canPlace(s, d, blocked));
    candidates.sort(
      (a, b) =>
        Math.abs(daysBetween(preferred, a)) - Math.abs(daysBetween(preferred, b)) ||
        onDay(a).length - onDay(b).length ||
        a.localeCompare(b),
    );
    return candidates[0];
  };

  const pickSession = (day: ISODate | undefined): PlannedSession | undefined => {
    if (req.sessionId) {
      const s = work.get(req.sessionId);
      return s && editable(s) ? s : undefined;
    }
    return day ? onDay(day).find(editable) : undefined;
  };

  /** Back after ≥ 7 days away ×0.9; ≥ 14 days ×0.75 and no hard session for 3 days (§5.5). */
  const applyReentry = (away: ISODate[]) => {
    if (away.length < ADJUST.backAfterDays) return;
    const long = away.length >= ADJUST.backLongAfterDays;
    const factor = long ? ADJUST.backLongFactor : ADJUST.backFactor;
    const last = away[away.length - 1]!;
    for (const s of all()) {
      const d = daysBetween(last, s.date);
      if (d < 1 || d > ADJUST.reentryWindowDays || !editable(s)) continue;
      let minutes = round5(s.minutes * factor);
      let intensity = s.intensity;
      if (long && d <= ADJUST.backLongNoHardDays && isHard(s)) {
        intensity = 'easy';
        minutes = Math.min(minutes, ADJUST.hardDurationMin);
        if (s.key) intentChanged.add(s.id);
        notes.push({ code: 'reentry_no_hard', sessionId: s.id, date: s.date });
      }
      minutes = Math.min(minutes, s.minutes);
      if (minutes === s.minutes && intensity === s.intensity) continue;
      update(s.id, { minutes, intensity, distanceKm: scaleKm(s.distanceKm, minutes / s.minutes) });
      notes.push({ code: 'reentry', sessionId: s.id, date: s.date, value: factor });
    }
  };

  const missingCode = (day: ISODate | undefined): AdjustNoteCode => {
    if (day && plan.sessions.some((x) => x.date === day && isRace(plan, x))) return 'race_kept';
    return day && day < today ? 'past_day' : 'nothing_on_day';
  };

  const dates = [...new Set(req.dates)].sort();

  switch (req.kind) {
    case 'away': {
      const blocked = new Set(dates);
      const hit = all()
        .filter((s) => blocked.has(s.date) && isTraining(s))
        .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
      for (const s of hit) {
        if (isRace(plan, s)) notes.push({ code: 'race_kept', sessionId: s.id, date: s.date });
        else if (s.date < today) notes.push({ code: 'past_day', sessionId: s.id, date: s.date });
      }
      // Easy sessions on away days are dropped, not caught up.
      for (const s of hit.filter((x) => editable(x) && !x.key)) {
        drop(s);
        notes.push({ code: 'easy_dropped', sessionId: s.id, date: s.date });
      }
      // Key sessions move within the same ISO week, keeping the spacing rules.
      for (const s of hit.filter((x) => editable(x) && x.key)) {
        const slot = findSlot(s, s.date, blocked);
        if (!slot) {
          drop(s);
          notes.push({ code: 'key_no_slot', sessionId: s.id, date: s.date });
          continue;
        }
        for (const o of onDay(slot).filter((x) => x.id !== s.id)) {
          drop(o);
          notes.push({ code: 'easy_dropped', sessionId: o.id, date: o.date });
        }
        update(s.id, { date: slot });
        notes.push({ code: 'key_moved', sessionId: s.id, date: slot });
      }
      applyReentry(dates);
      break;
    }
    case 'short_on_time': {
      const cap = req.minutesAvailable;
      if (cap == null || !(cap > 0)) {
        notes.push({ code: 'missing_minutes' });
        break;
      }
      for (const day of dates) {
        for (const s of onDay(day)) {
          if (isRace(plan, s)) {
            notes.push({ code: 'race_kept', sessionId: s.id, date: day });
            continue;
          }
          if (!editable(s) || s.minutes <= cap) continue;
          update(s.id, {
            minutes: cap,
            distanceKm: scaleKm(s.distanceKm, cap / s.minutes),
            title: s.key ? `${s.title} · shortened` : s.title,
          });
          if (s.key) shortenedKeys.add(s.id);
          notes.push({ code: 'shortened', sessionId: s.id, date: day, value: cap });
        }
      }
      break;
    }
    case 'move': {
      const s = pickSession(dates[0]);
      if (!s) {
        notes.push({ code: missingCode(dates[0]), date: dates[0] });
        break;
      }
      if (!req.moveTo) {
        notes.push({ code: 'missing_target', sessionId: s.id });
        break;
      }
      const target =
        req.moveTo !== s.date && canPlace(s, req.moveTo, new Set()) ? req.moveTo : findSlot(s, req.moveTo, new Set());
      if (!target) {
        notes.push({ code: 'no_valid_day', sessionId: s.id, date: req.moveTo });
        break;
      }
      proposedMoveTo = target;
      const from = s.date;
      // Easy sessions on the target day swap to the freed day (nothing is lost on a move).
      for (const o of onDay(target).filter((x) => x.id !== s.id)) update(o.id, { date: from });
      update(s.id, { date: target });
      notes.push({ code: target === req.moveTo ? 'moved' : 'moved_to_nearest_valid', sessionId: s.id, date: target });
      break;
    }
    case 'easier': {
      const s = pickSession(dates[0]);
      if (!s) {
        notes.push({ code: missingCode(dates[0]), date: dates[0] });
        break;
      }
      const minutes = Math.min(
        s.minutes,
        ADJUST.hardDurationMin,
        Math.max(ADJUST.easierMinMinutes, round5(s.minutes * ADJUST.easierFactor)),
      );
      update(s.id, {
        minutes,
        distanceKm: scaleKm(s.distanceKm, minutes / s.minutes),
        intensity: 'easy',
        title: `Easy ${s.discipline} · instead of ${s.title}`,
      });
      if (s.key) intentChanged.add(s.id);
      notes.push({ code: 'made_easier', sessionId: s.id, date: s.date, value: minutes });
      break;
    }
  }

  const afterPlan: Plan = { ...plan, sessions: all() };
  const beforeById = new Map(plan.sessions.map((s) => [s.id, s]));
  const ids = [...touched].sort((a, b) => {
    const da = beforeById.get(a)?.date ?? '';
    const db = beforeById.get(b)?.date ?? '';
    return da.localeCompare(db) || a.localeCompare(b);
  });
  const before = ids.map((id) => beforeById.get(id)).filter((s): s is PlannedSession => !!s);
  const after = ids.map((id) => work.get(id)).filter((s): s is PlannedSession => !!s);

  const weeks = new Set([...before, ...after].map((s) => mondayOf(s.date)));
  let weekLoadRatio = 1;
  for (const w of weeks) {
    const lb = weekLoad(plan.sessions, w);
    const la = weekLoad(afterPlan.sessions, w);
    if (lb > 0) weekLoadRatio = Math.min(weekLoadRatio, la / lb);
  }
  const keyInWeeks = plan.sessions.filter((s) => s.key && weeks.has(mondayOf(s.date)) && isTraining(s));
  const keptKeySessionIds = keyInWeeks.filter((s) => !dropped.has(s.id) && !intentChanged.has(s.id)).map((s) => s.id);

  return {
    request: req,
    planId: plan.id,
    baseVersion: plan.version,
    changed: touched.size > 0,
    before,
    after,
    keptKeySessionIds,
    droppedSessionIds: [...dropped].sort(),
    violations: newViolations(afterPlan, plan),
    // needs_review (N-15): the 60% load floor is a product choice without a source.
    goalUnaffected: keptKeySessionIds.length === keyInWeeks.length && weekLoadRatio >= ADJUST.goalLoadFloor,
    weekLoadRatio: Math.round(weekLoadRatio * 1000) / 1000,
    notes,
    proposedMoveTo,
    shortenedKeySessionIds: [...shortenedKeys],
  };
}

/** Writes a preview into the plan; the old plan becomes `previous` for Undo. A stale preview changes nothing. */
export function applyChange(state: PlanState, preview: AdjustPreview): PlanState {
  const cur = state.current;
  if (!cur || cur.id !== preview.planId || cur.version !== preview.baseVersion || !preview.changed) return state;
  const changed = new Map(preview.after.map((s) => [s.id, s]));
  const sessions = cur.sessions
    .map((s) => changed.get(s.id) ?? s)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { current: { ...cur, version: cur.version + 1, sessions }, previous: cur };
}

/** Restores the plan before the last change. One level of Undo. */
export function undoChange(state: PlanState): PlanState {
  if (!state.previous) return state;
  return { current: state.previous, previous: null };
}
