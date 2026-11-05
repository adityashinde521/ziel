/**
 * Device check (pure TS). Turns raw device values into a verdict per catalog model and one recommendation.
 * Numbers are estimates for a 2048-token context; the real use is measured on the phone and shown from spans.
 */
import { CATALOG, type CatalogModel, type ModelTier } from '@/ai/slm/catalog';

import type { DeviceAssessment, DeviceInfo, Fit, FitReason, ModelFit } from './types';

const GIB = 1024 ** 3;

/** Approximate KV cache plus compute buffers at ctx 2048, per tier. */
export const KV_CACHE_BYTES: Record<ModelTier, number> = {
  compact: 0.25 * GIB,
  balanced: 0.35 * GIB,
  best: 0.5 * GIB,
};

/** Memory the OS and the app itself keep while the model runs. */
export const OS_HEADROOM_BYTES = 2 * GIB;

/** Weights are mapped with some overhead; downloads need the same margin on disk. */
const FILE_OVERHEAD = 1.2;
/** Within 10% of the need → 'tight'. */
const TIGHT_FACTOR = 0.9;

/** Largest first: the recommendation is the first tier that fits. */
const TIER_ORDER: readonly ModelTier[] = ['best', 'balanced', 'compact'];

export function ramNeedBytes(model: CatalogModel): number {
  return Math.round(model.bytes * FILE_OVERHEAD + KV_CACHE_BYTES[model.tier] + OS_HEADROOM_BYTES);
}

export function diskNeedBytes(model: CatalogModel): number {
  return Math.round(model.bytes * FILE_OVERHEAD);
}

/** llama.rn ships arm64 only. Android reports 'arm64-v8a'; iOS reports 'arm64' (or 'arm64e'). */
export function hasArm64(archs: string[] | null): boolean {
  if (!archs) return false;
  return archs.some((a) => {
    const v = a.toLowerCase();
    return v === 'arm64-v8a' || v.startsWith('arm64') || v === 'aarch64';
  });
}

const FIT_RANK: Record<Fit, number> = { fits: 0, tight: 1, no: 2 };
const worse = (a: Fit, b: Fit): Fit => (FIT_RANK[a] >= FIT_RANK[b] ? a : b);

function assessModel(info: DeviceInfo, model: CatalogModel, installed: boolean, armOk: boolean): Omit<ModelFit, 'recommended'> {
  const need = ramNeedBytes(model);
  const reasons: FitReason[] = [];

  if (!armOk) {
    reasons.push('arch_unsupported');
    if (!info.isDevice) reasons.push('emulator');
    return { model, fit: 'no', reasons, ramNeedBytes: need };
  }

  let fit: Fit;
  const ram = info.totalMemoryBytes;
  if (ram == null || ram <= 0) {
    fit = 'tight';
    reasons.push('ram_unknown');
  } else if (ram >= need) {
    fit = 'fits';
    reasons.push('ram_ok');
  } else if (ram >= need * TIGHT_FACTOR) {
    fit = 'tight';
    reasons.push('ram_tight');
  } else {
    fit = 'no';
    reasons.push('ram_low');
  }

  const disk = info.availableDiskBytes;
  if (!installed && disk != null && disk < diskNeedBytes(model)) {
    fit = worse(fit, 'no');
    reasons.push('disk_low');
  }

  if (!info.isDevice) reasons.push('emulator');
  return { model, fit, reasons, ramNeedBytes: need };
}

/**
 * Verdict per model and the recommended one (largest tier that 'fits'; null → offline template only).
 * `installedIds`: models already on disk need no free space.
 */
export function assessDevice(
  info: DeviceInfo,
  catalog: readonly CatalogModel[] = CATALOG,
  installedIds: readonly string[] = [],
): DeviceAssessment {
  const armOk = hasArm64(info.cpuArchitectures);
  const assessed = catalog.map((m) => assessModel(info, m, installedIds.includes(m.id), armOk));

  let recommendedId: string | null = null;
  for (const tier of TIER_ORDER) {
    const hit = assessed.find((a) => a.model.tier === tier && a.fit === 'fits');
    if (hit) {
      recommendedId = hit.model.id;
      break;
    }
  }

  const options: ModelFit[] = assessed.map((a) => ({ ...a, recommended: a.model.id === recommendedId }));
  return { device: info, options, recommendedId };
}
