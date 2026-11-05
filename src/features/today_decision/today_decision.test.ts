import { recentSpans } from '@/telemetry/span';
import { ATTRIBUTE_ALLOWLIST } from '@/telemetry/allowlist';

import { headline, templateExplanation } from './copy';
import { acceptablePhrase, phraseDecision, runDecision } from './decide';
import { persona } from '@/domain/plan/fixtures/personas';
import { buildPlan } from '@/domain/plan/engine';

const TODAY = '2026-11-05';
const profile = persona();
const plan = buildPlan(profile, TODAY);
const session = plan.sessions.find((s) => s.intensity === 'hard')!;

describe('today_decision skill', () => {
  it('core + phrase emit allowlisted spans and fall back to the template without a model', async () => {
    const r = await runDecision({ date: session.date, energy: 'low', soreness: 7 }, {}, session, profile);
    expect(r.decision).toBe('protect');
    const p = await phraseDecision(r, session);
    expect(p.provider).toBe('template');
    expect(p.text).toBe(templateExplanation(r));
    const names = recentSpans().map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(['skill.today_decision.core', 'skill.today_decision.phrase']));
    for (const s of recentSpans()) for (const k of Object.keys(s.attributes)) expect(ATTRIBUTE_ALLOWLIST.has(k)).toBe(true);
  });

  it('template sentences carry no numbers; the guard rejects model text with numbers', async () => {
    const r = await runDecision({ date: session.date, energy: 'ok', soreness: 5, sleepHours: 5 }, {}, session, profile);
    expect(/\d/.test(templateExplanation(r))).toBe(false);
    expect(acceptablePhrase('Go easy today because you slept badly.')).toBe(true);
    expect(acceptablePhrase('Run 12 km at 5:30 pace.')).toBe(false);
  });

  it('headline is written by code', () => {
    expect(headline(plan, TODAY, undefined)).toMatch(/^Rest day\. \d+ weeks to your Marathon\.$/);
    expect(headline(plan, session.date, session)).toMatch(/Key session today/);
  });
});
