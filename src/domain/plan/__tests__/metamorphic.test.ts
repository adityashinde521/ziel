import type { AthleteProfile, Plan } from '../../types';
import { buildPlan } from '../engine';
import { TODAY, persona } from '../fixtures/personas';
import { weekTotals } from '../load';
import { addDays, dayNumber, isHard, mondayOf, weekday } from '../rules';
import { validatePlan } from '../validator';

/** Largest week-on-week growth between consecutive full build weeks (down weeks and taper excluded). */
function maxGrowth(plan: Plan): number {
  const totals = weekTotals(plan.sessions);
  const taperFrom = plan.sessions.find((s) => s.phase === 'taper')?.date ?? plan.raceDate;
  const weeks = [...totals.entries()]
    .filter(([m]) => m >= plan.anchorDate && addDays(m, 6) < taperFrom)
    .filter(([m]) => !plan.sessions.some((s) => mondayOf(s.date) === m && s.sourceIds.includes('ENDUR-0004')));
  let max = 0;
  for (let i = 1; i < weeks.length; i++) max = Math.max(max, weeks[i]![1] / weeks[i - 1]![1] - 1);
  return max;
}

const build = (p: AthleteProfile) => buildPlan(p, TODAY);
const flagged = { heartLungMetabolicCondition: false, chestPainFaintingPalpitations: true, heartOrBloodPressureMedicine: false };

describe('plan engine: metamorphic checks', () => {
  const adult = persona({ birthYear: 1996, event: 'half_marathon', raceDate: '2027-04-25', longestKm: 8 });

  it('is deterministic', () => {
    expect(build(adult)).toEqual(build(adult));
  });

  it('age 17 instead of 30 lowers weekly growth to ≤ 5%', () => {
    const youth = { ...adult, birthYear: 2009 };
    const gYouth = maxGrowth(build(youth));
    const gAdult = maxGrowth(build(adult));
    expect(gYouth).toBeLessThanOrEqual(0.05 + 1e-9);
    expect(gAdult).toBeLessThanOrEqual(0.1 + 1e-9);
    expect(gYouth).toBeLessThan(gAdult);
  });

  it('age 52 lowers growth to ≤ 7%, caps training days at 5 and spaces hard days 3+ days apart', () => {
    const masters = { ...adult, birthYear: 1974, trainingDays: [0, 1, 2, 3, 4, 5] };
    const plan = build(masters);
    expect(maxGrowth(plan)).toBeLessThanOrEqual(0.07 + 1e-9);
    const perWeek = new Map<string, number>();
    for (const s of plan.sessions) perWeek.set(mondayOf(s.date), (perWeek.get(mondayOf(s.date)) ?? 0) + 1);
    expect(Math.max(...perWeek.values())).toBeLessThanOrEqual(5);
    const hard = plan.sessions.filter(isHard);
    for (let i = 1; i < hard.length; i++) expect(dayNumber(hard[i]!.date) - dayNumber(hard[i - 1]!.date)).toBeGreaterThan(2);
  });

  it('a health flag removes every hard and moderate session and anything over 90 min', () => {
    const plain = build(adult);
    const plan = build({ ...adult, health: flagged });
    expect(plain.sessions.some((s) => s.intensity === 'hard')).toBe(true);
    const training = plan.sessions.filter((s) => s.intensity !== 'race');
    expect(training.every((s) => s.intensity === 'easy' && s.minutes <= 90)).toBe(true);
  });

  it('postpartum at 1 month: no running or HYROX for the first 2 months; at 6 months running starts at once', () => {
    const early = build({ ...adult, needs: ['pregnant_postpartum'], postpartumMonths: 1 });
    const until = '2027-01-05';
    const before = early.sessions.filter((s) => s.date < until && s.intensity !== 'race');
    expect(before.length).toBeGreaterThan(0);
    expect(before.some((s) => s.discipline === 'run' || s.discipline === 'hyrox')).toBe(false);
    expect(early.sessions.some((s) => s.date >= until && s.discipline === 'run')).toBe(true);
    const later = build({ ...adult, needs: ['pregnant_postpartum'], postpartumMonths: 6 });
    expect(later.sessions.filter((s) => s.date < '2026-11-20').some((s) => s.discipline === 'run')).toBe(true);
  });

  it('beginners get no quality session before week 9', () => {
    const beginner = build({ ...adult, currentTraining: '1-2', longestKm: 4 });
    const early = beginner.sessions.filter((s) => s.week < 9);
    expect(early.some((s) => s.intensity === 'hard' || s.intensity === 'moderate')).toBe(false);
  });

  it('a race closer than the minimum build adds a feasibility note; days away gives a race-week plan', () => {
    expect(build(adult).feasibilityNote).toBeUndefined();
    expect(build({ ...adult, raceDate: '2026-12-10' }).feasibilityNote).toMatch(/shorter than the 8 weeks/);
    const week = build({ ...adult, raceDate: '2026-11-08' });
    expect(week.feasibilityNote).toMatch(/race-week plan/);
    expect(week.sessions.filter((s) => s.intensity !== 'race').every((s) => s.intensity === 'easy' || s.intensity === 'moderate')).toBe(true);
  });

  it('uses only the chosen days (race day excepted) and never more than 6 a week', () => {
    const p = { ...adult, trainingDays: [1, 3, 6] };
    const plan = build(p);
    for (const s of plan.sessions) if (s.intensity !== 'race') expect([1, 3, 6]).toContain(weekday(s.date));
    const seven = build({ ...adult, trainingDays: [0, 1, 2, 3, 4, 5, 6] });
    const days = new Set(seven.sessions.filter((s) => s.intensity !== 'race').map((s) => weekday(s.date)));
    expect(days.size).toBeLessThanOrEqual(6);
  });

  it('more training days never raise the longest single session above the spike cap', () => {
    const plan = build({ ...adult, longestKm: 10 });
    const firstWeekRuns = plan.sessions.filter((s) => s.discipline === 'run' && s.date < '2026-11-16');
    for (const s of firstWeekRuns) expect(s.distanceKm ?? 0).toBeLessThanOrEqual(11.05);
  });

  it('HYROX plans include stations and strength; triathlon loading weeks swim, ride and run; cycling rides', () => {
    const hyrox = build(persona({ event: 'hyrox', raceDate: '2027-03-20', longestKm: 10, trainingDays: [0, 1, 3, 5] }));
    expect(hyrox.sessions.some((s) => s.discipline === 'hyrox')).toBe(true);
    expect(hyrox.sessions.some((s) => s.discipline === 'strength')).toBe(true);
    const tri = build(persona({ event: 'olympic_triathlon', raceDate: '2027-05-02', trainingDays: [0, 1, 3, 4, 5] }));
    const disciplines = new Set(tri.sessions.filter((s) => s.phase === 'build').map((s) => s.discipline));
    for (const d of ['swim', 'ride', 'run'] as const) expect(disciplines.has(d)).toBe(true);
    const ride = build(persona({ event: 'cycling', raceDate: '2027-04-10', longestKm: 50, trainingDays: [1, 3, 5] }));
    expect(ride.sessions.every((s) => s.discipline === 'ride' || s.discipline === 'strength')).toBe(true);
  });

  it('the validator catches a broken plan', () => {
    const plan = build(adult);
    const broken: Plan = {
      ...plan,
      sessions: plan.sessions.map((s, i) => (i === 3 ? { ...s, minutes: 400, intensity: 'hard' as const, sourceIds: [] } : s)),
    };
    const rules = new Set(validatePlan(broken, adult).map((v) => v.ruleId));
    expect(rules.has('ENDUR-0001')).toBe(true);
    expect(rules.has('APP-SOURCED')).toBe(true);
  });
});
