/**
 * On-phone self-test runner. Runs each scenario in order with a timeout, catches errors and reports
 * { id, name, status, ms, detail }. Scenarios never touch the user's real data (see scenarios.ts).
 */

import { SCENARIOS } from './scenarios';

export type SelfTestStatus = 'pass' | 'fail' | 'skip';

export interface SelfTestResult {
  id: string;
  name: string;
  status: SelfTestStatus;
  ms: number;
  detail: string;
}

/** What a scenario returns. Throwing counts as 'fail' with the error message as detail. */
export interface ScenarioOutcome {
  status?: SelfTestStatus;
  detail: string;
}

export interface Scenario {
  id: string;
  name: string;
  run: () => Promise<ScenarioOutcome> | ScenarioOutcome;
}

export const SCENARIO_TIMEOUT_MS = 30_000;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${Math.round(ms / 1000)} s`)), ms);
  });
  return Promise.race([work, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message || e.name;
  return String(e);
}

export type SelfTestUpdate = (results: readonly SelfTestResult[], running: Scenario | null) => void;

export async function runScenario(s: Scenario, timeoutMs = SCENARIO_TIMEOUT_MS): Promise<SelfTestResult> {
  const start = Date.now();
  try {
    const out = await withTimeout(Promise.resolve().then(s.run), timeoutMs);
    return { id: s.id, name: s.name, status: out.status ?? 'pass', ms: Date.now() - start, detail: out.detail };
  } catch (e) {
    return { id: s.id, name: s.name, status: 'fail', ms: Date.now() - start, detail: messageOf(e) };
  }
}

/** Runs every scenario in order; `onUpdate` fires before each scenario and once at the end. */
export async function runSelfTest(
  onUpdate: SelfTestUpdate = () => undefined,
  scenarios: readonly Scenario[] = SCENARIOS,
  timeoutMs = SCENARIO_TIMEOUT_MS,
): Promise<SelfTestResult[]> {
  const results: SelfTestResult[] = [];
  for (const s of scenarios) {
    onUpdate([...results], s);
    results.push(await runScenario(s, timeoutMs));
  }
  onUpdate([...results], null);
  return results;
}

export interface SelfTestSummary {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  ms: number;
}

export function summarise(results: readonly SelfTestResult[]): SelfTestSummary {
  return {
    total: results.length,
    passed: results.filter((r) => r.status === 'pass').length,
    failed: results.filter((r) => r.status === 'fail').length,
    skipped: results.filter((r) => r.status === 'skip').length,
    ms: results.reduce((n, r) => n + r.ms, 0),
  };
}

/** "12 checks · 10 passed · 1 failed · 1 skipped · 3.4 s" */
export function summaryLine(s: SelfTestSummary): string {
  return `${s.total} check${s.total === 1 ? '' : 's'} · ${s.passed} passed · ${s.failed} failed · ${s.skipped} skipped · ${(s.ms / 1000).toFixed(1)} s`;
}

/** Plain-text report testers can select and paste into a bug. */
export function formatReport(results: readonly SelfTestResult[], header: string[] = []): string {
  const lines = [...header, summaryLine(summarise(results)), ''];
  for (const r of results) {
    lines.push(`${r.status.toUpperCase().padEnd(4)}  ${r.name} (${r.ms} ms)`);
    lines.push(`      ${r.detail}`);
  }
  return lines.join('\n');
}
