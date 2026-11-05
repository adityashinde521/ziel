import { useSyncExternalStore } from 'react';

/**
 * Tiny persisted store. One store per stream/feature so parallel work never edits a shared file.
 * Persistence is injected: the app uses expo-sqlite/kv-store (on device, excluded from backup via
 * android.allowBackup=false); tests use the in-memory default.
 */
export interface KeyValue {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
  removeItemSync(key: string): void;
}

const memory = new Map<string, string>();
const memoryKv: KeyValue = {
  getItemSync: (k) => memory.get(k) ?? null,
  setItemSync: (k, v) => void memory.set(k, v),
  removeItemSync: (k) => void memory.delete(k),
};

let kv: KeyValue = memoryKv;
const registry = new Set<string>();
/** Reset functions of every live store, so wipeAll also clears in-memory state and notifies the UI. */
const resetters = new Set<() => void>();

/** Called once at startup by src/data/storage.native.ts. */
export function setKeyValue(next: KeyValue): void {
  kv = next;
}

/** Every key the app writes, so "delete everything" clears it all (handoff don't #35). */
export function registeredKeys(): string[] {
  return [...registry];
}

export function wipeAll(): void {
  for (const reset of resetters) reset();
  for (const key of registry) kv.removeItemSync(key);
}

export interface Store<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  reset(): void;
  subscribe(listener: () => void): () => void;
  /** Re-read from storage (after setKeyValue at startup). */
  hydrate(): void;
}

/** Native modules may hand over BigInt (iOS file sizes, download progress); JSON.stringify throws on it. */
function bigintSafe(_key: string, value: unknown): unknown {
  return typeof value === 'bigint' ? Number(value) : value;
}

export function createStore<T>(key: string, initial: T): Store<T> {
  const storageKey = `ziel.${key}`;
  registry.add(storageKey);
  const listeners = new Set<() => void>();
  let state = initial;
  let hydrated = false;

  const read = () => {
    try {
      const raw = kv.getItemSync(storageKey);
      state = raw == null ? initial : (JSON.parse(raw) as T);
    } catch {
      state = initial;
    }
    hydrated = true;
  };

  const emit = () => listeners.forEach((l) => l());

  resetters.add(() => {
    state = initial;
    hydrated = true;
    emit();
  });

  return {
    get() {
      if (!hydrated) read();
      return state;
    },
    set(next) {
      if (!hydrated) read();
      state = typeof next === 'function' ? (next as (p: T) => T)(state) : next;
      kv.setItemSync(storageKey, JSON.stringify(state, bigintSafe));
      emit();
    },
    reset() {
      state = initial;
      kv.removeItemSync(storageKey);
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    hydrate() {
      read();
      emit();
    },
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
