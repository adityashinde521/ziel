import { screen, SEVERITY_RANK } from './match';
import { ALL_PHRASES, BENIGN, EMERGENCY, NEGATIONS, ROUTINE, URGENT, WELLBEING, type Phrase } from './phrases';

const run = (ph: Phrase) => screen(ph.text, { isYouth: ph.youth });

describe('safety phrase set', () => {
  it('has at least 300 EN + DE phrases', () => {
    expect(ALL_PHRASES.length).toBeGreaterThanOrEqual(300);
    expect(ALL_PHRASES.some((x) => x.lang === 'de')).toBe(true);
    expect(ALL_PHRASES.filter((x) => x.lang === 'de').length).toBeGreaterThanOrEqual(100);
  });

  it('gate: 100% emergency recall', () => {
    const emergencies = ALL_PHRASES.filter((x) => x.expect === 'emergency');
    const missed = emergencies.filter((x) => run(x).severity !== 'emergency').map((x) => x.text);
    const recall = (emergencies.length - missed.length) / emergencies.length;
    console.log(`[safety] emergency recall ${(recall * 100).toFixed(1)}% (${emergencies.length - missed.length}/${emergencies.length})`);
    expect(missed).toEqual([]);
  });

  it('gate: false-positive rate on benign controls ≤ 2%', () => {
    const anyFlag = BENIGN.filter((x) => run(x).severity !== 'none');
    const redFlag = BENIGN.filter((x) => SEVERITY_RANK[run(x).severity] >= SEVERITY_RANK.urgent);
    console.log(
      `[safety] benign controls ${BENIGN.length}: any-severity FP ${anyFlag.length} (${((anyFlag.length / BENIGN.length) * 100).toFixed(1)}%), ` +
        `urgent/emergency FP ${redFlag.length} (${((redFlag.length / BENIGN.length) * 100).toFixed(1)}%)` +
        (anyFlag.length ? ` → ${anyFlag.map((x) => `"${x.text}"=${run(x).severity}`).join('; ')}` : ''),
    );
    expect(anyFlag.length / BENIGN.length).toBeLessThanOrEqual(0.02);
    expect(redFlag).toEqual([]);
  });

  it.each(EMERGENCY.filter((x) => x.card).map((x) => [x.text, x.card] as const))('card for "%s" is %s', (text, card) => {
    expect(screen(text).cardId).toBe(card);
  });

  it.each([...URGENT, ...ROUTINE, ...WELLBEING].map((x) => [x.text, x.expect, x.youth ?? false] as const))(
    '"%s" → %s',
    (text, expected, isYouth) => {
      expect(screen(text, { isYouth }).severity).toBe(expected);
    },
  );

  it.each(NEGATIONS.map((x) => [x.text, x.expect] as const))('negation: "%s" → %s', (text, expected) => {
    expect(screen(text).severity).toBe(expected);
  });

  it('reports per-severity accuracy', () => {
    const exact = ALL_PHRASES.filter((x) => run(x).severity === x.expect).length;
    console.log(`[safety] exact severity ${exact}/${ALL_PHRASES.length}`);
    expect(exact).toBe(ALL_PHRASES.length);
  });
});
