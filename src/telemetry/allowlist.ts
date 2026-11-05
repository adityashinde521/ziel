/**
 * The only span attributes allowed to leave the phone. Enums, counts, timings, ids of code artefacts.
 * Never: message text, profile values, health values, dates of birth, race dates, names, free text.
 * A unit test fails if any emitted attribute key is not listed here ("0 personal fields" release gate).
 */
export const ATTRIBUTE_ALLOWLIST = new Set<string>([
  'skill.id',
  'skill.provider',
  'skill.status',
  'app.version',
  'app.build',
  'device.ram_class',
  'model.id',
  'model.latency_ms',
  'model.first_token_ms',
  'model.input_tokens',
  'model.output_tokens',
  'model.fallback',
  'readiness.decision',
  'readiness.score',
  'readiness.reason_count',
  'readiness.downgraded',
  'change.kind',
  'change.applied',
  'change.undone',
  'change.violation_count',
  'change.goal_unaffected',
  'fuel.class',
  'fuel.recipe_count',
  'fuel.relative',
  'lab.logged',
  'lab.gi_band',
  'safety.severity',
  'safety.entry_count',
  'guard.violations',
  'guard.removed_sentences',
  'extract.kind',
  'extract.grounded',
  'sanitizer.fields_out',
  'sanitizer.personal_fields_out',
  'decision.accepted',
  'decision.overridden',
  'eval.name',
  'eval.passed',
  'error.type',
]);

export type AttributeValue = string | number | boolean;

/** Drops any attribute not on the allowlist and any string longer than 64 chars (free text guard). */
export function scrubAttributes(attrs: Record<string, AttributeValue | undefined>): Record<string, AttributeValue> {
  const out: Record<string, AttributeValue> = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || !ATTRIBUTE_ALLOWLIST.has(k)) continue;
    if (typeof v === 'string' && v.length > 64) continue;
    out[k] = v;
  }
  return out;
}
