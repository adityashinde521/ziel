/**
 * "Export my data" and "Delete everything" (handoff don'ts #35, #40).
 */
import { deleteAllModels } from '@/ai/slm/modelStore';
import { releaseSlm } from '@/ai/slmProvider';
import { planStore, profileStore } from '@/data/profileStore';
import { registeredKeys, wipeAll } from '@/data/persistedStore';
import { transparencyLog } from '@/data/transparencyLog';
import { clearPersonalValues } from '@/domain/sanitizer';

export type KeyReader = (key: string) => string | null;

/** Every registered store, parsed, keyed by storage key. Unreadable values are exported as raw strings. */
export function exportAllData(read: KeyReader, now: Date = new Date()): { exportedAt: string; stores: Record<string, unknown> } {
  const stores: Record<string, unknown> = {};
  for (const key of registeredKeys().sort()) {
    const raw = read(key);
    if (raw == null) {
      stores[key] = null;
      continue;
    }
    try {
      stores[key] = JSON.parse(raw);
    } catch {
      stores[key] = raw;
    }
  }
  return { exportedAt: now.toISOString(), stores };
}

/**
 * Clears every registered key on disk, then the in-memory state of the stores this stream can see
 * (wipeAll only touches storage; other streams' stores re-read on next launch).
 */
export function deleteEverything(): void {
  // Free the on-device model, then remove its file: "delete everything" means everything Ziel stored.
  void releaseSlm();
  deleteAllModels();
  wipeAll();
  profileStore.reset();
  planStore.reset();
  transparencyLog.reset();
  clearPersonalValues();
}
