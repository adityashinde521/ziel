import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Body, Button, Caption, Card, Chip, H1, H2, Screen } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore } from '@/data/profileStore';
import { addDays, isISODate, previewChange, weekDays, type AdjustPreview } from '@/domain/adjust';
import type { ChangeKind, PlanChangeRequest } from '@/domain/types';
import { ChangeRowView, Stepper } from '@/features/life_happened/components';
import {
  changeRows,
  dayLabel,
  goalLine,
  KIND_LABEL,
  keptLines,
  nothingLine,
  ruleCheckLine,
  todayISO,
} from '@/features/life_happened/describe';
import { applyTraced, tracePreview, undoTraced } from '@/features/life_happened/trace';
import { color } from '@/theme/tokens';

const KINDS: ChangeKind[] = ['away', 'short_on_time', 'move', 'easier'];

/** Skill 2 "Life happened": pick what is in the way → preview before/after → Apply → Undo. */
export default function ChangeScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const today = todayISO();
  const date = isISODate(params.date) ? params.date : today;
  const state = useStore(planStore);
  const plan = state.current;

  const [kind, setKind] = useState<ChangeKind | null>(null);
  const [awayDays, setAwayDays] = useState(1);
  const [minutes, setMinutes] = useState(30);
  const [moveTo, setMoveTo] = useState(addDays(date, 1));
  const [applied, setApplied] = useState<{ kind: ChangeKind; summary: string } | null>(null);

  const request = useMemo<PlanChangeRequest | null>(() => {
    if (!kind) return null;
    switch (kind) {
      case 'away':
        return { kind, dates: Array.from({ length: awayDays }, (_, i) => addDays(date, i)) };
      case 'short_on_time':
        return { kind, dates: [date], minutesAvailable: minutes };
      case 'move':
        return { kind, dates: [date], moveTo };
      case 'easier':
        return { kind, dates: [date] };
    }
  }, [kind, awayDays, minutes, moveTo, date]);

  const preview = useMemo<AdjustPreview | null>(
    () => (plan && request && !applied ? previewChange(plan, request, today) : null),
    [plan, request, today, applied],
  );

  useEffect(() => {
    if (preview) void tracePreview(preview);
  }, [preview]);

  if (!plan) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Change' }} />
        <H1>No plan yet</H1>
        <Body muted>Once you have a plan, you can change a day here: away, short on time, move it, or something easier.</Body>
        <Button label="Back" kind="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </Screen>
    );
  }

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const onApply = async () => {
    if (!preview) return;
    const next = await applyTraced(planStore.get(), preview);
    if (next === planStore.get()) return;
    planStore.set(next);
    setApplied({ kind: preview.request.kind, summary: goalLine(preview) });
  };

  const onUndo = async () => {
    if (!applied) return;
    planStore.set(await undoTraced(planStore.get(), applied.kind));
    setApplied(null);
  };

  if (applied) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Change' }} />
        <H1>Plan updated</H1>
        <Card>
          <Body>{KIND_LABEL[applied.kind]} applied. You can see it in Plan → Week.</Body>
          <Body muted>{applied.summary}</Body>
        </Card>
        <Button label="Undo" kind="secondary" onPress={onUndo} />
        <Button label="Done" onPress={close} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Change' }} />
      <Caption>{dayLabel(date)}</Caption>
      <H1>What’s in the way?</H1>
      <Body muted>Pick one. The coach keeps the part of the plan that matters.</Body>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {KINDS.map((k) => (
          <Chip key={k} label={KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(kind === k ? null : k)} />
        ))}
      </View>

      {kind === 'away' && (
        <Stepper label={`Away from ${dayLabel(date)}`} value={awayDays} unit={awayDays === 1 ? 'day' : 'days'} min={1} max={21} step={1} onChange={setAwayDays} />
      )}
      {kind === 'short_on_time' && (
        <Stepper label="Time I have" value={minutes} unit="min" min={10} max={120} step={5} onChange={setMinutes} />
      )}
      {kind === 'move' && (
        <View style={{ gap: 8 }}>
          <Body muted>Move to</Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {weekDays(date)
              .filter((d) => d !== date)
              .map((d) => (
                <Chip key={d} label={dayLabel(d)} selected={moveTo === d} onPress={() => setMoveTo(d)} />
              ))}
          </View>
        </View>
      )}

      <Body muted>Something hurts? That goes through the check-in (Today → Sore), not a plan change.</Body>

      {preview && <PreviewSheet preview={preview} sessions={plan.sessions} onApply={onApply} onCancel={() => setKind(null)} />}
      {!kind && <Button label="Cancel" kind="secondary" onPress={close} />}
    </Screen>
  );
}

function PreviewSheet({
  preview,
  sessions,
  onApply,
  onCancel,
}: {
  preview: AdjustPreview;
  sessions: Parameters<typeof keptLines>[1];
  onApply: () => void;
  onCancel: () => void;
}) {
  if (!preview.changed) {
    return (
      <Card>
        <Body>{nothingLine(preview)}</Body>
        <Button label="Cancel" kind="secondary" onPress={onCancel} />
      </Card>
    );
  }
  const kept = keptLines(preview, sessions);
  const moveNote =
    preview.request.kind === 'move' && preview.proposedMoveTo && preview.proposedMoveTo !== preview.request.moveTo
      ? `${preview.request.moveTo ? dayLabel(preview.request.moveTo) : 'That day'} breaks a plan rule, so the nearest day that works is ${dayLabel(preview.proposedMoveTo)}.`
      : null;
  return (
    <Card>
      <H2>Before → after</H2>
      {moveNote && <Body muted>{moveNote}</Body>}
      {changeRows(preview).map((r) => (
        <ChangeRowView key={r.id} row={r} />
      ))}
      <Caption>What is kept</Caption>
      <Body>{kept.length ? kept.join('\n') : 'No key session this week is kept as planned.'}</Body>
      <Caption>Rule check</Caption>
      <Body muted>{ruleCheckLine(preview)}</Body>
      <Body>{goalLine(preview)}</Body>
      <View style={{ gap: 8, marginTop: 8 }}>
        <Button label="Apply" onPress={onApply} disabled={preview.violations.length > 0} />
        <Button label="Cancel" kind="secondary" onPress={onCancel} />
      </View>
      {preview.violations.length > 0 && <Body muted>Apply is off because the rule check found a problem.</Body>}
      <View style={{ height: 1, backgroundColor: color.hairline }} />
      <Caption>Undo is available after you apply</Caption>
    </Card>
  );
}
