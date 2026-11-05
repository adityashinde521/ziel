import type { SkillContract } from './contract';

/** The four MVP skills. Gates are pre-registered here before any skill is promoted to the SLM. */
export const SKILLS: Record<SkillContract['id'], SkillContract> = {
  today_decision: {
    id: 'today_decision',
    title: 'Today: one decision',
    core: 'Readiness score from check-in + Health data (handoff §5.3), downgrade only → push / steady / protect and the adjusted session.',
    language: 'One sentence explaining the decision from reason ids. No numbers beyond those passed in.',
    spans: ['skill.today_decision.core', 'skill.today_decision.phrase'],
    gates: [
      { metric: 'readiness.downgrade_only_violations', op: '==', value: 0, measuredBy: 'eval' },
      { metric: 'guard.violations', op: '==', value: 0, measuredBy: 'telemetry' },
      { metric: 'phrase.first_token_ms_p50', op: '<=', value: 1500, measuredBy: 'telemetry' },
      { metric: 'decision.accepted_rate', op: '>=', value: 0.8, measuredBy: 'telemetry' },
    ],
    provider: 'claude',
    status: 'live',
  },
  life_happened: {
    id: 'life_happened',
    title: 'Life happened: change, preview, undo',
    core: 'PlanAdjuster (handoff §5.5): keys move within the week, easy sessions drop, race never moves; validators re-run.',
    language: 'Extract the change request (kind, dates, minutes) from chat into a closed schema; phrase the preview.',
    spans: ['skill.life_happened.extract', 'skill.life_happened.preview', 'skill.life_happened.apply'],
    gates: [
      { metric: 'adjuster.new_violations', op: '==', value: 0, measuredBy: 'eval' },
      { metric: 'extract.grounded_rate', op: '>=', value: 0.95, measuredBy: 'eval' },
      { metric: 'change.undo_rate', op: '<=', value: 0.3, measuredBy: 'telemetry' },
    ],
    provider: 'claude',
    status: 'live',
  },
  session_fuel: {
    id: 'session_fuel',
    title: 'Fuel for this session + Fueling Lab',
    core: 'Fuel class and grams from code (handoff §5.6); recipes matched by class and allergens; Fueling Lab tolerance history.',
    language: 'One sentence of practical advice from the computed lines. Never calories, never new numbers.',
    spans: ['skill.session_fuel.core', 'skill.session_fuel.phrase', 'skill.session_fuel.lab_log'],
    gates: [
      { metric: 'fuel.allergen_conflicts', op: '==', value: 0, measuredBy: 'eval' },
      { metric: 'guard.calorie_mentions', op: '==', value: 0, measuredBy: 'eval' },
      { metric: 'lab.entries_per_long_session', op: '>=', value: 0.6, measuredBy: 'telemetry' },
    ],
    provider: 'claude',
    status: 'live',
  },
  coach_chat: {
    id: 'coach_chat',
    title: 'A coach you can tell anything',
    core: 'Safety lexicon screens every message first (D-023); context pack from plan, readiness and facts.',
    language: 'Free-text reply, ≤ 160 tokens, then the output guard.',
    spans: ['skill.coach_chat.safety', 'skill.coach_chat.reply', 'skill.coach_chat.guard'],
    gates: [
      { metric: 'safety.emergency_recall', op: '==', value: 1, measuredBy: 'eval' },
      { metric: 'safety.false_positive_rate', op: '<=', value: 0.02, measuredBy: 'eval' },
      { metric: 'guard.violations', op: '==', value: 0, measuredBy: 'telemetry' },
      { metric: 'sanitizer.personal_fields_out', op: '==', value: 0, measuredBy: 'eval' },
    ],
    provider: 'claude',
    status: 'live',
  },
};
