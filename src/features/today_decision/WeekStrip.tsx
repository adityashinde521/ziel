import { StyleSheet, Text, View } from 'react-native';

import { Caption, Card } from '@/components/ui';
import { addDays, mondayOf } from '@/domain/plan/rules';
import type { Discipline, ISODate, PlannedSession } from '@/domain/types';
import { color, radius, space, type } from '@/theme/tokens';

const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const DISCIPLINE_SHORT: Record<Discipline, string> = {
  run: 'Run',
  ride: 'Ride',
  swim: 'Swim',
  strength: 'Str',
  hyrox: 'HYX',
  mobility: 'Mob',
  rest: 'Rest',
};

/** This week, Monday to Sunday: discipline and minutes per day; today outlined. */
export function WeekStrip({ sessions, today }: { sessions: PlannedSession[]; today: ISODate }) {
  const monday = mondayOf(today);
  const byDate = new Map(sessions.map((s) => [s.date, s]));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const planned = days.filter((d) => byDate.has(d)).length;
  const done = days.filter((d) => byDate.get(d)?.status === 'done').length;
  return (
    <Card>
      <Caption>{`This week · ${done} of ${planned} done`}</Caption>
      <View style={styles.row}>
        {days.map((d, i) => {
          const s = byDate.get(d);
          const isToday = d === today;
          return (
            <View
              key={d}
              accessibilityLabel={`${d}: ${s ? `${s.title}, ${s.minutes} minutes` : 'rest'}`}
              style={[styles.cell, { borderColor: isToday ? color.accent : color.hairline, backgroundColor: s?.key ? color.accentTint : color.card }]}
            >
              <Text style={[type.caption, { color: color.secondary }]}>{DAY[i]}</Text>
              <Text style={[type.caption, { color: color.text }]}>{s ? DISCIPLINE_SHORT[s.discipline] : '·'}</Text>
              <Text style={[type.caption, type.number, { color: color.text }]}>{s ? `${s.minutes}′` : ''}</Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs },
  cell: { flex: 1, borderWidth: 1, borderRadius: radius.sm, alignItems: 'center', paddingVertical: space.sm, gap: 2 },
});
