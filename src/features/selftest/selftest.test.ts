/**
 * Self-test runner in jest: device info and the model registry are mocked (no phone, no model);
 * every pure scenario must pass and the model check must skip on the offline template.
 */
import { slmStore } from '@/ai/slm/state';
import { planStore, profileStore } from '@/data/profileStore';

import { formatReport, runScenario, runSelfTest, summarise, summaryLine, type SelfTestResult } from './runner';

jest.mock('@/ai/slm/deviceInfo', () => ({
  readDeviceInfo: jest.fn(async () => ({
    totalMemoryBytes: 8e9,
    availableDiskBytes: 40e9,
    cpuArchitectures: ['arm64-v8a'],
    isDevice: true,
    modelName: 'Pixel Test',
    apiLevel: 35,
  })),
}));

jest.mock('@/ai/modelRegistry', () => {
  const template = {
    id: 'template',
    isAvailable: async () => true,
    complete: async () => ({ text: 'Offline.', provider: 'template', latencyMs: 0 }),
  };
  return { getCoachModel: jest.fn(async () => template), getTemplateModel: () => template };
});

describe('runSelfTest', () => {
  let results: SelfTestResult[];
  let updates = 0;

  beforeAll(async () => {
    results = await runSelfTest(() => {
      updates += 1;
    });
  });

  const byId = (id: string) => results.find((r) => r.id === id);

  it('runs all 12 scenarios in order and reports progress', () => {
    expect(results.map((r) => r.id)).toEqual([
      'device',
      'storage',
      'plan',
      'readiness',
      'plan_change',
      'fuel',
      'safety',
      'privacy',
      'output_guard',
      'model',
      'model_file',
      'recent_errors',
    ]);
    expect(updates).toBe(13);
    for (const r of results) expect(r.ms).toBeGreaterThanOrEqual(0);
  });

  it.each(['storage', 'plan', 'readiness', 'plan_change', 'fuel', 'safety', 'privacy', 'output_guard'])('%s passes', (id) => {
    const r = byId(id);
    expect({ id, status: r?.status, detail: r?.detail }).toEqual({ id, status: 'pass', detail: expect.any(String) });
  });

  it('reports the device and the recommended model', () => {
    expect(byId('device')).toMatchObject({ status: 'pass', detail: expect.stringMatching(/^RAM 8\.0 GB · arm64 · Recommended: /) });
  });

  it('skips the model check on the offline template', () => {
    expect(byId('model')).toMatchObject({ status: 'skip', detail: expect.stringContaining('No model ready') });
    expect(byId('model_file')).toMatchObject({ status: 'skip', detail: 'No model selected' });
  });

  it("leaves the user's data untouched", () => {
    expect(profileStore.get()).toBeNull();
    expect(planStore.get().current).toBeNull();
    expect(slmStore.get().selectedId).toBeNull();
  });

  it('formats a summary line and a plain-text report', () => {
    const line = summaryLine(summarise(results));
    expect(line).toMatch(/^12 checks · \d+ passed · \d+ failed · \d+ skipped · \d+\.\d s$/);
    const report = formatReport(results, ['Android · release build · 1.0.0']);
    expect(report.split('\n')[0]).toBe('Android · release build · 1.0.0');
    expect(report).toContain('SKIP  Model');
  });
});

describe('runScenario', () => {
  it('turns a thrown error into a fail', async () => {
    const r = await runScenario({
      id: 'x',
      name: 'X',
      run: () => {
        throw new Error('boom');
      },
    });
    expect(r).toMatchObject({ status: 'fail', detail: 'boom' });
  });

  it('fails a scenario that exceeds the timeout', async () => {
    const r = await runScenario({ id: 'slow', name: 'Slow', run: () => new Promise(() => undefined) }, 20);
    expect(r).toMatchObject({ status: 'fail', detail: expect.stringContaining('Timed out') });
  });
});
