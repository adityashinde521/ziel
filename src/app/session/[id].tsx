import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DISCIPLINE_ICON, Icon } from '@/components/Icon';
import { Body, Button, Card, ConceptBadge, Eyebrow, Footnote, H1, Headline, IconTile, Row, Screen, SectionHeader, Stat } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import { DEMO_SESSION, LENA } from '@/domain/fuel/fixtures';
import { formatLine, fuelSourceIds } from '@/domain/fuel/planner';
import type { Intensity, PlannedSession } from '@/domain/types';
import { dayLabel } from '@/features/life_happened/describe';
import {
  computeSessionFuel,
  emitCoreSpan,
  FUEL_CLASS_LABEL,
  FUEL_ICON,
  FuelClassPill,
  FuelingLabBlock,
  FuelRow,
  RecipeRow,
} from '@/features/session_fuel';
import { color, radius, space, type } from '@/theme/tokens';

const INTENSITY_LABEL: Record<Intensity, string> = { rest: 'Rest', easy: 'Easy', moderate: 'Moderate', hard: 'Hard', race: 'Race' };
const FUEL_SHORT = { low: 'Low', medium: 'Medium', high: 'High' } as const;

const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Session detail (artboards Session, SessionFuel, WhySession): hero, Start, steps, fuel, recipes, Fueling Lab, why. */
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
  const [startNote, setStartNote] = useState(false);

  useEffect(() => {
    if (view) void emitCoreSpan(view);
  }, [view]);

  if (!session || !profile || !view) {
    return (
      <Screen tabBar={false}>
        <Stack.Screen options={{ headerShown: false }} />
        <TopBar title="Session" />
        <View style={styles.text}>
          <H1>Session not found</H1>
          <Body muted>{profile ? 'This session is not in your current plan. It may have moved after a plan change.' : 'Finish onboarding to see your sessions.'}</Body>
        </View>
        <Button label="Back to Today" kind="secondary" icon="today" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const { fuel } = view;
  const eyebrow = [session.date ? dayLabel(session.date) : null, `Week ${session.week}`, cap(session.phase), session.key ? 'Key session' : null]
    .filter(Boolean)
    .join(' · ');
  const recipes = [...view.before, ...view.after];
  const caffeine = fuel.before.caffeineMgPerKg
    ? `Optional caffeine 60 min before: ${
        fuel.before.caffeineMg && !fuel.relative
          ? `${fuel.before.caffeineMg[0]}–${fuel.before.caffeineMg[1]} mg`
          : `${fuel.before.caffeineMgPerKg[0]}–${fuel.before.caffeineMgPerKg[1]} mg/kg`
      }, only if you already tolerate it.`
    : null;

  return (
    <Screen tabBar={false}>
      <Stack.Screen options={{ headerShown: false }} />
      <TopBar
        title="Session"
        action={{ label: 'Change', onPress: () => router.push({ pathname: '/change', params: session.date ? { date: session.date } : {} }) }}
      />

      {/* Hero */}
      <View style={[styles.text, { gap: space.sm }]}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <View style={styles.titleRow}>
          <IconTile name={DISCIPLINE_ICON[session.discipline] ?? 'run'} tint={color.accent} bg={color.accentTint} />
          <H1 style={{ flex: 1 }}>{session.title}</H1>
        </View>
        {session.key ? (
          <View style={styles.keyPill}>
            <Text style={[type.caption, { color: color.onAccent, fontWeight: '700' }]}>KEY</Text>
          </View>
        ) : null}
      </View>
      <Card style={styles.stats}>
        <Stat value={String(session.minutes)} unit="min" label="Time" />
        <View style={styles.statLine} />
        <Stat value={INTENSITY_LABEL[session.intensity]} label="Effort" />
        <View style={styles.statLine} />
        <Stat value={session.distanceKm != null ? String(session.distanceKm) : FUEL_SHORT[fuel.fuelClass]} unit={session.distanceKm != null ? 'km' : undefined} label={session.distanceKm != null ? 'Distance' : 'Fuel'} />
      </Card>

      <View style={{ gap: space.sm }}>
        <Button label="Start session" icon={DISCIPLINE_ICON[session.discipline] ?? 'run'} onPress={() => setStartNote((v) => !v)} />
        {startNote ? (
          <View style={styles.note}>
            <Footnote style={{ flex: 1 }}>Live recording is not in this build yet. Record on your watch as usual.</Footnote>
            <ConceptBadge label="Not built yet" />
          </View>
        ) : null}
      </View>

      {/* Steps */}
      <SectionHeader title="Steps" />
      <Card padded={false}>
        <Row
          icon={DISCIPLINE_ICON[session.discipline] ?? 'run'}
          title={session.title}
          detail={`${INTENSITY_LABEL[session.intensity]} · ${cap(session.discipline)}${session.distanceKm != null ? ` · ${session.distanceKm} km` : ''}`}
          trailing={<Text style={[type.subhead, type.number, { color: color.secondary }]}>{`${session.minutes} min`}</Text>}
          last
        />
      </Card>

      {/* Fuel */}
      <SectionHeader title="Fuel" />
      <Card>
        <View style={styles.kv}>
          <FuelClassPill fuelClass={fuel.fuelClass} />
          <Footnote>never calories</Footnote>
        </View>
        <Headline>{`${FUEL_CLASS_LABEL[fuel.fuelClass]} · ${fuel.classReason}`}</Headline>
        <Body muted style={type.number}>{`Today ${fuel.dailyCarbsGPerKg[0]}–${fuel.dailyCarbsGPerKg[1]} g carbohydrate and ${fuel.dailyProteinGPerKg} g protein per kg.`}</Body>
      </Card>
      <Card padded={false} style={{ gap: 0 }}>
        <FuelRow icon={FUEL_ICON.before} label="Before" text={formatLine(fuel, 'before')} note={[fuel.before.note, caffeine].filter(Boolean).join(' ')} />
        <FuelRow icon={FUEL_ICON.during} label="During" text={formatLine(fuel, 'during')} note={fuel.during.note} />
        <FuelRow icon={FUEL_ICON.after} label="After" text={formatLine(fuel, 'after')} note={fuel.after.note} last />
      </Card>
      {fuel.relative ? <Footnote style={styles.foot}>Shown per kg body mass, no totals.</Footnote> : null}

      {/* Recipes */}
      <SectionHeader title="Recipe ideas" />
      <Card padded={false} style={{ gap: 0 }}>
        {recipes.map((m, i) => (
          <RecipeRow key={`${m.slot}-${m.recipe.id}`} match={m} last={i === recipes.length - 1} />
        ))}
        {recipes.length === 0 ? (
          <View style={{ padding: space.lg }}>
            <Body muted>No recipe fits your filters for this session.</Body>
          </View>
        ) : null}
        <View style={styles.cardFoot}>
          <ConceptBadge label="falkemedia recipes · mock data" />
        </View>
      </Card>
      <Footnote style={styles.foot}>Your allergens, diet and dislikes are always filtered.</Footnote>

      <FuelingLabBlock session={session} isRace={fuel.isRace} />

      {/* Why */}
      <SectionHeader title="Why this session" />
      <Card>
        <Body>{'Every number comes from the fuel rules in code, not from the model. Rules are sourced, not yet expert-reviewed; product_choice marks thresholds we set ourselves.'}</Body>
        <Eyebrow>Fuel sources</Eyebrow>
        <SourceChips ids={fuelSourceIds(fuel)} />
        {session.sourceIds.length > 0 ? (
          <>
            <Eyebrow>Session sources</Eyebrow>
            <SourceChips ids={session.sourceIds} />
          </>
        ) : null}
        <Footnote>Approved for testing · expert review pending</Footnote>
      </Card>
    </Screen>
  );
}

/** Stack top bar: back chevron, centred title, optional accent action on the right. */
function TopBar({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.top}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={10} style={styles.topSide}>
        <Icon name="back" size={22} tint={color.accent} />
        <Text style={[type.body, { color: color.accent }]}>Back</Text>
      </Pressable>
      <Text accessibilityRole="header" style={[type.headline, { color: color.text }]}>
        {title}
      </Text>
      <View style={[styles.topSide, { justifyContent: 'flex-end' }]}>
        {action ? (
          <Pressable accessibilityRole="button" accessibilityLabel={action.label} onPress={action.onPress} hitSlop={10}>
            <Text style={[type.headline, { color: color.accent }]}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function SourceChips({ ids }: { ids: PlannedSession['sourceIds'] }) {
  return (
    <View style={styles.chips}>
      {ids.map((s) => (
        <View key={s} style={styles.src}>
          <Text style={[type.caption, type.number, { color: color.secondary }]}>{s}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  topSide: { flexDirection: 'row', alignItems: 'center', gap: 2, minWidth: 80, minHeight: 44 },
  text: { paddingHorizontal: space.xs, gap: space.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  keyPill: { alignSelf: 'flex-start', backgroundColor: color.accent, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: space.xs },
  stats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statLine: { width: 1, alignSelf: 'stretch', backgroundColor: color.hairline },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  foot: { paddingHorizontal: space.lg, marginTop: -space.sm },
  cardFoot: { padding: space.lg, paddingTop: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  src: { backgroundColor: color.raised, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: space.xs },
});
