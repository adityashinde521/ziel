import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { color, radius, space, type } from '@/theme/tokens';

/** Small onboarding controls. Shared UI primitives stay in src/components/ui.tsx (not edited by this stream). */

export function OptionRow({ label, selected, onPress, hint }: { label: string; selected?: boolean; onPress: () => void; hint?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.row, { borderColor: selected ? color.accent : color.hairline, backgroundColor: selected ? color.accentTint : color.card }]}
    >
      <Text style={[type.headline, { color: selected ? color.accent : color.text }]}>{label}</Text>
      {hint ? <Text style={[type.caption, { color: color.secondary }]}>{hint}</Text> : null}
    </Pressable>
  );
}

export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  label?: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  return (
    <View style={styles.stepper} accessibilityLabel={label}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label ?? ''}`} style={styles.stepBtn} onPress={() => onChange(clamp(value - step))}>
        <Text style={[type.title, { color: color.text }]}>−</Text>
      </Pressable>
      <Text style={[type.hero, type.number, { color: color.text, minWidth: 120, textAlign: 'center' }]}>
        {Number.isInteger(value) ? value : value.toFixed(1)}
        {unit ? <Text style={[type.headline, { color: color.secondary }]}> {unit}</Text> : null}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label ?? ''}`} style={styles.stepBtn} onPress={() => onChange(clamp(value + step))}>
        <Text style={[type.title, { color: color.text }]}>+</Text>
      </Pressable>
    </View>
  );
}

export function Field({ value, onChangeText, placeholder, keyboard, multiline }: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboard?: 'default' | 'number-pad' | 'numbers-and-punctuation';
  multiline?: boolean;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={color.muted}
      keyboardType={keyboard ?? 'default'}
      multiline={multiline}
      style={[styles.input, type.headline, multiline ? { minHeight: 96, textAlignVertical: 'top' } : null]}
    />
  );
}

export function Panel({ title, children, tone = 'info' }: { title: string; children: ReactNode; tone?: 'info' | 'warn' }) {
  return (
    <View style={[styles.panel, { borderColor: tone === 'warn' ? color.signal : color.hairline }]}>
      <Text style={[type.headline, { color: tone === 'warn' ? color.signal : color.text }]}>{title}</Text>
      {children}
    </View>
  );
}

export function Wrap({ children }: { children: ReactNode }) {
  return <View style={styles.wrap}>{children}</View>;
}

const styles = StyleSheet.create({
  row: { borderWidth: 1, borderRadius: radius.md, padding: space.lg, gap: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingVertical: space.md },
  stepBtn: { width: 52, height: 52, borderRadius: radius.pill, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: color.card, color: color.text, borderRadius: radius.md, borderWidth: 1, borderColor: color.hairline, padding: space.lg },
  panel: { borderWidth: 1, borderRadius: radius.md, padding: space.lg, gap: space.sm, backgroundColor: color.card },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
