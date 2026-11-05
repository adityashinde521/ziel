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

export type Endpoint = OutboundRow['endpoint'];

export interface OutboundSummary {
  /** Requests that actually left the phone (blocked ones did not). */
  requests: number;
  blocked: number;
  /** Personal fields in requests that left. Release gate: 0. */
  personalFieldsOut: number;
  byEndpoint: Partial<Record<Endpoint, number>>;
}

/** Weekly headline for the privacy dashboard: "This week: N requests left your phone · 0 personal fields". */
export function summarise(rows: readonly OutboundRow[], sinceDays = 7, now: number = Date.now()): OutboundSummary {
  const since = now - sinceDays * 86_400_000;
  const out: OutboundSummary = { requests: 0, blocked: 0, personalFieldsOut: 0, byEndpoint: {} };
  for (const row of rows) {
    if (Date.parse(row.at) < since) continue;
    if (row.blocked) {
      out.blocked++;
      continue;
    }
    out.requests++;
    out.personalFieldsOut += row.personalFieldsOut;
    out.byEndpoint[row.endpoint] = (out.byEndpoint[row.endpoint] ?? 0) + 1;
  }
  return out;
}
