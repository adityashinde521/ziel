/** Today decision copy (EN). Every sentence is built by code from code-computed values. */
import { EVENT_NAMES } from '@/domain/plan/engine';
import { daysBetween } from '@/domain/plan/rules';
import type { Decision, ISODate, Plan, PlannedSession, ReasonId, ReadinessResult } from '@/domain/types';

export const DECISION_LABEL: Record<Decision, string> = { push: 'Push', steady: 'Steady', protect: 'Protect' };

export const DECISION_LINE: Record<Decision, string> = {
  push: 'Ready: do the session as planned.',
  steady: 'Steady: keep the session, take the edge off.',
  protect: 'Protect: an easy day today.',
};

export const REASON_TEXT: Record<ReasonId, string> = {
  energy_low: 'your energy is low',
  soreness_high: 'you are very sore',
  soreness_moderate: 'you are a bit sore',
  sleep_short: 'you slept less than six hours',
  sleep_short_stress: 'short sleep on a stressful day',
  rhr_elevated: 'your resting heart rate is above your usual range',
  hrv_low: 'your heart rate variability is below your usual range',
  hr_recovery_slow: 'your heart rate recovered slowly after the last session',
  period_symptoms: 'period symptoms',
  pain: 'you have pain',
  ill: 'you feel ill',
  all_clear: 'nothing holds you back today',
};

export function reasonsSentence(reasons: ReasonId[]): string {
  const parts = reasons.map((r) => REASON_TEXT[r]);
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export function sessionLine(s: PlannedSession | undefined): string {
  if (!s || s.intensity === 'rest' || s.minutes === 0) return 'Rest';
  const km = s.distanceKm ? ` · ${s.distanceKm.toFixed(1)} km` : '';
  return `${s.title} · ${s.minutes} min${km}`;
}

/** Template sentence explaining the decision (the default when no model is reachable). */
export function templateExplanation(result: ReadinessResult): string {
  const why = reasonsSentence(result.reasons);
  if (result.referral === 'urgent') return 'Pain this strong needs a doctor or physio today; rest until you have been seen.';
  if (result.decision === 'push') return `Go ahead: ${why}.`;
  if (result.decision === 'steady') return `Keep it steady because ${why}; the session stays, the hardest part is softer.`;
  return `Easy today because ${why}; one easy day keeps the plan on track.`;
}

/** The headline sentence on Today (handoff §6.8: the headline carries the takeaway, written by code). */
export function headline(plan: Plan | null, today: ISODate, session: PlannedSession | undefined): string {
  if (!plan) return 'Your plan is being built.';
  const daysToRace = daysBetween(today, plan.raceDate);
  const event = EVENT_NAMES[plan.event];
  if (daysToRace === 0) return `Race day. Your ${event} is today.`;
  if (daysToRace < 0) return `Your ${event} is done. Pick the next goal in You.`;
  const weeks = Math.floor(daysToRace / 7);
  const away = weeks >= 2 ? `${weeks} weeks to your ${event}` : `${daysToRace} day${daysToRace === 1 ? '' : 's'} to your ${event}`;
  if (!session) return `Rest day. ${away}.`;
  const key = session.key ? 'Key session today' : 'Today';
  return `${key}: ${session.title.toLowerCase()}, ${session.minutes} min. ${away}.`;
}
