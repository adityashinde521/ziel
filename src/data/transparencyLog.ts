/**
 * Every outbound request gets one row (SLM doc §4). Shown on the privacy dashboard.
 * Contract owned by the privacy stream; callers only use `logOutbound`.
 */
import { createStore } from './persistedStore';

export interface OutboundRow {
  id: string;
  at: string;
  endpoint: 'claude_proxy' | 'otlp' | 'model_download' | 'pack_download';
  purpose: string;
  fieldsOut: string[];
  personalFieldsOut: number;
  blocked: boolean;
}

export const transparencyLog = createStore<OutboundRow[]>('transparency_log', []);

export function logOutbound(row: Omit<OutboundRow, 'id' | 'at'>): void {
  const full: OutboundRow = { ...row, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: new Date().toISOString() };
  transparencyLog.set((rows) => [full, ...rows].slice(0, 500));
}
