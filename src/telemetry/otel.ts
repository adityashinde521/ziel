/**
 * OpenTelemetry export for the span facade (plan Part 3, Telemetry row).
 *
 * A small hand-written OTLP/HTTP JSON exporter on `fetch` with a batch buffer, instead of the
 * @opentelemetry/sdk-trace-base + exporter-trace-otlp-http packages: the installed versions are on mixed
 * majors (sdk-trace-base 2.12 vs core/resources/sdk-trace 3.0, exporter 0.300) and pull in Node-only
 * transports; this file needs no Metro `unstable_enablePackageExports` and no polyfills.
 * Wire format: https://opentelemetry.io/docs/specs/otlp/#json-protobuf-encoding (ids as hex, times as
 * string nanoseconds, enums as integers).
 *
 * Off unless EXPO_PUBLIC_OTLP_URL (or `endpoint`) is set. Attributes are re-scrubbed through the allowlist
 * before export, and each exported batch is written once to the transparency log.
 */
import { logOutbound } from '@/data/transparencyLog';

import { scrubAttributes, type AttributeValue } from './allowlist';
import { setSpanSink, type SpanRecord } from './span';

export interface TelemetryOptions {
  /** Full OTLP traces URL, e.g. http://192.168.1.20:4318/v1/traces. Defaults to EXPO_PUBLIC_OTLP_URL. */
  endpoint?: string;
  /** App version for the resource (pass Constants.expoConfig?.version). */
  appVersion?: string;
  /** Spans per POST. */
  maxBatch?: number;
  /** Max wait before a partial batch is sent. */
  flushMs?: number;
  /** Buffer cap; oldest spans are dropped past it (offline). */
  maxQueue?: number;
  fetchImpl?: typeof fetch;
}

export interface Telemetry {
  readonly endpoint: string;
  /** Sends whatever is buffered (call on app background). */
  flush(): Promise<void>;
  /** Flushes and detaches the sink. */
  shutdown(): Promise<void>;
}

type OtlpValue = { stringValue: string } | { intValue: string } | { doubleValue: number } | { boolValue: boolean };
interface OtlpAttribute {
  key: string;
  value: OtlpValue;
}

const SPAN_KIND_INTERNAL = 1;
const STATUS_OK = 1;
const STATUS_ERROR = 2;

function hex(bytes: number): string {
  let s = '';
  for (let i = 0; i < bytes; i++) s += Math.floor(Math.random() * 256).toString(16).padStart(2, '0');
  return /^0+$/.test(s) ? hex(bytes) : s; // all-zero ids are invalid
}

function toValue(v: AttributeValue): OtlpValue {
  if (typeof v === 'boolean') return { boolValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { intValue: String(v) } : { doubleValue: v };
  return { stringValue: v };
}

function toAttributes(attrs: Record<string, AttributeValue>): OtlpAttribute[] {
  return Object.entries(attrs).map(([key, v]) => ({ key, value: toValue(v) }));
}

function nanos(ms: number): string {
  return `${Math.round(ms)}000000`;
}

/** SpanRecord[] → OTLP/HTTP JSON body. Exported for tests and the privacy screen. */
export function toOtlpPayload(spans: readonly SpanRecord[], appVersion: string) {
  return {
    resourceSpans: [
      {
        resource: {
          attributes: toAttributes({ 'service.name': 'ziel-android', 'app.version': appVersion }),
        },
        scopeSpans: [
          {
            scope: { name: 'ziel.telemetry', version: '1' },
            spans: spans.map((s) => ({
              traceId: hex(16),
              spanId: hex(8),
              name: s.name,
              kind: SPAN_KIND_INTERNAL,
              startTimeUnixNano: nanos(s.startMs),
              endTimeUnixNano: nanos(s.startMs + s.durationMs),
              attributes: toAttributes(scrubAttributes(s.attributes)),
              status: s.ok ? { code: STATUS_OK } : { code: STATUS_ERROR },
            })),
          },
        ],
      },
    ],
  };
}

let active: Telemetry | undefined;

/** Starts OTLP export if an endpoint is configured. Returns undefined (no-op) otherwise. Idempotent. */
export function initTelemetry(opts: TelemetryOptions = {}): Telemetry | undefined {
  if (active) return active;
  const endpoint = opts.endpoint ?? process.env.EXPO_PUBLIC_OTLP_URL;
  if (!endpoint) return undefined;

  const appVersion = opts.appVersion ?? 'dev';
  const maxBatch = opts.maxBatch ?? 32;
  const flushMs = opts.flushMs ?? 5000;
  const maxQueue = opts.maxQueue ?? 512;
  const doFetch = opts.fetchImpl ?? fetch;

  let queue: SpanRecord[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inflight: Promise<void> = Promise.resolve();

  const send = async (batch: SpanRecord[]) => {
    const body = toOtlpPayload(batch, appVersion);
    const keys = new Set<string>();
    for (const span of body.resourceSpans[0]!.scopeSpans[0]!.spans) for (const a of span.attributes) keys.add(a.key);
    try {
      await doFetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch {
      // Collector unreachable (flight mode, no adb reverse): drop the batch; telemetry never blocks the app.
    }
    logOutbound({ endpoint: 'otlp', purpose: 'telemetry', fieldsOut: [...keys].sort(), personalFieldsOut: 0, blocked: false });
  };

  const flush = (): Promise<void> => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    const batches: SpanRecord[][] = [];
    while (queue.length) batches.push(queue.splice(0, maxBatch));
    inflight = inflight.then(async () => {
      for (const b of batches) await send(b);
    });
    return inflight;
  };

  setSpanSink((span) => {
    queue.push(span);
    if (queue.length > maxQueue) queue = queue.slice(-maxQueue);
    if (queue.length >= maxBatch) void flush();
    else if (!timer) timer = setTimeout(() => void flush(), flushMs);
  });

  active = {
    endpoint,
    flush,
    async shutdown() {
      setSpanSink(undefined);
      await flush();
      active = undefined;
    },
  };
  return active;
}
