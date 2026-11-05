import { makePlan } from './fixture';
import { parseChangeRequestFromText } from './parse';

// Thursday 5 Nov 2026.
const TODAY = '2026-11-05';

describe('parseChangeRequestFromText (EN)', () => {
  it('only 30 min tomorrow', () => {
    expect(parseChangeRequestFromText('only 30 min tomorrow', TODAY)).toEqual({
      kind: 'short_on_time',
      dates: ['2026-11-06'],
      minutesAvailable: 30,
    });
  });

  it('away Thursday to Sunday → the four days', () => {
    expect(parseChangeRequestFromText("I'm away Thursday to Sunday", TODAY)).toEqual({
      kind: 'away',
      dates: ['2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'],
    });
  });

  it('away thu-sun (abbreviated range)', () => {
    expect(parseChangeRequestFromText('business trip thu-sun', TODAY)?.dates).toHaveLength(4);
  });

  it('a range that wraps into next week', () => {
    expect(parseChangeRequestFromText('travelling Saturday until Tuesday', TODAY)?.dates).toEqual([
      '2026-11-07',
      '2026-11-08',
      '2026-11-09',
      '2026-11-10',
    ]);
  });

  it('move my long run to Saturday (session found in the plan)', () => {
    const plan = makePlan();
    expect(parseChangeRequestFromText('move my long run to Saturday', '2026-11-09', plan)).toEqual({
      kind: 'move',
      dates: ['2026-11-15'],
      moveTo: '2026-11-14',
      sessionId: 'w14-sun',
    });
  });

  it('move Wednesday to Thursday', () => {
    expect(parseChangeRequestFromText('can we move Wednesday to Thursday?', '2026-11-09')).toEqual({
      kind: 'move',
      dates: ['2026-11-11'],
      moveTo: '2026-11-12',
    });
  });

  it('something easier today', () => {
    expect(parseChangeRequestFromText('feeling tired, something easier today please', TODAY)).toEqual({
      kind: 'easier',
      dates: [TODAY],
    });
  });

  it('half an hour on friday', () => {
    expect(parseChangeRequestFromText('I only have half an hour on Friday', TODAY)).toEqual({
      kind: 'short_on_time',
      dates: ['2026-11-06'],
      minutesAvailable: 30,
    });
  });
});

describe('parseChangeRequestFromText (DE)', () => {
  it('nur 30 Minuten morgen', () => {
    expect(parseChangeRequestFromText('Ich habe nur 30 Minuten morgen', TODAY)).toEqual({
      kind: 'short_on_time',
      dates: ['2026-11-06'],
      minutesAvailable: 30,
    });
  });

  it('übermorgen', () => {
    expect(parseChangeRequestFromText('übermorgen nur 45 min', TODAY)).toEqual({
      kind: 'short_on_time',
      dates: ['2026-11-07'],
      minutesAvailable: 45,
    });
  });

  it('von Donnerstag bis Sonntag unterwegs', () => {
    expect(parseChangeRequestFromText('Ich bin von Donnerstag bis Sonntag unterwegs', TODAY)?.dates).toEqual([
      '2026-11-05',
      '2026-11-06',
      '2026-11-07',
      '2026-11-08',
    ]);
  });

  it('Do–So weg (abbreviations only in ranges)', () => {
    expect(parseChangeRequestFromText('Do–So bin ich weg', TODAY)?.dates).toHaveLength(4);
  });

  it('verschieb den langen Lauf auf Samstag', () => {
    expect(parseChangeRequestFromText('Verschieb den langen Lauf auf Samstag', '2026-11-09', makePlan())).toMatchObject({
      kind: 'move',
      sessionId: 'w14-sun',
      moveTo: '2026-11-14',
    });
  });

  it('morgen etwas leichter', () => {
    expect(parseChangeRequestFromText('morgen bitte etwas leichter', TODAY)).toEqual({ kind: 'easier', dates: ['2026-11-06'] });
  });

  it('"am Morgen" is a time of day, not tomorrow', () => {
    expect(parseChangeRequestFromText('am Morgen nur 30 Minuten', TODAY)).toBeNull();
  });
});

describe('grounding: never invent a date or minutes', () => {
  it.each([
    ['only 30 min', 'no day'],
    ['short on time tomorrow', 'no minutes'],
    ["I'm away for a bit", 'no day'],
    ['move my long run', 'no target'],
    ['move my long run to Saturday', 'no plan to find the session'],
    ['something easier', 'no day'],
    ['what should I eat before my run?', 'not a change'],
    ['', 'empty'],
  ])('%s → null (%s)', (text) => {
    expect(parseChangeRequestFromText(text, TODAY)).toBeNull();
  });

  it('"so" in "so müde heute" is not read as Sunday', () => {
    expect(parseChangeRequestFromText('so müde heute', TODAY)).toEqual({ kind: 'easier', dates: [TODAY] });
  });

  it('every date returned appears in the text as a day word, and minutes as a number', () => {
    const r = parseChangeRequestFromText('only 25 min on Saturday', TODAY);
    expect(r?.minutesAvailable).toBe(25);
    expect(r?.dates).toEqual(['2026-11-07']);
  });
});
