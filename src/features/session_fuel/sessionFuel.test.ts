import { addLabEntry, fuelingLabStore, labEntriesForSession } from '@/data/fuelingLabStore';
import { registeredKeys } from '@/data/persistedStore';
import { LENA, session } from '@/domain/fuel/fixtures';
import type { FuelingLabEntry, Plan } from '@/domain/types';
import { ATTRIBUTE_ALLOWLIST } from '@/telemetry/allowlist';
import { recentSpans } from '@/telemetry/span';

import { computeSessionFuel, emitCoreSpan, emitLabLogSpan, totalDayMinutes } from './sessionFuel';

const entry: FuelingLabEntry = {
  id: 'lab-1',
  sessionId: 'w10-sat',
  date: '2026-11-07',
  durationMin: 120,
  plannedCarbsGPerHour: 30,
  takenCarbsGPerHour: 35,
  products: ['Gel'],
  giSymptoms: 6,
  energy: 4,
};

describe('session_fuel glue', () => {
  it('sums the day across sessions (skipped excluded)', () => {
    const plan = {
      sessions: [session({ id: 'a', minutes: 50 }), session({ id: 'b', minutes: 45 }), session({ id: 'c', minutes: 60, status: 'skipped' })],
    } as Plan;
    expect(totalDayMinutes(session({ id: 'a', minutes: 50 }), plan)).toBe(95);
    expect(computeSessionFuel(session({ id: 'a', minutes: 50, key: false }), LENA, plan).fuel.fuelClass).toBe('high');
  });

  it('attaches matched recipe ids and respects the vegetarian diet', () => {
    const view = computeSessionFuel(session(), LENA, null, 2);
    expect(view.fuel.recipeIds.length).toBe(view.before.length + view.after.length);
    for (const m of [...view.before, ...view.after]) expect(m.recipe.diet.some((d) => d === 'vegetarian' || d === 'vegan')).toBe(true);
  });

  it('spans carry only allowlisted attributes and no raw values', async () => {
    await emitCoreSpan(computeSessionFuel(session(), LENA));
    await emitLabLogSpan(entry);
    const [core, lab] = recentSpans().slice(-2);
    expect(core?.name).toBe('skill.session_fuel.core');
    expect(core?.attributes).toMatchObject({ 'fuel.class': 'high', 'fuel.relative': false });
    expect(lab?.name).toBe('skill.session_fuel.lab_log');
    expect(lab?.attributes).toEqual({ 'skill.id': 'session_fuel', 'lab.logged': true, 'lab.gi_band': 'moderate' });
    for (const s of [core, lab]) for (const k of Object.keys(s?.attributes ?? {})) expect(ATTRIBUTE_ALLOWLIST.has(k)).toBe(true);
  });
});

describe('fuelingLabStore', () => {
  beforeEach(() => fuelingLabStore.reset());
  it('round-trips entries under key ziel.fueling_lab', () => {
    addLabEntry(entry);
    addLabEntry({ ...entry, id: 'lab-2', sessionId: 'other' });
    addLabEntry({ ...entry, giSymptoms: 1 }); // same id replaces
    fuelingLabStore.hydrate();
    expect(fuelingLabStore.get()).toHaveLength(2);
    expect(labEntriesForSession('w10-sat')[0]?.giSymptoms).toBe(1);
    expect(registeredKeys()).toContain('ziel.fueling_lab');
  });
});
