import Storage from 'expo-sqlite/kv-store';

import type { KeyReader } from './dataControl';

/** Reads a raw key from the on-device store the app wires in src/data/storage.ts. */
export const readStoredKey: KeyReader = (key) => Storage.getItemSync(key);
