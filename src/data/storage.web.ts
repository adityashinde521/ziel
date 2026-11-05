import { setKeyValue } from './persistedStore';

/**
 * Web preview only (design review in a browser). expo-sqlite's kv-store needs SharedArrayBuffer on web,
 * so the browser build uses localStorage. Phones use storage.ts (on-device SQLite).
 */
export function initStorage(): void {
  if (typeof localStorage === 'undefined') return;
  setKeyValue({
    getItemSync: (k) => localStorage.getItem(k),
    setItemSync: (k, v) => localStorage.setItem(k, v),
    removeItemSync: (k) => localStorage.removeItem(k),
  });
}
