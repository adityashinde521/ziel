/**
 * Regression: on iOS, expo-file-system reports download progress as BigInt. Storing it crashed every progress
 * tick ("Do not know how to serialize a BigInt", seen on an iPhone on 5 Nov 2026).
 */
import { createStore } from '@/data/persistedStore';

describe('BigInt from native modules', () => {
  it('the persisted store saves BigInt values as numbers instead of throwing', () => {
    const store = createStore<{ bytes: unknown }>('bigint_regression', { bytes: 0 });
    expect(() => store.set({ bytes: BigInt(507_154_688) })).not.toThrow();
    store.hydrate();
    expect(store.get()).toEqual({ bytes: 507_154_688 });
  });
});
