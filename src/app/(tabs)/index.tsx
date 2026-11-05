import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Eyebrow, Footnote, H1, Screen, SectionHeader } from '@/components/ui';
import { checkinStore, decisionStore } from '@/data/checkinStore';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import { buildPlan } from '@/domain/plan/engine';
import { localISODate } from '@/domain/plan/rules';
import type { CheckIn, HealthSnapshot, PlannedSession, ReadinessResult } from '@/domain/types';
import { SessionFuelCard } from '@/features/session_fuel';
import { CheckInSheet } from '@/features/today_decision/CheckInSheet';
import { countdownHeadline, hoursMinutes, phaseWord } from '@/features/today_decision/copy';
import { phraseDecision, runDecision, type Phrase } from '@/features/today_decision/decide';
import { DecisionCard } from '@/features/today_decision/DecisionCard';
import { RoadChart } from '@/features/today_decision/RoadChart';
import { planWeeks, totalWeeks, weekNumber } from '@/features/today_decision/road';
import { CheckInChips, HealthLaterLine, TodayCard } from '@/features/today_decision/TodayCard';
import { WeekStrip } from '@/features/today_decision/WeekStrip';
import { color, space, type } from '@/theme/tokens';

/** Health Connect is not wired yet (stream G): the decision uses the check-in only. */
const NO_HEALTH: HealthSnapshot = {};

/**
 * Accepting today's call writes the easier session into the plan (status "adapted") and keeps the
 * previous plan for Undo, the same way a plan change does. Readiness only ever makes a day easier.
 */
function applyDecisionToPlan(adjusted: PlannedSession | undefined): void {
  if (!adjusted) return;
  planStore.set((state) => {
    if (!state.current) return state;
    const sessions = state.current.sessions.map((s) => (s.id === adjusted.id ? { ...adjusted, status: 'adapted' as const } : s));
    return { previous: state.current, current: { ...state.current, sessions, version: state.current.version + 1 } };
  });
}

export default function TodayScreen() {
  const profile = useStore(profileStore);
  const planState = useStore(planStore);
  const checkins = useStore(checkinStore);
  const decisions = useStore(decisionStore);
  const today = localISODate();
  const plan = planState.current;
  const checkIn = checkins[today];
  const session = plan?.sessions.find((s) => s.date === today);
  const isRestDay = !session || session.discipline === 'rest';

  const [sheet, setSheet] = useState<'tired' | 'sore' | null>(null);
  const [decision, setDecision] = useState<{ for: CheckIn; result: ReadinessResult; phrase?: Phrase } | null>(null);

  // A profile without a plan (e.g. after an app update): build it once.
  useEffect(() => {
    if (profile && !plan) planStore.set((p) => ({ current: buildPlan(profile, today), previous: p.previous }));
  }, [profile, plan, today]);

  useEffect(() => {
    let alive = true;
    if (!profile || !checkIn) return;
    (async () => {
      const result = await runDecision(checkIn, NO_HEALTH, session, profile);
      if (!alive) return;
      setDecision({ for: checkIn, result });
      const phrase = await phraseDecision(result, session);
      if (alive) setDecision({ for: checkIn, result, phrase });
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [profile, checkIn, session]);

  const current = decision && decision.for === checkIn ? decision : null;
  const result = current?.result ?? null;
  const phrase = current?.phrase ?? null;

  if (!profile) return <Redirect href="/onboarding" />;

  const saveCheckIn = (c: CheckIn) => checkinStore.set((prev) => ({ ...prev, [today]: c }));
  const decided = decisions[today];

  const fuelFor = result?.adjustedSession ?? session;
  const weekNo = plan ? weekNumber(plan, today) : 0;
  const weeks = plan ? totalWeeks(plan) : 0;
  const phase = session?.phase ?? plan?.sessions.find((s) => s.date >= today)?.phase;
  const eyebrow = [
    new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
    plan && weekNo >= 1 && weekNo <= weeks ? `Week ${weekNo} of ${weeks}` : null,
    phaseWord(phase) || null,
  ]
    .filter(Boolean)
    .join(' · ');
  const thisWeek = plan ? planWeeks(plan).find((w) => w.no === weekNo) : undefined;
  const resetCheckIn = () => {
    checkinStore.set((prev) => {
      const next = { ...prev };
      delete next[today];
      return next;
    });
    decisionStore.set((prev) => {
      const next = { ...prev };
      delete next[today];
      return next;
    });
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Eyebrow style={type.number}>{eyebrow}</Eyebrow>
        <H1 style={type.number}>{countdownHeadline(plan, today)}</H1>
      </View>

      <TodayCard
        session={session}
        date={today}
        hideStart={result?.referral === 'urgent'}
        checkIn={
          !checkIn ? (
            <CheckInChips
              onGood={() => saveCheckIn({ date: today, energy: 'high', soreness: 0 })}
              onTired={() => setSheet('tired')}
              onSore={() => setSheet('sore')}
            />
          ) : !result ? (
            <Footnote>Working out today’s call…</Footnote>
          ) : null
        }
        decision={
          result ? (
            <View style={{ gap: space.sm }}>
              <DecisionCard result={result} planned={session} explanation={phrase?.text} provider={phrase?.provider}>
                {isRestDay ? (
                  <Text style={[type.footnote, { color: color.text }]}>Rest day: nothing to change. Recover well.</Text>
                ) : decided ? (
                  <Text style={[type.footnote, { color: color.text }]}>
                    {decided.accepted ? 'You took today’s call. The plan now shows the easier session.' : 'You kept the planned session.'}
                  </Text>
                ) : result.decision !== 'push' ? (
                  <View style={styles.actions}>
                    <Button
                      label="Use this"
                      onPress={() => {
                        applyDecisionToPlan(result.adjustedSession);
                        decisionStore.set((d) => ({ ...d, [today]: { decision: result.decision, accepted: true } }));
                      }}
                      style={{ flex: 1 }}
                    />
                    {result.referral !== 'urgent' && (
                      <Button
                        label="Keep the plan"
                        kind="secondary"
                        onPress={() => decisionStore.set((d) => ({ ...d, [today]: { decision: result.decision, accepted: false } }))}
                        style={{ flex: 1 }}
                      />
                    )}
                  </View>
                ) : null}
              </DecisionCard>
              <Pressable accessibilityRole="button" accessibilityLabel="Check in again" onPress={resetCheckIn} hitSlop={8} style={styles.again}>
                <Text style={[type.subhead, { color: color.accent }]}>Check in again</Text>
              </Pressable>
            </View>
          ) : null
        }
      />

      {/* Fuel follows the session Today actually recommends (downgraded if readiness said so). */}
      {fuelFor && fuelFor.discipline !== 'rest' ? <SessionFuelCard session={fuelFor} /> : null}

      <HealthLaterLine />

      {plan ? (
        <View style={styles.stack}>
          <SectionHeader title="Road to race day" action="Plan" onAction={() => router.push('/plan' as never)} />
          <Card style={{ padding: space.xl, gap: space.lg }}>
            <RoadChart plan={plan} today={today} />
            {thisWeek ? (
              <Footnote style={type.number}>
                {[`Week ${thisWeek.no}`, phaseWord(thisWeek.phase), `${hoursMinutes(thisWeek.minutes)} planned`].filter(Boolean).join(' · ')}
              </Footnote>
            ) : null}
          </Card>
        </View>
      ) : null}

      {plan && <WeekStrip sessions={plan.sessions} today={today} />}
      {plan?.feasibilityNote ? <Footnote style={{ paddingHorizontal: space.lg }}>{plan.feasibilityNote}</Footnote> : null}

      <CheckInSheet
        key={sheet ?? 'closed'}
        visible={sheet !== null}
        date={today}
        start={sheet ?? 'tired'}
        onCancel={() => setSheet(null)}
        onDone={(c) => {
          setSheet(null);
          saveCheckIn(c);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.xs, gap: 2 },
  stack: { gap: space.sm },
  actions: { flexDirection: 'row', gap: 10, marginTop: space.xs },
  again: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', paddingHorizontal: space.xs },
});
