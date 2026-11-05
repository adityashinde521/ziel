import { transparencyLog } from '@/data/transparencyLog';

import { ATTRIBUTE_ALLOWLIST } from './allowlist';
import { initTelemetry, toOtlpPayload } from './otel';
import { recordSpan, withSpan } from './span';

interface Captured {
  url: string;
  body: {
    resourceSpans: {
      resource: { attributes: { key: string }[] };
      scopeSpans: { spans: { name: string; attributes: { key: string; value: Record<string, unknown> }[]; status: { code: number }; startTimeUnixNano: string; endTimeUnixNano: string; traceId: string; spanId: string }[] }[];
    }[];
  };
}

function mockFetch() {
  const calls: Captured[] = [];
  const fn = jest.fn(async (url: string, init?: { body?: string }) => {
    calls.push({ url, body: JSON.parse(init?.body ?? '{}') });
    return { ok: true, status: 200 } as Response;
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe('OTLP export', () => {
  beforeEach(() => transparencyLog.reset());

  it('is off without an endpoint', () => {
    delete process.env.EXPO_PUBLIC_OTLP_URL;
    expect(initTelemetry()).toBeUndefined();
  });

  it('exports only allowlisted attribute keys, once per batch in the transparency log', async () => {
    const { fn, calls } = mockFetch();
    const t = initTelemetry({ endpoint: 'http://localhost:4318/v1/traces', appVersion: '1.0.0', fetchImpl: fn, maxBatch: 10, flushMs: 60_000 });
    expect(t).toBeDefined();

    await withSpan('skill.coach_chat.reply', { 'skill.id': 'coach_chat', 'user.message': 'I am Lena, born 1992' }, (set) => {
      set('model.latency_ms', 812);
      set('athlete.name', 'Lena');
      set('model.fallback', false);
    });
    await withSpan('skill.today_decision.core', { 'readiness.score': 61.5, 'race.date': '2027-04-26' }, () => undefined).catch(() => undefined);
    // Even a span that bypasses withSpan is scrubbed again before export.
    recordSpan({ name: 'raw', startMs: 1_700_000_000_000, durationMs: 5, attributes: { 'health.rhr': 52, 'error.type': 'Timeout' } as never, ok: false });

    await t!.flush();

    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('http://localhost:4318/v1/traces');
    const rs = calls[0]!.body.resourceSpans[0]!;
    expect(rs.resource.attributes.map((a) => a.key)).toEqual(['service.name', 'app.version']);
    const spans = rs.scopeSpans[0]!.spans;
    expect(spans.map((s) => s.name)).toEqual(['skill.coach_chat.reply', 'skill.today_decision.core', 'raw']);
    for (const s of spans) {
      for (const a of s.attributes) expect(ATTRIBUTE_ALLOWLIST.has(a.key)).toBe(true);
      expect(s.traceId).toMatch(/^[0-9a-f]{32}$/);
      expect(s.spanId).toMatch(/^[0-9a-f]{16}$/);
      expect(BigInt(s.endTimeUnixNano)).toBeGreaterThanOrEqual(BigInt(s.startTimeUnixNano));
    }
    expect(spans[0]!.attributes).toEqual([
      { key: 'skill.id', value: { stringValue: 'coach_chat' } },
      { key: 'model.latency_ms', value: { intValue: '812' } },
      { key: 'model.fallback', value: { boolValue: false } },
    ]);
    expect(spans[1]!.attributes).toEqual([{ key: 'readiness.score', value: { doubleValue: 61.5 } }]);
    expect(spans[2]!.status.code).toBe(2);
    expect(JSON.stringify(spans.map((s) => s.attributes))).not.toMatch(/Lena|1992|2027-04-26|52/);

    const rows = transparencyLog.get();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ endpoint: 'otlp', purpose: 'telemetry', personalFieldsOut: 0, blocked: false });
    expect(rows[0]!.fieldsOut).toEqual(['error.type', 'model.fallback', 'model.latency_ms', 'readiness.score', 'skill.id']);

    await t!.shutdown();
  });

  it('survives an unreachable collector', async () => {
    const fn = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    const t = initTelemetry({ endpoint: 'http://10.0.0.1:4318/v1/traces', fetchImpl: fn, flushMs: 60_000 });
    await withSpan('x', { 'skill.id': 'coach_chat' }, () => 1);
    await expect(t!.flush()).resolves.toBeUndefined();
    await t!.shutdown();
  });

  it('builds a payload with string nanoseconds', () => {
    const p = toOtlpPayload([{ name: 'n', startMs: 1000, durationMs: 250, attributes: {}, ok: true }], '1.0.0');
    const span = p.resourceSpans[0]!.scopeSpans[0]!.spans[0]!;
    expect(span.startTimeUnixNano).toBe('1000000000');
    expect(span.endTimeUnixNano).toBe('1250000000');
  });
});
