import type { FuelingLabEntry } from '../types';
import { session } from './fixtures';
import { giBand, labBounds, nextTarget, toleranceSummary, type LabTarget } from './lab';

let n = 0;
function log(taken: number, gi: number, energy: 1 | 2 | 3 | 4 | 5 = 4, planned = taken): FuelingLabEntry {
  n += 1;
  return {
    id: `e${String(n).padStart(3, '0')}`,
    sessionId: `s${n}`,
    date: `2026-10-${String(n).padStart(2, '0')}`,
    durationMin: 120,
    plannedCarbsGPerHour: planned,
    takenCarbsGPerHour: taken,
    products: ['gel'],
    giSymptoms: gi,
    energy,
  };
}

const long = session({ minutes: 120 }); // during 30–60 g/h
const raceLong = session({ minutes: 200, intensity: 'race' }); // during 60–90 g/h
const t = (h: FuelingLabEntry[], s = long) => nextTarget(h, s) as LabTarget;

beforeEach(() => {
  n = 0;
});

describe('Fueling Lab nextTarget (H3)', () => {
  it('not eligible under 75 min', () => {
    expect(nextTarget([], session({ minutes: 70 })).eligible).toBe(false);
    expect(labBounds(session({ minutes: 74 }))).toBeUndefined();
  });

  it('starts at the low end of the during range', () => {
    const r = t([]);
    expect(r.targetGPerHour).toBe(30);
    expect(r.reason).toBe('start');
    expect(r.capGPerHour).toBe(60);
  });

  it('one good log is not enough to raise', () => {
    const r = t([log(30, 1)]);
    expect(r.targetGPerHour).toBe(30);
    expect(r.reason).toBe('streak_1');
  });

  it('raises +10 g/h after two consecutive good logs', () => {
    const r = t([log(30, 0), log(30, 2, 3)]);
    expect(r.targetGPerHour).toBe(40);
    expect(r.reason).toBe('raise');
    expect(r.explanation).toMatch(/up 10 g\/h to 40/);
  });

  it('a GI 3–5 log holds and breaks the streak', () => {
    const r = t([log(30, 1), log(30, 4), log(30, 1)]);
    expect(r.targetGPerHour).toBe(30);
    expect(r.reason).toBe('streak_1');
    expect(t([log(30, 1), log(30, 5)]).reason).toBe('hold_gi');
  });

  it('low energy holds and breaks the streak', () => {
    const r = t([log(30, 0, 2), log(30, 0, 4)]);
    expect(r.targetGPerHour).toBe(30);
    expect(t([log(30, 0, 2)]).reason).toBe('hold_low_energy');
  });

  it('taking less than the target does not count toward a raise', () => {
    const r = t([log(30, 0), log(30, 0), log(25, 0, 4, 40), log(40, 0)]);
    expect(r.targetGPerHour).toBe(40);
    expect(t([log(30, 0), log(30, 0), log(20, 0, 4, 40)]).reason).toBe('hold_under_target');
  });

  it('steps down 10 g/h when GI ≥ 6', () => {
    const r = t([log(30, 0), log(30, 0), log(40, 6)]);
    expect(r.targetGPerHour).toBe(30);
    expect(r.reason).toBe('step_down');
  });

  it('never steps below 20 g/h', () => {
    expect(t([log(30, 8), log(20, 6), log(20, 6)]).targetGPerHour).toBe(20);
  });

  it('never above the session upper bound', () => {
    const h = Array.from({ length: 12 }, (_, i) => log(30 + 10 * Math.floor(i / 2), 0));
    const r = t(h);
    expect(r.targetGPerHour).toBe(60);
    expect(r.reason).toBe('at_cap');
  });

  it('never above 90 g/h, even in a long race', () => {
    const h = Array.from({ length: 20 }, (_, i) => log(60 + 10 * Math.floor(i / 2), 0));
    expect(t(h, raceLong).targetGPerHour).toBe(90);
    expect(labBounds(raceLong)?.capGPerHour).toBe(90);
  });

  it('a higher target from a race block is capped by a training session', () => {
    const h = Array.from({ length: 4 }, () => log(70, 0));
    expect(t(h, raceLong).targetGPerHour).toBe(80);
    expect(t(h, long).targetGPerHour).toBeLessThanOrEqual(60);
  });

  it('replays history in date order regardless of array order', () => {
    const a = log(30, 0);
    const b = log(30, 0);
    const c = log(40, 7);
    expect(t([c, b, a]).targetGPerHour).toBe(t([a, b, c]).targetGPerHour);
  });

  it('GI ≥ 7 twice → suggest professional advice (flag, not diagnosis)', () => {
    const one = t([log(30, 7)]);
    expect(one.seekAdvice).toBe(false);
    const two = t([log(30, 7), log(20, 9)]);
    expect(two.seekAdvice).toBe(true);
    expect(two.explanation).toMatch(/sports dietitian or doctor/);
    expect(two.explanation).not.toMatch(/you have|diagnos|intoleran/i);
  });
});

describe('toleranceSummary', () => {
  it('empty history', () => {
    expect(toleranceSummary([]).text).toBe('No rehearsals logged yet');
  });
  it('"tolerated 45 g/h twice, untested above 50"', () => {
    const s = toleranceSummary([log(45, 1), log(45, 2), log(50, 4), log(30, 0)]);
    expect(s.text).toBe('tolerated 45 g/h twice, untested above 50');
    expect(s.bestToleratedGPerHour).toBe(45);
    expect(s.timesAtBest).toBe(2);
  });
  it('names symptom rates and the advice flag', () => {
    const s = toleranceSummary([log(40, 0), log(60, 7), log(60, 8)]);
    expect(s.text).toBe('tolerated 40 g/h once, symptoms at 60 g/h, untested above 60');
    expect(s.seekAdvice).toBe(true);
  });
  it('nothing tolerated yet', () => {
    expect(toleranceSummary([log(30, 5)]).text).toBe('nothing tolerated without symptoms yet, untested above 30');
  });
});

describe('giBand (telemetry enum)', () => {
  it.each([
    [0, 'none'],
    [2, 'none'],
    [3, 'mild'],
    [5, 'mild'],
    [6, 'moderate'],
    [7, 'severe'],
    [10, 'severe'],
  ] as const)('%i → %s', (gi, band) => expect(giBand(gi)).toBe(band));
});
