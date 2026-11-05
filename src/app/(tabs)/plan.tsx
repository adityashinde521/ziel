import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DISCIPLINE_ICON, Icon } from '@/components/Icon';
import { Body, Button, Card, Divider, Eyebrow, Footnote, H1, H2, Headline, IconTile, Screen } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore } from '@/data/profileStore';
import { EVENT_NAMES } from '@/domain/plan/engine';
import { addDays, daysBetween, localISODate, mondayOf } from '@/domain/plan/rules';
import type { ISODate, Phase, Plan, PlannedSession } from '@/domain/types';
import { hoursMinutes, INTENSITY_WORD, phaseWord } from '@/features/today_decision/copy';
import { RoadChart } from '@/features/today_decision/RoadChart';
import { planWeeks, shortDate, weekNumber, weekRange, type PlanWeek } from '@/features/today_decision/road';
import { color, radius, size, space, type } from '@/theme/tokens';

const DAY = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const DAY_NAME = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Positive framing (handoff §6.8): skipped shows as "adapted", never "missed". */
const STATUS_WORD: Record<PlannedSession['status'], string> = { planned: '', done: 'Done', adapted: 'Adapted', skipped: 'Adapted' };
const PHASE_FOCUS: Record<Phase, string> = {
  base: 'Easy volume and the habit of training: the foundation every later week stands on.',
  build: 'Longer sessions and the first key workouts close to race effort.',
  peak: 'Race-specific sessions at their hardest; recovery matters most now.',
  taper: 'Less volume, same sharpness: you arrive at the start fresh.',
  race: 'Race week: short, sharp and rested.',
};

/** h:mm for the week counters ("0:47 of 6:20 hours"). */
function hm(min: number): string {
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
}

/** Plan (artboards PlanWeek, PlanRoad): Week / Road to race. Change flow and session detail are other routes. */
export default function PlanScreen() {
  const plan = useStore(planStore).current;
  const today = localISODate();
  const [tab, setTab] = useState<'week' | 'road'>('week');
  const [offset, setOffset] = useState(0);

  if (!plan) {
    return (
      <Screen>
        <H1>Plan</H1>
        <Body muted>Finish onboarding to get your plan.</Body>
      </Screen>
    );
  }

  return (
    <Screen>
      <H1 style={{ paddingHorizontal: space.xs }}>Plan</H1>
      <Segmented
        value={tab}
        options={[
          { value: 'week', label: 'Week' },
          { value: 'road', label: 'Road to race' },
        ]}
        onChange={setTab}
      />
      {tab === 'week' ? (
        <WeekView plan={plan} today={today} offset={offset} setOffset={setOffset} />
      ) : (
        <RoadView
          plan={plan}
          today={today}
          onWeek={(monday) => {
            setOffset(daysBetween(mondayOf(today), monday) / 7);
            setTab('week');
          }}
        />
      )}
      {plan.feasibilityNote ? <Footnote style={{ paddingHorizontal: space.lg }}>{plan.feasibilityNote}</Footnote> : null}
    </Screen>
  );
}

/* ───────── Week ───────── */

function WeekView({
  plan,
  today,
  offset,
  setOffset,
}: {
  plan: Plan;
  today: ISODate;
  offset: number;
  setOffset: (f: (o: number) => number) => void;
}) {
  const firstMonday = mondayOf(plan.anchorDate);
  const lastMonday = mondayOf(plan.raceDate);
  const monday = addDays(mondayOf(today), offset * 7);
  const weekNo = weekNumber(plan, monday);
  const total = weekNumber(plan, plan.raceDate);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const byDate = new Map(plan.sessions.map((s) => [s.date, s]));
  const week = days.map((d) => byDate.get(d)).filter((s): s is PlannedSession => !!s);
  const done = week.filter((s) => s.status === 'done');
  const keys = week.filter((s) => s.key);
  const phase = week[0]?.phase;
  const canPrev = monday > firstMonday;
  const canNext = monday < lastMonday;
  const inPlan = weekNo >= 1 && weekNo <= total;
  const changeFrom = monday > today ? monday : today;

  return (
    <>
      <View style={styles.nav}>
        <RoundArrow icon="back" label="Previous week" disabled={!canPrev} onPress={() => setOffset((o) => o - 1)} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Headline style={type.number}>{`${inPlan ? `Week ${weekNo}` : 'Outside the plan'} · ${weekRange(monday)}`}</Headline>
          <Footnote style={type.number}>
            {[phaseWord(phase), `${week.length} session${week.length === 1 ? '' : 's'}`, `${keys.length} key`].filter(Boolean).join(' · ')}
          </Footnote>
        </View>
        <RoundArrow icon="chevron" label="Next week" disabled={!canNext} onPress={() => setOffset((o) => o + 1)} />
      </View>

      <Card style={{ padding: space.xl }}>
        <View style={styles.stats}>
          <BigStat value={String(done.length)} unit={`of ${week.length}`} label="done" />
          <BigStat value={hm(done.reduce((a, s) => a + s.minutes, 0))} label={`of ${hm(week.reduce((a, s) => a + s.minutes, 0))} hours`} />
          <BigStat value={String(keys.filter((s) => s.status === 'done').length)} unit={`of ${keys.length}`} label="key sessions" />
        </View>
      </Card>

      {changeFrom < plan.raceDate ? (
        <Button
          label="I'm away, ill or short on time"
          kind="secondary"
          onPress={() => router.push({ pathname: '/change', params: { date: changeFrom } } as never)}
        />
      ) : null}

      <Card padded={false} style={{ gap: 0 }}>
        {days.map((d, i) => (
          <DayRow key={d} date={d} dayIndex={i} session={byDate.get(d)} today={today} raceDate={plan.raceDate} last={i === 6} />
        ))}
      </Card>
      <Footnote style={{ paddingHorizontal: space.lg }}>Tap a day to open it. Change moves, shortens or eases it; plan rules check every move.</Footnote>
    </>
  );
}

function DayRow({
  date,
  dayIndex,
  session: s,
  today,
  raceDate,
  last,
}: {
  date: ISODate;
  dayIndex: number;
  session: PlannedSession | undefined;
  today: ISODate;
  raceDate: ISODate;
  last: boolean;
}) {
  const isToday = date === today;
  const train = s && s.intensity !== 'rest' && s.minutes > 0 ? s : undefined;
  const status = train ? STATUS_WORD[train.status] : '';
  const dayNo = Number(date.slice(8));
  const detail = train ? `${train.minutes} min · ${INTENSITY_WORD[train.intensity]}${status && train.status !== 'done' ? ` · ${status}` : ''}` : 'Walk or nothing';
  const canChange = date >= today && date < raceDate;
  const label = `${DAY_NAME[dayIndex]} ${dayNo}${isToday ? ', today' : ''}: ${
    train ? `${train.title}, ${train.minutes} minutes, ${INTENSITY_WORD[train.intensity]}${train.key ? ', key session' : ''}${status ? `, ${status}` : ''}` : 'rest'
  }`;

  const body = (
    <>
      <View style={styles.dayCol}>
        <Text style={[type.caption, { color: color.secondary, fontWeight: '600' }]}>{DAY[dayIndex]}</Text>
        <Text style={[type.headline, type.number, { color: isToday ? color.accent : color.text }]}>{dayNo}</Text>
      </View>
      <IconTile name={train ? (DISCIPLINE_ICON[train.discipline] ?? 'pulse') : 'rest'} tint={train ? color.text : color.muted} />
      <View style={{ flex: 1, gap: 2, paddingVertical: 10 }}>
        <Text numberOfLines={1} style={[type.subhead, { color: train ? color.text : color.secondary, fontWeight: train ? '600' : '400' }]}>
          {train ? train.title : 'Rest'}
        </Text>
        <Footnote numberOfLines={1} style={type.number}>
          {detail}
        </Footnote>
      </View>
      {train?.key || isToday ? (
        <Text style={[type.caption, { color: color.accent, fontWeight: '700' }]}>{[train?.key ? 'KEY' : null, isToday ? 'TODAY' : null].filter(Boolean).join(' · ')}</Text>
      ) : null}
      {train?.status === 'done' ? (
        <View style={styles.doneDot}>
          <Icon name="check" size={14} tint={color.onAccent} />
        </View>
      ) : null}
    </>
  );

  return (
    <View style={styles.dayRow}>
      {train ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => router.push({ pathname: '/session/[id]', params: { id: train.id } } as never)}
          style={({ pressed }) => [styles.dayMain, pressed && { opacity: 0.7 }]}
        >
          {body}
        </Pressable>
      ) : (
        <View style={styles.dayMain} accessible accessibilityLabel={label}>
          {body}
        </View>
      )}
      {canChange ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Change ${DAY_NAME[dayIndex]}`}
          onPress={() => router.push({ pathname: '/change', params: { date } } as never)}
          hitSlop={8}
          style={styles.change}
        >
          <Text style={[type.footnote, { color: color.accent, fontWeight: '600' }]}>Change</Text>
        </Pressable>
      ) : null}
      {!last ? <View style={styles.dayLine} /> : null}
    </View>
  );
}

/* ───────── Road to race ───────── */

function RoadView({ plan, today, onWeek }: { plan: Plan; today: ISODate; onWeek: (monday: ISODate) => void }) {
  const weeks = planWeeks(plan);
  const current = weekNumber(plan, today);
  const daysToRace = daysBetween(today, plan.raceDate);
  const weeksToGo = Math.floor(daysToRace / 7);
  const togo =
    daysToRace < 0 ? 'Race done' : daysToRace === 0 ? 'Race day' : weeksToGo >= 2 ? `${weeksToGo} weeks to go` : `${daysToRace} day${daysToRace === 1 ? '' : 's'} to go`;

  // Consecutive phase blocks for the phase strip.
  const blocks: { phase: Phase; from: number; to: number }[] = [];
  for (const w of weeks) {
    if (!w.phase) continue;
    const lastBlock = blocks[blocks.length - 1];
    if (lastBlock && lastBlock.phase === w.phase) lastBlock.to = w.no;
    else blocks.push({ phase: w.phase, from: w.no, to: w.no });
  }
  const now = blocks.find((b) => current >= b.from && current <= b.to) ?? (current < 1 ? blocks[0] : blocks[blocks.length - 1]);

  return (
    <>
      <View style={{ paddingHorizontal: space.xs, gap: space.xs }}>
        <H2>{`${EVENT_NAMES[plan.event]} · ${shortDate(plan.raceDate)}`}</H2>
        <Body muted style={type.number}>
          {togo}
        </Body>
      </View>

      <Card style={{ padding: space.xl, gap: space.lg }}>
        <View style={styles.phases}>
          {blocks.map((b) => {
            const on = b === now;
            return (
              <View
                key={`${b.phase}-${b.from}`}
                accessible
                accessibilityLabel={`${phaseWord(b.phase)}, weeks ${b.from} to ${b.to}${on ? ', now' : ''}`}
                style={[styles.phase, { flex: b.to - b.from + 1, backgroundColor: on ? color.accent : color.raised }]}
              >
                <Text numberOfLines={1} style={[type.footnote, { color: on ? color.onAccent : color.text, fontWeight: '600' }]}>
                  {phaseWord(b.phase)}
                </Text>
              </View>
            );
          })}
        </View>
        {now ? (
          <>
            <Divider />
            <Eyebrow style={type.number}>{`${phaseWord(now.phase)} · weeks ${now.from}–${now.to}`}</Eyebrow>
            <Body>{PHASE_FOCUS[now.phase]}</Body>
          </>
        ) : null}
      </Card>

      <View style={{ gap: space.sm }}>
        <H2 style={{ paddingHorizontal: space.xs }}>Training load by week</H2>
        <Card style={{ padding: space.xl, gap: space.lg }}>
          <RoadChart plan={plan} today={today} />
          <Footnote>Minutes planned per week. Down weeks and the taper show as shape.</Footnote>
        </Card>
      </View>

      <View style={{ gap: space.sm }}>
        <H2 style={{ paddingHorizontal: space.xs }}>Weeks</H2>
        <Card padded={false} style={{ gap: 0 }}>
          {weeks.map((w, i) => (
            <WeekRow key={w.no} week={w} current={w.no === current} today={today} last={i === weeks.length - 1} onPress={() => onWeek(w.monday)} />
          ))}
        </Card>
        <Footnote style={{ paddingHorizontal: space.lg }}>Squares: done · today · adapted (outlined) · planned.</Footnote>
      </View>
    </>
  );
}

function WeekRow({ week, current, today, last, onPress }: { week: PlanWeek; current: boolean; today: ISODate; last: boolean; onPress: () => void }) {
  const done = week.sessions.filter((s) => s.status === 'done').length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Week ${week.no}, ${phaseWord(week.phase)}${current ? ', this week' : ''}: ${done} of ${week.sessions.length} done, ${hoursMinutes(week.minutes)} planned`}
      onPress={onPress}
      style={({ pressed }) => [styles.weekRow, pressed && { opacity: 0.7 }]}
    >
      <Text style={[type.subhead, type.number, { color: color.text, flex: 1 }]}>
        {`W${week.no} `}
        <Text style={[type.footnote, { color: color.secondary }]}>{`· ${phaseWord(week.phase)}${current ? ' · this week' : ''}`}</Text>
      </Text>
      <View style={styles.squares}>
        {week.sessions.map((s) => {
          const isToday = s.date === today && s.status !== 'done';
          const adapted = s.status === 'adapted' || s.status === 'skipped';
          return (
            <View
              key={s.id}
              style={[
                styles.square,
                {
                  backgroundColor: s.status === 'done' ? color.text : isToday ? color.accent : color.track,
                  borderWidth: adapted ? 1 : 0,
                  borderColor: color.muted,
                },
              ]}
            />
          );
        })}
      </View>
      <Icon name="chevron" size={16} tint={color.muted} />
      {!last ? <View style={[styles.dayLine, { left: space.lg }]} /> : null}
    </Pressable>
  );
}

/* ───────── Small local parts ───────── */

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.seg} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segItem, on && styles.segOn]}
          >
            <Text style={[type.footnote, { color: color.text, fontWeight: on ? '600' : '500' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function RoundArrow({ icon, label, disabled, onPress }: { icon: 'back' | 'chevron'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.arrow, { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={18} tint={color.text} />
    </Pressable>
  );
}

function BigStat({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={[type.title, type.number, { color: color.text }]}>
        {value}
        {unit ? <Text style={[type.subhead, { color: color.secondary }]}>{` ${unit}`}</Text> : null}
      </Text>
      <Footnote style={type.number}>{label}</Footnote>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  arrow: { width: size.chip, height: size.chip, borderRadius: radius.chip, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: space.md },
  dayRow: { flexDirection: 'row', alignItems: 'center', minHeight: size.row, paddingHorizontal: space.lg, gap: space.md, position: 'relative' },
  dayMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  dayCol: { width: 36, alignItems: 'center' },
  doneDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  change: { minHeight: 32, justifyContent: 'center' },
  dayLine: { position: 'absolute', left: 70, right: 0, bottom: 0, height: 1, backgroundColor: color.hairline },
  phases: { flexDirection: 'row', gap: 3 },
  phase: { height: 34, borderRadius: radius.tile, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.lg, position: 'relative' },
  squares: { flexDirection: 'row', gap: 3 },
  square: { width: 10, height: 10, borderRadius: 2 },
  seg: { flexDirection: 'row', padding: 2, borderRadius: 11, backgroundColor: color.track },
  segItem: { flex: 1, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: color.card },
});
