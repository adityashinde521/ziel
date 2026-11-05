import { INTENSITY_RANK } from './plan/rules';
import { assessReadiness } from './readiness';
import type { CheckIn, HealthSnapshot, Intensity, PlannedSession } from './types';

const session = (over: Partial<PlannedSession> = {}): PlannedSession => ({
  id: 's-2026-11-07',
  date: '2026-11-07',
  week: 1,
  phase: 'build',
  discipline: 'run',
  title: 'Intervals',
  minutes: 60,
  distanceKm: 9.2,
  intensity: 'hard',
  key: true,
  templateId: 'RUN-IN-001',
  sourceIds: ['ENDUR-0017'],
  status: 'planned',
  ...over,
});
const ok: CheckIn = { date: '2026-11-07', energy: 'ok', soreness: 0 };

describe('readiness (handoff §5.3)', () => {
  it('all clear → push, session unchanged', () => {
    const r = assessReadiness(ok, {}, session());
    expect(r).toMatchObject({ score: 0, decision: 'push', reasons: ['all_clear'] });
    expect(r.adjustedSession).toMatchObject({ minutes: 60, intensity: 'hard' });
  });

  it('scores each input as specified', () => {
    expect(assessReadiness({ ...ok, energy: 'low' }, {}, undefined).score).toBe(-2);
    expect(assessReadiness({ ...ok, soreness: 7 }, {}, undefined).score).toBe(-2);
    expect(assessReadiness({ ...ok, soreness: 5 }, {}, undefined).score).toBe(-1);
    expect(assessReadiness({ ...ok, soreness: 4 }, {}, undefined).score).toBe(0);
    expect(assessReadiness({ ...ok, sleepHours: 5.5 }, {}, undefined).score).toBe(-1);
    expect(assessReadiness({ ...ok, sleepHours: 5.5, stressHigh: true }, {}, undefined).score).toBe(-2);
    expect(assessReadiness({ ...ok, stressHigh: true }, {}, undefined).score).toBe(0);
    expect(assessReadiness(ok, { sleepHours: 5 }, undefined).reasons).toContain('sleep_short');
    expect(assessReadiness(ok, { restingHr3dMean: 54, restingHrBaseline: 50 }, undefined).score).toBe(-1);
    expect(assessReadiness(ok, { restingHr3dMean: 53, restingHrBaseline: 50 }, undefined).score).toBe(0);
    expect(assessReadiness(ok, { hrRecoveryRatio: 1.5 }, undefined).score).toBe(-1);
    expect(assessReadiness({ ...ok, periodSymptoms: true }, {}, undefined).score).toBe(-1);
  });

  it('uses HRV only with at least 14 days of data', () => {
    const low: HealthSnapshot = { hrv7dMean: 40, hrvBaseline: 50 };
    expect(assessReadiness(ok, { ...low, hrvDays: 13 }, undefined).reasons).not.toContain('hrv_low');
    expect(assessReadiness(ok, { ...low, hrvDays: 14 }, undefined).reasons).toContain('hrv_low');
    expect(assessReadiness(ok, { hrv7dMean: 43, hrvBaseline: 50, hrvDays: 30 }, undefined).score).toBe(0);
  });

  it('verdict: ≤ −2 protect, −1 steady, else push', () => {
    expect(assessReadiness({ ...ok, soreness: 5 }, {}, session()).decision).toBe('steady');
    expect(assessReadiness({ ...ok, energy: 'low' }, {}, session()).decision).toBe('protect');
  });

  it('pain or illness → always protect; pain ≥ 7 → urgent referral and rest', () => {
    const pain = assessReadiness({ ...ok, pain: 3 }, {}, session());
    expect(pain.decision).toBe('protect');
    expect(pain.referral).toBeUndefined();
    expect(pain.adjustedSession?.intensity).toBe('easy');
    const ill = assessReadiness({ ...ok, ill: true }, {}, session());
    expect(ill.decision).toBe('protect');
    expect(ill.adjustedSession).toMatchObject({ intensity: 'rest', minutes: 0 });
    const urgent = assessReadiness({ ...ok, pain: 7 }, {}, session());
    expect(urgent.referral).toBe('urgent');
    expect(urgent.adjustedSession?.minutes).toBe(0);
  });

  it('steady turns hard into moderate and trims; protect turns it easy and shorter', () => {
    const steady = assessReadiness({ ...ok, soreness: 5 }, {}, session()).adjustedSession!;
    expect(steady).toMatchObject({ intensity: 'moderate', minutes: 54 });
    const protect = assessReadiness({ ...ok, energy: 'low' }, {}, session()).adjustedSession!;
    expect(protect).toMatchObject({ intensity: 'easy', minutes: 36, key: false });
  });

  it('never changes race day', () => {
    const race = session({ intensity: 'race', minutes: 280, title: 'Race day' });
    expect(assessReadiness({ ...ok, energy: 'low' }, {}, race).adjustedSession).toMatchObject({ intensity: 'race', minutes: 280 });
  });

  it('property: the adjusted session is never longer or harder than the planned one (5,000 cases)', () => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
    const intensities: Intensity[] = ['easy', 'moderate', 'hard', 'race', 'rest'];
    for (let i = 0; i < 5000; i++) {
      const planned = session({
        minutes: Math.floor(rand() * 240),
        intensity: pick(intensities),
        discipline: pick(['run', 'ride', 'swim', 'strength', 'hyrox', 'mobility'] as const),
        distanceKm: rand() < 0.5 ? Math.round(rand() * 300) / 10 : undefined,
      });
      const checkIn: CheckIn = {
        date: '2026-11-07',
        energy: pick(['low', 'ok', 'high'] as const),
        soreness: Math.floor(rand() * 11),
        sleepHours: rand() < 0.5 ? rand() * 10 : undefined,
        stressHigh: rand() < 0.3,
        pain: rand() < 0.3 ? Math.floor(rand() * 11) : undefined,
        ill: rand() < 0.1,
        periodSymptoms: rand() < 0.1,
      };
      const health: HealthSnapshot = {
        restingHr3dMean: 45 + rand() * 20,
        restingHrBaseline: 50,
        hrv7dMean: 30 + rand() * 40,
        hrvBaseline: 50,
        hrvDays: Math.floor(rand() * 40),
        hrRecoveryRatio: rand() * 2,
      };
      const adj = assessReadiness(checkIn, health, planned).adjustedSession!;
      expect(adj.minutes).toBeLessThanOrEqual(planned.minutes);
      expect(INTENSITY_RANK[adj.intensity]).toBeLessThanOrEqual(INTENSITY_RANK[planned.intensity]);
      if (planned.distanceKm !== undefined && adj.distanceKm !== undefined) expect(adj.distanceKm).toBeLessThanOrEqual(planned.distanceKm);
      expect(adj.date).toBe(planned.date);
    }
  });
});
