import type { AthleteProfile, EventId } from '../../types';

/** Persona matrix (EDGE_CASES.md + handoff §4.3). Anchor day for every persona: Thu 5 Nov 2026. */
export const TODAY = '2026-11-05';

export function persona(over: Partial<AthleteProfile> = {}): AthleteProfile {
  return {
    language: 'en',
    birthYear: 1992,
    event: 'marathon',
    raceDate: '2027-04-26',
    currentTraining: '3-4',
    longestKm: 12,
    trainingDays: [0, 2, 4, 6],
    sessionsPerWeek: 4,
    timeOfDay: 'morning',
    health: { heartLungMetabolicCondition: false, chestPainFaintingPalpitations: false, heartOrBloodPressureMedicine: false },
    needs: [],
    allergens: [],
    diet: 'omnivore',
    dislikes: [],
    adaptive: {},
    createdAt: '2026-11-05T08:00:00Z',
    ...over,
  };
}

const flag = { heartLungMetabolicCondition: true, chestPainFaintingPalpitations: false, heartOrBloodPressureMedicine: false };

export const PERSONAS: { name: string; profile: AthleteProfile }[] = [
  { name: 'Lena 34 marathon 4 days', profile: persona() },
  { name: 'Youth 17 10K 3 days', profile: persona({ birthYear: 2009, event: '10k', raceDate: '2027-03-14', currentTraining: '1-2', longestKm: 5, trainingDays: [1, 3, 5] }) },
  { name: 'Masters 52 half 5 days', profile: persona({ birthYear: 1974, event: 'half_marathon', raceDate: '2027-04-11', longestKm: 14, trainingDays: [0, 1, 3, 4, 6] }) },
  { name: 'Retired 65 beginner 5K', profile: persona({ birthYear: 1961, event: '5k', raceDate: '2027-02-20', currentTraining: 'none', longestKm: 0, trainingDays: [1, 3, 5] }) },
  { name: 'Advanced 30 marathon 6 days', profile: persona({ birthYear: 1996, raceDate: '2027-05-30', currentTraining: '5+', longestKm: 26, trainingDays: [0, 1, 2, 3, 4, 5] }) },
  { name: 'Advanced 28 chose 7 days', profile: persona({ birthYear: 1998, event: 'half_marathon', raceDate: '2027-03-21', currentTraining: '5+', longestKm: 18, trainingDays: [0, 1, 2, 3, 4, 5, 6] }) },
  { name: 'Postpartum 2 months half', profile: persona({ birthYear: 1990, event: 'half_marathon', raceDate: '2027-05-09', needs: ['pregnant_postpartum'], postpartumMonths: 2, currentTraining: '1-2', longestKm: 4, trainingDays: [1, 3, 6] }) },
  { name: 'Postpartum 6 months 10K', profile: persona({ birthYear: 1993, event: '10k', raceDate: '2027-03-07', needs: ['pregnant_postpartum'], postpartumMonths: 6, currentTraining: '1-2', longestKm: 6, trainingDays: [0, 3, 5] }) },
  { name: 'Pregnant 5K', profile: persona({ birthYear: 1994, event: '5k', raceDate: '2027-01-31', needs: ['pregnant_postpartum'], adaptive: { 'postpartum.currently_pregnant': true }, currentTraining: '1-2', longestKm: 3, trainingDays: [1, 4, 6] }) },
  { name: 'Health flag 45 marathon', profile: persona({ birthYear: 1981, health: flag, longestKm: 16, trainingDays: [0, 2, 4, 5, 6] }) },
  { name: 'Health flag 60 HYROX', profile: persona({ birthYear: 1966, event: 'hyrox', raceDate: '2027-03-28', health: { ...flag, heartOrBloodPressureMedicine: true }, longestKm: 6, trainingDays: [1, 3, 6] }) },
  { name: 'HYROX Lukas 29 4 days', profile: persona({ birthYear: 1997, event: 'hyrox', raceDate: '2027-02-27', longestKm: 10, trainingDays: [0, 1, 3, 5] }) },
  { name: 'HYROX advanced 5 days', profile: persona({ birthYear: 1995, event: 'hyrox', raceDate: '2027-04-17', currentTraining: '5+', longestKm: 16, trainingDays: [0, 1, 2, 4, 5] }) },
  { name: 'Sprint tri 38 4 days', profile: persona({ birthYear: 1988, event: 'sprint_triathlon', raceDate: '2027-06-13', longestKm: 8 }) },
  { name: 'Olympic tri 44 5 days', profile: persona({ birthYear: 1982, event: 'olympic_triathlon', raceDate: '2027-03-01', currentTraining: '5+', longestKm: 15, trainingDays: [0, 1, 3, 4, 5] }) },
  { name: 'Cycling 50 3 days', profile: persona({ birthYear: 1976, event: 'cycling', raceDate: '2027-05-15', longestKm: 60, trainingDays: [1, 3, 5] }) },
  { name: 'Cycling beginner 2 days', profile: persona({ birthYear: 2000, event: 'cycling', raceDate: '2027-02-06', currentTraining: '1-2', longestKm: 20, trainingDays: [2, 5] }) },
  { name: 'Race in 3 days', profile: persona({ event: '10k', raceDate: '2026-11-08', longestKm: 10 }) },
  { name: 'Race in 9 days half', profile: persona({ event: 'half_marathon', raceDate: '2026-11-14', longestKm: 15, trainingDays: [1, 3, 5] }) },
  { name: 'Marathon in 6 weeks beginner', profile: persona({ raceDate: '2026-12-17', currentTraining: '1-2', longestKm: 8, trainingDays: [0, 2, 5] }) },
  { name: 'Marathon 30 weeks, not training', profile: persona({ raceDate: '2027-06-03', currentTraining: 'none', longestKm: 0, trainingDays: [1, 3, 5, 6] }) },
  { name: 'Single parent 2 days half', profile: persona({ birthYear: 1985, event: 'half_marathon', raceDate: '2027-03-28', currentTraining: '1-2', longestKm: 7, trainingDays: [2, 6] }) },
  { name: 'Teen 16 HYROX', profile: persona({ birthYear: 2010, event: 'hyrox', raceDate: '2027-03-20', longestKm: 8, trainingDays: [0, 2, 4, 5, 6] }) },
  { name: 'Masters 58 5K chose 6 days', profile: persona({ birthYear: 1968, event: '5k', raceDate: '2027-01-16', currentTraining: '5+', longestKm: 15, trainingDays: [0, 1, 2, 3, 4, 5] }) },
  { name: 'Race on a Monday', profile: persona({ event: 'half_marathon', raceDate: '2027-01-04', longestKm: 12, trainingDays: [0, 3, 5] }) },
  { name: 'Olympic tri beginner 3 days', profile: persona({ birthYear: 1991, event: 'olympic_triathlon', raceDate: '2027-07-04', currentTraining: '1-2', longestKm: 5, trainingDays: [1, 4, 6] }) },
];

export const ALL_EVENTS: EventId[] = ['marathon', 'half_marathon', '10k', '5k', 'hyrox', 'sprint_triathlon', 'olympic_triathlon', 'cycling'];
