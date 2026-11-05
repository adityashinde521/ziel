import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { color, radius, size, space, type } from '@/theme/tokens';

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
      <Text style={[type.subhead, { color: color.text, fontWeight: '600', flex: 1 }]}>{label}</Text>
      <StepButton icon="remove" a11y={`Less ${unit}`} disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} />
      <Text accessibilityLabel={`${value} ${unit}`} style={[type.headline, type.number, { color: color.text, minWidth: 72, textAlign: 'center' }]}>
        {value} {unit}
      </Text>
      <StepButton icon="add" a11y={`More ${unit}`} disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  );
}

function StepButton({ icon, a11y, disabled, onPress }: { icon: IconName; a11y: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.stepBtn, { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={18} />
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

/** One affected day: before struck through and faded, after in accent (dropped stays quiet). */
export function ChangeRowView({ row, last }: { row: ChangeRow; last?: boolean }) {
  const dropped = row.tag === 'dropped';
  return (
    <View style={[styles.row, !last && styles.rowLine]} accessible accessibilityLabel={`${row.day}: ${row.before}, becomes ${row.after}`}>
      <View style={styles.rowHead}>
        <Text style={[type.eyebrow, { color: color.secondary }]}>
          {row.day}
          {row.key ? ' · Key' : ''}
        </Text>
        <View style={[styles.tag, { backgroundColor: dropped ? color.raised : color.accentTint }]}>
          <Text style={[type.caption, { color: dropped ? color.secondary : color.accent, fontWeight: '600' }]}>{TAG_TEXT[row.tag]}</Text>
        </View>
      </View>
      <Text style={[type.subhead, type.number, { color: color.muted, textDecorationLine: 'line-through' }]}>{row.before}</Text>
      <View style={styles.after}>
        <Icon name="chevron" size={14} tint={dropped ? color.muted : color.accent} />
        <Text style={[type.subhead, type.number, { flex: 1, color: dropped ? color.secondary : color.accent, fontWeight: dropped ? '400' : '600' }]}>{row.after}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepBtn: {
    width: size.buttonSecondary,
    height: size.buttonSecondary,
    borderRadius: radius.pill,
    backgroundColor: color.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { paddingVertical: space.md, gap: space.xs },
  rowLine: { borderBottomWidth: 1, borderBottomColor: color.hairline },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tag: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  after: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
