import { StyleSheet, Text, View } from 'react-native';

import { Card, H2, Footnote } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { addDays, mondayOf } from '@/domain/plan/rules';
import type { Discipline, ISODate, PlannedSession } from '@/domain/types';
import { color, type } from '@/theme/tokens';

const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAME = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DISCIPLINE_SHORT: Record<Discipline, string> = {
  run: 'Run',
  ride: 'Ride',
  swim: 'Swim',
  strength: 'Str',
  hyrox: 'HYX',
  mobility: 'Mob',
  rest: 'Rest',
};

/**
 * This week (artboard Today): seven day dots. Done = accent check, today = accent ring,
 * planned = filled track, rest = small muted dot.
 */
export function WeekStrip({ sessions, today }: { sessions: PlannedSession[]; today: ISODate }) {
  const monday = mondayOf(today);
  const byDate = new Map(sessions.map((s) => [s.date, s]));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const planned = days.filter((d) => byDate.has(d)).length;
  const done = days.filter((d) => byDate.get(d)?.status === 'done').length;
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.header}>
        <H2>This week</H2>
        <Footnote style={type.number}>{`${done} of ${planned} done`}</Footnote>
      </View>
      <Card>
        <View style={styles.row}>
          {days.map((d, i) => {
            const s = byDate.get(d);
            const isToday = d === today;
            const isDone = s?.status === 'done';
            const state = isDone ? 'done' : s ? `${s.title}, ${s.minutes} minutes` : 'rest';
            return (
              <View key={d} style={styles.day} accessible accessibilityLabel={`${DAY_NAME[i]}${isToday ? ', today' : ''}: ${state}`}>
                <Text style={[type.caption, { color: isToday ? color.text : color.secondary, fontWeight: isToday ? '700' : '500' }]}>{DAY[i]}</Text>
                <View
                  style={[
                    styles.dot,
                    isDone && { backgroundColor: color.accent },
                    !isDone && isToday && { borderWidth: 2, borderColor: color.accent },
                    !isDone && !isToday && s && { backgroundColor: color.track },
                  ]}
                >
                  {isDone ? <Icon name="check" size={15} tint={color.onAccent} /> : null}
                  {!s && !isToday ? <View style={styles.rest} /> : null}
                </View>
              </View>
            );
          })}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 },
  row: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rest: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.muted },
});
