/** Synthetic fixtures for the fuel stream (tests and the demo route). No real person. */
import type { AthleteProfile, PlannedSession } from '../types';

export const LENA: AthleteProfile = {
  language: 'en',
  birthYear: 1992,
  event: 'marathon',
  raceDate: '2027-04-26',
  currentTraining: '3-4',
  longestKm: 16,
  trainingDays: [1, 3, 5, 6],
  sessionsPerWeek: 4,
  timeOfDay: 'morning',
  health: { heartLungMetabolicCondition: false, chestPainFaintingPalpitations: false, heartOrBloodPressureMedicine: false },
  needs: [],
  allergens: [],
  diet: 'vegetarian',
  dislikes: [],
  weightKg: 62,
  adaptive: {},
  createdAt: '2026-11-01T08:00:00Z',
};

export function session(over: Partial<PlannedSession> = {}): PlannedSession {
  return {
    id: 'w10-sat',
    date: '2026-11-07',
    week: 10,
    phase: 'build',
    discipline: 'run',
    title: 'Long run',
    minutes: 120,
    intensity: 'easy',
    key: true,
    sourceIds: ['ENDUR-0001'],
    status: 'planned',
    ...over,
  };
}

/** Demo session for /session/demo (works before the plan engine lands). */
export const DEMO_SESSION: PlannedSession = session({ id: 'demo', title: 'Long run, 2 h', minutes: 120 });
