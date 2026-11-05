import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Card, ConceptBadge, Eyebrow, Footnote, IconTile } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import type { RecipeMatch } from '@/data/recipes';
import { formatLine } from '@/domain/fuel/planner';
import type { FuelClass, PlannedSession } from '@/domain/types';
import { color, radius, space, type } from '@/theme/tokens';

import { computeSessionFuel, emitCoreSpan } from './sessionFuel';

export const FUEL_CLASS_LABEL: Record<FuelClass, string> = {
  low: 'Low-fuel day',
  medium: 'Medium-fuel day',
  high: 'High-fuel day',
};

/** Icon per fuel window (Midnight/Volt: one stroke glyph per row). */
export const FUEL_ICON: Record<'before' | 'during' | 'after', IconName> = { before: 'time', during: 'drop', after: 'fuel' };

/**
 * Compact "Fuel for this session" card for the Today screen (artboard SessionFuel.dc.html, compact):
 * eyebrow + fuel class pill, Before / During / After rows, one recipe row. Tapping opens /session/[id].
 * Renders nothing without a profile.
 */
export function SessionFuelCard({ session }: { session: PlannedSession }) {
  const profile = useStore(profileStore);
  const { current: plan } = useStore(planStore);
  const view = useMemo(() => (profile ? computeSessionFuel(session, profile, plan, 1) : undefined), [session, profile, plan]);

  useEffect(() => {
    if (view) void emitCoreSpan(view);
  }, [view]);

  if (!view) return null;
  const { fuel } = view;
  const recipe = view.after[0] ?? view.before[0];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Fuel for ${session.title}, ${FUEL_CLASS_LABEL[fuel.fuelClass]}. Opens the session.`}
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: session.id } })}
      style={({ pressed }) => pressed && { opacity: 0.85 }}
    >
      <Card padded={false} style={{ gap: 0 }}>
        <View style={styles.head}>
          <Eyebrow>Fuel for this session</Eyebrow>
          <FuelClassPill fuelClass={fuel.fuelClass} />
        </View>
        <FuelRow icon={FUEL_ICON.before} label="Before" text={formatLine(fuel, 'before')} compact />
        <FuelRow icon={FUEL_ICON.during} label="During" text={formatLine(fuel, 'during')} compact />
        <FuelRow icon={FUEL_ICON.after} label="After" text={formatLine(fuel, 'after')} compact last={!recipe} />
        {recipe ? <RecipeRow match={recipe} last /> : null}
        {recipe ? (
          <View style={styles.foot}>
            <ConceptBadge label="falkemedia recipes · mock data" />
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}

/** Fuel class as a pill: high-fuel days in accent, low and medium neutral. */
export function FuelClassPill({ fuelClass }: { fuelClass: FuelClass }) {
  const high = fuelClass === 'high';
  return (
    <View style={[styles.pill, { backgroundColor: high ? color.accentTint : color.raised }]}>
      <Text style={[type.caption, { color: high ? color.accent : color.secondary, fontWeight: '600' }]}>{FUEL_CLASS_LABEL[fuelClass]}</Text>
    </View>
  );
}

/** One fuel window row: icon tile, label, amount (and an optional note on the session screen). */
export function FuelRow({
  label,
  text,
  icon = 'fuel',
  note,
  compact,
  last,
}: {
  label: string;
  text: string;
  icon?: IconName;
  note?: string;
  compact?: boolean;
  last?: boolean;
}) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${text}${note ? `. ${note}` : ''}`}>
      <IconTile name={icon} />
      <View style={styles.col}>
        <Text style={[type.caption, styles.label]}>{label}</Text>
        <Text numberOfLines={compact ? 1 : undefined} style={[type.subhead, type.number, { color: color.text }]}>
          {text}
        </Text>
        {note ? <Footnote>{note}</Footnote> : null}
      </View>
      {!last ? <View style={styles.line} /> : null}
    </View>
  );
}

/** Recipe row with a thumbnail-style tile (no photos until falkemedia's images arrive). */
export function RecipeRow({ match, last }: { match: RecipeMatch; last?: boolean }) {
  const { recipe, slot } = match;
  const detail = `${slot.charAt(0).toUpperCase()}${slot.slice(1)}${recipe.totalMinutes ? ` · ${recipe.totalMinutes} min` : ''}`;
  return (
    <View style={styles.row} accessible accessibilityLabel={`Recipe idea: ${recipe.title}, ${detail}`}>
      <View style={styles.thumb}>
        <Icon name="book" size={20} tint={color.secondary} />
      </View>
      <View style={styles.col}>
        <Text numberOfLines={1} style={[type.subhead, { color: color.text, fontWeight: '600' }]}>
          {recipe.title}
        </Text>
        <Footnote style={type.number}>{detail}</Footnote>
      </View>
      {!last ? <View style={styles.line} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.xs },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: space.lg, paddingVertical: space.sm, position: 'relative' },
  col: { flex: 1, gap: 2 },
  label: { color: color.secondary, textTransform: 'uppercase', letterSpacing: 0.6 },
  line: { position: 'absolute', left: 60, right: 0, bottom: 0, height: 1, backgroundColor: color.hairline },
  thumb: { width: 44, height: 44, borderRadius: radius.button, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: space.lg, paddingBottom: space.lg },
});
