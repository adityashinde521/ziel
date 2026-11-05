import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Caption, Card } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import { formatLine } from '@/domain/fuel/planner';
import type { FuelClass, PlannedSession } from '@/domain/types';
import { color, space, type } from '@/theme/tokens';

import { computeSessionFuel, emitCoreSpan } from './sessionFuel';

export const FUEL_CLASS_LABEL: Record<FuelClass, string> = {
  low: 'Low-fuel day',
  medium: 'Medium-fuel day',
  high: 'High-fuel day',
};

/**
 * Compact "Fuel for this session" card for the Today screen: fuel class, before/during/after in one
 * line each, one recipe. Tapping opens /session/[id]. Renders nothing without a profile.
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
      accessibilityLabel={`Fuel for ${session.title}`}
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: session.id } })}
    >
      <Card>
        <View style={styles.head}>
          <Caption>Fuel for this session</Caption>
          <Text style={[type.caption, { color: color.secondary }]}>never calories</Text>
        </View>
        <Text style={[type.headline, { color: color.accent }]}>{FUEL_CLASS_LABEL[fuel.fuelClass]}</Text>
        <FuelRow label="Before" text={formatLine(fuel, 'before')} />
        <FuelRow label="During" text={formatLine(fuel, 'during')} />
        <FuelRow label="After" text={formatLine(fuel, 'after')} />
        {recipe ? (
          <Body muted>
            {`Recipe idea (${recipe.slot}): ${recipe.recipe.title}${recipe.recipe.mock ? ' · mock data' : ''}`}
          </Body>
        ) : null}
      </Card>
    </Pressable>
  );
}

export function FuelRow({ label, text }: { label: string; text: string }) {
  return (
    <View style={styles.row}>
      <Text style={[type.caption, styles.label]}>{label}</Text>
      <Text style={[type.body, type.number, { color: color.text, flex: 1 }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  label: { color: color.secondary, width: 52, paddingTop: 2, textTransform: 'uppercase' },
});
