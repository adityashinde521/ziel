import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { color, radius, size, space, type } from '@/theme/tokens';

import { ONBOARDING_EN as S } from './strings';

/** Month calendar for race day (artboard OnDate). Dates are ISO `YYYY-MM-DD`; maths in UTC so time zones never shift a day. */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parts(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { y: y!, m: m! - 1, d: d! };
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "Sunday, 26 April 2027". */
export function longDate(isoDate: string): string {
  const { y, m, d } = parts(isoDate);
  const wd = new Date(Date.UTC(y, m, d)).getUTCDay();
  return `${WEEKDAYS[wd]}, ${d} ${MONTHS[m]} ${y}`;
}

export function MonthCalendar({ value, min, onChange }: { value: string; min: string; onChange: (iso: string) => void }) {
  const sel = parts(value);
  const [view, setView] = useState({ y: sel.y, m: sel.m });
  const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
  const lead = (first + 6) % 7; // Monday first
  const daysIn = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const minP = parts(min);
  const canPrev = view.y > minP.y || (view.y === minP.y && view.m > minP.m);
  const shift = (delta: number) =>
    setView((v) => {
      const m = v.m + delta;
      return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 };
    });

  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.head}>
        <Text style={[type.headline, { color: color.text }]}>
          {MONTHS[view.m]} {view.y}
        </Text>
        <View style={{ flexDirection: 'row', gap: space.lg }}>
          <Pressable accessibilityRole="button" accessibilityLabel={S.prevMonth} accessibilityState={{ disabled: !canPrev }} disabled={!canPrev} onPress={() => shift(-1)} hitSlop={10}>
            <Icon name="back" size={20} tint={canPrev ? color.accent : color.muted} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={S.nextMonth} onPress={() => shift(1)} hitSlop={10}>
            <Icon name="chevron" size={20} tint={color.accent} />
          </Pressable>
        </View>
      </View>
      <View style={styles.grid}>
        {S.dayShort.map((d, i) => (
          <View key={`h${i}`} style={styles.cell}>
            <Text style={[type.caption, { color: color.secondary, fontWeight: '600' }]}>{d}</Text>
          </View>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <View key={`e${i}`} style={styles.cell} />;
          const date = iso(view.y, view.m, d);
          const past = date <= min;
          const on = date === value;
          return (
            <View key={date} style={styles.cell}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${d} ${MONTHS[view.m]}`}
                accessibilityState={{ selected: on, disabled: past }}
                disabled={past}
                onPress={() => onChange(date)}
                style={[styles.day, on && { backgroundColor: color.accent }]}
              >
                <Text style={[type.subhead, type.number, { color: on ? color.onAccent : past ? color.muted : color.text, fontWeight: on ? '700' : '400' }]}>{d}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', justifyContent: 'center', paddingVertical: 1 },
  day: { width: size.chip, height: size.chip, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center' },
});
