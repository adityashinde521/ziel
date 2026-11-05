import { previewChange } from '@/domain/adjust';
import { makePlan } from '@/domain/adjust/fixture';
import { ATTRIBUTE_ALLOWLIST } from '@/telemetry/allowlist';
import { recentSpans } from '@/telemetry/span';

import { changeRows, dayLabel, goalLine, keptLines, nothingLine, ruleCheckLine, todayISO } from './describe';
import { applyTraced, tracePreview, undoTraced } from './trace';

const TODAY = '2026-11-09';

describe('describe', () => {
  it('labels days', () => {
    expect(dayLabel('2026-11-15')).toBe('Sun 15 Nov');
    expect(todayISO(new Date(2026, 10, 7, 23, 30))).toBe('2026-11-07');
  });

  it('away Thu–Sun reads as before → after rows, kept list, rule line, goal line', () => {
    const plan = makePlan();
    const p = previewChange(plan, { kind: 'away', dates: ['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15'] }, TODAY);
    const rows = changeRows(p);
    expect(rows.find((r) => r.id === 'w14-fri')?.tag).toBe('dropped');
    expect(rows.find((r) => r.id === 'w14-sun')?.tag).toBe('moved');
    expect(keptLines(p, plan.sessions).join(' ')).toMatch(/Long run/);
    expect(ruleCheckLine(p)).toMatch(/^Checked against your plan rules/);
    expect(goalLine(p)).toMatch(/^Goal unaffected/);
  });

  it('shortened key session says it is kept at the new minutes', () => {
    const plan = makePlan();
    const p = previewChange(plan, { kind: 'short_on_time', dates: ['2026-11-15'], minutesAvailable: 60 }, TODAY);
    expect(changeRows(p)[0]?.tag).toBe('shortened');
    expect(keptLines(p, plan.sessions)).toContain('Long run, Sun 15 Nov (kept at 60 min)');
  });

  it('explains when nothing changes', () => {
    const p = previewChange(makePlan(), { kind: 'move', dates: ['2026-11-29'], moveTo: '2026-11-28' }, TODAY);
    expect(nothingLine(p)).toMatch(/Race day never moves/);
  });
});

describe('trace', () => {
  it('emits preview / apply / undo spans with allowlisted keys only', async () => {
    const plan = makePlan();
    const p = previewChange(plan, { kind: 'away', dates: ['2026-11-15'] }, TODAY);
    await tracePreview(p);
    const applied = await applyTraced({ current: plan, previous: null }, p);
    expect(applied.current?.version).toBe(plan.version + 1);
    const undone = await undoTraced(applied, 'away');
    expect(undone.current).toBe(plan);

    const spans = recentSpans().filter((s) => s.name.startsWith('skill.life_happened.'));
    expect(spans.map((s) => s.name)).toEqual([
      'skill.life_happened.preview',
      'skill.life_happened.apply',
      'skill.life_happened.apply',
    ]);
    expect(spans[0]?.attributes).toMatchObject({ 'change.kind': 'away', 'change.violation_count': 0, 'change.goal_unaffected': true });
    expect(spans[1]?.attributes).toMatchObject({ 'change.applied': true, 'change.undone': false });
    expect(spans[2]?.attributes).toMatchObject({ 'change.applied': false, 'change.undone': true });
    for (const s of spans) for (const k of Object.keys(s.attributes)) expect(ATTRIBUTE_ALLOWLIST.has(k)).toBe(true);
  });
});
