import { ATTRIBUTE_ALLOWLIST, scrubAttributes } from './allowlist';
import { recentSpans, withSpan } from './span';

describe('telemetry allowlist (release gate: 0 personal fields)', () => {
  it('drops attributes that are not allowlisted', () => {
    const out = scrubAttributes({
      'skill.id': 'coach_chat',
      'user.message': 'my chest hurts',
      'profile.birth_year': 1992,
      'health.rhr': 52,
    });
    expect(out).toEqual({ 'skill.id': 'coach_chat' });
  });

  it('drops long strings even under an allowlisted key', () => {
    const out = scrubAttributes({ 'error.type': 'x'.repeat(65) });
    expect(out).toEqual({});
  });

  it('withSpan records only allowlisted attributes', async () => {
    await withSpan('test.span', { 'skill.id': 'today_decision', 'race.date': '2027-04-26' }, (set) => {
      set('readiness.decision', 'steady');
      set('athlete.name', 'Lena');
    });
    const last = recentSpans().at(-1);
    expect(last?.name).toBe('test.span');
    for (const key of Object.keys(last?.attributes ?? {})) {
      expect(ATTRIBUTE_ALLOWLIST.has(key)).toBe(true);
    }
    expect(last?.attributes).toEqual({ 'skill.id': 'today_decision', 'readiness.decision': 'steady' });
  });
});
