import { buildPlan } from '@/domain/plan/engine';
import { validatePlan } from '@/domain/plan/validator';

import { ADAPTIVE_MAX, applies, contextFrom, factLine, nextQuestion, questionByKey, type AnswerValue } from './adaptive';
import { defaultDraft, lenaDraft, summaryFacts, toProfile, type Draft } from './draft';

const TODAY = '2026-11-05';

/** Walk the adaptive block answering each question with its first option / default. */
function walk(draft: Draft): string[] {
  const asked: string[] = [];
  const answers: Record<string, AnswerValue> = {};
  for (;;) {
    const q = nextQuestion(contextFrom(draft, TODAY, answers), asked);
    if (!q) break;
    asked.push(q.key);
    if (q.kind === 'yesno') answers[q.key] = false;
    else if (q.options?.length) answers[q.key] = q.kind === 'multi' ? [q.options[0]!.value] : q.options[0]!.value;
    else if (q.kind !== 'text') answers[q.key] = q.min_value ?? 0;
  }
  return asked;
}

describe('adaptive onboarding block', () => {
  it('asks at most 6 questions, all priority ≤ 20, in (priority, id) order', () => {
    const asked = walk(defaultDraft(TODAY));
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.length).toBeLessThanOrEqual(ADAPTIVE_MAX);
    const prios = asked.map((k) => questionByKey(k)!.priority);
    expect(prios.every((p) => p <= 20)).toBe(true);
    expect([...prios].sort((a, b) => a - b)).toEqual(prios);
  });

  it('is deterministic', () => {
    expect(walk(lenaDraft(TODAY))).toEqual(walk(lenaDraft(TODAY)));
  });

  it('follows applies: postpartum questions only with the need; HYROX questions only for HYROX', () => {
    const plain = defaultDraft(TODAY);
    const pp = { ...plain, needs: ['pregnant_postpartum' as const] };
    expect(walk(plain)).not.toContain('postpartum.currently_pregnant');
    expect(walk(pp)).toContain('postpartum.currently_pregnant');
    const hyroxDivision = questionByKey('goal.hyrox_division')!;
    expect(applies(hyroxDivision, contextFrom({ ...plain, event: 'hyrox' }, TODAY, {}))).toBe(true);
    expect(applies(hyroxDivision, contextFrom(plain, TODAY, {}))).toBe(false);
  });

  it('answers change what comes next (sex male skips cycle questions)', () => {
    const d = defaultDraft(TODAY);
    const male = nextQuestion(contextFrom(d, TODAY, { 'profile.sex': 'male' }), ['profile.sex']);
    expect(male?.key).not.toBe('cycle.status');
    const female = nextQuestion(contextFrom(d, TODAY, { 'profile.sex': 'female' }), ['profile.sex']);
    expect(female?.key).toBe('cycle.status');
  });

  it('writes a readable fact line', () => {
    expect(factLine(questionByKey('profile.sex')!, 'female')).toBe('Sex for physiology: Female');
  });
});

describe('onboarding → profile → plan', () => {
  it('Lena demo builds a valid marathon plan', () => {
    const profile = toProfile(lenaDraft(TODAY), new Date('2026-11-05T09:00:00'));
    expect(profile).toMatchObject({ birthYear: 1992, event: 'marathon', raceDate: '2027-04-26', longestKm: 12, trainingDays: [0, 2, 4, 6], weightKg: 62, diet: 'vegetarian', allergens: ['nuts'] });
    const plan = buildPlan(profile, TODAY);
    expect(validatePlan(plan, profile)).toEqual([]);
    expect(summaryFacts(lenaDraft(TODAY), TODAY).length).toBeGreaterThanOrEqual(10);
  });

  it('hides weight for under-18s and keeps postpartum months', () => {
    const youth = toProfile({ ...defaultDraft(TODAY), birthYear: 2009, weightKg: 55 }, new Date('2026-11-05T09:00:00'));
    expect(youth.weightKg).toBeUndefined();
    const pp = toProfile({ ...defaultDraft(TODAY), needs: ['pregnant_postpartum'], postpartumMonths: 2 }, new Date('2026-11-05T09:00:00'));
    expect(pp.postpartumMonths).toBe(2);
    expect(buildPlan(pp, TODAY).sessions.filter((s) => s.date < '2026-12-05').some((s) => s.discipline === 'run')).toBe(false);
  });
});
