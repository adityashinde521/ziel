/**
 * Plan engine (handoff §5.1–5.2). Deterministic: the same profile and day always give the same plan.
 * Every number is computed here; the model never produces plan numbers (D-020).
 *
 * Shape: Monday–Sunday weeks from the anchor day to race day. Each week gets slots on the athlete's training days
 * (long, quality, strength, easy; race week: race touch, shakeouts, race). Minutes come from one load factor per
 * week, chosen by binary search as the largest factor that keeps every weekly rule (growth, down week, taper);
 * per-session rules (spike cap, long share, health caps) are clamps inside the week builder.
 */
import type { AthleteProfile, Discipline, EventId, ISODate, Intensity, Level, Phase, Plan, PlannedSession } from '../types';
import { template, type Template } from './library';
import { DOWN_WEEK_RULE, TAPER_RULE, historyValue, seedHistory, spikeCapMinutes, type HistoryEntry } from './load';
import {
  HEALTH_FLAG_MAX_MIN,
  NO_HARD_DAYS_BEFORE_RACE,
  TAPER_WEEK_MAX_SHARE,
  addDays,
  ageAt,
  dayNumber,
  daysBetween,
  eventDurationHours,
  fromDayNumber,
  growthMax,
  healthFlag,
  isHard,
  isMasters,
  isYouth,
  level,
  longCapMinutes,
  longShareMax,
  maxHardPerWeek,
  minBuildWeeks,
  minHardGapDays,
  mondayOf,
  noImpactUntil,
  paceMinPerKm,
  rideSpeedKmh,
  shortBuild,
  taperDays,
  usableTrainingDays,
  weekday,
} from './rules';

export const EVENT_NAMES: Record<EventId, string> = {
  marathon: 'Marathon',
  half_marathon: 'Half marathon',
  '10k': '10K',
  '5k': '5K',
  hyrox: 'HYROX',
  sprint_triathlon: 'Sprint triathlon',
  olympic_triathlon: 'Olympic triathlon',
  cycling: 'Cycling event',
};

const EVENT_KM: Partial<Record<EventId, number>> = { marathon: 42.2, half_marathon: 21.1, '10k': 10, '5k': 5 };

type SlotKind = 'easy' | 'quality' | 'long' | 'strength' | 'raceTouch' | 'shake' | 'race';

interface Slot {
  date: ISODate;
  kind: SlotKind;
  /** Index among this week's easy slots (rotates disciplines for HYROX and triathlon). */
  easyIndex: number;
}

interface Ctx {
  p: AthleteProfile;
  today: ISODate;
  race: ISODate;
  lvl: Level;
  age: number;
  pace: number;
  hf: boolean;
  noImpactEnd?: ISODate;
  taperStart: ISODate;
  days: number[];
  longWd: number;
  qPattern1: number[];
  qPattern2: number[];
  strengthOn: boolean;
  base: { easy: number; quality: number; long: number };
  longCap: number;
  walkRun: boolean;
}

/* ───────── Slot pattern ───────── */

function circ(a: number, b: number): number {
  const d = Math.abs(a - b);
  return Math.min(d, 7 - d);
}

function pickQualityDays(days: number[], longWd: number, q: number, need: number): number[] {
  const cands = days.filter((d) => d !== longWd);
  if (q <= 0) return [];
  if (q === 1) {
    let best: number | undefined;
    let bestDist = -1;
    for (const d of cands) {
      const dist = circ(d, longWd);
      if (dist >= need && dist > bestDist) {
        best = d;
        bestDist = dist;
      }
    }
    return best === undefined ? [] : [best];
  }
  let bestPair: number[] = [];
  let bestMin = -1;
  for (let i = 0; i < cands.length; i++) {
    for (let j = i + 1; j < cands.length; j++) {
      const a = cands[i]!;
      const b = cands[j]!;
      const m = Math.min(circ(a, longWd), circ(b, longWd), circ(a, b));
      if (m >= need && m > bestMin) {
        bestPair = [a, b];
        bestMin = m;
      }
    }
  }
  return bestPair.length ? bestPair : pickQualityDays(days, longWd, 1, need);
}

function qualityCount(ctx: Ctx, week: number): number {
  if (ctx.hf) return 0;
  if (ctx.lvl === 'beginner' && week < 9) return 0; // ENDUR-0028: beginners get the long run only until week 9
  if (ctx.lvl === 'advanced' && ctx.days.length >= 5 && maxHardPerWeek(ctx.lvl, ctx.age) >= 3) return 2;
  return 1;
}

/* ───────── Templates ───────── */

function templateId(kind: SlotKind, ctx: Ctx, week: number, easyIndex: number): string {
  const { p, hf, age } = ctx;
  const odd = week % 2 === 1;
  const strengthId = (eventDefault: string) =>
    hf ? 'STR-RUN-007' : isYouth(age) ? 'STR-YTH-001' : isMasters(age) ? 'STR-MAS-001' : eventDefault;
  switch (p.event) {
    case 'marathon':
    case 'half_marathon':
    case '10k':
    case '5k':
      switch (kind) {
        case 'easy':
          return ctx.walkRun && week < 9 ? 'RUN-WR-001' : 'RUN-EZ-001';
        case 'quality':
          if (isYouth(age)) return odd ? 'RUN-TH-004' : 'YTH-RUN-002';
          if (isMasters(age)) return odd ? 'RUN-TH-004' : 'MAS-RUN-001';
          return odd ? 'RUN-TH-004' : 'RUN-IN-001';
        case 'long':
          return ctx.walkRun && week < 9 ? 'RUN-WR-008' : 'RUN-LR-001';
        case 'strength':
          return strengthId('STR-RUN-001');
        case 'raceTouch':
          return 'RUN-RP-006';
        case 'shake':
          return 'RUN-EZ-004';
        case 'race':
          return p.event === 'marathon' ? 'RUN-RD-004' : p.event === 'half_marathon' ? 'RUN-RD-003' : p.event === '10k' ? 'RUN-RD-002' : 'RUN-RD-001';
      }
      break;
    case 'hyrox':
      switch (kind) {
        case 'easy':
          return easyIndex % 2 === 0 ? 'RUN-EZ-001' : 'HYX-ST-001';
        case 'quality':
          return odd ? 'HYX-CR-001' : 'HYX-ST-003';
        case 'long':
          return 'RUN-LR-001';
        case 'strength':
          return hf ? 'STR-RUN-007' : 'STR-HYX-001';
        case 'raceTouch':
          return 'RUN-RP-006';
        case 'shake':
          return 'RUN-EZ-004';
        case 'race':
          return 'HYX-RD-001';
      }
      break;
    case 'sprint_triathlon':
    case 'olympic_triathlon':
      switch (kind) {
        case 'easy':
          return (['SWIM-TE-001', 'BIKE-EZ-001', 'RUN-EZ-001'] as const)[(easyIndex + week) % 3]!;
        case 'quality':
          return (['SWIM-CSS-001', 'BIKE-IN-001', 'RUN-IN-001'] as const)[week % 3]!;
        case 'long':
          return odd ? 'RUN-LR-001' : 'BIKE-LR-001';
        case 'strength':
          return hf ? 'STR-RUN-007' : 'STR-TRI-001';
        case 'raceTouch':
          return 'BIKE-RP-001';
        case 'shake':
          return 'TRI-TR-001';
        case 'race':
          return p.event === 'sprint_triathlon' ? 'TRI-RD-001' : 'TRI-RD-002';
      }
      break;
    case 'cycling':
      switch (kind) {
        case 'easy':
          return 'BIKE-EZ-001';
        case 'quality':
          return odd ? 'BIKE-IN-001' : 'BIKE-IN-002';
        case 'long':
          return 'BIKE-LR-001';
        case 'strength':
          return hf ? 'STR-RUN-007' : 'STR-CYC-001';
        case 'raceTouch':
          return 'BIKE-RP-001';
        case 'shake':
          return 'BIKE-EZ-002';
        case 'race':
          return 'BIKE-RD-001';
      }
  }
  return 'RUN-EZ-001';
}

/** Easy template for the same discipline (used when a quality session is demoted). */
function easyFor(discipline: Discipline): string {
  switch (discipline) {
    case 'swim':
      return 'SWIM-TE-001';
    case 'ride':
      return 'BIKE-EZ-001';
    case 'hyrox':
      return 'HYX-ST-001';
    case 'mobility':
      return 'WALK-EZ-001';
    case 'strength':
      return 'STR-RUN-007';
    default:
      return 'RUN-EZ-001';
  }
}

/* ───────── Week builder ───────── */

interface WeekResult {
  sessions: PlannedSession[];
  total: number;
}

function buildWeek(
  ctx: Ctx,
  week: number,
  slots: Slot[],
  f: number,
  history: readonly HistoryEntry[],
  extraRules: string[],
  lowFloors = false,
): WeekResult {
  const { lvl, hf } = ctx;
  const draft: { slot: Slot; t: Template; minutes: number; capped: boolean }[] = [];
  const local: HistoryEntry[] = [...history];

  const nonRace = slots.filter((s) => s.kind !== 'race');
  const order = [...nonRace.filter((s) => s.kind !== 'long'), ...nonRace.filter((s) => s.kind === 'long')];

  for (const slot of order) {
    let t = template(templateId(slot.kind, ctx, week, slot.easyIndex));
    // Postpartum (< 3 months) or pregnant: no impact (SAFE-0019).
    if (ctx.noImpactEnd && slot.date < ctx.noImpactEnd && (t.discipline === 'run' || t.discipline === 'hyrox')) {
      t = template('WALK-EZ-001');
    }
    if (ctx.noImpactEnd && slot.date < ctx.noImpactEnd && t.discipline === 'strength') t = template('RTR-PP-001');
    if (hf && t.intensity !== 'easy') t = { ...t, intensity: 'easy', key: false };

    let target: number;
    let floor: number;
    let cap: number;
    switch (slot.kind) {
      case 'easy':
        target = ctx.base.easy * f;
        floor = 15;
        cap = t.discipline === 'swim' || t.discipline === 'hyrox' ? 50 : 75;
        break;
      case 'quality':
        target = ctx.base.quality * f;
        floor = 20;
        cap = 70;
        break;
      case 'long':
        target = ctx.base.long * f;
        floor = 15;
        cap = ctx.longCap;
        break;
      case 'strength':
        target = 30 * f;
        floor = 15;
        cap = t.id === 'RTR-PP-001' ? 20 : 30;
        break;
      case 'raceTouch':
        target = ctx.base.quality * f;
        floor = 20;
        cap = 35;
        break;
      default:
        target = ctx.base.easy * f * 0.6;
        floor = 15;
        cap = 30;
    }
    if (hf) cap = Math.min(cap, HEALTH_FLAG_MAX_MIN);
    if (lowFloors) floor = 10;
    const day = dayNumber(slot.date);
    const before = local.filter((e) => e.day < day);
    const spike = spikeCapMinutes(before, t.discipline, day, lvl);
    let minutes = Math.min(cap, Math.max(floor, target));
    let capped = false;
    if (minutes > spike) {
      minutes = spike;
      capped = true;
    }
    if (slot.kind === 'long') {
      const others = draft.reduce((a, d) => a + d.minutes, 0);
      if (others > 0) {
        const k = longShareMax(lvl, nonRace.length);
        minutes = Math.min(minutes, (k / (1 - k)) * others);
      }
    }
    minutes = Math.max(1, Math.floor(minutes + 1e-9));
    draft.push({ slot, t, minutes, capped });
    local.push({ day, discipline: t.discipline, value: historyValue({ discipline: t.discipline, minutes }, lvl) });
  }

  const sessions: PlannedSession[] = draft.map(({ slot, t, minutes, capped }) =>
    makeSession(ctx, week, slot.date, t, minutes, [
      ...(capped ? ['ENDUR-0001'] : []),
      ...(ctx.noImpactEnd && slot.date < ctx.noImpactEnd ? ['SAFE-0019'] : []),
      ...(slot.date >= ctx.taperStart ? [TAPER_RULE] : []),
      ...extraRules,
    ]),
  );
  for (const slot of slots.filter((s) => s.kind === 'race')) {
    const t = template(templateId('race', ctx, week, 0));
    const minutes = Math.round(eventDurationHours(ctx.p.event, lvl) * 60);
    const s = makeSession(ctx, week, slot.date, t, minutes, []);
    s.intensity = 'race';
    s.key = true;
    s.title = `Race day: ${EVENT_NAMES[ctx.p.event]}`;
    const km = EVENT_KM[ctx.p.event];
    if (km) s.distanceKm = km;
    sessions.push(s);
  }
  sessions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const total = sessions.filter((s) => s.intensity !== 'race').reduce((a, s) => a + s.minutes, 0);
  return { sessions, total };
}

function makeSession(ctx: Ctx, week: number, date: ISODate, t: Template, minutes: number, extra: string[]): PlannedSession {
  const s: PlannedSession = {
    id: `s-${date}`,
    date,
    week,
    phase: 'base',
    discipline: t.discipline,
    title: t.title,
    minutes,
    intensity: t.intensity as Intensity,
    key: t.key,
    templateId: t.id,
    sourceIds: [...new Set([...t.ruleIds, ...extra])],
    status: 'planned',
  };
  if (t.discipline === 'run') s.distanceKm = Math.round((minutes / ctx.pace) * 10) / 10;
  return s;
}

/** Largest f in [0, hi] whose week passes `ok` (week totals are non-decreasing in f). */
function searchFactor(build: (f: number) => WeekResult, hi: number, ok: (r: WeekResult) => boolean): { f: number; r: WeekResult } {
  const top = build(hi);
  if (ok(top)) return { f: hi, r: top };
  let lo = 0;
  let best = { f: 0, r: build(0) };
  let high = hi;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + high) / 2;
    const r = build(mid);
    if (ok(r)) {
      best = { f: mid, r };
      lo = mid;
    } else high = mid;
  }
  return best;
}

const DROP_ORDER: SlotKind[] = ['easy', 'strength', 'shake', 'raceTouch', 'quality'];

/**
 * Lighter weeks (down, taper, race week): search the factor, and when the session floors keep the week too heavy
 * (or a dropped session leaves it too light) drop one more session or allow a higher factor.
 */
function fitWeek(
  build: (slots: Slot[], f: number) => WeekResult,
  slots: Slot[],
  hi: number,
  maxes: number[],
  min = 0,
): WeekResult {
  let trial = slots;
  for (;;) {
    const t = trial;
    let fallback: WeekResult | undefined;
    for (const max of maxes) {
      const ok = (r: WeekResult) => r.total <= max + 1e-9;
      let r = searchFactor((f) => build(t, f), hi, ok).r;
      if (ok(r) && r.total < min - 1e-9) r = searchFactor((f) => build(t, f), hi * 1.6, ok).r;
      if (!ok(r)) continue;
      if (r.total >= min - 1e-9) return r;
      fallback ??= r;
    }
    if (fallback) return fallback;
    let idx = -1;
    for (const kind of DROP_ORDER) {
      idx = findLastIndex(trial, (s) => s.kind === kind);
      if (idx >= 0) break;
    }
    if (idx < 0) return build(trial, 0);
    trial = trial.filter((_, i) => i !== idx);
  }
}

/* ───────── Engine ───────── */

export function buildPlan(profile: AthleteProfile, today: ISODate): Plan {
  const lvl = level(profile);
  const race = profile.raceDate;
  const available = daysBetween(today, race);
  const plan: Plan = {
    id: `plan-${profile.event}-${today}-${race}`,
    version: 1,
    anchorDate: today,
    raceDate: race,
    event: profile.event,
    level: lvl,
    sessions: [],
  };
  if (available < 0) {
    plan.feasibilityNote = 'Your race date has passed. Pick a new date in You → Goal & schedule.';
    return plan;
  }

  const age = ageAt(profile, today);
  const pace = paceMinPerKm(lvl);
  const days = usableTrainingDays(profile, today);
  const weekend = days.filter((d) => d >= 5);
  const longWd = weekend.length ? weekend[weekend.length - 1]! : days[days.length - 1]!;
  const need = minHardGapDays(age) + 1;
  const hf = healthFlag(profile);
  const taperLen = taperDays(profile.event, lvl, available);
  const taperStart = addDays(race, -taperLen);

  const longestMin =
    profile.event === 'cycling'
      ? Math.max(30, (profile.longestKm / rideSpeedKmh(lvl)) * 60)
      : Math.max(profile.longestKm, 3) * pace;
  const ctx: Ctx = {
    p: profile,
    today,
    race,
    lvl,
    age,
    pace,
    hf,
    noImpactEnd: noImpactUntil(profile, today),
    taperStart,
    days,
    longWd,
    qPattern1: pickQualityDays(days, longWd, 1, need),
    qPattern2: pickQualityDays(days, longWd, 2, need),
    strengthOn: (profile.event === 'hyrox' && days.length >= 3) || (age >= 40 && days.length >= 4),
    base: {
      easy: Math.min(45, Math.max(15, Math.round(longestMin * 0.6))),
      quality: Math.min(50, Math.max(20, Math.round(longestMin * 0.7))),
      long: longestMin,
    },
    longCap: Math.min(longCapMinutes(profile.event, lvl), hf ? HEALTH_FLAG_MAX_MIN : Infinity),
    walkRun: lvl === 'beginner' && profile.longestKm < 5,
  };

  const g = growthMax(age);
  const firstMonday = mondayOf(today);
  const raceMonday = mondayOf(race);
  const weeksCount = daysBetween(firstMonday, raceMonday) / 7 + 1;
  const history: HistoryEntry[] = seedHistory(profile, today, lvl);
  const lastQuietDay = addDays(race, -NO_HARD_DAYS_BEFORE_RACE);

  let fLoad = 1;
  let refTotal: number | undefined;
  let peak: number | undefined;
  let prevFullLoadingTotal: number | undefined;
  let loadingRun = 0;
  let taperWeeksSeen = 0;

  for (let w = 1; w <= weeksCount; w++) {
    const monday = addDays(firstMonday, (w - 1) * 7);
    const sunday = addDays(monday, 6);
    const full = monday >= today;
    const isRaceWeek = monday === raceMonday;
    const isTaperWeek = !isRaceWeek && sunday >= taperStart;

    const q = qualityCount(ctx, w);
    const qDays = q >= 2 ? ctx.qPattern2 : q === 1 ? ctx.qPattern1 : [];
    const strengthWd = ctx.strengthOn ? days.find((d) => d !== longWd && !qDays.includes(d)) : undefined;

    let slots: Slot[] = [];
    let easyIndex = 0;
    for (const wd of days) {
      const date = addDays(monday, wd);
      if (date < today || date >= race) continue;
      let kind: SlotKind = wd === longWd ? 'long' : qDays.includes(wd) ? 'quality' : wd === strengthWd ? 'strength' : 'easy';
      if (date >= lastQuietDay && (kind === 'long' || kind === 'quality')) kind = 'shake';
      slots.push({ date, kind, easyIndex: kind === 'easy' ? easyIndex++ : 0 });
    }
    if (isRaceWeek) {
      slots = slots.slice(0, 3).map((s, i) => ({
        ...s,
        kind: i === 0 && !hf && daysBetween(s.date, race) > NO_HARD_DAYS_BEFORE_RACE ? 'raceTouch' : 'shake',
      }));
      slots.push({ date: race, kind: 'race', easyIndex: 0 });
    }

    const snapshot = [...history];
    let result: WeekResult;

    if (isRaceWeek || isTaperWeek) {
      const ratio = isRaceWeek ? 0.4 : taperWeeksSeen === 0 ? 0.6 : 0.5;
      taperWeeksSeen += isTaperWeek ? 1 : 0;
      const peakRef = peak ?? buildWeek(ctx, w, slots, fLoad, snapshot, []).total;
      const limit = Math.min(ratio, TAPER_WEEK_MAX_SHARE) * peakRef;
      result = fitWeek((sl, f) => buildWeek(ctx, w, sl, f, snapshot, [], true), slots, fLoad, [limit]);
    } else if (full && loadingRun >= 3 && prevFullLoadingTotal !== undefined) {
      // Down week (ENDUR-0004): −25–35% of the previous week, target −30%.
      const prev = prevFullLoadingTotal;
      result = fitWeek((sl, f) => buildWeek(ctx, w, sl, f, snapshot, [DOWN_WEEK_RULE], true), slots, fLoad, [0.7 * prev, 0.75 * prev], 0.65 * prev);
      loadingRun = 0;
      prevFullLoadingTotal = undefined;
    } else {
      const canCheck = full && refTotal !== undefined;
      const limit = canCheck ? (1 + g.max) * refTotal! : Infinity;
      const hi = canCheck ? fLoad * (1 + g.max) : fLoad;
      const rules = canCheck ? [g.ruleId] : [];
      const ok = (r: WeekResult) => r.total <= limit + 1e-9;
      const found = searchFactor((f) => buildWeek(ctx, w, slots, f, snapshot, rules), hi, ok);
      result = found.r;
      if (!ok(result)) {
        // Very small volumes: the session floors alone break the growth cap. Use lower floors, then fewer sessions.
        result = fitWeek((sl, f) => buildWeek(ctx, w, sl, f, snapshot, rules, true), slots, hi, [limit]);
      }
      if (full) {
        fLoad = found.f;
        refTotal = result.total;
        prevFullLoadingTotal = result.total;
        peak = Math.max(peak ?? 0, result.total);
        loadingRun += 1;
      }
    }

    for (const s of result.sessions) {
      if (s.intensity !== 'race') history.push({ day: dayNumber(s.date), discipline: s.discipline, value: historyValue(s, lvl) });
    }
    plan.sessions.push(...result.sessions);
  }

  repairSpacing(plan.sessions, age);
  assignPhases(plan.sessions, today, taperStart, race);
  plan.feasibilityNote = feasibilityNote(profile, lvl, available);
  return plan;
}

function findLastIndex<T>(arr: T[], pred: (t: T) => boolean): number {
  for (let i = arr.length - 1; i >= 0; i--) if (pred(arr[i]!)) return i;
  return -1;
}

/** ENDUR-0023: hard days more than the minimum gap apart; never two key sessions on consecutive days. */
function repairSpacing(sessions: PlannedSession[], age: number): void {
  const gap = minHardGapDays(age);
  const demotable = (s: PlannedSession) => s.intensity !== 'race' && s.minutes <= 90 && (s.key || s.intensity === 'hard');
  const demote = (s: PlannedSession) => {
    const t = template(easyFor(s.discipline));
    s.templateId = t.id;
    s.title = t.title;
    s.intensity = 'easy';
    s.key = false;
    s.sourceIds = [...new Set([...t.ruleIds, 'ENDUR-0023'])];
  };
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    let prev: PlannedSession | undefined;
    for (const s of sessions) {
      if (!(s.key || isHard(s))) continue;
      if (prev) {
        const diff = dayNumber(s.date) - dayNumber(prev.date);
        const clash = (prev.key && s.key && diff <= 1) || (isHard(prev) && isHard(s) && diff <= gap);
        if (clash) {
          const victim = demotable(s) ? s : demotable(prev) ? prev : undefined;
          if (victim) {
            demote(victim);
            changed = true;
            if (victim === prev) prev = s;
            continue;
          }
        }
      }
      prev = s;
    }
    if (!changed) break;
  }
}

function assignPhases(sessions: PlannedSession[], today: ISODate, taperStart: ISODate, race: ISODate): void {
  const span = Math.max(1, daysBetween(today, taperStart));
  for (const s of sessions) {
    let phase: Phase;
    if (s.date >= race) phase = 'race';
    else if (s.date >= taperStart) phase = 'taper';
    else {
      const frac = daysBetween(today, s.date) / span;
      phase = frac < 0.4 ? 'base' : frac < 0.8 ? 'build' : 'peak';
    }
    s.phase = phase;
  }
}

const LEVEL_WORD: Record<Level, string> = { beginner: 'new', intermediate: 'regular', advanced: 'experienced' };

export function feasibilityNote(p: Pick<AthleteProfile, 'event'>, lvl: Level, available: number): string | undefined {
  const name = EVENT_NAMES[p.event];
  if (available <= 7) {
    return `Your ${name} is ${available} day${available === 1 ? '' : 's'} away, so this is a race-week plan: short easy sessions, no build.`;
  }
  if (shortBuild(p.event, lvl, available)) {
    const weeks = Math.floor(available / 7);
    return `${weeks} week${weeks === 1 ? '' : 's'} to go is shorter than the ${minBuildWeeks(p.event, lvl)} weeks we suggest for a ${LEVEL_WORD[lvl]} athlete's ${name}. The plan builds carefully and keeps the taper short; a later race would be safer.`;
  }
  return undefined;
}

/** Weeks from `today` to race day, rounded down (for onboarding copy). */
export function weeksToGo(today: ISODate, race: ISODate): number {
  return Math.max(0, Math.floor(daysBetween(today, race) / 7));
}

export { fromDayNumber, weekday };
