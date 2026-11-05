import { CATALOG } from '@/ai/slm/catalog';

import { assessDevice, ramNeedBytes } from './capability';
import type { DeviceAssessment, DeviceInfo, Fit } from './types';

const GIB = 1024 ** 3;

/** Phones report less than the marketed RAM (kernel, carve-outs): about 90%. */
function phone(marketedGB: number, over: Partial<DeviceInfo> = {}): DeviceInfo {
  return {
    totalMemoryBytes: Math.round(marketedGB * 0.9 * GIB),
    availableDiskBytes: 64 * GIB,
    cpuArchitectures: ['arm64-v8a', 'armeabi-v7a', 'armeabi'],
    isDevice: true,
    modelName: 'Test phone',
    apiLevel: 34,
    ...over,
  };
}

const fitByTier = (a: DeviceAssessment): Record<string, Fit> =>
  Object.fromEntries(a.options.map((o) => [o.model.tier, o.fit]));

const recommendedCount = (a: DeviceAssessment) => a.options.filter((o) => o.recommended).length;

describe('assessDevice', () => {
  it('3 GB phone: nothing fits, offline template only', () => {
    const a = assessDevice(phone(3));
    expect(fitByTier(a)).toEqual({ compact: 'tight', balanced: 'no', best: 'no' });
    expect(a.recommendedId).toBeNull();
    expect(recommendedCount(a)).toBe(0);
  });

  it('4 GB phone: compact recommended', () => {
    const a = assessDevice(phone(4));
    expect(fitByTier(a)).toEqual({ compact: 'fits', balanced: 'tight', best: 'no' });
    expect(a.recommendedId).toBe('qwen3.5-0.8b-q4_0');
    expect(recommendedCount(a)).toBe(1);
  });

  it('6 GB phone: balanced recommended', () => {
    const a = assessDevice(phone(6));
    expect(fitByTier(a)).toEqual({ compact: 'fits', balanced: 'fits', best: 'no' });
    expect(a.recommendedId).toBe('qwen3.5-2b-q4_0');
    expect(recommendedCount(a)).toBe(1);
  });

  it('8 GB phone: best recommended', () => {
    const a = assessDevice(phone(8));
    expect(fitByTier(a)).toEqual({ compact: 'fits', balanced: 'fits', best: 'fits' });
    expect(a.recommendedId).toBe('gemma-4-e2b-it-q4_0');
    expect(a.options.find((o) => o.recommended)?.model.tier).toBe('best');
  });

  it('12 GB phone: best recommended, all fit with ram_ok', () => {
    const a = assessDevice(phone(12));
    expect(a.recommendedId).toBe('gemma-4-e2b-it-q4_0');
    expect(a.options.every((o) => o.reasons.includes('ram_ok'))).toBe(true);
    expect(recommendedCount(a)).toBe(1);
  });

  it('low disk blocks models that do not fit on disk', () => {
    const a = assessDevice(phone(12, { availableDiskBytes: 1 * GIB }));
    expect(fitByTier(a)).toEqual({ compact: 'fits', balanced: 'no', best: 'no' });
    expect(a.options.find((o) => o.model.tier === 'best')?.reasons).toContain('disk_low');
    expect(a.recommendedId).toBe('qwen3.5-0.8b-q4_0');
  });

  it('an installed model ignores free disk space', () => {
    const a = assessDevice(phone(12, { availableDiskBytes: 0 }), CATALOG, ['gemma-4-e2b-it-q4_0']);
    const best = a.options.find((o) => o.model.tier === 'best')!;
    expect(best.fit).toBe('fits');
    expect(best.reasons).not.toContain('disk_low');
    expect(a.recommendedId).toBe('gemma-4-e2b-it-q4_0');
  });

  it('x86_64 emulator: every model no, arch_unsupported and emulator', () => {
    const a = assessDevice(phone(16, { cpuArchitectures: ['x86_64', 'x86'], isDevice: false }));
    for (const o of a.options) {
      expect(o.fit).toBe('no');
      expect(o.reasons).toEqual(['arch_unsupported', 'emulator']);
    }
    expect(a.recommendedId).toBeNull();
  });

  it('arm64 emulator: works but warns', () => {
    const a = assessDevice(phone(8, { isDevice: false }));
    expect(a.recommendedId).toBe('gemma-4-e2b-it-q4_0');
    expect(a.options.every((o) => o.reasons.includes('emulator'))).toBe(true);
  });

  it('iOS arm64 is accepted', () => {
    const a = assessDevice(phone(8, { cpuArchitectures: ['arm64'] }));
    expect(a.recommendedId).toBe('gemma-4-e2b-it-q4_0');
  });

  it('unknown RAM: every model tight with ram_unknown, no recommendation', () => {
    const a = assessDevice(phone(8, { totalMemoryBytes: null }));
    for (const o of a.options) {
      expect(o.fit).toBe('tight');
      expect(o.reasons).toContain('ram_unknown');
    }
    expect(a.recommendedId).toBeNull();
  });

  it('RAM need grows with tier and includes 2 GB headroom', () => {
    const [compact, balanced, best] = CATALOG.map(ramNeedBytes) as [number, number, number];
    expect(compact).toBeGreaterThan(2 * GIB);
    expect(compact).toBeLessThan(balanced);
    expect(balanced).toBeLessThan(best);
  });
});
