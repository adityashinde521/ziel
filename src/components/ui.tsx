import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { color, radius, space, type } from '@/theme/tokens';

/** Shared primitives. Streams add their own components under src/features/<skill>/ rather than editing this file. */

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {scroll ? <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView> : <View style={styles.content}>{children}</View>}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function H1({ children }: { children: ReactNode }) {
  return <Text style={[type.hero, { color: color.text }]}>{children}</Text>;
}

export function H2({ children }: { children: ReactNode }) {
  return <Text style={[type.title, { color: color.text }]}>{children}</Text>;
}

export function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <Text style={[type.body, { color: muted ? color.secondary : color.text }]}>{children}</Text>;
}

export function Caption({ children }: { children: ReactNode }) {
  return <Text style={[type.caption, { color: color.secondary, textTransform: 'uppercase', letterSpacing: 0.6 }]}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  const bg = kind === 'primary' ? color.accent : kind === 'danger' ? color.signal : color.raised;
  const fg = kind === 'primary' ? color.onAccent : color.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }]}
    >
      <Text style={[type.headline, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? color.accentTint : color.card, borderColor: selected ? color.accent : color.hairline }]}
    >
      <Text style={[type.body, { color: selected ? color.accent : color.text }]}>{label}</Text>
    </Pressable>
  );
}

/** Visible badge for anything mocked or not yet built (handoff don't #37). */
export function ConceptBadge({ label = 'Concept' }: { label?: string }) {
  return (
    <View style={styles.badge}>
      <Text style={[type.caption, { color: color.onAccent }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2 },
  card: { backgroundColor: color.card, borderRadius: radius.md, padding: space.lg, gap: space.sm },
  button: { borderRadius: radius.pill, paddingVertical: space.md, paddingHorizontal: space.xl, alignItems: 'center' },
  chip: { borderRadius: radius.pill, paddingVertical: space.sm, paddingHorizontal: space.lg, borderWidth: 1 },
  badge: { alignSelf: 'flex-start', backgroundColor: color.accent, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 2 },
});
