import { createStore, registeredKeys, wipeAll } from './persistedStore';

describe('persistedStore', () => {
  it('wipeAll resets in-memory state of every store and notifies subscribers', () => {
    const a = createStore('test_a', { n: 0 });
    const b = createStore<string[]>('test_b', []);
    a.set({ n: 5 });
    b.set(['x']);
    let notified = 0;
    const unsub = b.subscribe(() => notified++);

    wipeAll();

    expect(a.get()).toEqual({ n: 0 });
    expect(b.get()).toEqual([]);
    expect(notified).toBe(1);
    expect(registeredKeys()).toEqual(expect.arrayContaining(['ziel.test_a', 'ziel.test_b']));
    unsub();
  });
});
