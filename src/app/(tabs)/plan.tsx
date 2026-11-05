import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Caption, Card, H1, Screen } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore } from '@/data/profileStore';
import { EVENT_NAMES } from '@/domain/plan/engine';
import { addDays, daysBetween, localISODate, mondayOf } from '@/domain/plan/rules';
import type { Intensity, PlannedSession } from '@/domain/types';
import { DISCIPLINE_SHORT } from '@/features/today_decision/WeekStrip';
import { color, radius, space, type } from '@/theme/tokens';

const DAY = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const INTENSITY_WORD: Record<Intensity, string> = { rest: 'rest', easy: 'easy', moderate: 'steady', hard: 'hard', race: 'race' };
/** Positive framing (handoff §6.8): skipped shows as "adapted", never "missed". */
const STATUS_WORD: Record<PlannedSession['status'], string> = { planned: '', done: 'Done', adapted: 'Adapted', skipped: 'Adapted' };

function hm(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}:${String(m).padStart(2, '0')} h` : `${m} min`;
}

/** Plan: week view (handoff §6.4). Change flow and session detail are other streams' routes. */
export default function PlanScreen() {
  const plan = useStore(planStore).current;
  const today = localISODate();
  const [offset, setOffset] = useState(0);

  if (!plan) {
    return (
      <Screen>
        <H1>Plan</H1>
        <Body muted>Finish onboarding to get your plan.</Body>
      </Screen>
    );
  }

  const thisMonday = mondayOf(today);
  const firstMonday = mondayOf(plan.anchorDate);
  const lastMonday = mondayOf(plan.raceDate);
  const monday = addDays(thisMonday, offset * 7);
  const weekNo = daysBetween(firstMonday, monday) / 7 + 1;
  const totalWeeks = daysBetween(firstMonday, lastMonday) / 7 + 1;
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const byDate = new Map(plan.sessions.map((s) => [s.date, s]));
  const week = days.map((d) => byDate.get(d)).filter((s): s is PlannedSession => !!s);
  const done = week.filter((s) => s.status === 'done');
  const keys = week.filter((s) => s.key);
  const phase = week[0]?.phase;
  const canPrev = monday > firstMonday;
  const canNext = monday < lastMonday;

  return (
    <Screen>
      <H1>Plan</H1>
      <View style={styles.nav}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous week" disabled={!canPrev} onPress={() => setOffset((o) => o - 1)} hitSlop={12}>
          <Text style={[type.title, { color: canPrev ? color.accent : color.muted }]}>‹</Text>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={[type.headline, { color: color.text }]}>
            {weekNo >= 1 && weekNo <= totalWeeks ? `Week ${weekNo} of ${totalWeeks}` : 'Outside the plan'}
          </Text>
          <Caption>{`${monday} – ${addDays(monday, 6)}${phase ? ` · ${phase}` : ''}`}</Caption>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Next week" disabled={!canNext} onPress={() => setOffset((o) => o + 1)} hitSlop={12}>
          <Text style={[type.title, { color: canNext ? color.accent : color.muted }]}>›</Text>
        </Pressable>
      </View>

      <Card>
        <Text style={[type.body, type.number, { color: color.text }]}>
          {`${done.length} of ${week.length} done · ${hm(done.reduce((a, s) => a + s.minutes, 0))} of ${hm(week.reduce((a, s) => a + s.minutes, 0))} · ${keys.filter((s) => s.status === 'done').length} of ${keys.length} key`}
        </Text>
        <Caption>{`${EVENT_NAMES[plan.event]} · ${plan.raceDate}`}</Caption>
      </Card>

      {days.map((d, i) => {
        const s = byDate.get(d);
        const isToday = d === today;
        return (
          <View key={d} style={[styles.row, { borderColor: isToday ? color.accent : color.hairline }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={s ? `${DAY[i]} ${d}: ${s.title}, ${s.minutes} minutes, ${INTENSITY_WORD[s.intensity]}${s.key ? ', key session' : ''}` : `${DAY[i]} ${d}: rest`}
              style={{ flex: 1, gap: 2 }}
              disabled={!s}
              onPress={() => s && router.push({ pathname: '/session/[id]', params: { id: s.id } } as never)}
            >
              <Caption>{`${DAY[i]} ${d.slice(8)}${isToday ? ' · TODAY' : ''}${s?.key ? ' · KEY' : ''}`}</Caption>
              {s ? (
                <>
                  <Text style={[type.headline, { color: color.text }]}>{s.title}</Text>
                  <Text style={[type.caption, type.number, { color: color.secondary }]}>
                    {`${DISCIPLINE_SHORT[s.discipline]} · ${s.minutes} min${s.distanceKm ? ` · ${s.distanceKm.toFixed(1)} km` : ''} · ${INTENSITY_WORD[s.intensity]}${STATUS_WORD[s.status] ? ` · ${STATUS_WORD[s.status]}` : ''}`}
                  </Text>
                </>
              ) : (
                <Text style={[type.headline, { color: color.secondary }]}>Rest · walk or nothing</Text>
              )}
            </Pressable>
            {d >= today && d < plan.raceDate && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Change ${DAY[i]}`}
                onPress={() => router.push({ pathname: '/change', params: { date: d } } as never)}
                style={styles.change}
              >
                <Text style={[type.caption, { color: color.accent }]}>Change</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      {plan.feasibilityNote ? <Body muted>{plan.feasibilityNote}</Body> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.card, borderRadius: radius.md, borderWidth: 1, padding: space.md },
  change: { borderRadius: radius.pill, borderWidth: 1, borderColor: color.accent, paddingHorizontal: space.md, paddingVertical: space.xs },
});
