import type { FuelingLabEntry } from '@/domain/types';

import { createStore } from './persistedStore';

/** Fueling Lab rehearsal log (RaceReady H3). Personal data: never leaves the phone. */
export const fuelingLabStore = createStore<FuelingLabEntry[]>('fueling_lab', []);

export function addLabEntry(entry: FuelingLabEntry): void {
  fuelingLabStore.set((prev) => [...prev.filter((e) => e.id !== entry.id), entry]);
}

export function removeLabEntry(id: string): void {
  fuelingLabStore.set((prev) => prev.filter((e) => e.id !== id));
}

export function labEntriesForSession(sessionId: string, entries = fuelingLabStore.get()): FuelingLabEntry[] {
  return entries.filter((e) => e.sessionId === sessionId);
}
