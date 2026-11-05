import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Caption, Chip, H2 } from '@/components/ui';
import type { CheckIn, ISODate } from '@/domain/types';
import { color, radius, space, type } from '@/theme/tokens';

const SORENESS = [0, 2, 4, 5, 6, 7, 8, 10];
const SLEEP: { label: string; value: number | undefined }[] = [
  { label: 'Not sure', value: undefined },
  { label: 'Under 5 h', value: 4.5 },
  { label: '5–6 h', value: 5.5 },
  { label: '6–7 h', value: 6.5 },
  { label: '7–8 h', value: 7.5 },
  { label: '8 h +', value: 8.5 },
];
const PAIN: { label: string; value: number | undefined }[] = [
  { label: 'No pain', value: undefined },
  { label: 'A little (1–3)', value: 2 },
  { label: 'Clear (4–6)', value: 5 },
  { label: 'Strong (7+)', value: 7 },
];

/** "Tired" / "Sore" sheet: soreness, sleep, pain, ill. Cancel always visible (handoff §6.1). */
export function CheckInSheet({
  visible,
  date,
  start,
  onCancel,
  onDone,
}: {
  visible: boolean;
  date: ISODate;
  start: 'tired' | 'sore';
  onCancel: () => void;
  onDone: (c: CheckIn) => void;
}) {
  const [soreness, setSoreness] = useState(start === 'sore' ? 6 : 2);
  const [sleep, setSleep] = useState<number | undefined>(undefined);
  const [pain, setPain] = useState<number | undefined>(undefined);
  const [ill, setIll] = useState(false);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <H2>{start === 'sore' ? 'Sore today' : 'Tired today'}</H2>
            <Pressable accessibilityRole="button" onPress={onCancel} hitSlop={12}>
              <Text style={[type.headline, { color: color.accent }]}>Cancel</Text>
            </Pressable>
          </View>

          <Caption>How sore are your legs? (0 none … 10 very)</Caption>
          <View style={styles.wrap}>
            {SORENESS.map((n) => (
              <Chip key={n} label={String(n)} selected={soreness === n} onPress={() => setSoreness(n)} />
            ))}
          </View>

          <Caption>Sleep last night</Caption>
          <View style={styles.wrap}>
            {SLEEP.map((s) => (
              <Chip key={s.label} label={s.label} selected={sleep === s.value} onPress={() => setSleep(s.value)} />
            ))}
          </View>

          <Caption>Pain anywhere?</Caption>
          <View style={styles.wrap}>
            {PAIN.map((p) => (
              <Chip key={p.label} label={p.label} selected={pain === p.value} onPress={() => setPain(p.value)} />
            ))}
          </View>

          <Caption>Feeling ill (fever, cold, stomach)?</Caption>
          <View style={styles.wrap}>
            <Chip label="No" selected={!ill} onPress={() => setIll(false)} />
            <Chip label="Yes" selected={ill} onPress={() => setIll(true)} />
          </View>
          {pain !== undefined && pain >= 7 ? <Body muted>Strong pain: the coach will suggest seeing a doctor or physio.</Body> : null}

          <Button
            label="Done"
            onPress={() => onDone({ date, energy: start === 'tired' ? 'low' : 'ok', soreness, sleepHours: sleep, pain, ill })}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { backgroundColor: color.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
