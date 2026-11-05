import { Pressable, StyleSheet, Text, View } from 'react-native';

import { color, radius, space, type } from '@/theme/tokens';

import type { ChangeRow } from './describe';

/** Small local pieces for the change screen (kept here so ui.tsx stays untouched). */

export function Stepper({
  label,
  value,
  unit,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  onChange: (n: number) => void;
}) {
  return (
    <View style={styles.stepper}>
      <Text style={[type.body, { color: color.secondary, flex: 1 }]}>{label}</Text>
      <StepButton label="−" a11y={`Less ${unit}`} disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} />
      <Text style={[type.headline, type.number, { color: color.text, minWidth: 72, textAlign: 'center' }]}>
        {value} {unit}
      </Text>
      <StepButton label="+" a11y={`More ${unit}`} disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  );
}

function StepButton({ label, a11y, disabled, onPress }: { label: string; a11y: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      disabled={disabled}
      onPress={onPress}
      style={[styles.stepBtn, { opacity: disabled ? 0.4 : 1 }]}
    >
      <Text style={[type.title, { color: color.text }]}>{label}</Text>
    </Pressable>
  );
}

const TAG_TEXT: Record<ChangeRow['tag'], string> = {
  moved: 'Moved',
  dropped: 'Dropped',
  shortened: 'Shortened',
  easier: 'Easier',
  adapted: 'Adapted',
};

export function ChangeRowView({ row }: { row: ChangeRow }) {
  const dropped = row.tag === 'dropped';
  return (
    <View style={styles.row} accessible accessibilityLabel={`${row.day}: ${row.before}, becomes ${row.after}`}>
      <View style={styles.rowHead}>
        <Text style={[type.caption, { color: color.secondary }]}>
          {row.day}
          {row.key ? ' · KEY' : ''}
        </Text>
        <Text style={[type.caption, { color: dropped ? color.signal : color.accent }]}>{TAG_TEXT[row.tag]}</Text>
      </View>
      <Text style={[type.body, type.number, { color: color.muted, textDecorationLine: 'line-through' }]}>{row.before}</Text>
      <Text style={[type.body, type.number, { color: dropped ? color.secondary : color.text }]}>→ {row.after}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: color.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.hairline, gap: 2 },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between' },
});
