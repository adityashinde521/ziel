import type { ProviderId, SkillId } from '@/ai/coachModel';

/**
 * Every feature is a coach skill with a fixed contract (plan Part 4).
 * The language model behind it is swappable; the gates decide when a skill is promoted
 * from the Claude oracle to the on-device SLM.
 */

export interface Gate {
  /** Metric name, also the OTel span attribute or eval name that measures it. */
  metric: string;
  op: '>=' | '<=' | '==';
  value: number;
  /** Where the number comes from: 'eval' (jest/bench) or 'telemetry' (live spans). */
  measuredBy: 'eval' | 'telemetry';
}

export interface SkillContract {
  id: SkillId;
  title: string;
  /** What code computes (numbers, decisions). The model never produces these. */
  core: string;
  /** What the model does: phrase, extract, or reply. */
  language: string;
  /** Span names this skill emits. Attributes must be in src/telemetry/allowlist.ts. */
  spans: string[];
  gates: Gate[];
  /** Current provider for the language step; flipped by promotion. */
  provider: ProviderId;
  /** Live, or concept with a visible badge in demos. */
  status: 'live' | 'concept';
}
