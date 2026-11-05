import { logOutbound, summarise, transparencyLog, type OutboundRow } from './transparencyLog';

const NOW = Date.parse('2026-11-07T12:00:00.000Z');
const row = (daysAgo: number, over: Partial<OutboundRow> = {}): OutboundRow => ({
  id: String(Math.random()),
  at: new Date(NOW - daysAgo * 86_400_000).toISOString(),
  endpoint: 'claude_proxy',
  purpose: 'coach_chat',
  fieldsOut: ['event'],
  personalFieldsOut: 0,
  blocked: false,
  ...over,
});

describe('transparency log', () => {
  it('summarises the last 7 days, blocked rows apart', () => {
    const s = summarise(
      [row(0), row(1, { endpoint: 'otlp' }), row(2, { blocked: true, personalFieldsOut: 1 }), row(6.9), row(8)],
      7,
      NOW,
    );
    expect(s).toEqual({ requests: 3, blocked: 1, personalFieldsOut: 0, byEndpoint: { claude_proxy: 2, otlp: 1 } });
  });

  it('logOutbound prepends a row with id and timestamp', () => {
    transparencyLog.reset();
    logOutbound({ endpoint: 'otlp', purpose: 'telemetry', fieldsOut: ['skill.id'], personalFieldsOut: 0, blocked: false });
    const [first] = transparencyLog.get();
    expect(first).toMatchObject({ endpoint: 'otlp', purpose: 'telemetry' });
    expect(first?.id).toBeTruthy();
  });
});
