import type { AdjustPreview } from '@/domain/adjust';
import { weekdayOf } from '@/domain/adjust';
import type { ChangeKind, ISODate, PlannedSession } from '@/domain/types';

/**
 * Turns an adjuster preview into words for the sheet. Every number shown here comes from the preview
 * (code), never from a model. English only for the demo; German copy is a listed gap.
 */

const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const KIND_LABEL: Record<ChangeKind, string> = {
  away: 'Away',
  short_on_time: 'Short on time',
  move: 'Move',
  easier: 'Something easier',
};

export function dayLabel(d: ISODate): string {
  const [, m, day] = d.split('-').map(Number);
  return `${DAY_SHORT[weekdayOf(d)]} ${day} ${MONTH[(m ?? 1) - 1]}`;
}

export function todayISO(now = new Date()): ISODate {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function sessionLine(s: PlannedSession): string {
  const km = s.distanceKm != null ? ` · ${s.distanceKm} km` : '';
  return `${s.title} · ${s.minutes} min${km}`;
}

export interface ChangeRow {
  id: string;
  /** Day shown on the left (the original day). */
  day: string;
  before: string;
  after: string;
  tag: 'moved' | 'dropped' | 'shortened' | 'easier' | 'adapted';
  key: boolean;
}

export function changeRows(p: AdjustPreview): ChangeRow[] {
  return p.before.map((b, i) => {
    const a = p.after[i] ?? b;
    let tag: ChangeRow['tag'] = 'adapted';
    let after = sessionLine(a);
    if (a.status === 'skipped') {
      tag = 'dropped';
      after = 'Dropped · not caught up';
    } else if (a.date !== b.date) {
      tag = 'moved';
      after = `${dayLabel(a.date)} · ${sessionLine(a)}`;
    } else if (a.intensity !== b.intensity) {
      tag = 'easier';
    } else if (a.minutes < b.minutes) {
      tag = 'shortened';
    }
    return { id: b.id, day: dayLabel(b.date), before: sessionLine(b), after, tag, key: b.key };
  });
}

/** "What is kept": key sessions that keep their intent (shortened ones say so). */
export function keptLines(p: AdjustPreview, sessions: readonly PlannedSession[]): string[] {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const afterById = new Map(p.after.map((s) => [s.id, s]));
  return p.keptKeySessionIds.map((id) => {
    const s = afterById.get(id) ?? byId.get(id);
    if (!s) return id;
    const short = p.shortenedKeySessionIds.includes(id) ? ` (kept at ${s.minutes} min)` : '';
    const title = s.title.replace(/ · shortened$/, '');
    return `${title}, ${dayLabel(s.date)}${short}`;
  });
}

export function ruleCheckLine(p: AdjustPreview): string {
  if (p.violations.length === 0) {
    return 'Checked against your plan rules: hard days stay apart, the race stays put, the taper is never harder, no week grows by more than 10%.';
  }
  return `Rule check found ${p.violations.length} problem${p.violations.length === 1 ? '' : 's'}: ${p.violations
    .map((v) => `${v.message} (${v.ruleId})`)
    .join(' ')}`;
}

export function goalLine(p: AdjustPreview): string {
  const pct = Math.round(p.weekLoadRatio * 100);
  if (p.goalUnaffected) return `Goal unaffected: every key session is kept and the week keeps ${pct}% of its load.`;
  if (pct < 60) return `This one costs some fitness: the week keeps ${pct}% of its load (under 60%). One week like this is fine.`;
  return `This one costs a little: not every key session keeps its purpose. The week keeps ${pct}% of its load.`;
}

/** Why nothing changed, in words. */
export function nothingLine(p: AdjustPreview): string {
  const code = p.notes[0]?.code;
  switch (code) {
    case 'race_kept':
      return 'Race day never moves. Nothing to change.';
    case 'past_day':
      return 'That day is already behind you.';
    case 'no_valid_day':
      return 'No day this week keeps the rules (hard days apart, nothing hard in the last 4 days before the race). Nothing changed.';
    case 'missing_minutes':
      return 'Pick how many minutes you have.';
    case 'missing_target':
      return 'Pick a day to move it to.';
    default:
      return p.request.kind === 'short_on_time'
        ? 'The session already fits in that time.'
        : 'No session on that day to change.';
  }
}
