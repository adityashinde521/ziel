import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Body, Button, Card, Chip, ChipRow, ConceptBadge, Divider, Eyebrow, Footnote, H2, IconTile, Stat } from '@/components/ui';
import { addLabEntry, fuelingLabStore } from '@/data/fuelingLabStore';
import { useStore } from '@/data/persistedStore';
import { LAB, nextTarget, toleranceSummary, type LabTarget } from '@/domain/fuel/lab';
import type { FuelingLabEntry, PlannedSession } from '@/domain/types';
import { color, radius, size, space, type } from '@/theme/tokens';

import { emitLabLogSpan } from './sessionFuel';

export const LAB_PRODUCTS = ['Gel', 'Sports drink', 'Chews', 'Bar', 'Banana', 'Own mix'] as const;
const ENERGY: FuelingLabEntry['energy'][] = [1, 2, 3, 4, 5];
const GI = Array.from({ length: 11 }, (_, i) => i);

/** Fueling Lab block for sessions ≥ 75 min: target g/h, tolerance history, log form. */
export function FuelingLabBlock({ session, isRace }: { session: PlannedSession; isRace?: boolean }) {
  const history = useStore(fuelingLabStore);
  const result = useMemo(() => nextTarget(history, session, isRace), [history, session, isRace]);
  const summary = useMemo(() => toleranceSummary(history), [history]);
  const loggedHere = history.filter((e) => e.sessionId === session.id);
  if (!result.eligible) return null;

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.head}>
        <H2>Fueling Lab</H2>
        <ConceptBadge label="Rehearsal" />
      </View>
      <Card>
        <View style={styles.targetRow}>
          <Stat value={String(result.targetGPerHour)} unit="g/h" label="Target this session" />
          <IconTile name="lab" tint={color.accent} bg={color.accentTint} />
        </View>
        <Body>{result.explanation}</Body>
        <View style={styles.inline}>
          <Icon name="pulse" size={16} tint={color.secondary} />
          <Body muted style={{ flex: 1 }}>{`History: ${summary.text}.`}</Body>
        </View>
        {result.seekAdvice ? (
          <View style={styles.advice}>
            <Icon name="warning" size={18} tint={color.signal} />
            <Body style={{ flex: 1 }}>Severe gut symptoms on two rehearsals. Please talk to a sports dietitian or doctor before raising the amount.</Body>
          </View>
        ) : null}
        <Footnote style={type.number}>{`Range this session ${result.lowGPerHour}–${result.capGPerHour} g/h · never above ${LAB.maxGPerHour} g/h · ${result.sourceIds.join(', ')}`}</Footnote>
        <Divider />
        {loggedHere.length > 0 ? (
          <View style={{ gap: space.xs }}>
            <Eyebrow>Logged for this session</Eyebrow>
            {loggedHere.map((e) => (
              <View key={e.id} style={styles.inline}>
                <Icon name="checkCircle" size={16} tint={color.accent} />
                <Body style={type.number}>{`${e.takenCarbsGPerHour} g/h · GI ${e.giSymptoms} · energy ${e.energy}`}</Body>
              </View>
            ))}
          </View>
        ) : (
          <FuelingLabLog session={session} target={result} />
        )}
      </Card>
    </View>
  );
}

/** Log form: planned g/h shown, taken g/h stepper, product chips, GI 0–10 scale, energy 1–5, Save. */
export function FuelingLabLog({
  session,
  target,
  onSaved,
  today = new Date().toISOString().slice(0, 10),
}: {
  session: PlannedSession;
  target: LabTarget;
  onSaved?: (entry: FuelingLabEntry) => void;
  today?: string;
}) {
  const [taken, setTaken] = useState(target.targetGPerHour);
  const [products, setProducts] = useState<string[]>([]);
  const [gi, setGi] = useState<number | undefined>(undefined);
  const [energy, setEnergy] = useState<FuelingLabEntry['energy'] | undefined>(undefined);
  const canSave = gi !== undefined && energy !== undefined;

  const toggle = (p: string) => setProducts((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  const step = (d: number) => setTaken((v) => Math.max(0, Math.min(120, v + d)));

  const save = () => {
    if (gi === undefined || energy === undefined) return;
    const entry: FuelingLabEntry = {
      id: `lab-${session.id}-${Date.now()}`,
      sessionId: session.id,
      date: session.date || today,
      durationMin: session.minutes,
      plannedCarbsGPerHour: target.targetGPerHour,
      takenCarbsGPerHour: taken,
      products,
      giSymptoms: gi,
      energy,
    };
    addLabEntry(entry);
    void emitLabLogSpan(entry);
    onSaved?.(entry);
  };

  return (
    <View style={styles.form}>
      <Eyebrow>Log this rehearsal</Eyebrow>
      <View style={styles.kv}>
        <View style={{ gap: 2 }}>
          <Text style={[type.subhead, { color: color.text, fontWeight: '600' }]}>Taken</Text>
          <Footnote style={type.number}>{`Planned ${target.targetGPerHour} g/h`}</Footnote>
        </View>
        <View style={styles.stepper}>
          <StepButton icon="remove" label="5 grams per hour less" onPress={() => step(-5)} />
          <Text accessibilityLabel={`Taken ${taken} grams per hour`} style={[type.headline, type.number, styles.stepValue]}>
            {`${taken} g/h`}
          </Text>
          <StepButton icon="add" label="5 grams per hour more" onPress={() => step(5)} />
        </View>
      </View>

      <Eyebrow>Products</Eyebrow>
      <ChipRow>
        {LAB_PRODUCTS.map((p) => (
          <Chip key={p} label={p} selected={products.includes(p)} onPress={() => toggle(p)} />
        ))}
      </ChipRow>

      <Eyebrow>Gut symptoms</Eyebrow>
      <Scale values={GI} value={gi} onChange={setGi} a11y={(g) => `Gut symptoms ${g} of 10`} warnFrom={LAB.adviceGiMin} />
      <View style={styles.scaleEnds}>
        <Footnote>0 none</Footnote>
        <Footnote>10 severe</Footnote>
      </View>
      {gi !== undefined && gi >= LAB.adviceGiMin ? (
        <View style={styles.inline}>
          <Icon name="warning" size={16} tint={color.signal} />
          <Footnote style={{ color: color.signal, flex: 1 }}>Strong symptoms: the next target steps down. If this happens twice, talk to a sports dietitian or doctor.</Footnote>
        </View>
      ) : null}

      <Eyebrow>Energy</Eyebrow>
      <Scale values={ENERGY} value={energy} onChange={(e) => setEnergy(e as FuelingLabEntry['energy'])} a11y={(e) => `Energy ${e} of 5`} />
      <View style={styles.scaleEnds}>
        <Footnote>1 empty</Footnote>
        <Footnote>5 strong</Footnote>
      </View>

      <Button label="Save" onPress={save} disabled={!canSave} style={{ marginTop: space.sm }} />
    </View>
  );
}

/** Segmented number scale (artboard .seg): track background, selected segment raised to card. */
function Scale({
  values,
  value,
  onChange,
  a11y,
  warnFrom,
}: {
  values: readonly number[];
  value: number | undefined;
  onChange: (v: number) => void;
  a11y: (v: number) => string;
  warnFrom?: number;
}) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {values.map((v) => {
        const on = value === v;
        const warn = on && warnFrom !== undefined && v >= warnFrom;
        return (
          <Pressable
            key={v}
            accessibilityRole="radio"
            accessibilityLabel={a11y(v)}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(v)}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.segItem, on && { backgroundColor: warn ? color.signalTint : color.card }]}
          >
            <Text style={[type.footnote, type.number, { color: warn ? color.signal : color.text, fontWeight: on ? '700' : '500' }]}>{v}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'add' | 'remove'; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.stepBtn, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xs },
  targetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  inline: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  advice: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start', backgroundColor: color.signalTint, borderRadius: radius.button, padding: space.md },
  form: { gap: space.md },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepValue: { color: color.text, minWidth: 64, textAlign: 'center' },
  stepBtn: { width: size.chip, height: size.chip, borderRadius: radius.chip, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', padding: 2, borderRadius: radius.button, backgroundColor: color.track },
  segItem: { flex: 1, height: 32, borderRadius: radius.button - 2, alignItems: 'center', justifyContent: 'center' },
  scaleEnds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -space.sm },
});
