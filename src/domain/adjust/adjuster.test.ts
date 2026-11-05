import type { ChangeKind, Plan, PlanChangeRequest } from '../types';
import { applyChange, previewChange, undoChange, type AdjustPreview, type PlanState } from './adjuster';
import { addDays, dateRange, mondayOf, weekDays } from './dates';
import { END, makePlan, RACE, START, W14, W15, W16 } from './fixture';
import { checkPlan, isHard, weekLoad } from './rules';

const TODAY = START;

function applied(plan: Plan, preview: AdjustPreview): Plan {
  return applyChange({ current: plan, previous: null }, preview).current!;
}
function byId(plan: Plan, id: string) {
  return plan.sessions.find((s) => s.id === id)!;
}

describe('fixture', () => {
  it('starts with zero rule violations', () => {
    const plan = makePlan();
    expect(checkPlan(plan, plan)).toEqual([]);
  });
});

describe('previewChange: away', () => {
  it('moves the Sunday long run to Saturday when only Sunday is away', () => {
    const p = previewChange(makePlan(), { kind: 'away', dates: ['2026-11-15'] }, TODAY);
    const after = p.after.find((s) => s.id === 'w14-sun')!;
    expect(after.date).toBe('2026-11-14');
    expect(after.status).toBe('adapted');
    expect(p.droppedSessionIds).toEqual([]);
    expect(p.goalUnaffected).toBe(true);
    expect(p.violations).toEqual([]);
  });

  it('away Thu–Sun: easy Friday dropped, long run moves within the week, intervals untouched', () => {
    const p = previewChange(makePlan(), { kind: 'away', dates: dateRange('2026-11-12', '2026-11-15') }, TODAY);
    const plan = applied(makePlan(), p);
    expect(byId(plan, 'w14-fri').status).toBe('skipped');
    expect(mondayOf(byId(plan, 'w14-sun').date)).toBe(W14);
    expect(byId(plan, 'w14-sun').status).toBe('adapted');
    expect(byId(plan, 'w14-wed')).toEqual(byId(makePlan(), 'w14-wed'));
    expect(p.keptKeySessionIds).toEqual(expect.arrayContaining(['w14-wed', 'w14-sun']));
    expect(p.weekLoadRatio).toBeGreaterThanOrEqual(0.6);
    expect(p.goalUnaffected).toBe(true);
    expect(p.violations).toEqual([]);
  });

  it('never moves a hard session next to another hard one (ENDUR-0023)', () => {
    const p = previewChange(makePlan(), { kind: 'away', dates: ['2026-11-11'] }, TODAY);
    const plan = applied(makePlan(), p);
    const moved = byId(plan, 'w14-wed');
    expect(moved.date).not.toBe('2026-11-11');
    expect(checkPlan(plan, makePlan())).toEqual([]);
  });

  it('drops a key session (goal affected) when no valid day is left in the week', () => {
    const p = previewChange(makePlan(), { kind: 'away', dates: dateRange(W14, '2026-11-15').filter((d) => d !== '2026-11-11') }, TODAY);
    expect(p.droppedSessionIds).toContain('w14-sun');
    expect(p.goalUnaffected).toBe(false);
    expect(p.notes.some((n) => n.code === 'key_no_slot')).toBe(true);
  });

  it('keeps the race when the away days include race day', () => {
    const p = previewChange(makePlan(), { kind: 'away', dates: ['2026-11-28', RACE] }, TODAY);
    const plan = applied(makePlan(), p);
    expect(byId(plan, 'w16-sun')).toEqual(byId(makePlan(), 'w16-sun'));
    expect(p.notes.some((n) => n.code === 'race_kept')).toBe(true);
  });

  it('back after 7 days away: next 7 days × 0.9', () => {
    const p = previewChange(makePlan(), { kind: 'away', dates: dateRange(W15, '2026-11-22') }, TODAY);
    const plan = applied(makePlan(), p);
    expect(byId(plan, 'w16-mon').minutes).toBe(25); // 30 × 0.9 = 27 → 25 (5-min steps)
    expect(byId(plan, 'w16-tue').minutes).toBe(35); // 40 × 0.9 = 36 → 35
    expect(byId(plan, 'w16-tue').intensity).toBe('hard');
    expect(p.violations).toEqual([]);
  });

  it('back after 14 days away: × 0.75 and no hard session for 3 days', () => {
    const p = previewChange(makePlan(), { kind: 'away', dates: dateRange(W14, '2026-11-22') }, TODAY);
    const plan = applied(makePlan(), p);
    expect(byId(plan, 'w16-tue').intensity).toBe('easy');
    expect(byId(plan, 'w16-tue').minutes).toBe(30);
    expect(byId(plan, 'w16-sun')).toEqual(byId(makePlan(), 'w16-sun'));
    expect(p.goalUnaffected).toBe(false);
  });

  it('never changes a session in the past', () => {
    const p = previewChange(makePlan(), { kind: 'away', dates: ['2026-11-09'] }, '2026-11-10');
    expect(p.changed).toBe(false);
    expect(p.notes.some((n) => n.code === 'past_day')).toBe(true);
  });
});

describe('previewChange: short on time', () => {
  it('caps minutes, keeps the key intent at reduced volume and labels it', () => {
    const p = previewChange(makePlan(), { kind: 'short_on_time', dates: ['2026-11-15'], minutesAvailable: 60 }, TODAY);
    const lr = p.after.find((s) => s.id === 'w14-sun')!;
    expect(lr.minutes).toBe(60);
    expect(lr.intensity).toBe('easy');
    expect(lr.title).toMatch(/shortened/);
    expect(lr.distanceKm).toBeCloseTo(10.4, 1);
    expect(p.shortenedKeySessionIds).toEqual(['w14-sun']);
    expect(p.keptKeySessionIds).toContain('w14-sun');
  });

  it('changes nothing when the session already fits', () => {
    const p = previewChange(makePlan(), { kind: 'short_on_time', dates: ['2026-11-09'], minutesAvailable: 60 }, TODAY);
    expect(p.changed).toBe(false);
  });

  it('needs minutes (no invented default)', () => {
    const p = previewChange(makePlan(), { kind: 'short_on_time', dates: ['2026-11-15'] }, TODAY);
    expect(p.changed).toBe(false);
    expect(p.notes[0]?.code).toBe('missing_minutes');
  });

  it('never shortens the race', () => {
    const p = previewChange(makePlan(), { kind: 'short_on_time', dates: [RACE], minutesAvailable: 30 }, TODAY);
    expect(p.changed).toBe(false);
  });
});

describe('previewChange: move', () => {
  it('moves to the requested day when valid', () => {
    const p = previewChange(makePlan(), { kind: 'move', dates: ['2026-11-11'], moveTo: '2026-11-12' }, TODAY);
    expect(p.proposedMoveTo).toBe('2026-11-12');
    expect(p.after.find((s) => s.id === 'w14-wed')!.date).toBe('2026-11-12');
    expect(p.violations).toEqual([]);
  });

  it('proposes the nearest valid day when the requested one breaks spacing', () => {
    // Saturday is the day before the Sunday long run (> 90 min = hard).
    const p = previewChange(makePlan(), { kind: 'move', dates: ['2026-11-11'], moveTo: '2026-11-14' }, TODAY);
    expect(p.proposedMoveTo).toBe('2026-11-13');
    expect(p.notes.some((n) => n.code === 'moved_to_nearest_valid')).toBe(true);
    // The easy Friday run swaps to Wednesday; nothing is lost.
    expect(p.after.find((s) => s.id === 'w14-fri')!.date).toBe('2026-11-11');
    expect(p.droppedSessionIds).toEqual([]);
    expect(p.violations).toEqual([]);
  });

  it('moves the long run by session id', () => {
    const p = previewChange(makePlan(), { kind: 'move', dates: ['2026-11-15'], moveTo: '2026-11-14', sessionId: 'w14-sun' }, TODAY);
    expect(p.proposedMoveTo).toBe('2026-11-14');
  });

  it('never moves the race', () => {
    const p = previewChange(makePlan(), { kind: 'move', dates: [RACE], moveTo: '2026-11-28' }, TODAY);
    expect(p.changed).toBe(false);
    expect(p.notes[0]?.code).toBe('race_kept');
  });

  it('never moves a hard session into the last 4 days before the race (ENDUR-0010)', () => {
    const p = previewChange(makePlan(), { kind: 'move', dates: ['2026-11-24'], moveTo: '2026-11-26' }, TODAY);
    expect(p.changed).toBe(false);
    expect(p.notes[0]?.code).toBe('no_valid_day');
  });
});

describe('previewChange: easier', () => {
  it('turns intervals into a shorter easy run; goal no longer unaffected', () => {
    const p = previewChange(makePlan(), { kind: 'easier', dates: ['2026-11-11'] }, TODAY);
    const s = p.after[0]!;
    expect(s.intensity).toBe('easy');
    expect(s.minutes).toBe(45);
    expect(s.status).toBe('adapted');
    expect(p.goalUnaffected).toBe(false);
    expect(p.violations).toEqual([]);
  });

  it('a long run made easier stays under the hard-duration line', () => {
    const p = previewChange(makePlan(), { kind: 'easier', dates: ['2026-11-15'] }, TODAY);
    expect(isHard(p.after[0]!)).toBe(false);
  });
});

describe('applyChange / undoChange', () => {
  it('apply bumps version and keeps the previous plan; undo restores it exactly', () => {
    const original = makePlan();
    const state: PlanState = { current: original, previous: null };
    const p = previewChange(original, { kind: 'away', dates: ['2026-11-15'] }, TODAY);
    const next = applyChange(state, p);
    expect(next.current!.version).toBe(original.version + 1);
    expect(next.previous).toBe(original);
    const back = undoChange(next);
    expect(back.current).toBe(original);
    expect(back.current).toEqual(makePlan());
    expect(back.previous).toBeNull();
  });

  it('ignores a stale preview', () => {
    const original = makePlan();
    const p = previewChange(original, { kind: 'away', dates: ['2026-11-15'] }, TODAY);
    const once = applyChange({ current: original, previous: null }, p);
    expect(applyChange(once, p)).toBe(once);
  });

  it('undo without a previous plan is a no-op', () => {
    const s: PlanState = { current: makePlan(), previous: null };
    expect(undoChange(s)).toBe(s);
  });
});

/* ───────── Metamorphic tests ───────── */

const DAYS = dateRange(START, END);
const KINDS: ChangeKind[] = ['away', 'short_on_time', 'move', 'easier'];

function requestsFor(day: string): PlanChangeRequest[] {
  return [
    { kind: 'away', dates: [day] },
    { kind: 'away', dates: dateRange(day, addDays(day, 3)) },
    { kind: 'away', dates: dateRange(day, addDays(day, 7)) },
    { kind: 'short_on_time', dates: [day], minutesAvailable: 30 },
    { kind: 'short_on_time', dates: [day], minutesAvailable: 5 },
    { kind: 'easier', dates: [day] },
    ...weekDays(day).map((to): PlanChangeRequest => ({ kind: 'move', dates: [day], moveTo: to })),
    { kind: 'move', dates: [day], moveTo: addDays(day, 7) },
  ];
}

describe('metamorphic', () => {
  it('sweep: every day × every change kind × today variants → 0 new violations', () => {
    let checked = 0;
    const seen = new Set<ChangeKind>();
    for (const today of [START, '2026-11-12', W15, W16]) {
      for (const day of DAYS) {
        for (const req of requestsFor(day)) {
          const p = previewChange(makePlan(), req, today);
          expect({ req, today, violations: p.violations }).toEqual({ req, today, violations: [] });
          seen.add(req.kind);
          checked++;
        }
      }
    }
    expect([...seen].sort()).toEqual([...KINDS].sort());
    expect(checked).toBeGreaterThan(1000);
  });

  it('the race date and race session are identical before/after for every request', () => {
    for (const day of DAYS) {
      for (const req of requestsFor(day)) {
        const plan = applied(makePlan(), previewChange(makePlan(), req, TODAY));
        expect(plan.raceDate).toBe(RACE);
        expect(byId(plan, 'w16-sun')).toEqual(byId(makePlan(), 'w16-sun'));
      }
    }
  });

  it('adding an away day never increases any week load', () => {
    for (const day of DAYS) {
      const one = applied(makePlan(), previewChange(makePlan(), { kind: 'away', dates: [day] }, TODAY));
      const two = applied(makePlan(), previewChange(makePlan(), { kind: 'away', dates: [day, addDays(day, 1)] }, TODAY));
      for (const w of [W14, W15, W16]) {
        expect(weekLoad(two.sessions, w)).toBeLessThanOrEqual(weekLoad(one.sessions, w));
        expect(weekLoad(one.sessions, w)).toBeLessThanOrEqual(weekLoad(makePlan().sessions, w));
      }
    }
  });

  it('a key long run survives a single away day that hits it by moving within the week', () => {
    for (const id of ['w14-sun', 'w15-sun']) {
      const orig = byId(makePlan(), id);
      const p = previewChange(makePlan(), { kind: 'away', dates: [orig.date] }, TODAY);
      const moved = byId(applied(makePlan(), p), id);
      expect(moved.status).toBe('adapted');
      expect(moved.date).not.toBe(orig.date);
      expect(mondayOf(moved.date)).toBe(mondayOf(orig.date));
      expect(moved.minutes).toBe(orig.minutes);
      expect(p.keptKeySessionIds).toContain(id);
    }
  });

  it('short on time and easier never make any session longer or harder', () => {
    const rank = { rest: 0, easy: 1, moderate: 2, hard: 3, race: 4 } as const;
    for (const day of DAYS) {
      for (const req of requestsFor(day).filter((r) => r.kind === 'short_on_time' || r.kind === 'easier')) {
        const p = previewChange(makePlan(), req, TODAY);
        p.after.forEach((a, i) => {
          const b = p.before[i]!;
          expect(a.minutes).toBeLessThanOrEqual(b.minutes);
          expect(rank[a.intensity]).toBeLessThanOrEqual(rank[b.intensity]);
        });
      }
    }
  });

  it('undo after any apply restores the exact previous plan', () => {
    for (const day of DAYS) {
      for (const req of requestsFor(day)) {
        const original = makePlan();
        const next = applyChange({ current: original, previous: null }, previewChange(original, req, TODAY));
        if (next.current === original) continue; // nothing changed, nothing to undo
        expect(undoChange(next).current).toEqual(makePlan());
      }
    }
  });

  it('moves keep total week minutes (nothing is lost on a move)', () => {
    for (const day of DAYS) {
      for (const to of weekDays(day)) {
        const plan = applied(makePlan(), previewChange(makePlan(), { kind: 'move', dates: [day], moveTo: to }, TODAY));
        for (const w of [W14, W15, W16]) expect(weekLoad(plan.sessions, w)).toBe(weekLoad(makePlan().sessions, w));
      }
    }
  });
});
