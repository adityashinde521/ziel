import { modelById } from '@/ai/slm/catalog';
import type { SlmState } from '@/ai/slm/state';
import type { DeviceAssessment, ModelFit } from '@/domain/device/types';

import { MODEL_PICKER_EN as S } from './strings';

/** Bytes → GB with one decimal (decimal GB, as phones show storage). */
export function gb(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return S.unknown;
  return (bytes / 1e9).toFixed(1);
}

/** Options largest first. */
export function largestFirst(options: readonly ModelFit[]): ModelFit[] {
  return [...options].sort((a, b) => b.model.bytes - a.model.bytes);
}

/** The one reason worth showing for a 'tight' or 'no' option, in words. */
export function reasonText(o: ModelFit): string | null {
  for (const r of o.reasons) {
    switch (r) {
      case 'ram_low':
        return S.reason.ram_low(gb(o.ramNeedBytes));
      case 'disk_low':
        return S.reason.disk_low(gb(o.model.bytes));
      case 'arch_unsupported':
        return S.reason.arch_unsupported;
      case 'emulator':
        return S.reason.emulator;
      case 'ram_unknown':
        return S.reason.ram_unknown;
      case 'ram_tight':
        return S.reason.ram_tight;
      default:
        break;
    }
  }
  return null;
}

/** The option ticked by default: the installed/in-flight model, else the recommended one. */
export function defaultTick(a: DeviceAssessment, slm: SlmState): string | null {
  if (slm.selectedId && slm.status !== 'none' && a.options.some((o) => o.model.id === slm.selectedId && o.fit !== 'no')) return slm.selectedId;
  return a.recommendedId;
}

export function percent(slm: SlmState): number {
  const total = slm.bytesTotal || modelById(slm.selectedId)?.bytes || 0;
  return total > 0 ? Math.min(100, Math.floor((slm.bytesDone / total) * 100)) : 0;
}

/** Status word for the You row: "Ready", "Not installed", "Downloading 42%". */
export function statusText(slm: SlmState): string {
  switch (slm.status) {
    case 'ready':
      return S.status.ready;
    case 'downloading':
      return S.status.downloading(percent(slm));
    case 'paused':
      return S.status.paused(percent(slm));
    case 'verifying':
      return S.status.verifying;
    case 'failed':
      return S.status.failed;
    default:
      return slm.templateOnly ? S.status.templateOnly : S.status.none;
  }
}

/** "Gemma 4 E2B · Ready", or the status alone when no model is chosen. */
export function statusLine(slm: SlmState): string {
  const name = slm.status === 'none' ? undefined : modelById(slm.selectedId)?.name;
  return name ? `${name} · ${statusText(slm)}` : statusText(slm);
}
