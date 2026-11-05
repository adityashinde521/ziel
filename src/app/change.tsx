import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Body, Button, Card, Chip, ChipRow, Eyebrow, Footnote, H1, Headline, IconTile, Screen } from '@/components/ui';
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
import { color, radius, space, type } from '@/theme/tokens';

const KINDS: ChangeKind[] = ['away', 'short_on_time', 'move', 'easier'];
/** Chip copy and glyph per kind (artboard ChangePreview). */
const KIND_CHIP: Record<ChangeKind, { label: string; icon: IconName }> = {
  away: { label: 'I’m away', icon: 'airplane' },
  short_on_time: { label: 'Short on time', icon: 'time' },
  move: { label: 'Move it', icon: 'swap' },
  easier: { label: 'Something easier', icon: 'leaf' },
};

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Skill 2 "Life happened": pick what is in the way → preview before/after → Apply → Undo. */
export default function ChangeScreen() {
  // Optional pre-fill from a coach chat change card: kind, days away, minutes, move target.
  const params = useLocalSearchParams<{ date?: string; kind?: string; days?: string; minutes?: string; moveTo?: string }>();
  const today = todayISO();
  const date = isISODate(params.date) ? params.date : today;
  const state = useStore(planStore);
  const plan = state.current;

  const initialKind = (['away', 'short_on_time', 'move', 'easier'] as const).find((k) => k === params.kind) ?? null;
  const [kind, setKind] = useState<ChangeKind | null>(initialKind);
  const [awayDays, setAwayDays] = useState(() => Math.min(14, Math.max(1, Number(params.days) || 1)));
  const [minutes, setMinutes] = useState(() => Math.min(180, Math.max(10, Number(params.minutes) || 30)));
  const [moveTo, setMoveTo] = useState(isISODate(params.moveTo) ? params.moveTo : addDays(date, 1));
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

  const title = date === today ? 'Change today' : `Change ${dayLabel(date)}`;

  if (!plan) {
    return (
      <Screen tabBar={false}>
        <Stack.Screen options={{ headerShown: false }} />
        <TopBar title="Change" />
        <View style={styles.text}>
          <H1>No plan yet</H1>
          <Body muted>Once you have a plan, you can change a day here: away, short on time, move it, or something easier.</Body>
        </View>
        <Button label="Back" kind="secondary" onPress={close} />
      </Screen>
    );
  }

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
      <Screen tabBar={false}>
        <Stack.Screen options={{ headerShown: false }} />
        <TopBar title={title} />
        <Card>
          <View style={styles.inline}>
            <IconTile name="checkCircle" tint={color.accent} bg={color.accentTint} />
            <Headline style={{ flex: 1 }}>Plan updated</Headline>
          </View>
          <Body>{KIND_LABEL[applied.kind]} applied. You can see it in Plan → Week.</Body>
          <Body muted>{applied.summary}</Body>
          <Button label="Undo" kind="secondary" icon="undo" onPress={onUndo} />
        </Card>
        <Button label="Done" onPress={close} />
      </Screen>
    );
  }

  return (
    <Screen tabBar={false}>
      <Stack.Screen options={{ headerShown: false }} />
      <TopBar title={title} />
      <View style={styles.text}>
        <Eyebrow>{dayLabel(date)}</Eyebrow>
        <H1>What’s in the way?</H1>
        <Body muted>Pick one. The coach keeps the part of the session that matters.</Body>
      </View>

      <ChipRow>
        {KINDS.map((k) => (
          <Chip key={k} label={KIND_CHIP[k].label} icon={KIND_CHIP[k].icon} selected={kind === k} onPress={() => setKind(kind === k ? null : k)} />
        ))}
      </ChipRow>

      {kind === 'away' && (
        <Card>
          <Stepper label={`Away from ${dayLabel(date)}`} value={awayDays} unit={awayDays === 1 ? 'day' : 'days'} min={1} max={21} step={1} onChange={setAwayDays} />
        </Card>
      )}
      {kind === 'short_on_time' && (
        <Card>
          <Stepper label="Time I have" value={minutes} unit="min" min={10} max={120} step={5} onChange={setMinutes} />
        </Card>
      )}
      {kind === 'move' && (
        <Card>
          <Eyebrow>Move to</Eyebrow>
          <ChipRow>
            {weekDays(date)
              .filter((d) => d !== date)
              .map((d) => (
                <Chip key={d} label={dayLabel(d)} selected={moveTo === d} onPress={() => setMoveTo(d)} />
              ))}
          </ChipRow>
        </Card>
      )}

      <Footnote style={styles.note}>Something hurts? That goes through the check-in (Today → Sore), not a plan change.</Footnote>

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
        <View style={styles.inline}>
          <Icon name="info" size={18} tint={color.secondary} />
          <Body style={{ flex: 1 }}>{nothingLine(preview)}</Body>
        </View>
        <Button label="Cancel" kind="secondary" onPress={onCancel} />
      </Card>
    );
  }
  const kept = keptLines(preview, sessions);
  const rows = changeRows(preview);
  const ok = preview.violations.length === 0;
  const moveNote =
    preview.request.kind === 'move' && preview.proposedMoveTo && preview.proposedMoveTo !== preview.request.moveTo
      ? `${preview.request.moveTo ? dayLabel(preview.request.moveTo) : 'That day'} breaks a plan rule, so the nearest day that works is ${dayLabel(preview.proposedMoveTo)}.`
      : null;
  return (
    <>
      <Card style={{ gap: space.sm }}>
        <Eyebrow>Before → after</Eyebrow>
        {moveNote && <Body muted>{moveNote}</Body>}
        <View>
          {rows.map((r, i) => (
            <ChangeRowView key={r.id} row={r} last={i === rows.length - 1} />
          ))}
        </View>
      </Card>

      <Card style={{ gap: space.sm }}>
        <Eyebrow>What is kept</Eyebrow>
        {kept.length ? (
          kept.map((line) => (
            <View key={line} style={styles.inline}>
              <Icon name="check" size={18} tint={color.accent} />
              <Body style={{ flex: 1 }}>{line}</Body>
            </View>
          ))
        ) : (
          <Body muted>No key session this week is kept as planned.</Body>
        )}
      </Card>

      <View style={[styles.panel, { backgroundColor: ok ? color.accentTint : color.signalTint }]}>
        <Icon name={ok ? 'checkCircle' : 'warning'} size={20} tint={ok ? color.accent : color.signal} />
        <View style={{ flex: 1, gap: 2 }}>
          <Headline>{ok ? 'Checked against your plan rules' : 'Rule check found a problem'}</Headline>
          <Body>{ruleCheckLine(preview)}</Body>
        </View>
      </View>

      <View style={[styles.inline, styles.note]}>
        <Icon name="flag" size={18} tint={color.secondary} />
        <Body style={{ flex: 1 }}>{goalLine(preview)}</Body>
      </View>

      <View style={{ gap: space.md }}>
        <Footnote style={{ textAlign: 'center' }}>Applied changes show in Plan → Week with Undo.</Footnote>
        <Button label="Apply" onPress={onApply} disabled={!ok} />
        <Button label="Cancel" kind="secondary" onPress={onCancel} />
        {!ok && <Footnote style={{ textAlign: 'center' }}>Apply is off because the rule check found a problem.</Footnote>}
      </View>
    </>
  );
}

/** Stack top bar: back chevron and title. */
function TopBar({ title }: { title: string }) {
  return (
    <View style={styles.top}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={close} hitSlop={10} style={styles.topSide}>
        <Icon name="back" size={22} tint={color.accent} />
        <Text style={[type.body, { color: color.accent }]}>Back</Text>
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={[type.headline, { color: color.text, flexShrink: 1 }]}>
        {title}
      </Text>
      <View style={styles.topSide} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  topSide: { flexDirection: 'row', alignItems: 'center', gap: 2, minWidth: 80, minHeight: 44 },
  text: { paddingHorizontal: space.xs, gap: space.sm },
  note: { paddingHorizontal: space.lg },
  inline: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  panel: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, borderRadius: radius.card - 4, padding: space.lg },
});
