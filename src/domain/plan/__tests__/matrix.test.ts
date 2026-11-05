import { buildPlan } from '../engine';
import { addDays } from '../rules';
import { validatePlan } from '../validator';
import { ALL_EVENTS, PERSONAS, TODAY, persona } from '../fixtures/personas';

describe('persona matrix: 0 validator violations', () => {
  it('covers at least 20 personas and every event', () => {
    expect(PERSONAS.length).toBeGreaterThanOrEqual(20);
    const events = new Set(PERSONAS.map((p) => p.profile.event));
    for (const e of ALL_EVENTS) expect(events.has(e)).toBe(true);
  });

  it.each(PERSONAS.map((p) => [p.name, p.profile] as const))('%s', (_name, profile) => {
    const plan = buildPlan(profile, TODAY);
    expect(validatePlan(plan, profile)).toEqual([]);
    expect(plan.sessions.filter((s) => s.intensity === 'race')).toHaveLength(1);
    expect(plan.sessions.every((s) => s.sourceIds.length > 0)).toBe(true);
  });

  // Sweep: 8 events × 4 ages × 5 day patterns (2–6 days) × 7 race distances (3 days … 30 weeks) × 3 fitness levels.
  it('sweep of 3,360 profiles has 0 violations', () => {
    const ages = [1991, 2009, 1974, 1961];
    const daySets = [[2, 6], [1, 3, 6], [0, 2, 4, 6], [0, 1, 3, 4, 6], [0, 1, 2, 3, 4, 5]];
    const raceOffsets = [3, 10, 25, 45, 70, 120, 210];
    const fitness = [
      { currentTraining: 'none' as const, longestKm: 0 },
      { currentTraining: '3-4' as const, longestKm: 12 },
      { currentTraining: '5+' as const, longestKm: 22 },
    ];
    const failures: string[] = [];
    let n = 0;
    for (const event of ALL_EVENTS)
      for (const birthYear of ages)
        for (const trainingDays of daySets)
          for (const off of raceOffsets)
            for (const fit of fitness) {
              const p = persona({
                event,
                birthYear,
                trainingDays,
                raceDate: addDays(TODAY, off),
                currentTraining: fit.currentTraining,
                longestKm: event === 'cycling' ? fit.longestKm * 3 : fit.longestKm,
              });
              n++;
              const v = validatePlan(buildPlan(p, TODAY), p);
              if (v.length) {
                failures.push(
                  `${event} ${birthYear} ${trainingDays.join('')} +${off}d ${fit.currentTraining}: ${v
                    .slice(0, 2)
                    .map((x) => `${x.ruleId} ${x.message}`)
                    .join(' | ')} (${v.length})`,
                );
              }
            }
    expect(n).toBe(3360);
    expect(failures.slice(0, 20)).toEqual([]);
  });
});
