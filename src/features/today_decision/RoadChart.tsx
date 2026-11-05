import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import type { ISODate, Plan } from '@/domain/types';
import { color, type } from '@/theme/tokens';

import { planWeeks, weekNumber } from './road';

const HEIGHT = 96;

/**
 * Road to race day (artboards Today / PlanRoad): one bar per week, height = planned minutes.
 * Past weeks in secondary, this week in accent, weeks ahead in track. Text and accent only.
 */
export function RoadChart({ plan, today }: { plan: Plan; today: ISODate }) {
  const weeks = planWeeks(plan);
  const current = weekNumber(plan, today);
  const max = Math.max(1, ...weeks.map((w) => w.minutes));
  const inPlan = current >= 1 && current <= weeks.length;
  return (
    <View
      style={{ gap: 6 }}
      accessible
      accessibilityLabel={`Planned minutes per week, ${weeks.length} weeks${inPlan ? `, you are in week ${current}` : ''}`}
    >
      <View style={styles.bars}>
        {weeks.map((w) => (
          <View key={w.no} style={styles.slot}>
            <View
              style={[
                styles.bar,
                {
                  height: Math.max(4, Math.round((w.minutes / max) * HEIGHT)),
                  backgroundColor: w.no === current ? color.accent : w.no < current ? color.secondary : color.track,
                },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.labels}>
        <Text style={[type.caption, type.number, { color: color.secondary }]}>Week 1</Text>
        {inPlan ? (
          <Text style={[type.caption, type.number, { color: color.accent, fontWeight: '600' }]}>{`▲ you are here · week ${current}`}</Text>
        ) : null}
        <View style={styles.race}>
          <Icon name="flag" size={14} tint={color.text} />
          <Text style={[type.caption, { color: color.secondary }]}>Race</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: HEIGHT },
  slot: { flex: 1, height: HEIGHT, justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  race: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
