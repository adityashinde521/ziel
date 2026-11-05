/**
 * Device check contract (pure TS). The app reads the raw values from expo-device and expo-file-system;
 * `assessDevice` in capability.ts turns them into a verdict per model and one recommendation.
 */
import type { CatalogModel } from '@/ai/slm/catalog';

export interface DeviceInfo {
  totalMemoryBytes: number | null;
  availableDiskBytes: number | null;
  cpuArchitectures: string[] | null;
  isDevice: boolean;
  modelName: string | null;
  apiLevel: number | null;
}

export type Fit = 'fits' | 'tight' | 'no';

export type FitReason =
  | 'ram_ok'
  | 'ram_tight'
  | 'ram_low'
  | 'ram_unknown'
  | 'disk_low'
  | 'arch_unsupported'
  | 'emulator';

export interface ModelFit {
  model: CatalogModel;
  fit: Fit;
  reasons: FitReason[];
  /** Estimated RAM the model needs while running, bytes. */
  ramNeedBytes: number;
  recommended: boolean;
}

export interface DeviceAssessment {
  device: DeviceInfo;
  options: ModelFit[];
  /** Largest model that fits; null → offer the offline template only. */
  recommendedId: string | null;
}
