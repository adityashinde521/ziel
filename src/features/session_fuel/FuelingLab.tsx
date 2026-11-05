import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Caption, Card, Chip, ConceptBadge, H2 } from '@/components/ui';
import { addLabEntry, fuelingLabStore } from '@/data/fuelingLabStore';
import { useStore } from '@/data/persistedStore';
import { LAB, nextTarget, toleranceSummary, type LabTarget } from '@/domain/fuel/lab';
import type { FuelingLabEntry, PlannedSession } from '@/domain/types';
import { color, radius, space, type } from '@/theme/tokens';

import { emitLabLogSpan } from './sessionFuel';

export const LAB_PRODUCTS = ['Gel', 'Sports drink', 'Chews', 'Bar', 'Banana', 'Own mix'] as const;
const ENERGY: FuelingLabEntry['energy'][] = [1, 2, 3, 4, 5];
const GI = Array.from({ length: 11 }, (_, i) => i);

/** Fueling Lab block for sessions ≥ 75 min: target, tolerance history, log form. */
export function FuelingLabBlock({ session, isRace }: { session: PlannedSession; isRace?: boolean }) {
  const history = useStore(fuelingLabStore);
  const result = useMemo(() => nextTarget(history, session, isRace), [history, session, isRace]);
  const summary = useMemo(() => toleranceSummary(history), [history]);
  const loggedHere = history.filter((e) => e.sessionId === session.id);
  if (!result.eligible) return null;

  return (
    <Card>
      <View style={styles.head}>
        <H2>Fueling Lab</H2>
        <ConceptBadge label="Rehearsal" />
      </View>
      <Text style={[type.title, type.number, { color: color.accent }]}>{`Target ${result.targetGPerHour} g/h`}</Text>
      <Body>{result.explanation}</Body>
      <Body muted>{`History: ${summary.text}.`}</Body>
      {result.seekAdvice ? (
        <View style={styles.advice}>
          <Body>Severe gut symptoms on two rehearsals. Please talk to a sports dietitian or doctor before raising the amount.</Body>
        </View>
      ) : null}
      <Caption>{`Range this session ${result.lowGPerHour}–${result.capGPerHour} g/h · never above ${LAB.maxGPerHour} g/h · ${result.sourceIds.join(', ')}`}</Caption>
      {loggedHere.length > 0 ? (
        <Body muted>{`Logged for this session: ${loggedHere.map((e) => `${e.takenCarbsGPerHour} g/h, GI ${e.giSymptoms}`).join('; ')}`}</Body>
      ) : (
        <FuelingLabLog session={session} target={result} />
      )}
    </Card>
  );
}

/** Log form: planned g/h shown, taken g/h stepper, product chips, GI 0–10, energy 1–5, Save. */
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
      <Caption>Log this rehearsal</Caption>
      <Body>{`Planned: ${target.targetGPerHour} g/h`}</Body>
      <View style={styles.stepper}>
        <StepButton label="−5" onPress={() => step(-5)} />
        <Text accessibilityLabel={`Taken ${taken} grams per hour`} style={[type.title, type.number, { color: color.text, minWidth: 96, textAlign: 'center' }]}>
          {`${taken} g/h`}
        </Text>
        <StepButton label="+5" onPress={() => step(5)} />
      </View>
      <Caption>Products</Caption>
      <View style={styles.wrap}>
        {LAB_PRODUCTS.map((p) => (
          <Chip key={p} label={p} selected={products.includes(p)} onPress={() => toggle(p)} />
        ))}
      </View>
      <Caption>Gut symptoms (0 none … 10 severe)</Caption>
      <View style={styles.wrap}>
        {GI.map((g) => (
          <Chip key={g} label={String(g)} selected={gi === g} onPress={() => setGi(g)} />
        ))}
      </View>
      <Caption>Energy (1 empty … 5 strong)</Caption>
      <View style={styles.wrap}>
        {ENERGY.map((e) => (
          <Chip key={e} label={String(e)} selected={energy === e} onPress={() => setEnergy(e)} />
        ))}
      </View>
      <Button label="Save" onPress={save} disabled={!canSave} />
    </View>
  );
}

function StepButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.stepBtn}>
      <Text style={[type.headline, { color: color.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  form: { gap: space.sm, marginTop: space.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepBtn: { backgroundColor: color.raised, borderRadius: radius.pill, paddingVertical: space.sm, paddingHorizontal: space.lg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  advice: { borderLeftWidth: 3, borderLeftColor: color.signal, paddingLeft: space.md },
});
