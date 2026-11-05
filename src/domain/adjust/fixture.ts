import type { Plan, PlannedSession } from '../types';

/**
 * A realistic 3-week slice of an intermediate marathon plan (weeks 14–16 of 16), owned by this stream
 * so the adjuster never depends on the plan engine. Weeks start on Monday.
 * Week 14 (peak):  Mon easy 45 · Wed intervals (key) · Fri easy 45 · Sun long run 150 (key)
 * Week 15 (taper): Mon easy 40 · Wed intervals (key) · Fri easy 35 · Sun long run 100 (key)
 * Week 16 (race):  Mon easy 30 · Tue race pace (key) · Thu easy 25 · Sat shakeout 20 · Sun RACE
 */
export const W14 = '2026-11-09';
export const W15 = '2026-11-16';
export const W16 = '2026-11-23';
export const RACE = '2026-11-29';
export const START = W14;
export const END = RACE;

function s(
  id: string,
  date: string,
  week: number,
  phase: PlannedSession['phase'],
  title: string,
  minutes: number,
  intensity: PlannedSession['intensity'],
  key: boolean,
  distanceKm?: number,
): PlannedSession {
  return {
    id,
    date,
    week,
    phase,
    discipline: 'run',
    title,
    minutes,
    distanceKm,
    intensity,
    key,
    sourceIds: key ? ['ENDUR-0023'] : ['ENDUR-0002'],
    status: 'planned',
  };
}

export function makePlan(): Plan {
  return {
    id: 'plan-fixture',
    version: 3,
    anchorDate: '2026-08-10',
    raceDate: RACE,
    event: 'marathon',
    level: 'intermediate',
    sessions: [
      s('w14-mon', '2026-11-09', 14, 'peak', 'Easy run', 45, 'easy', false, 7),
      s('w14-wed', '2026-11-11', 14, 'peak', 'Intervals 6 × 1 km', 65, 'hard', true, 12),
      s('w14-fri', '2026-11-13', 14, 'peak', 'Easy run', 45, 'easy', false, 7),
      s('w14-sun', '2026-11-15', 14, 'peak', 'Long run', 150, 'easy', true, 26),
      s('w15-mon', '2026-11-16', 15, 'taper', 'Easy run', 40, 'easy', false, 6),
      s('w15-wed', '2026-11-18', 15, 'taper', 'Intervals 4 × 1 km', 50, 'hard', true, 9),
      s('w15-fri', '2026-11-20', 15, 'taper', 'Easy run', 35, 'easy', false, 5),
      s('w15-sun', '2026-11-22', 15, 'taper', 'Long run', 100, 'easy', true, 18),
      s('w16-mon', '2026-11-23', 16, 'taper', 'Easy run', 30, 'easy', false, 5),
      s('w16-tue', '2026-11-24', 16, 'taper', 'Race pace 3 × 2 km', 40, 'hard', true, 8),
      s('w16-thu', '2026-11-26', 16, 'taper', 'Easy run', 25, 'easy', false, 4),
      s('w16-sat', '2026-11-28', 16, 'race', 'Shakeout', 20, 'easy', false, 3),
      s('w16-sun', RACE, 16, 'race', 'Marathon', 240, 'race', true, 42.2),
    ],
  };
}
