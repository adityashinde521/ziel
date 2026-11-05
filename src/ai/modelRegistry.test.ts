import type { CoachModel } from './coachModel';
import { INITIAL_SLM_STATE, slmStore } from './slm/state';

function fake(id: CoachModel['id'], available: boolean) {
  return { id, isAvailable: jest.fn(async () => available), complete: jest.fn() } as unknown as CoachModel & {
    isAvailable: jest.Mock;
  };
}

const ORIGINAL_ORACLE = process.env.EXPO_PUBLIC_ORACLE;

/** Fresh registry per test so the oracle cache and the env read start clean. */
function loadRegistry(): typeof import('./modelRegistry') {
  let mod: typeof import('./modelRegistry') | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('./modelRegistry');
  });
  return mod!;
}

afterEach(() => {
  if (ORIGINAL_ORACLE === undefined) delete process.env.EXPO_PUBLIC_ORACLE;
  else process.env.EXPO_PUBLIC_ORACLE = ORIGINAL_ORACLE;
  slmStore.set(INITIAL_SLM_STATE);
});

describe('modelRegistry provider order', () => {
  it('chooses the on-device model when it is ready', async () => {
    delete process.env.EXPO_PUBLIC_ORACLE;
    const reg = loadRegistry();
    reg.setSlmForTests(fake('slm', true));
    expect((await reg.getCoachModel()).id).toBe('slm');
  });

  it('falls back to the template when no on-device model is ready', async () => {
    delete process.env.EXPO_PUBLIC_ORACLE;
    const reg = loadRegistry();
    reg.setSlmForTests(fake('slm', false));
    expect((await reg.getCoachModel()).id).toBe('template');
  });

  it('uses the real SlmProvider by default and reports template when the store is not ready', async () => {
    delete process.env.EXPO_PUBLIC_ORACLE;
    const reg = loadRegistry();
    expect((await reg.getCoachModel()).id).toBe('template');
  });

  it('uses Claude only when EXPO_PUBLIC_ORACLE=claude', async () => {
    process.env.EXPO_PUBLIC_ORACLE = 'claude';
    const reg = loadRegistry();
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ ok: true }) } as Response);
    const proxy = process.env.EXPO_PUBLIC_CLAUDE_PROXY_URL;
    process.env.EXPO_PUBLIC_CLAUDE_PROXY_URL = 'http://proxy.test';
    try {
      reg.setSlmForTests(fake('slm', true));
      expect((await reg.getCoachModel()).id).toBe('claude');
      expect(fetchSpy).toHaveBeenCalledWith('http://proxy.test/health', expect.anything());
    } finally {
      fetchSpy.mockRestore();
      if (proxy === undefined) delete process.env.EXPO_PUBLIC_CLAUDE_PROXY_URL;
      else process.env.EXPO_PUBLIC_CLAUDE_PROXY_URL = proxy;
    }
  });

  it('falls through to the SLM when the oracle is enabled but unreachable', async () => {
    const reg = loadRegistry();
    reg.setCloudModelForTests(fake('claude', false));
    reg.setSlmForTests(fake('slm', true));
    expect((await reg.getCoachModel()).id).toBe('slm');
  });

  it('never probes the network without the oracle env', async () => {
    delete process.env.EXPO_PUBLIC_ORACLE;
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const reg = loadRegistry();
    reg.setSlmForTests(fake('slm', false));
    expect((await reg.getCoachModel()).id).toBe('template');
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
