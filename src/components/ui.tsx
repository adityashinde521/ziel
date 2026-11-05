import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { color, radius, size, space, TAB_BAR_CLEARANCE, type } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';

/**
 * Midnight / Volt primitives (UX spec §3, artboard CSS). Every screen builds from these.
 * Screen padding: 16 for cards, 20 for free text. One accent means "you, now, done".
 */

export function Screen({
  children,
  scroll = true,
  tabBar = true,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** Leave room for the floating tab bar (false for modal screens). */
  tabBar?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const content = [styles.content, { paddingBottom: tabBar ? TAB_BAR_CLEARANCE : space.xxl }, style];
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {scroll ? (
        <ScrollView contentContainerStyle={content} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[content, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/* ───────── Type ───────── */

type TextProps = { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number };

export function Eyebrow({ children, style, tint = color.secondary }: TextProps & { tint?: string }) {
  return <Text style={[type.eyebrow, { color: tint }, style]}>{children}</Text>;
}

export function H1({ children, style }: TextProps) {
  return (
    <Text accessibilityRole="header" style={[type.hero, { color: color.text }, style]}>
      {children}
    </Text>
  );
}

export function H2({ children, style }: TextProps) {
  return (
    <Text accessibilityRole="header" style={[type.title, { color: color.text }, style]}>
      {children}
    </Text>
  );
}

export function Headline({ children, style, numberOfLines }: TextProps) {
  return (
    <Text numberOfLines={numberOfLines} style={[type.headline, { color: color.text }, style]}>
      {children}
    </Text>
  );
}

export function Body({ children, muted, style, numberOfLines }: TextProps & { muted?: boolean }) {
  return (
    <Text numberOfLines={numberOfLines} style={[type.subhead, { color: muted ? color.secondary : color.text }, style]}>
      {children}
    </Text>
  );
}

export function Footnote({ children, style, numberOfLines }: TextProps) {
  return (
    <Text numberOfLines={numberOfLines} style={[type.footnote, { color: color.secondary }, style]}>
      {children}
    </Text>
  );
}

/** Small uppercase label. Kept for existing call sites; renders as an eyebrow. */
export function Caption({ children, style }: TextProps) {
  return <Text style={[type.eyebrow, { color: color.secondary, fontSize: 12 }, style]}>{children}</Text>;
}

/** Big tabular number with a unit, for stat tiles. */
export function Stat({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={[type.title, type.number, { color: color.text }]}>
        {value}
        {unit ? <Text style={[type.subhead, { color: color.secondary }]}> {unit}</Text> : null}
      </Text>
      <Footnote>{label}</Footnote>
    </View>
  );
}

/* ───────── Surfaces ───────── */

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  return <View style={[styles.card, padded && styles.cardPad, style]}>{children}</View>;
}

/** Section title with an optional accent action on the right ("Road to race day · Plan"). */
export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <H2>{title}</H2>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10}>
          <Text style={[type.subhead, { color: color.accent, fontWeight: '600' }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function IconTile({ name, tint = color.text, bg = color.raised }: { name: IconName; tint?: string; bg?: string }) {
  return (
    <View style={[styles.tile, { backgroundColor: bg }]}>
      <Icon name={name} size={17} tint={tint} />
    </View>
  );
}

/** 60 px list row: icon tile, title + detail, trailing value or chevron, hairline inset 60. */
export function Row({
  icon,
  title,
  detail,
  trailing,
  onPress,
  last,
  tint,
}: {
  icon?: IconName;
  title: string;
  detail?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  last?: boolean;
  tint?: string;
}) {
  const inner = (
    <>
      {icon ? <IconTile name={icon} tint={tint} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.subhead, { color: color.text, fontWeight: '600' }]} numberOfLines={1}>
          {title}
        </Text>
        {detail ? <Footnote numberOfLines={2}>{detail}</Footnote> : null}
      </View>
      {trailing ?? (onPress ? <Icon name="chevron" size={16} tint={color.muted} /> : null)}
      {!last ? <View style={[styles.rowLine, { left: icon ? 60 : 16 }]} /> : null}
    </>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={detail ? `${title}, ${detail}` : title} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      {inner}
    </Pressable>
  ) : (
    <View style={styles.row}>{inner}</View>
  );
}

/* ───────── Controls ───────── */

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const primary = kind === 'primary';
  const bg = primary ? color.accent : kind === 'ghost' ? 'transparent' : color.raised;
  const fg = primary ? color.onAccent : kind === 'danger' ? color.signal : kind === 'ghost' ? color.accent : color.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, height: primary ? size.button : size.buttonSecondary, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} tint={fg} /> : null}
      <Text style={[primary ? type.headline : type.subhead, { color: fg, fontWeight: '600' }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && { opacity: 0.8 }]}
    >
      {icon ? <Icon name={icon} size={16} tint={selected ? color.onAccent : color.text} /> : null}
      <Text style={[type.subhead, { color: selected ? color.onAccent : color.text, fontWeight: selected ? '600' : '400' }]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.chips}>{children}</View>;
}

/**
 * Quiet label for mocked or not-yet-built parts (handoff don't #37): visible, but not shouting.
 * Kept under its old name so existing call sites work.
 */
export function ConceptBadge({ label = 'Concept' }: { label?: string }) {
  return (
    <View style={styles.badge}>
      <View style={styles.badgeDot} />
      <Text style={[type.caption, { color: color.secondary }]}>{label}</Text>
    </View>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: color.hairline }} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.lg },
  card: { backgroundColor: color.card, borderRadius: radius.card, borderWidth: 1, borderColor: color.edge, gap: space.md, overflow: 'hidden' },
  cardPad: { padding: 18 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.sm },
  tile: { width: size.tile, height: size.tile, borderRadius: radius.tile, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: size.row, paddingHorizontal: space.lg, position: 'relative' },
  rowLine: { position: 'absolute', right: 0, bottom: 0, height: 1, backgroundColor: color.hairline },
  button: { borderRadius: radius.button, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    height: size.chip,
    borderRadius: radius.chip,
    paddingHorizontal: 14,
    backgroundColor: color.card,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipOn: { backgroundColor: color.accent, borderColor: color.accent },
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.raised, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.muted },
});
