import * as Device from 'expo-device';
import { Paths } from 'expo-file-system';

import type { DeviceInfo } from '@/domain/device/types';

/** Raw values for the device check. Never throws: unreadable values come back as null. */
export async function readDeviceInfo(): Promise<DeviceInfo> {
  let availableDiskBytes: number | null = null;
  try {
    const free = Paths.availableDiskSpace;
    availableDiskBytes = Number.isFinite(free) && free >= 0 ? free : null;
  } catch {
    availableDiskBytes = null;
  }
  return {
    totalMemoryBytes: Device.totalMemory ?? null,
    availableDiskBytes,
    cpuArchitectures: Device.supportedCpuArchitectures ?? null,
    isDevice: Device.isDevice,
    modelName: Device.modelName ?? null,
    apiLevel: Device.platformApiLevel ?? null,
  };
}
