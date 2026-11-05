import type { ISODate, Plan, PlanChangeRequest, PlannedSession } from '../types';
import { addDays, dateRange, weekdayOf } from './dates';

/**
 * Deterministic EN + DE parser for common "life happened" phrases → PlanChangeRequest | null.
 * Grounding rule: never invent a date or minutes the text does not contain. A day is either named
 * (weekday, today/tomorrow/day after tomorrow) or, for a named session ("my long run"), read from the plan.
 * No day, no minutes for short-on-time, no target for a move → null (the coach asks instead).
 */

const L = '[\\p{L}\\d]';

/** Whole-word regex that also treats ä/ö/ü/ß as letters (JS `\b` is ASCII-only). */
function w(alternatives: string, flags = ''): RegExp {
  return new RegExp(`(?<!${L})(?:${alternatives})(?!${L})`, `u${flags}`);
}

const WEEKDAYS: [string[], number][] = [
  [['monday', 'montag', 'mon', 'mo'], 0],
  [['tuesday', 'dienstag', 'tues', 'tue', 'di'], 1],
  [['wednesday', 'mittwoch', 'wed', 'mi'], 2],
  [['thursday', 'donnerstag', 'thurs', 'thur', 'thu', 'do'], 3],
  [['friday', 'freitag', 'fri', 'fr'], 4],
  [['saturday', 'samstag', 'sonnabend', 'sat', 'sa'], 5],
  [['sunday', 'sonntag', 'sun', 'so'], 6],
];

/** Abbreviations that clash with ordinary words ("do", "so", "sat"); only accepted in ranges like "Do–So". */
const AMBIGUOUS = new Set(['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so', 'sun', 'sat', 'mon', 'wed']);

interface DayMention {
  index: number;
  date: ISODate;
}

function nextWeekday(today: ISODate, wd: number): ISODate {
  return addDays(today, (wd - weekdayOf(today) + 7) % 7);
}

const RELATIVE: [RegExp, number][] = [
  [w('day after tomorrow|übermorgen|uebermorgen', 'g'), 2],
  [w('tomorrow|tmrw', 'g'), 1],
  // "morgen" = tomorrow, but "am Morgen" / "jeden Morgen" = in the morning.
  [new RegExp(`(?<!(?:am|jeden|den|guten) )(?<!${L})morgen(?!${L})`, 'gu'), 1],
  [w('today|tonight|heute', 'g'), 0],
];

function findDays(text: string, today: ISODate, allowAbbrev: boolean): DayMention[] {
  const out: DayMention[] = [];
  const taken: [number, number][] = [];
  for (const [re, n] of RELATIVE) {
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (taken.some(([a, b]) => start < b && end > a)) continue;
      taken.push([start, end]);
      out.push({ index: start, date: addDays(today, n) });
    }
  }
  for (const [words, wd] of WEEKDAYS) {
    const allowed = allowAbbrev ? words : words.filter((x) => !AMBIGUOUS.has(x));
    for (const m of text.matchAll(w(allowed.join('|'), 'g'))) {
      out.push({ index: m.index ?? 0, date: nextWeekday(today, wd) });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

function findMinutes(text: string): number | undefined {
  const m = text.match(/(?<!\d)(\d{1,3})\s*-?\s*(?:minutes|minuten|minute|mins|min|m)(?!\p{L})/u);
  if (m) return Number(m[1]);
  const h = text.match(/(?<!\d)(\d(?:[.,]\d)?)\s*(?:hours|hour|hrs|hr|h|stunden|stunde|std)(?!\p{L})/u);
  if (h) return Math.round(Number((h[1] ?? '0').replace(',', '.')) * 60);
  if (w('half an hour|halbe stunde|halben stunde').test(text)) return 30;
  if (w('an hour|one hour|eine stunde|einer stunde').test(text)) return 60;
  return undefined;
}

const RANGE = new RegExp(`(\\p{L}+)\\s*(?:-|–|—|(?<!${L})(?:to|until|till|through|thru|bis)(?!${L}))\\s*(\\p{L}+)`, 'gu');

const AWAY = w(
  'away|travel|travelling|traveling|trip|business trip|holiday|holidays|vacation|out of town|weg|unterwegs|verreist|reise|dienstreise|urlaub|nicht da',
);
const MOVE = w('move|shift|swap|switch|reschedule|push|verschieb\\p{L}*|verleg\\p{L}*|tausch\\p{L}*');
const MOVE_TARGET = w('to|on|auf|zu|zum|nach|am');
const EASIER = w('easier|lighter|easy|tired|knackered|exhausted|leichter|einfacher|lockerer|locker|müde|muede|kaputt');
const SHORT = w('only|just|have|got|can|nur|habe|hab|kann|short on time|wenig zeit|knapp');

const SESSION_WORDS: [RegExp, RegExp][] = [
  [w('long run|langen lauf|lange lauf|langer lauf|long ride|lange ausfahrt|langen ausfahrt'), /long|lang/i],
  [w('interval|intervals|intervall\\p{L}*|speed work|speedwork|track'), /interval/i],
  [w('tempo\\p{L}*|threshold|schwelle'), /tempo|threshold|race.?pace/i],
];

export function parseChangeRequestFromText(raw: string, today: ISODate, plan?: Plan | null): PlanChangeRequest | null {
  const text = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const isMove = MOVE.test(text) && MOVE_TARGET.test(text);

  if (AWAY.test(text) && !isMove) {
    for (const r of text.matchAll(RANGE)) {
      const a = findDays(r[1] ?? '', today, true)[0];
      const b = findDays(r[2] ?? '', today, true)[0];
      if (a && b) {
        const end = b.date < a.date ? addDays(b.date, 7) : b.date;
        return { kind: 'away', dates: dateRange(a.date, end) };
      }
    }
    const days = findDays(text, today, false);
    if (days.length === 0) return null;
    return { kind: 'away', dates: [...new Set(days.map((d) => d.date))].sort() };
  }

  if (isMove) {
    const days = findDays(text, today, false);
    const target = days[days.length - 1];
    if (!target) return null;
    const first = days[0];
    if (days.length >= 2 && first && first.date !== target.date) {
      return { kind: 'move', dates: [first.date], moveTo: target.date };
    }
    // One day named: the source must be a named session found in the plan (grounded in data, not invented).
    const named = plan ? findNamedSession(text, plan, today) : undefined;
    if (!named) return null;
    return { kind: 'move', dates: [named.date], moveTo: target.date, sessionId: named.id };
  }

  const day = findDays(text, today, false)[0];
  const minutes = findMinutes(text);
  if (minutes != null && SHORT.test(text)) {
    if (!day || !(minutes > 0)) return null;
    return { kind: 'short_on_time', dates: [day.date], minutesAvailable: minutes };
  }
  if (EASIER.test(text)) {
    if (!day) return null;
    return { kind: 'easier', dates: [day.date] };
  }
  return null;
}

function findNamedSession(text: string, plan: Plan, today: ISODate): PlannedSession | undefined {
  for (const [said, titleRe] of SESSION_WORDS) {
    if (!said.test(text)) continue;
    return plan.sessions
      .filter((s) => s.date >= today && s.status !== 'skipped' && s.status !== 'done' && titleRe.test(s.title))
      .sort((a, b) => a.date.localeCompare(b.date))[0];
  }
  return undefined;
}
