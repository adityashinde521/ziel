import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Body, Button, Caption, Card, Chip, ConceptBadge, H1, Screen } from '@/components/ui';
import { checkinStore, decisionStore } from '@/data/checkinStore';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import { buildPlan } from '@/domain/plan/engine';
import { localISODate } from '@/domain/plan/rules';
import type { CheckIn, HealthSnapshot, ReadinessResult } from '@/domain/types';
import { CheckInSheet } from '@/features/today_decision/CheckInSheet';
import { headline, sessionLine } from '@/features/today_decision/copy';
import { phraseDecision, runDecision, type Phrase } from '@/features/today_decision/decide';
import { DecisionCard } from '@/features/today_decision/DecisionCard';
import { SessionFuelCard } from '@/features/session_fuel';
import { WeekStrip } from '@/features/today_decision/WeekStrip';
import { color, space, type } from '@/theme/tokens';

/** Health Connect is not wired yet (stream G): the decision uses the check-in only. */
const NO_HEALTH: HealthSnapshot = {};

export default function TodayScreen() {
  const profile = useStore(profileStore);
  const planState = useStore(planStore);
  const checkins = useStore(checkinStore);
  const decisions = useStore(decisionStore);
  const today = localISODate();
  const plan = planState.current;
  const checkIn = checkins[today];
  const session = plan?.sessions.find((s) => s.date === today);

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

  return (
    <Screen>
      <Caption>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</Caption>
      <H1>{headline(plan, today, session)}</H1>

      {!checkIn ? (
        <Card>
          <Body>How do you feel?</Body>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Chip label="Good" onPress={() => saveCheckIn({ date: today, energy: 'high', soreness: 0 })} />
            <Chip label="Tired" onPress={() => setSheet('tired')} />
            <Chip label="Sore" onPress={() => setSheet('sore')} />
          </View>
        </Card>
      ) : result ? (
        <>
          <DecisionCard result={result} planned={session} explanation={phrase?.text} provider={phrase?.provider} />
          {decided ? (
            <Body muted>{decided.accepted ? 'You took today’s call.' : 'You kept the planned session.'}</Body>
          ) : (
            result.decision !== 'push' && (
              <View style={{ gap: space.sm }}>
                <Button label="Use this" onPress={() => decisionStore.set((d) => ({ ...d, [today]: { decision: result.decision, accepted: true } }))} />
                {result.referral !== 'urgent' && (
                  <Button
                    label="Keep the plan"
                    kind="secondary"
                    onPress={() => decisionStore.set((d) => ({ ...d, [today]: { decision: result.decision, accepted: false } }))}
                  />
                )}
              </View>
            )
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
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
            }}
          >
            <Text style={[type.body, { color: color.accent }]}>Check in again</Text>
          </Pressable>
        </>
      ) : (
        <Card>
          <Body muted>Working out today’s call…</Body>
        </Card>
      )}

      {!checkIn && (
        <Card>
          <Caption>{session?.key ? 'Key session' : 'Today'}</Caption>
          <Text style={[type.title, type.number, { color: color.text }]}>{sessionLine(session)}</Text>
        </Card>
      )}

      {(() => {
        // Fuel follows the session Today actually recommends (downgraded if readiness said so).
        const fuelFor = result?.adjustedSession ?? session;
        return fuelFor && fuelFor.discipline !== 'rest' ? <SessionFuelCard session={fuelFor} /> : null;
      })()}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <ConceptBadge label="Health Connect: later" />
        <Body muted>No wearable data yet: today’s call uses your check-in.</Body>
      </View>

      {plan && <WeekStrip sessions={plan.sessions} today={today} />}
      {plan?.feasibilityNote ? <Body muted>{plan.feasibilityNote}</Body> : null}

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
