/**
 * Skill 1 (today_decision): core + language steps, each in its own span.
 * Core: code computes the decision (src/domain/readiness.ts). Language: one sentence via the model, else a template.
 */
import type { CoachModel, SkillId } from '@/ai/coachModel';
import { assessReadiness } from '@/domain/readiness';
import type { AthleteProfile, CheckIn, HealthSnapshot, PlannedSession, ReadinessResult } from '@/domain/types';
import { withSpan } from '@/telemetry/span';

import { DECISION_LABEL, templateExplanation } from './copy';

const SKILL: SkillId = 'today_decision';
const PHRASE_TIMEOUT_MS = 2500;

export function runDecision(
  checkIn: CheckIn,
  health: HealthSnapshot,
  session: PlannedSession | undefined,
  profile: AthleteProfile,
): Promise<ReadinessResult> {
  return withSpan('skill.today_decision.core', { 'skill.id': SKILL }, (set) => {
    const result = assessReadiness(checkIn, health, session, profile);
    set('readiness.decision', result.decision);
    set('readiness.score', result.score);
    set('readiness.reason_count', result.reasons.length);
    const adj = result.adjustedSession;
    set('readiness.downgraded', !!(session && adj && (adj.minutes < session.minutes || adj.intensity !== session.intensity)));
    return result;
  });
}

type Registry = { getCoachModel?: () => CoachModel | Promise<CoachModel> | undefined };

/** Lazily loads the model registry (another stream owns it). Missing → undefined → template. */
async function loadModel(): Promise<CoachModel | undefined> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@/ai/modelRegistry') as Registry;
    const model = await mod.getCoachModel?.();
    // The registry's own offline template is generic; this skill's template names the reasons, so prefer it.
    if (!model || model.id === 'template' || !(await model.isAvailable())) return undefined;
    return model;
  } catch {
    return undefined;
  }
}

/** Output check for the phrase: one short sentence, no digits (numbers come from code only). */
export function acceptablePhrase(text: string): boolean {
  const t = text.trim();
  if (t.length < 8 || t.length > 220) return false;
  if (/\d/.test(t)) return false;
  if (/(diagnos|calorie|kcal|medication)/i.test(t)) return false;
  return t.split(/[.!?](\s|$)/).filter((x) => x && x.trim().length > 0).length <= 2;
}

export interface Phrase {
  text: string;
  provider: 'template' | CoachModel['id'];
}

/** One-sentence explanation phrased by the model from reason ids only (no personal values), else the template. */
export function phraseDecision(result: ReadinessResult, session: PlannedSession | undefined): Promise<Phrase> {
  return withSpan('skill.today_decision.phrase', { 'skill.id': SKILL, 'readiness.decision': result.decision }, async (set) => {
    const fallback: Phrase = { text: templateExplanation(result), provider: 'template' };
    if (result.referral === 'urgent') {
      set('skill.provider', 'template');
      set('model.fallback', true);
      return fallback;
    }
    const model = await loadModel();
    if (!model) {
      set('skill.provider', 'template');
      set('model.fallback', true);
      return fallback;
    }
    try {
      const req = model.complete({
        skill: SKILL,
        system:
          'You are a calm endurance coach. Write ONE sentence (max 25 words) that explains today\'s decision to the athlete. ' +
          'Use only the decision and reasons given. No numbers, no diagnosis, no food or calorie advice.',
        messages: [
          {
            role: 'user',
            content: JSON.stringify({
              decision: DECISION_LABEL[result.decision],
              reasons: result.reasons,
              session_kind: session?.discipline ?? 'rest',
              session_changed: !!(session && result.adjustedSession && result.adjustedSession.minutes < session.minutes),
            }),
          },
        ],
        maxTokens: 80,
      });
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), PHRASE_TIMEOUT_MS);
      });
      const res = await Promise.race([req, timeout]);
      if (timer) clearTimeout(timer);
      if (!res) {
        set('skill.provider', 'template');
        set('model.fallback', true);
        set('error.type', 'timeout');
        return fallback;
      }
      set('model.latency_ms', res.latencyMs);
      if (res.firstTokenMs !== undefined) set('model.first_token_ms', res.firstTokenMs);
      if (!acceptablePhrase(res.text)) {
        set('skill.provider', 'template');
        set('model.fallback', true);
        set('guard.violations', 1);
        return fallback;
      }
      set('skill.provider', res.provider);
      set('model.fallback', false);
      set('guard.violations', 0);
      return { text: res.text.trim(), provider: res.provider };
    } catch (e) {
      set('skill.provider', 'template');
      set('model.fallback', true);
      set('error.type', e instanceof Error ? e.name : 'unknown');
      return fallback;
    }
  });
}
