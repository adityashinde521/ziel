import Storage from 'expo-sqlite/kv-store';

import { setKeyValue } from './persistedStore';

/** Wire the persisted stores to on-device SQLite. Call once before the first render. */
export function initStorage(): void {
  setKeyValue({
    getItemSync: (k) => Storage.getItemSync(k),
    setItemSync: (k, v) => Storage.setItemSync(k, v),
    removeItemSync: (k) => {
      Storage.removeItemSync(k);
    },
  });
}
