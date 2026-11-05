import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Footnote } from '@/components/ui';
import { color, radius, size, space, type } from '@/theme/tokens';

import { ONBOARDING_EN as S } from './strings';

/**
 * Onboarding building blocks (artboards docs/design/midnight-volt/On*.dc.html). Shared primitives stay in
 * src/components/ui.tsx; these are the step-specific pieces the artboards draw.
 */

/* ───────── Step frame ───────── */

/** Back chevron + thin progress bar (track, accent fill). Replaces the "N of 11" text. */
export function TopBar({ onBack, step, total }: { onBack: () => void; step: number; total: number }) {
  const pct = Math.max(0, Math.min(1, step / total));
  return (
    <View style={styles.topBar}>
      <Pressable accessibilityRole="button" accessibilityLabel={S.back} onPress={onBack} hitSlop={12} style={styles.back}>
        <Icon name="back" size={20} tint={color.accent} />
        <Text style={[type.subhead, { color: color.accent }]}>{S.back}</Text>
      </Pressable>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={S.progressLabel(step, total)}
        accessibilityValue={{ min: 0, max: total, now: step }}
        style={styles.progressTrack}
      >
        <View style={[styles.progressFill, { width: `${pct * 100}%` }]} />
      </View>
    </View>
  );
}

/** Scrolling answer area with the primary action pinned at the bottom of the screen area. */
export function StepLayout({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <View style={styles.footer}>{footer}</View>
    </View>
  );
}

/** Large title + one line of help in secondary (artboard text inset 20). */
export function StepHeader({ title, help }: { title: string; help?: string }) {
  return (
    <View style={styles.header}>
      <Text accessibilityRole="header" style={[type.hero, { color: color.text }]}>
        {title}
      </Text>
      {help ? <Text style={[type.body, { color: color.secondary }]}>{help}</Text> : null}
    </View>
  );
}

/** Quiet note under a card (artboard `.fn.note`, inset 32). */
export function Note({ children }: { children: ReactNode }) {
  return <Footnote style={{ paddingHorizontal: space.lg }}>{children}</Footnote>;
}

/** "Stays on this phone" line above the primary button. */
export function PrivacyLine() {
  return (
    <View style={styles.privacyLine}>
      <Icon name="lock" size={14} tint={color.secondary} />
      <Footnote>{S.staysHere}</Footnote>
    </View>
  );
}

/** Accent text button for "Skip for now". */
export function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.textButton} hitSlop={6}>
      <Text style={[type.subhead, { color: color.accent }]}>{label}</Text>
    </Pressable>
  );
}

/* ───────── Surfaces ───────── */

export function Group({ children, padded = true }: { children: ReactNode; padded?: boolean }) {
  return <View style={[styles.group, padded && styles.groupPad]}>{children}</View>;
}

/** Label left, value right. */
export function KeyValue({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.kv}>
      <Text style={[type.subhead, { color: color.secondary, flexShrink: 1 }]}>{label}</Text>
      <Text style={[type.subhead, type.number, { color: accent ? color.accent : color.text, fontWeight: accent ? '600' : '400' }]}>{value}</Text>
    </View>
  );
}

export function Hairline() {
  return <View style={{ height: 1, backgroundColor: color.hairline }} />;
}

/** Icon + text panel: raised (info), accent tint (good news), signal tint (warnings only). */
export function Panel({
  title,
  children,
  tone = 'info',
  icon,
}: {
  title?: string;
  children?: ReactNode;
  tone?: 'info' | 'accent' | 'warn';
  icon?: IconName;
}) {
  const bg = tone === 'warn' ? color.signalTint : tone === 'accent' ? color.accentTint : color.raised;
  const tint = tone === 'warn' ? color.signal : tone === 'accent' ? color.accent : color.secondary;
  const glyph = icon ?? (tone === 'warn' ? 'warning' : 'info');
  return (
    <View style={[styles.panel, { backgroundColor: bg }]}>
      <View style={{ marginTop: 2 }}>
        <Icon name={glyph} size={18} tint={tint} />
      </View>
      <View style={{ flex: 1, gap: space.sm }}>
        {title ? <Text style={[type.headline, { color: color.text }]}>{title}</Text> : null}
        {children}
      </View>
    </View>
  );
}

export function PanelText({ children }: { children: ReactNode }) {
  return <Text style={[type.subhead, { color: color.text }]}>{children}</Text>;
}

/* ───────── Choice controls ───────── */

/** List row inside a Group: radio (single) or check (multi) marker, title, optional detail. */
export function ChoiceRow({
  label,
  detail,
  selected,
  onPress,
  mode = 'radio',
  last,
}: {
  label: string;
  detail?: string;
  selected?: boolean;
  onPress: () => void;
  mode?: 'radio' | 'check';
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={mode === 'radio' ? 'radio' : 'checkbox'}
      accessibilityState={mode === 'radio' ? { selected } : { checked: !!selected }}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.choice, pressed && { opacity: 0.7 }]}
    >
      {mode === 'radio' ? (
        <View style={[styles.marker, { borderColor: selected ? color.accent : color.track }]}>{selected ? <View style={styles.radioDot} /> : null}</View>
      ) : (
        <View style={[styles.marker, selected ? styles.checkOn : { borderColor: color.track }]}>
          {selected ? <Icon name="check" size={14} tint={color.onAccent} /> : null}
        </View>
      )}
      <View style={{ flex: 1, gap: 2, paddingVertical: 10 }}>
        <Text style={[type.body, { color: color.text }]}>{label}</Text>
        {detail ? <Footnote>{detail}</Footnote> : null}
      </View>
      {!last ? <View style={styles.choiceLine} /> : null}
    </Pressable>
  );
}

/** Read-only fact row (OnSummary): icon tile, wrapping title, category below. Signal tints warnings. */
export function InfoRow({ icon, title, detail, signal, last }: { icon: IconName; title: string; detail: string; signal?: boolean; last?: boolean }) {
  return (
    <View style={styles.info} accessible accessibilityLabel={`${detail}: ${title}`}>
      <View style={styles.tile}>
        <Icon name={icon} size={17} tint={signal ? color.signal : color.text} />
      </View>
      <View style={{ flex: 1, gap: 2, paddingVertical: 10 }}>
        <Text style={[type.body, type.number, { color: signal ? color.signal : color.text }]}>{title}</Text>
        <Footnote>{detail}</Footnote>
      </View>
      {!last ? <View style={[styles.choiceLine, { left: 60 }]} /> : null}
    </View>
  );
}

/** Numbered promise row (OnWelcome): accent number in a raised tile. */
export function NumberRow({ n, title, detail, last }: { n: number; title: string; detail: string; last?: boolean }) {
  return (
    <View style={styles.info}>
      <View style={styles.tile}>
        <Text style={[type.headline, type.number, { color: color.accent }]}>{n}</Text>
      </View>
      <View style={{ flex: 1, gap: 2, paddingVertical: 10 }}>
        <Text style={[type.body, { color: color.text }]}>{title}</Text>
        <Footnote>{detail}</Footnote>
      </View>
      {!last ? <View style={[styles.choiceLine, { left: 60 }]} /> : null}
    </View>
  );
}

/** Raised answer row for the question-bank card (artboard OnQuestion). */
export function AnswerRow({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.answer, { backgroundColor: selected ? color.accentTint : color.raised }, pressed && { opacity: 0.8 }]}
    >
      <Text style={[type.body, { color: color.text, flex: 1 }]}>{label}</Text>
      {selected ? <Icon name="check" size={18} tint={color.accent} /> : null}
    </Pressable>
  );
}

/** Pill chip on a raised fill. `hard` paints the selected state in signal (allergies are hard rules). */
export function OptionChip({ label, selected, onPress, hard }: { label: string; selected?: boolean; onPress: () => void; hard?: boolean }) {
  const on = hard ? color.signal : color.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && { backgroundColor: on, borderColor: on }, pressed && { opacity: 0.8 }]}
    >
      {selected && hard ? <Icon name="warning" size={15} tint={color.onAccent} /> : null}
      <Text style={[type.subhead, { color: selected ? color.onAccent : color.text, fontWeight: selected ? '600' : '400' }]}>{label}</Text>
    </Pressable>
  );
}

export function Wrap({ children }: { children: ReactNode }) {
  return <View style={styles.wrap}>{children}</View>;
}

/** Segmented control on the track colour (artboard `.seg`). */
export function Segmented<T extends string>({ options, value, onChange }: { options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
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

/** Seven round day toggles (artboard OnDays). */
export function DayToggles({ selected, onToggle }: { selected: readonly number[]; onToggle: (day: number) => void }) {
  return (
    <View style={styles.days}>
      {S.dayShort.map((d, i) => {
        const on = selected.includes(i);
        return (
          <Pressable
            key={S.dayLong[i]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={S.dayLong[i]}
            onPress={() => onToggle(i)}
            style={[styles.day, { backgroundColor: on ? color.accent : color.raised }]}
          >
            <Text style={[type.subhead, { color: on ? color.onAccent : color.text, fontWeight: '600' }]}>{d}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Year-of-birth wheel: the chosen year highlighted, neighbours tappable (artboard OnAge). */
export function YearWheel({ value, onChange, min, max, label }: { value: number; onChange: (v: number) => void; min: number; max: number; label: string }) {
  const years = [-3, -2, -1, 0, 1, 2, 3].map((d) => value + d);
  return (
    <View style={styles.wheel} accessibilityLabel={label}>
      {years.map((y) => {
        const out = y < min || y > max;
        if (y === value) {
          return (
            <View key={y} style={styles.wheelOn} accessibilityRole="text" accessibilityLabel={`${label}: ${y}`}>
              <Text style={[type.title, type.number, { color: color.text, fontWeight: '600' }]}>{y}</Text>
            </View>
          );
        }
        return (
          <Pressable key={y} accessibilityRole="button" accessibilityLabel={`${y}`} disabled={out} onPress={() => onChange(y)} style={styles.wheelItem}>
            <Text style={[type.title, type.number, { color: out ? 'transparent' : color.muted, fontWeight: '400' }]}>{y}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Round minus/plus buttons around a value. */
export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  label?: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  return (
    <View style={styles.stepper} accessibilityLabel={label}>
      <RoundButton icon="remove" label={`Decrease ${label ?? ''}`} onPress={() => onChange(clamp(value - step))} disabled={value <= min} />
      <Text style={[type.hero, type.number, { color: color.text, minWidth: 120, textAlign: 'center' }]}>
        {Number.isInteger(value) ? value : value.toFixed(1)}
        {unit ? <Text style={[type.headline, { color: color.secondary }]}> {unit}</Text> : null}
      </Text>
      <RoundButton icon="add" label={`Increase ${label ?? ''}`} onPress={() => onChange(clamp(value + step))} disabled={value >= max} />
    </View>
  );
}

/** Label + accent value, a filled track for where the value sits, minus/plus to change it (artboard OnFitness). */
export function RangeField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const pct = max > min ? (value - min) / (max - min) : 0;
  return (
    <View style={{ gap: space.md }} accessibilityLabel={label}>
      <View style={styles.kv}>
        <Text style={[type.headline, { color: color.text, flexShrink: 1 }]}>{label}</Text>
        <Text style={[type.headline, type.number, { color: color.accent }]}>
          {value} {unit}
        </Text>
      </View>
      <View style={styles.rangeRow}>
        <RoundButton icon="remove" label={`Decrease ${label}`} onPress={() => onChange(clamp(value - step))} disabled={value <= min} small />
        <View style={styles.rangeTrack}>
          <View style={[styles.rangeFill, { width: `${pct * 100}%` }]} />
        </View>
        <RoundButton icon="add" label={`Increase ${label}`} onPress={() => onChange(clamp(value + step))} disabled={value >= max} small />
      </View>
      <View style={styles.kv}>
        <Text style={[type.caption, type.number, { color: color.secondary }]}>{min}</Text>
        <Text style={[type.caption, type.number, { color: color.secondary }]}>
          {max} {unit}
        </Text>
      </View>
    </View>
  );
}

function RoundButton({ icon, label, onPress, disabled, small }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; small?: boolean }) {
  const d = small ? size.buttonSecondary - 8 : size.button + 2;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.round, { width: d, height: d, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={small ? 18 : 22} tint={color.text} />
    </Pressable>
  );
}

export function Field({
  value,
  onChangeText,
  placeholder,
  keyboard,
  multiline,
  label,
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboard?: 'default' | 'number-pad' | 'numbers-and-punctuation';
  multiline?: boolean;
  label?: string;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={color.muted}
      keyboardType={keyboard ?? 'default'}
      multiline={multiline}
      accessibilityLabel={label ?? placeholder}
      style={[styles.input, type.body, multiline ? { minHeight: 88, textAlignVertical: 'top', paddingTop: space.md } : null]}
    />
  );
}

const styles = StyleSheet.create({
  topBar: { gap: space.xs },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, alignSelf: 'flex-start' },
  progressTrack: { height: 3, borderRadius: 3, backgroundColor: color.track, overflow: 'hidden' },
  progressFill: { height: 3, borderRadius: 3, backgroundColor: color.accent },
  body: { gap: 22, paddingTop: space.lg, paddingBottom: space.xl },
  footer: { gap: space.md, paddingTop: space.md },
  header: { gap: space.sm, paddingHorizontal: space.xs },
  privacyLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  textButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  group: { backgroundColor: color.card, borderRadius: radius.card, borderWidth: 1, borderColor: color.edge, overflow: 'hidden' },
  groupPad: { padding: space.xl, gap: space.lg },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.md },
  panel: { borderRadius: radius.card, padding: space.lg, flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: size.row, paddingHorizontal: space.lg, position: 'relative' },
  choiceLine: { position: 'absolute', left: 54, right: 0, bottom: 0, height: 1, backgroundColor: color.hairline },
  marker: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: color.accent },
  checkOn: { backgroundColor: color.accent, borderColor: color.accent },
  info: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: size.row, paddingHorizontal: space.lg, position: 'relative' },
  tile: { width: size.tile, height: size.tile, borderRadius: radius.tile, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
  answer: { minHeight: 48, borderRadius: radius.button, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chip: {
    height: size.chip,
    borderRadius: radius.chip,
    paddingHorizontal: 14,
    backgroundColor: color.raised,
    borderWidth: 1,
    borderColor: color.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  seg: { flexDirection: 'row', padding: 2, borderRadius: 11, backgroundColor: color.track },
  segItem: { flex: 1, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: color.card },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  wheel: { alignItems: 'center', paddingVertical: space.sm },
  wheelItem: { height: 34, justifyContent: 'center', alignItems: 'center', width: 200 },
  wheelOn: { height: 34, width: 200, borderRadius: 10, backgroundColor: color.hairline, justifyContent: 'center', alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingVertical: space.sm },
  round: { borderRadius: radius.pill, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rangeTrack: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.track, overflow: 'hidden' },
  rangeFill: { height: 4, borderRadius: 2, backgroundColor: color.accent },
  input: { backgroundColor: color.raised, color: color.text, borderRadius: radius.button, borderWidth: 1, borderColor: color.edge, paddingHorizontal: 14, minHeight: size.buttonSecondary },
});
