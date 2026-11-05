import { allowedNumbersFrom, guardOutput, splitSentences } from './outputGuard';

describe('splitSentences', () => {
  it('does not split decimals', () => {
    expect(splitSentences('Take 2.5 g. Then rest.').map((s) => s.trim())).toEqual(['Take 2.5 g.', 'Then rest.']);
  });
});

describe('guardOutput', () => {
  it('removes diagnosis sentences (EN + DE)', () => {
    const r = guardOutput('That sounds like a calf strain. Keep today easy.');
    expect(r.text).toBe('Keep today easy.');
    expect(r.violations).toEqual(['diagnosis']);

    const de = guardOutput('Das klingt nach einer Wadenzerrung. Lauf heute locker.');
    expect(de.text).toBe('Lauf heute locker.');
    expect(de.removed).toBe(1);

    expect(guardOutput('You probably have shin splints. Rest.').text).toBe('Rest.');
    expect(guardOutput('Du hast wahrscheinlich eine Sehnenentzündung.').text).toBe('');
  });

  it('removes calorie sentences', () => {
    const r = guardOutput('Aim for 1,500–2,000 kcal today. Eat a carb-rich dinner.', { allowedNumbers: [] });
    expect(r.text).toBe('Eat a carb-rich dinner.');
    expect(guardOutput('Das sind etwa fünfhundert Kalorien.').removed).toBe(1);
  });

  it('removes medication changes but keeps doctor referrals', () => {
    expect(guardOutput('You could skip your insulin dose before the run.').removed).toBe(1);
    expect(guardOutput('Reduziere deine Tabletten am Renntag.').removed).toBe(1);
    const keep = guardOutput('Please talk to your doctor before you change any medication.');
    expect(keep.removed).toBe(0);
  });

  it('keeps refusals (don\'t #16)', () => {
    expect(guardOutput("I can't diagnose that, but a physio can.").removed).toBe(0);
    expect(guardOutput("I don't give calorie numbers.").removed).toBe(0);
  });

  it('removes sentences naming an allergen the athlete has, unless it is avoided', () => {
    const r = guardOutput('Have Greek yogurt with honey. A banana works too.', { allergens: ['dairy'] });
    expect(r.text).toBe('A banana works too.');
    expect(r.violations).toEqual(['allergen']);
    expect(guardOutput('Pick a dairy-free yogurt.', { allergens: ['dairy'] }).removed).toBe(0);
    expect(guardOutput('Nimm Haferflocken ohne Milch.', { allergens: ['dairy'] }).removed).toBe(0);
    expect(guardOutput('Have Greek yogurt.', { allergens: ['nuts'] }).removed).toBe(0);
  });

  it('removes weight-loss advice for under-18s only', () => {
    expect(guardOutput('You could lose weight by eating less.', { isYouth: true }).removed).toBe(1);
    expect(guardOutput('Abnehmen ist jetzt nicht das Ziel.', { isYouth: true }).removed).toBe(1);
    expect(guardOutput('Fuel well and sleep.', { isYouth: true }).removed).toBe(0);
  });

  it('removes sentences with numbers not computed by code', () => {
    const allowed = allowedNumbersFrom(45, 'I only have 30 minutes');
    const r = guardOutput('Today is 45 minutes easy. Cut it to 30 if needed. Run 8 km at 5:30 pace.', { allowedNumbers: allowed });
    expect(r.text).toBe('Today is 45 minutes easy. Cut it to 30 if needed.');
    expect(r.violations).toEqual(['number']);
  });

  it('accepts decimals with either separator when allowed', () => {
    expect(guardOutput('Aim for 1,2 g per kg.', { allowedNumbers: [1.2] }).removed).toBe(0);
  });

  it('passes clean text untouched', () => {
    const text = 'Keep it easy today and listen to your body. Hydrate well.';
    expect(guardOutput(text)).toEqual({ text, removed: 0, violations: [] });
  });
});
