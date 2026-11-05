import type { CheckIn, Decision, ISODate } from '@/domain/types';

import { createStore } from './persistedStore';

/** Morning check-ins by day. Personal data: never leaves the phone. */
export const checkinStore = createStore<Record<ISODate, CheckIn>>('checkins', {});

/** What the athlete did with the day's decision (accepted, or overridden to the planned session). */
export const decisionStore = createStore<Record<ISODate, { decision: Decision; accepted: boolean }>>('decisions', {});
