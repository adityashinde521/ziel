/**
 * Readiness (handoff §5.3): daily, downgrade only. Pure TypeScript.
 * The score is never shown as a number in the UI (handoff §6.8: bands and words, no scores).
 */
import { INTENSITY_RANK } from './plan/rules';
import type { AthleteProfile, CheckIn, Decision, HealthSnapshot, PlannedSession, ReadinessResult, ReasonId } from './types';

export const READINESS = {
  energyLow: -2,
  sorenessHigh: { at: 7, delta: -2 },
  sorenessModerate: { at: 5, delta: -1 },
  sleepShortH: 6,
  rhrTolerance: 1.07,
  /** Luteal phase without hormonal contraception (not tracked yet; cycle engine is out of the MVP). */
  rhrToleranceLuteal: 1.1,
  hrvRatio: 0.85,
  hrvMinDays: 14,
  hrRecoverySlow: 1.5,
  painUrgent: 7,
} as const;

/** Decision from the score, then pain or illness override (always protect). */
export function decide(score: number, pain: boolean, ill: boolean): Decision {
  if (pain || ill) return 'protect';
  if (score <= -2) return 'protect';
  if (score === -1) return 'steady';
  return 'push';
}

export function assessReadiness(
  checkIn: CheckIn,
  health: HealthSnapshot,
  session: PlannedSession | undefined,
  // Reserved for the luteal-phase RHR tolerance and 24 h sleep (night shift, breastfeeding): not in the MVP.
  _profile?: AthleteProfile,
): ReadinessResult {
  let score = 0;
  const reasons: ReasonId[] = [];
  const add = (delta: number, id: ReasonId) => {
    score += delta;
    reasons.push(id);
  };

  if (checkIn.energy === 'low') add(READINESS.energyLow, 'energy_low');
  if (checkIn.soreness >= READINESS.sorenessHigh.at) add(READINESS.sorenessHigh.delta, 'soreness_high');
  else if (checkIn.soreness >= READINESS.sorenessModerate.at) add(READINESS.sorenessModerate.delta, 'soreness_moderate');

  const sleep = checkIn.sleepHours ?? health.sleepHours;
  if (sleep !== undefined && sleep < READINESS.sleepShortH) {
    add(-1, 'sleep_short');
    if (checkIn.stressHigh) add(-1, 'sleep_short_stress');
  }

  if (health.restingHr3dMean !== undefined && health.restingHrBaseline !== undefined && health.restingHrBaseline > 0) {
    if (health.restingHr3dMean > health.restingHrBaseline * READINESS.rhrTolerance) add(-1, 'rhr_elevated');
  }
  if (
    health.hrv7dMean !== undefined &&
    health.hrvBaseline !== undefined &&
    (health.hrvDays ?? 0) >= READINESS.hrvMinDays &&
    health.hrv7dMean < READINESS.hrvRatio * health.hrvBaseline
  ) {
    add(-1, 'hrv_low');
  }
  if (health.hrRecoveryRatio !== undefined && health.hrRecoveryRatio >= READINESS.hrRecoverySlow) add(-1, 'hr_recovery_slow');
  if (checkIn.periodSymptoms) add(-1, 'period_symptoms');

  const pain = (checkIn.pain ?? 0) > 0;
  const ill = checkIn.ill === true;
  if (pain) reasons.push('pain');
  if (ill) reasons.push('ill');
  if (reasons.length === 0) reasons.push('all_clear');

  const decision = decide(score, pain, ill);
  const result: ReadinessResult = { score, decision, reasons };
  if ((checkIn.pain ?? 0) >= READINESS.painUrgent) result.referral = 'urgent';
  if (session) result.adjustedSession = adjustSession(session, decision, { pain: checkIn.pain ?? 0, ill });
  return result;
}

/**
 * Downgrade only: the result is never longer and never harder than the planned session.
 * Race day is never changed by readiness (the athlete decides; referral still shows).
 */
export function adjustSession(planned: PlannedSession, decision: Decision, flags: { pain: number; ill: boolean }): PlannedSession {
  if (planned.intensity === 'race' || planned.intensity === 'rest') return { ...planned };
  let next: PlannedSession = { ...planned, sourceIds: [...planned.sourceIds] };

  if (flags.ill || flags.pain >= READINESS.painUrgent) {
    next = { ...next, discipline: 'rest', title: 'Rest today', minutes: 0, intensity: 'rest', key: false, status: 'adapted' };
  } else if (decision === 'protect') {
    const minutes = Math.min(planned.minutes, Math.max(20, Math.floor(planned.minutes * 0.6)));
    const easyTitle = flags.pain > 0 ? 'Gentle mobility' : planned.discipline === 'run' ? 'Easy run' : `Easy ${planned.discipline === 'ride' ? 'ride' : planned.discipline}`;
    next = {
      ...next,
      discipline: flags.pain > 0 ? 'mobility' : planned.discipline,
      title: easyTitle,
      minutes,
      intensity: 'easy',
      key: false,
      status: 'adapted',
    };
  } else if (decision === 'steady') {
    const minutes = Math.floor(planned.minutes * 0.9);
    next = { ...next, minutes, intensity: planned.intensity === 'hard' ? 'moderate' : planned.intensity, status: minutes < planned.minutes ? 'adapted' : planned.status };
  }

  // Invariant: never longer, never harder.
  next.minutes = Math.min(next.minutes, planned.minutes);
  if (INTENSITY_RANK[next.intensity] > INTENSITY_RANK[planned.intensity]) next.intensity = planned.intensity;
  if (next.discipline === 'run' && planned.distanceKm !== undefined && planned.minutes > 0) {
    next.distanceKm = Math.round(((planned.distanceKm * next.minutes) / planned.minutes) * 10) / 10;
  } else {
    delete next.distanceKm;
  }
  if (next.minutes < planned.minutes || next.intensity !== planned.intensity) next.sourceIds = [...new Set([...next.sourceIds, 'READINESS-5.3'])];
  return next;
}
