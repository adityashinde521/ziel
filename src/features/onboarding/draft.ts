/** Onboarding draft → AthleteProfile. Pure TypeScript. */
import { addDays, ageAt, localISODate } from '@/domain/plan/rules';
import type { AthleteProfile, ISODate } from '@/domain/types';

import { factLine, questionByKey, type AnswerValue } from './adaptive';
import { ONBOARDING_EN as S } from './strings';

export type Draft = Omit<AthleteProfile, 'createdAt' | 'adaptive'> & { adaptive: Record<string, AnswerValue> };

export function defaultDraft(today: ISODate): Draft {
  return {
    language: 'en',
    birthYear: Number(today.slice(0, 4)) - 30,
    event: 'half_marathon',
    raceDate: addDays(today, 19 * 7),
    currentTraining: '1-2',
    longestKm: 5,
    trainingDays: [0, 2, 4],
    sessionsPerWeek: 3,
    timeOfDay: 'flexible',
    health: { heartLungMetabolicCondition: false, chestPainFaintingPalpitations: false, heartOrBloodPressureMedicine: false },
    needs: [],
    allergens: [],
    diet: 'omnivore',
    dislikes: [],
    adaptive: {},
  };
}

/** Demo persona (plan Part 2): Lena, 34, Hamburg Marathon. */
export function lenaDraft(today: ISODate): Draft {
  return {
    ...defaultDraft(today),
    birthYear: Number(today.slice(0, 4)) - 34,
    event: 'marathon',
    raceDate: '2027-04-26',
    currentTraining: '3-4',
    longestKm: 12,
    trainingDays: [0, 2, 4, 6],
    sessionsPerWeek: 4,
    timeOfDay: 'morning',
    weightKg: 62,
    diet: 'vegetarian',
    allergens: ['nuts'],
    motive: 'Finish healthy',
    adaptive: { 'profile.sex': 'female', 'athlete.ambition': 'finish' },
  };
}

export function toProfile(d: Draft, now: Date = new Date()): AthleteProfile {
  const today = localISODate(now);
  const youth = ageAt(d, today) < 18;
  return {
    ...d,
    trainingDays: [...d.trainingDays].sort((a, b) => a - b),
    sessionsPerWeek: d.trainingDays.length,
    weightKg: youth ? undefined : d.weightKg,
    postpartumMonths: d.needs.includes('pregnant_postpartum') ? (d.postpartumMonths ?? 0) : undefined,
    createdAt: now.toISOString(),
  };
}

/** "Your coach knows N things": one line per answer the plan or the coach will use. */
export function summaryFacts(d: Draft, today: ISODate): string[] {
  const facts: string[] = [];
  facts.push(`Goal: ${S.events[d.event]} on ${d.raceDate}`);
  facts.push(`Born ${d.birthYear} (${ageAt(d, today)} years)`);
  facts.push(`Trains ${S.training[d.currentTraining].toLowerCase()}`);
  facts.push(`${d.event === 'cycling' ? 'Longest ride' : 'Longest run'}: ${d.longestKm} km`);
  facts.push(`Days: ${d.trainingDays.map((i) => S.dayLong[i]).join(', ')} · ${S.times[d.timeOfDay].toLowerCase()}`);
  const flags = Object.values(d.health).filter(Boolean).length;
  facts.push(flags ? 'Health: a doctor should clear you first' : 'Health: no warning signs');
  if (d.needs.length) facts.push(`Needs: ${d.needs.map((n) => S.needs[n]).join(', ')}`);
  if (d.needs.includes('pregnant_postpartum') && d.postpartumMonths !== undefined) facts.push(`${d.postpartumMonths} months since the birth`);
  for (const [key, value] of Object.entries(d.adaptive)) {
    const q = questionByKey(key);
    if (q) facts.push(factLine(q, value));
  }
  if (d.allergens.length) facts.push(`Allergic to ${d.allergens.map((a) => S.allergens[a].toLowerCase()).join(', ')} (hard rule)`);
  facts.push(`Food: ${S.diets[d.diet]}`);
  if (d.weightKg) facts.push(`Weight: ${d.weightKg} kg (for fuel maths only)`);
  if (d.motive) facts.push(`Motive: ${d.motive}`);
  return facts;
}
