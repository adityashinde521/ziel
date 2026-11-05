import type { AthleteProfile, Plan } from '@/domain/types';

import { createStore } from './persistedStore';

/** Athlete profile from onboarding. Personal data: never leaves the phone. */
export const profileStore = createStore<AthleteProfile | null>('profile', null);

/** The current plan. Plan changes keep the previous version for Undo. */
export const planStore = createStore<{ current: Plan | null; previous: Plan | null }>('plan', {
  current: null,
  previous: null,
});
