/**
 * Fueling Lab (RaceReady hypothesis H3: rehearsal → tolerance). Pure and explainable on purpose:
 * every target comes with the rule that produced it, so the athlete (and a reviewer) can follow it.
 *
 * Rules (FUEL-0006 gut training; step sizes and GI bands are product choices, needs_review):
 * - Only sessions ≥ 75 min with a carbohydrate "during" line.
 * - Start at the low end of the session's during range.
 * - +10 g/h only after two consecutive logs with GI ≤ 2, energy ≥ 3 and the target actually taken.
 * - Hold when GI is 3–5 (or energy < 3, or less than the target was taken).
 * - −10 g/h when GI ≥ 6.
 * - Never above 90 g/h and never above the session's during upper bound.
 * - GI ≥ 7 on two logs → suggest professional advice (a flag, not a diagnosis).
 */
import type { FuelingLabEntry, PlannedSession } from '../types';
import { planDuring } from './planner';

export const LAB = {
  minSessionMin: 75,
  stepGPerHour: 10,
  maxGPerHour: 90,
  minGPerHour: 20,
  goodGiMax: 2,
  goodEnergyMin: 3,
  holdGiMin: 3,
  stepDownGiMin: 6,
  adviceGiMin: 7,
  adviceCount: 2,
  streakToRaise: 2,
  /** A log counts toward a raise only if at least target − 5 g/h was taken. */
  takenSlackGPerHour: 5,
} as const;

export type GiBand = 'none' | 'mild' | 'moderate' | 'severe';

/** For telemetry (lab.gi_band) and UI colour; never the raw score. */
export function giBand(gi: number): GiBand {
  if (gi <= LAB.goodGiMax) return 'none';
  if (gi < LAB.stepDownGiMin) return 'mild';
  if (gi < LAB.adviceGiMin) return 'moderate';
  return 'severe';
}

export type TargetReason =
  | 'start'
  | 'raise'
  | 'streak_1'
  | 'hold_gi'
  | 'hold_low_energy'
  | 'hold_under_target'
  | 'step_down'
  | 'at_cap';

export interface LabBounds {
  lowGPerHour: number;
  capGPerHour: number;
}

export interface LabTarget extends LabBounds {
  eligible: true;
  targetGPerHour: number;
  reason: TargetReason;
  explanation: string;
  seekAdvice: boolean;
  sourceIds: string[];
}

export type LabResult = LabTarget | { eligible: false; explanation: string };

export function labBounds(session: PlannedSession, isRace = session.intensity === 'race'): LabBounds | undefined {
  if (session.minutes < LAB.minSessionMin) return undefined;
  const during = planDuring(session, isRace);
  if (!during.carbsGPerHour) return undefined;
  const cap = Math.min(LAB.maxGPerHour, during.carbsGPerHour[1]);
  return { lowGPerHour: Math.min(during.carbsGPerHour[0], cap), capGPerHour: cap };
}

export function sortHistory(history: readonly FuelingLabEntry[]): FuelingLabEntry[] {
  return [...history].sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)));
}

export function needsAdvice(history: readonly FuelingLabEntry[]): boolean {
  return history.filter((e) => e.giSymptoms >= LAB.adviceGiMin).length >= LAB.adviceCount;
}

const EXPLAIN: Record<TargetReason, (t: number, step: number) => string> = {
  start: (t) => `Start at ${t} g/h, the low end of this session's range.`,
  raise: (t, s) => `Two good rehearsals in a row, so up ${s} g/h to ${t} g/h.`,
  streak_1: (t) => `One good rehearsal at this rate; one more before going up. Stay at ${t} g/h.`,
  hold_gi: (t) => `Some gut symptoms last time; stay at ${t} g/h until it feels easy.`,
  hold_low_energy: (t) => `Energy was low last time; stay at ${t} g/h.`,
  hold_under_target: (t) => `Last time you took less than planned; repeat ${t} g/h.`,
  step_down: (t) => `Strong gut symptoms last time, so down to ${t} g/h.`,
  at_cap: (t) => `You are at ${t} g/h, the top of this session's range. Hold it.`,
};

/**
 * Replays the whole history in date order. The rehearsal target is the athlete's, not the session's:
 * it carries across long sessions, bounded by the current session's range.
 */
export function nextTarget(history: readonly FuelingLabEntry[], session: PlannedSession, isRace?: boolean): LabResult {
  const bounds = labBounds(session, isRace);
  if (!bounds) return { eligible: false, explanation: `Fueling Lab is for sessions of ${LAB.minSessionMin} min or more.` };
  const { lowGPerHour: low, capGPerHour: cap } = bounds;
  const floor = Math.min(LAB.minGPerHour, low);
  let target = low;
  let streak = 0;
  let reason: TargetReason = 'start';

  for (const e of sortHistory(history)) {
    if (e.giSymptoms >= LAB.stepDownGiMin) {
      target = Math.max(floor, target - LAB.stepGPerHour);
      streak = 0;
      reason = 'step_down';
    } else if (e.giSymptoms >= LAB.holdGiMin) {
      streak = 0;
      reason = 'hold_gi';
    } else if (e.energy < LAB.goodEnergyMin) {
      streak = 0;
      reason = 'hold_low_energy';
    } else if (e.takenCarbsGPerHour < target - LAB.takenSlackGPerHour) {
      streak = 0;
      reason = 'hold_under_target';
    } else {
      streak += 1;
      if (streak >= LAB.streakToRaise) {
        const raised = Math.min(cap, target + LAB.stepGPerHour);
        reason = raised > target ? 'raise' : 'at_cap';
        target = raised;
        streak = 0;
      } else {
        reason = target >= cap ? 'at_cap' : 'streak_1';
      }
    }
  }
  // A cap from a shorter session never lets an earlier, higher target through.
  target = Math.min(cap, Math.max(floor, target));
  const seekAdvice = needsAdvice(history);
  const explanation =
    EXPLAIN[reason](target, LAB.stepGPerHour) +
    (seekAdvice ? ' Severe gut symptoms twice: talk to a sports dietitian or doctor before raising again.' : '');
  return {
    eligible: true,
    targetGPerHour: target,
    lowGPerHour: low,
    capGPerHour: cap,
    reason,
    explanation,
    seekAdvice,
    sourceIds: ['FUEL-0006', 'FUEL-0004', 'product_choice'],
  };
}

export interface ToleranceSummary {
  /** Highest rate (rounded to 5 g/h) taken with GI ≤ 2. */
  bestToleratedGPerHour?: number;
  timesAtBest: number;
  /** Highest rate ever taken. */
  maxTestedGPerHour?: number;
  /** Rates where GI was ≥ 6. */
  symptomRatesGPerHour: number[];
  seekAdvice: boolean;
  text: string;
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const r5 = (v: number) => Math.round(v / 5) * 5;

/** "tolerated 45 g/h twice, untested above 50" */
export function toleranceSummary(history: readonly FuelingLabEntry[]): ToleranceSummary {
  if (history.length === 0)
    return { timesAtBest: 0, symptomRatesGPerHour: [], seekAdvice: false, text: 'No rehearsals logged yet' };
  const good = history.filter((e) => e.giSymptoms <= LAB.goodGiMax).map((e) => r5(e.takenCarbsGPerHour));
  const maxTested = Math.max(...history.map((e) => r5(e.takenCarbsGPerHour)));
  const symptomRates = [...new Set(history.filter((e) => e.giSymptoms >= LAB.stepDownGiMin).map((e) => r5(e.takenCarbsGPerHour)))].sort(
    (a, b) => a - b,
  );
  const seekAdvice = needsAdvice(history);
  const parts: string[] = [];
  let best: number | undefined;
  let count = 0;
  if (good.length > 0) {
    best = Math.max(...good);
    count = good.filter((g) => g === best).length;
    parts.push(`tolerated ${best} g/h ${times(count)}`);
  } else {
    parts.push('nothing tolerated without symptoms yet');
  }
  if (symptomRates.length > 0) parts.push(`symptoms at ${symptomRates.join(', ')} g/h`);
  parts.push(`untested above ${maxTested}`);
  return {
    bestToleratedGPerHour: best,
    timesAtBest: count,
    maxTestedGPerHour: maxTested,
    symptomRatesGPerHour: symptomRates,
    seekAdvice,
    text: parts.join(', '),
  };
}
