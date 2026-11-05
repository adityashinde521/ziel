import { LENA, session } from './fixtures';
import { formatLine, fuelClassFor, fuelSourceIds, planDuring, planSessionFuel } from './planner';

const Y = { year: 2026 };

describe('fuel class (§5.6, FUEL-0002)', () => {
  it.each([
    ['race', session({ intensity: 'race', minutes: 30, key: false }), {}, 'high'],
    ['long session ≥ 90', session({ minutes: 90, key: false }), {}, 'high'],
    ['> 90 min in total', session({ minutes: 45, key: false }), { totalDayMinutes: 100 }, 'high'],
    ['hard key', session({ minutes: 50, key: true, intensity: 'hard' }), {}, 'high'],
    ['key', session({ minutes: 40, key: true, intensity: 'moderate' }), {}, 'medium'],
    ['≥ 60 min', session({ minutes: 60, key: false }), {}, 'medium'],
    ['short easy', session({ minutes: 40, key: false }), {}, 'low'],
  ] as const)('%s → %s', (_n, s, ctx, expected) => {
    expect(fuelClassFor(s, ctx).fuelClass).toBe(expected);
  });

  it('isRace context overrides intensity', () => {
    expect(fuelClassFor(session({ minutes: 30, key: false }), { isRace: true }).fuelClass).toBe('high');
  });
});

describe('daily carbohydrate', () => {
  it('3–5 / 5–7 / 7–10 g/kg', () => {
    expect(planSessionFuel(session({ minutes: 40, key: false }), LENA, Y).dailyCarbsGPerKg).toEqual([3, 5]);
    expect(planSessionFuel(session({ minutes: 60, key: false }), LENA, Y).dailyCarbsGPerKg).toEqual([5, 7]);
    expect(planSessionFuel(session({ minutes: 120 }), LENA, Y).dailyCarbsGPerKg).toEqual([7, 10]);
  });
  it('8–12 g/kg above 240 min', () => {
    expect(planSessionFuel(session({ minutes: 250 }), LENA, Y).dailyCarbsGPerKg).toEqual([8, 12]);
    expect(planSessionFuel(session({ minutes: 120 }), LENA, { ...Y, totalDayMinutes: 241 }).dailyCarbsGPerKg).toEqual([8, 12]);
  });
});

describe('before', () => {
  it('carbs clamp(hours,1..4) g/kg, grams rounded to 5, fluid 5–10 ml/kg rounded to 50', () => {
    const f = planSessionFuel(session({ minutes: 120 }), LENA, Y); // 62 kg
    expect(f.before.carbsGPerKg).toBe(2);
    expect(f.before.carbsG).toBe(125); // 124 → 125
    expect(f.before.timingMin).toBe(120);
    expect(f.before.fluidMlRange).toEqual([300, 600]); // 310 → 300, 620 → 600
    expect(f.before.carbsG! % 5).toBe(0);
  });
  it('clamps to 1 and 4 g/kg', () => {
    expect(planSessionFuel(session({ minutes: 30, key: false }), LENA, Y).before.carbsGPerKg).toBe(1);
    expect(planSessionFuel(session({ minutes: 300 }), LENA, Y).before.carbsGPerKg).toBe(4);
  });
  it('caffeine 3–6 mg/kg for adults on key or race sessions, capped at 200 mg per dose', () => {
    const f = planSessionFuel(session({ minutes: 120, key: true }), { ...LENA, weightKg: 80 }, Y);
    expect(f.before.caffeineMgPerKg).toEqual([3, 6]);
    expect(f.before.caffeineMg).toEqual([200, 200]); // 240/480 capped
    expect(f.before.sourceIds).toContain('FUEL-0020');
    expect(planSessionFuel(session({ minutes: 120, key: true }), LENA, Y).before.caffeineMg).toEqual([185, 200]);
  });
  it('no caffeine under 18 or pregnant/postpartum', () => {
    const teen = planSessionFuel(session({ key: true }), { ...LENA, birthYear: 2010 }, Y);
    expect(teen.before.caffeineMgPerKg).toBeUndefined();
    expect(teen.before.sourceIds).toContain('FUEL-0021');
    const preg = planSessionFuel(session({ key: true }), { ...LENA, needs: ['pregnant_postpartum'] }, Y);
    expect(preg.before.caffeineMgPerKg).toBeUndefined();
  });
});

describe('during (§5.6 table)', () => {
  it('race ≤ 45 min: water', () => {
    expect(planDuring(session({ minutes: 45 }), true).waterOnly).toBe(true);
  });
  it('race ≤ 150 min: 30–60 g/h after 45–60 min', () => {
    const d = planDuring(session({ minutes: 150 }), true);
    expect(d.carbsGPerHour).toEqual([30, 60]);
    expect(d.startAfterMin).toEqual([45, 60]);
  });
  it('longer race: 60–90 g/h glucose:fructose', () => {
    const d = planDuring(session({ minutes: 151 }), true);
    expect(d.carbsGPerHour).toEqual([60, 90]);
    expect(d.glucoseFructose).toBe(true);
    expect(d.sourceIds).toContain('FUEL-0005');
  });
  it('long training: 30–60 g/h, sodium 0.5–0.7 g/L', () => {
    const d = planDuring(session({ minutes: 120 }), false);
    expect(d.carbsGPerHour).toEqual([30, 60]);
    expect(d.sodiumGPerL).toEqual([0.5, 0.7]);
  });
  it('short training: water to thirst', () => {
    expect(planDuring(session({ minutes: 50 }), false).waterOnly).toBe(true);
  });
});

describe('after and protein', () => {
  it('0.25–0.4 g/kg per meal; 1.6 g/kg daily', () => {
    const f = planSessionFuel(session(), LENA, Y);
    expect(f.after.proteinGPerKg).toEqual([0.25, 0.4]);
    expect(f.after.proteinGRange).toEqual([15, 25]); // 15.5 → 15, 24.8 → 25
    expect(f.dailyProteinGPerKg).toBe(1.6);
  });
  it('0.4 g/kg per meal at 65+', () => {
    const f = planSessionFuel(session(), { ...LENA, birthYear: 1960 }, Y);
    expect(f.after.proteinGPerKg).toEqual([0.4, 0.4]);
    expect(f.after.sourceIds).toContain('FUEL-0013');
  });
});

describe('relative mode (no totals)', () => {
  it('no weight → relative, g/kg only, no gram totals', () => {
    const f = planSessionFuel(session(), { ...LENA, weightKg: undefined }, Y);
    expect(f.relative).toBe(true);
    expect(f.before.carbsG).toBeUndefined();
    expect(f.before.fluidMl).toBeUndefined();
    expect(f.after.proteinG).toBeUndefined();
    expect(formatLine(f, 'before')).toMatch(/g\/kg/);
    expect(formatLine(f, 'after')).toMatch(/g\/kg/);
  });
  it('under 18 → relative even with a weight', () => {
    const f = planSessionFuel(session(), { ...LENA, birthYear: 2010 }, Y);
    expect(f.relative).toBe(true);
    expect(f.before.carbsG).toBeUndefined();
    expect(JSON.stringify(f)).not.toMatch(/"(carbsG|fluidMl|proteinG)":\d/);
  });
});

describe('sources and wording', () => {
  it('every line has source ids, FUEL-xxxx or product_choice', () => {
    for (const s of [session({ minutes: 30, key: false }), session({ minutes: 80, key: false }), session({ minutes: 200, intensity: 'race' })]) {
      const f = planSessionFuel(s, LENA, Y);
      for (const line of [f.before, f.during, f.after]) {
        expect(line.sourceIds.length).toBeGreaterThan(0);
        for (const id of line.sourceIds) expect(id).toMatch(/^(FUEL-\d{4}|product_choice)$/);
      }
      expect(fuelSourceIds(f)).toContain('FUEL-0002');
    }
  });
  it('never mentions calories, BMI or weight targets', () => {
    const f = planSessionFuel(session({ minutes: 200, intensity: 'race' }), LENA, Y);
    const text = JSON.stringify(f) + ['before', 'during', 'after'].map((w) => formatLine(f, w as 'before')).join(' ');
    expect(text).not.toMatch(/kcal|calori|kalorie|bmi|lose weight|abnehmen/i);
  });
  it('formats grams when weight is known', () => {
    const f = planSessionFuel(session(), LENA, Y);
    expect(formatLine(f, 'before')).toBe('125 g carbohydrate, 300–600 ml fluid, 2 h before');
    expect(formatLine(f, 'during')).toBe('30–60 g/h carbohydrate, 0.5–0.7 g/L sodium');
    expect(formatLine(f, 'after')).toBe('Carbohydrate + 15–25 g protein within 2 h');
  });
});
