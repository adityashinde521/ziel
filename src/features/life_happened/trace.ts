import { applyChange, undoChange, type AdjustPreview, type PlanState } from '@/domain/adjust';
import { withSpan } from '@/telemetry/span';

/** Spans for skill 2. Only allowlisted keys: kind, counts, booleans. Never dates or titles. */
export function tracePreview(p: AdjustPreview): Promise<void> {
  return withSpan(
    'skill.life_happened.preview',
    {
      'skill.id': 'life_happened',
      'change.kind': p.request.kind,
      'change.violation_count': p.violations.length,
      'change.goal_unaffected': p.goalUnaffected,
    },
    () => undefined,
  );
}

export function applyTraced(state: PlanState, p: AdjustPreview): Promise<PlanState> {
  return withSpan(
    'skill.life_happened.apply',
    { 'skill.id': 'life_happened', 'change.kind': p.request.kind, 'change.violation_count': p.violations.length },
    (set) => {
      const next = applyChange(state, p);
      set('change.applied', next !== state);
      set('change.undone', false);
      set('change.goal_unaffected', p.goalUnaffected);
      return next;
    },
  );
}

export function undoTraced(state: PlanState, kind: AdjustPreview['request']['kind']): Promise<PlanState> {
  return withSpan('skill.life_happened.apply', { 'skill.id': 'life_happened', 'change.kind': kind }, (set) => {
    const next = undoChange(state);
    set('change.applied', false);
    set('change.undone', next !== state);
    return next;
  });
}
