import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Caption, Card, ConceptBadge, H1, H2, Screen } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import type { RecipeMatch } from '@/data/recipes';
import { DEMO_SESSION, LENA } from '@/domain/fuel/fixtures';
import { formatLine, fuelSourceIds } from '@/domain/fuel/planner';
import { computeSessionFuel, emitCoreSpan, FUEL_CLASS_LABEL, FuelingLabBlock, FuelRow } from '@/features/session_fuel';
import { color, space, type } from '@/theme/tokens';

/** Session detail: what, fuel before/during/after, recipes, Fueling Lab (≥ 75 min), and why. */
export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { current: plan } = useStore(planStore);
  const storedProfile = useStore(profileStore);
  const isDemo = id === DEMO_SESSION.id;
  const session = plan?.sessions.find((s) => s.id === id) ?? (isDemo ? DEMO_SESSION : undefined);
  const profile = storedProfile ?? (isDemo ? LENA : null);
  const view = useMemo(
    () => (session && profile ? computeSessionFuel(session, profile, plan, 2) : undefined),
    [session, profile, plan],
  );

  useEffect(() => {
    if (view) void emitCoreSpan(view);
  }, [view]);

  if (!session || !profile || !view) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Session' }} />
        <H1>Session not found</H1>
        <Body muted>{profile ? 'This session is not in your current plan. It may have moved after a plan change.' : 'Finish onboarding to see your sessions.'}</Body>
        <Link href="/" style={[type.headline, { color: color.accent }]}>
          Back to Today
        </Link>
      </Screen>
    );
  }

  const { fuel } = view;
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Session' }} />
      <View style={{ gap: space.xs }}>
        <Caption>{`Week ${session.week} · ${session.phase}${session.key ? ' · key session' : ''}`}</Caption>
        <H1>{session.title}</H1>
        <Text style={[type.body, type.number, { color: color.secondary }]}>{`${session.minutes} min · ${session.intensity}`}</Text>
      </View>

      <Card>
        <View style={styles.head}>
          <H2>Fuel</H2>
          <Text style={[type.caption, { color: color.secondary }]}>never calories</Text>
        </View>
        <Text style={[type.headline, { color: color.accent }]}>{`${FUEL_CLASS_LABEL[fuel.fuelClass]} · ${fuel.classReason}`}</Text>
        <Body muted>{`Today ${fuel.dailyCarbsGPerKg[0]}–${fuel.dailyCarbsGPerKg[1]} g carbohydrate and ${fuel.dailyProteinGPerKg} g protein per kg.`}</Body>
        <FuelRow label="Before" text={formatLine(fuel, 'before')} />
        <Body muted>{fuel.before.note}</Body>
        {fuel.before.caffeineMgPerKg ? (
          <Body muted>
            {`Optional caffeine 60 min before: ${
              fuel.before.caffeineMg && !fuel.relative
                ? `${fuel.before.caffeineMg[0]}–${fuel.before.caffeineMg[1]} mg`
                : `${fuel.before.caffeineMgPerKg[0]}–${fuel.before.caffeineMgPerKg[1]} mg/kg`
            }, only if you already tolerate it.`}
          </Body>
        ) : null}
        <FuelRow label="During" text={formatLine(fuel, 'during')} />
        <Body muted>{fuel.during.note}</Body>
        <FuelRow label="After" text={formatLine(fuel, 'after')} />
        <Body muted>{fuel.after.note}</Body>
        {fuel.relative ? <Caption>Shown per kg body mass, no totals.</Caption> : null}
      </Card>

      <Card>
        <View style={styles.head}>
          <H2>Recipe ideas</H2>
          <ConceptBadge label="falkemedia recipes · mock data" />
        </View>
        <RecipeList title="Before" matches={view.before} />
        <RecipeList title="After" matches={view.after} />
        {view.before.length + view.after.length === 0 ? <Body muted>No recipe fits your filters for this session.</Body> : null}
        <Caption>{`Your allergens, diet and dislikes are always filtered.`}</Caption>
      </Card>

      <FuelingLabBlock session={session} isRace={fuel.isRace} />

      <Card>
        <H2>Why</H2>
        <Body muted>{'Every number comes from the fuel rules in code, not from the model. Rules are sourced, not yet expert-reviewed; product_choice marks thresholds we set ourselves.'}</Body>
        <Caption>{fuelSourceIds(fuel).join(' · ')}</Caption>
        {session.sourceIds.length > 0 ? <Caption>{`Session: ${session.sourceIds.join(' · ')}`}</Caption> : null}
      </Card>
    </Screen>
  );
}

function RecipeList({ title, matches }: { title: string; matches: RecipeMatch[] }) {
  if (matches.length === 0) return null;
  return (
    <View style={{ gap: space.xs }}>
      <Caption>{title}</Caption>
      {matches.map(({ recipe }) => (
        <View key={recipe.id} style={styles.recipe}>
          <Text style={[type.body, { color: color.text, flex: 1 }]}>{recipe.title}</Text>
          {recipe.totalMinutes ? <Text style={[type.caption, type.number, { color: color.secondary }]}>{`${recipe.totalMinutes} min`}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  recipe: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
});
