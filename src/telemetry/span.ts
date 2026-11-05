import { scrubAttributes, type AttributeValue } from './allowlist';

/**
 * Span facade. Feature code calls `withSpan`; stream F wires the OpenTelemetry exporter behind `setSpanSink`.
 * Until then spans go to an in-memory ring buffer (visible on the privacy screen, used by tests).
 */
export interface SpanRecord {
  name: string;
  startMs: number;
  durationMs: number;
  attributes: Record<string, AttributeValue>;
  ok: boolean;
}

type Sink = (span: SpanRecord) => void;

const RING_MAX = 200;
const ring: SpanRecord[] = [];
let sink: Sink | undefined;

export function setSpanSink(next: Sink | undefined): void {
  sink = next;
}

export function recentSpans(): readonly SpanRecord[] {
  return ring;
}

export function recordSpan(span: SpanRecord): void {
  const clean = { ...span, attributes: scrubAttributes(span.attributes) };
  ring.push(clean);
  if (ring.length > RING_MAX) ring.shift();
  sink?.(clean);
}

export async function withSpan<T>(
  name: string,
  attributes: Record<string, AttributeValue | undefined>,
  fn: (set: (k: string, v: AttributeValue) => void) => Promise<T> | T,
): Promise<T> {
  const startMs = Date.now();
  const attrs: Record<string, AttributeValue | undefined> = { ...attributes };
  const set = (k: string, v: AttributeValue) => {
    attrs[k] = v;
  };
  try {
    const result = await fn(set);
    recordSpan({ name, startMs, durationMs: Date.now() - startMs, attributes: attrs as Record<string, AttributeValue>, ok: true });
    return result;
  } catch (e) {
    attrs['error.type'] = e instanceof Error ? e.name : 'unknown';
    recordSpan({ name, startMs, durationMs: Date.now() - startMs, attributes: attrs as Record<string, AttributeValue>, ok: false });
    throw e;
  }
}
