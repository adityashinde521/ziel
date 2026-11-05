import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Card, Chip, Divider, Eyebrow, Footnote, IconTile } from '@/components/ui';
import { Icon } from '@/components/Icon';
import type { ISODate, PlannedSession } from '@/domain/types';
import { color, space, type } from '@/theme/tokens';

import { minutesLine, sessionDescription, sessionWhy } from './copy';

/**
 * Today's session card (artboard Today: key session card). Eyebrow KEY SESSION / TODAY with minutes · intensity,
 * title to the session, one line of description, the check-in or today's call, Start · Change, why-line.
 */
export function TodayCard({
  session,
  date,
  checkIn,
  decision,
  hideStart,
}: {
  session: PlannedSession | undefined;
  date: ISODate;
  /** Compact check-in chips, shown until the athlete has checked in. */
  checkIn?: ReactNode;
  /** Today's call (Push / Steady / Protect) once decided. */
  decision?: ReactNode;
  hideStart?: boolean;
}) {
  const rest = !session || session.intensity === 'rest' || session.minutes === 0;
  const openSession = () => session && router.push({ pathname: '/session/[id]', params: { id: session.id } } as never);
  const change = () => router.push({ pathname: '/change', params: { date } } as never);
  return (
    <Card style={{ padding: space.xl, gap: space.lg }}>
      <View style={styles.kv}>
        {session?.key ? (
          <Eyebrow tint={color.accent}>Key session</Eyebrow>
        ) : (
          <Eyebrow>Today</Eyebrow>
        )}
        {!rest && session ? <Footnote style={type.number}>{minutesLine(session)}</Footnote> : null}
      </View>

      <View style={{ gap: space.xs }}>
        {rest || !session ? (
          <Text accessibilityRole="header" style={[type.title, { color: color.text }]}>
            Rest day
          </Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${session.title}, open session`}
            onPress={openSession}
            style={({ pressed }) => [styles.title, pressed && { opacity: 0.7 }]}
          >
            <Text style={[type.title, { color: color.text, flex: 1 }]}>{session.title}</Text>
            <Icon name="chevron" size={16} tint={color.muted} />
          </Pressable>
        )}
        <Body muted>{sessionDescription(session)}</Body>
      </View>

      {checkIn}
      {decision}

      <View style={styles.actions}>
        {!rest && !hideStart ? <Button label="Start" onPress={openSession} style={{ flex: 1 }} /> : null}
        <Button label="Change" kind="secondary" onPress={change} style={rest || hideStart ? { flex: 1 } : undefined} />
      </View>

      {!rest && session ? <Footnote>{sessionWhy(session)}</Footnote> : null}
    </Card>
  );
}


/** "How do you feel?" as compact chips inside the session card (artboard Today, Your body row). */
export function CheckInChips({ onGood, onTired, onSore }: { onGood: () => void; onTired: () => void; onSore: () => void }) {
  return (
    <View style={{ gap: space.md }}>
      <Divider />
      <View style={styles.checkin}>
        <Text style={[type.footnote, { color: color.secondary, flexGrow: 1 }]}>How do you feel?</Text>
        <View style={styles.chips}>
          <Chip label="Good" onPress={onGood} />
          <Chip label="Tired" onPress={onTired} />
          <Chip label="Sore" onPress={onSore} />
        </View>
      </View>
    </View>
  );
}

/** Quiet line for the not-yet-wired Health Connect (replaces the "Health Connect: later" pill). */
export function HealthLaterLine() {
  return (
    <View style={styles.health} accessible accessibilityLabel="Connect Health Connect for sleep and heart rate, later. Today's call uses your check-in.">
      <IconTile name="heart" tint={color.secondary} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.subhead, { color: color.secondary }]}>
          Connect Health Connect for sleep and heart rate <Text style={{ color: color.muted }}>· later</Text>
        </Text>
        <Footnote>Today’s call uses your check-in.</Footnote>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', gap: 10 },
  checkin: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  chips: { flexDirection: 'row', gap: space.sm },
  health: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.xs },
});
