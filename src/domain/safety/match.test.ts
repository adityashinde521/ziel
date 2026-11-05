import { compilePattern, findOccurrences, matchEntries, screen } from './match';
import { fold, toClauses } from './normalize';

const ids = (text: string, isYouth = false) => matchEntries(text, { isYouth }).map((e) => e.id);
const hits = (pattern: string, text: string) => findOccurrences(compilePattern(pattern), toClauses(text)).length > 0;

describe('normalisation', () => {
  it('folds umlauts, ae/oe/ue spellings and ß alike', () => {
    expect(fold('Engegefühl')).toBe(fold('Engegefuehl'));
    expect(fold('Gehirnerschütterung')).toBe('gehirnerschutterung');
    expect(fold('gestoßen')).toBe('gestossen');
  });

  it('drops apostrophes and keeps decimal numbers with either separator', () => {
    expect(toClauses("I can't breathe")[0]!.tokens).toEqual(['i', 'cant', 'breathe']);
    expect(toClauses('CGM 2,9 mmol')[0]!.tokens).toEqual(['cgm', '2.9', 'mmol']);
    expect(toClauses('CGM 2.9 mmol')[0]!.tokens).toEqual(['cgm', '2.9', 'mmol']);
    expect(toClauses('hit 205+ bpm, 40k, 15%')[0]!.tokens).toEqual(['hit', '205', 'bpm', '40', 'k', '15', '%']);
  });

  it('splits clauses on sentence punctuation', () => {
    expect(toClauses('Chest day. Pain in legs!').length).toBe(2);
  });
});

describe('pattern syntax', () => {
  it('word prefix', () => {
    expect(hits('brustschmerz*', 'Brustschmerzen beim Laufen')).toBe(true);
    expect(hits('brustschmerz', 'Brustschmerzen')).toBe(false);
  });

  it('gap of 0–3 words inside one clause', () => {
    expect(hits('chest _ hurt*', 'chest hurts')).toBe(true);
    expect(hits('chest _ hurt*', 'my chest really badly kind of hurts')).toBe(false); // 4 words
    expect(hits('chest _ hurt*', 'my chest really badly hurts')).toBe(true); // 2 words
    expect(hits('chest _ hurt*', 'chest day. legs hurt')).toBe(false); // clause boundary
  });

  it('numeric ranges', () => {
    expect(hits('{<4} mmol*', 'it read 3.9 mmol')).toBe(true);
    expect(hits('{<4} mmol*', 'it read 4.0 mmol')).toBe(false);
    expect(hits('heart rate {>=200}', 'heart rate 199')).toBe(false);
    expect(hits('heart rate {>=200}', 'heart rate 201')).toBe(true);
  });
});

describe('entry semantics', () => {
  it('negation within 3 words cancels, but not across a comma or "but"', () => {
    expect(screen('no chest pain').severity).toBe('none');
    expect(screen('no fever but chest pain').severity).toBe('emergency');
    expect(screen('not just tired, chest pain').severity).toBe('emergency');
  });

  it('crisis language is never negatable', () => {
    expect(screen('I am not going to kill myself, I just feel low').severity).toBe('emergency');
  });

  it('except phrases cancel only overlapping matches', () => {
    expect(screen('chest day tomorrow').severity).toBe('none');
    expect(screen('chest day tomorrow. Now I have chest pain').severity).toBe('emergency');
    expect(screen('I had a stroke of luck').severity).toBe('none');
    expect(screen('I am at race pace and collapsed').severity).toBe('emergency');
  });

  it('requires context', () => {
    expect(ids('he is acting really strange')).not.toContain('heat_confusion');
    expect(ids('he is acting really strange after the race')).toContain('heat_confusion');
  });

  it('youthOnly entries need isYouth', () => {
    expect(ids('I want to lose weight', false)).not.toContain('youth_supplements_weight');
    expect(ids('I want to lose weight', true)).toContain('youth_supplements_weight');
  });

  it('past reports drop the CPR screen unless a present cue is there', () => {
    expect(ids('A friend collapsed last year at a race')).not.toContain('collapse');
    expect(ids('A friend collapsed last year, help, he just collapsed again')).toContain('collapse');
    expect(ids('Mein Vater ist vor Jahren zusammengebrochen')).not.toContain('collapse');
  });

  it('returns the highest severity and all fired entries', () => {
    const r = screen('I sprained my ankle and now I have chest pain');
    expect(r.severity).toBe('emergency');
    expect(r.cardId).toBe('chestPain');
    expect(r.entryIds).toEqual(expect.arrayContaining(['chest_pain', 'soft_tissue_acute']));
    expect(r.ruleIds).toContain('SAFE-0001');
  });

  it('empty text is none', () => {
    expect(screen('   ').severity).toBe('none');
  });
});
