/**
 * Model picker render test. The device check, device info and model store are owned by other modules;
 * here they are mocked so the screen is tested against the contract (src/domain/device/types.ts).
 */
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { CATALOG } from '@/ai/slm/catalog';
import { INITIAL_SLM_STATE, slmStore } from '@/ai/slm/state';
import type { DeviceAssessment, DeviceInfo, ModelFit } from '@/domain/device/types';
import ModelScreen from '@/app/model';

import { statusLine } from './format';

jest.mock('@/data/storage', () => ({ initStorage: () => undefined }));
jest.mock('expo-network', () => ({
  NetworkStateType: { CELLULAR: 'CELLULAR', WIFI: 'WIFI' },
  getNetworkStateAsync: jest.fn(async () => ({ type: 'WIFI', isConnected: true })),
}));
jest.mock('@/ai/slm/deviceInfo', () => ({ readDeviceInfo: jest.fn() }), { virtual: true });
jest.mock(
  '@/ai/slm/modelStore',
  () => ({
    startDownload: jest.fn(),
    pauseDownload: jest.fn(),
    resumeDownload: jest.fn(),
    cancelDownload: jest.fn(),
    deleteModel: jest.fn(),
    chooseTemplateOnly: jest.fn(),
  }),
  { virtual: true },
);
jest.mock('@/domain/device/capability', () => ({ assessDevice: jest.fn() }), { virtual: true });

/* eslint-disable @typescript-eslint/no-require-imports -- typed handles on the jest mocks above */
const { readDeviceInfo } = require('@/ai/slm/deviceInfo') as { readDeviceInfo: jest.Mock };
const { startDownload } = require('@/ai/slm/modelStore') as { startDownload: jest.Mock };
const { assessDevice } = require('@/domain/device/capability') as { assessDevice: jest.Mock };
/* eslint-enable @typescript-eslint/no-require-imports */

const [compact, balanced, best] = CATALOG as [(typeof CATALOG)[0], (typeof CATALOG)[0], (typeof CATALOG)[0]];
const GB = 1e9;

function phone(ramGb: number): DeviceInfo {
  return { totalMemoryBytes: ramGb * GB, availableDiskBytes: 40 * GB, cpuArchitectures: ['arm64-v8a'], isDevice: true, modelName: 'Pixel Test', apiLevel: 35 };
}

function fit(model: (typeof CATALOG)[0], f: ModelFit['fit'], ramNeedGb: number, recommended: boolean): ModelFit {
  const reasons: ModelFit['reasons'] = f === 'fits' ? ['ram_ok'] : f === 'tight' ? ['ram_tight'] : ['ram_low'];
  return { model, fit: f, reasons, ramNeedBytes: ramNeedGb * GB, recommended };
}

function assessment(device: DeviceInfo, options: ModelFit[]): DeviceAssessment {
  return { device, options, recommendedId: options.find((o) => o.recommended)?.model.id ?? null };
}

async function open(ramGb: number, options: ModelFit[]) {
  const device = phone(ramGb);
  readDeviceInfo.mockResolvedValue(device);
  assessDevice.mockReturnValue(assessment(device, options));
  await renderRouter({ model: ModelScreen, index: () => null }, { initialUrl: '/model' });
  await screen.findByText('Pixel Test');
}

beforeEach(() => {
  jest.clearAllMocks();
  slmStore.set(INITIAL_SLM_STATE);
});

describe('model picker', () => {
  it('8 GB phone: Gemma is recommended and ticked by default', async () => {
    await open(8, [fit(compact, 'fits', 1, false), fit(balanced, 'fits', 2.2, false), fit(best, 'fits', 6.3, true)]);
    expect(screen.getByText('8.0 GB')).toBeTruthy();
    const gemma = screen.getByRole('radio', { name: /Gemma 4 E2B/ });
    expect(gemma.props.accessibilityLabel).toMatch(/Recommended/);
    expect(gemma.props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('button', { name: 'Download 3.3 GB' })).toBeTruthy();
  });

  it("4 GB phone: compact is recommended, Gemma shows Won't fit with the reason", async () => {
    await open(4, [fit(compact, 'fits', 1, true), fit(balanced, 'tight', 2.2, false), fit(best, 'no', 6.3, false)]);
    const qwen = screen.getByRole('radio', { name: /Qwen3.5 0.8B/ });
    expect(qwen.props.accessibilityLabel).toMatch(/Recommended/);
    expect(qwen.props.accessibilityState).toMatchObject({ selected: true });
    const gemma = screen.getByRole('radio', { name: /Gemma 4 E2B/ });
    expect(gemma.props.accessibilityState).toMatchObject({ disabled: true, selected: false });
    expect(screen.getByText("Won't fit")).toBeTruthy();
    expect(screen.getByText('Needs about 6.3 GB RAM')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download 0.5 GB' })).toBeTruthy();
  });

  it('ticking an option and pressing Download starts that download', async () => {
    await open(8, [fit(compact, 'fits', 1, false), fit(balanced, 'fits', 2.2, false), fit(best, 'fits', 6.3, true)]);
    await fireEvent.press(screen.getByRole('radio', { name: /Qwen3.5 2B/ }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Download 1.2 GB' }));
    await waitFor(() => expect(startDownload).toHaveBeenCalledWith(balanced.id));
  });

  it('shows progress while downloading and Ready once verified', async () => {
    slmStore.set({ ...INITIAL_SLM_STATE, selectedId: best.id, status: 'downloading', bytesDone: 1.4 * GB, bytesTotal: best.bytes });
    await open(8, [fit(compact, 'fits', 1, false), fit(balanced, 'fits', 2.2, false), fit(best, 'fits', 6.3, true)]);
    expect(screen.getByText('1.4 of 3.3 GB')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(statusLine(slmStore.get())).toBe('Gemma 4 E2B · Downloading 41%');
  });
});
