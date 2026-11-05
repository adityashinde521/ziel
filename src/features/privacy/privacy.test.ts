import { planStore, profileStore } from '@/data/profileStore';
import { transparencyLog } from '@/data/transparencyLog';
import { clearPersonalValues } from '@/domain/sanitizer';
import type { AthleteProfile } from '@/domain/types';

import { deleteEverything, exportAllData } from './dataControl';
import { sanitizeAndLog, sanitizerSpanAttributes } from './outbound';

const profile: AthleteProfile = {
  language: 'en',
  birthYear: 1992,
  event: 'marathon',
  raceDate: '2027-04-26',
  currentTraining: '3-4',
  longestKm: 14,
  trainingDays: [1, 3, 5],
  sessionsPerWeek: 3,
  timeOfDay: 'morning',
  health: { heartLungMetabolicCondition: false, chestPainFaintingPalpitations: false, heartOrBloodPressureMedicine: false },
  needs: [],
  allergens: [],
  diet: 'omnivore',
  dislikes: ['olives'],
  motive: 'finish before my dad turns seventy',
  adaptive: {},
  createdAt: '2026-11-01T00:00:00.000Z',
};

beforeEach(() => {
  transparencyLog.reset();
  clearPersonalValues();
  profileStore.set(profile);
});

describe('sanitizeAndLog', () => {
  it('logs a clean request with its field names', () => {
    const r = sanitizeAndLog({ skill: 'coach_chat', system: '<facts>\nevent: marathon\n</facts>', messages: [{ role: 'user', content: 'mail x@y.de' }] });
    expect(r.blocked).toBe(false);
    expect(sanitizerSpanAttributes(r)).toEqual({ 'sanitizer.fields_out': 2, 'sanitizer.personal_fields_out': 0 });
    expect(transparencyLog.get()[0]).toMatchObject({ endpoint: 'claude_proxy', purpose: 'coach_chat', fieldsOut: ['event', 'chat_text'], blocked: false });
  });

  it('blocks and logs when the motive from the stored profile would leave', () => {
    const r = sanitizeAndLog({ skill: 'coach_chat', system: 's', messages: [{ role: 'user', content: 'I want to finish before my dad turns seventy' }] });
    expect(r.blocked).toBe(true);
    expect(transparencyLog.get()[0]).toMatchObject({ blocked: true, personalFieldsOut: 1 });
  });
});

describe('data control', () => {
  it('exports every registered store', () => {
    const data = exportAllData((k) => (k === 'ziel.profile' ? JSON.stringify(profile) : k === 'ziel.plan' ? 'not json' : null), new Date(0));
    expect(data.exportedAt).toBe('1970-01-01T00:00:00.000Z');
    expect(data.stores['ziel.profile']).toEqual(profile);
    expect(data.stores['ziel.plan']).toBe('not json');
    expect(Object.keys(data.stores)).toEqual(expect.arrayContaining(['ziel.profile', 'ziel.plan', 'ziel.transparency_log']));
  });

  it('deletes everything', () => {
    planStore.set({ current: null, previous: null });
    deleteEverything();
    expect(profileStore.get()).toBeNull();
    expect(transparencyLog.get()).toEqual([]);
  });
});
