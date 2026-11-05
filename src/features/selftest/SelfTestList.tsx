import { StyleSheet, Text, View } from 'react-native';

import { Card, Footnote } from '@/components/ui';
import { color, radius, space, type } from '@/theme/tokens';

import type { SelfTestResult, SelfTestStatus } from './runner';

const CHIP: Record<SelfTestStatus, { bg: string; fg: string; label: string }> = {
  pass: { bg: color.accentTint, fg: color.accent, label: 'Pass' },
  fail: { bg: color.signalTint, fg: color.signal, label: 'Fail' },
  skip: { bg: color.raised, fg: color.muted, label: 'Skip' },
};

export function StatusChip({ status }: { status: SelfTestStatus | 'running' }) {
  const c = status === 'running' ? { bg: color.raised, fg: color.secondary, label: 'Running' } : CHIP[status];
  return (
    <View style={[styles.chip, { backgroundColor: c.bg }]}>
      <Text style={[type.caption, { color: c.fg }]}>{c.label}</Text>
    </View>
  );
}

function ResultRow({ name, detail, ms, status, last }: { name: string; detail: string; ms?: number; status: SelfTestStatus | 'running'; last?: boolean }) {
  const label = status === 'running' ? `${name}, running` : `${name}, ${CHIP[status].label}, ${ms ?? 0} milliseconds, ${detail}`;
  return (
    <View style={styles.row} accessible accessibilityLabel={label}>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.titleLine}>
          <Text style={[type.subhead, { color: color.text, fontWeight: '600', flexShrink: 1 }]}>{name}</Text>
          {ms != null ? <Text style={[type.footnote, type.number, { color: color.muted }]}>{ms} ms</Text> : null}
        </View>
        {detail ? <Footnote>{detail}</Footnote> : null}
      </View>
      <StatusChip status={status} />
      {!last ? <View style={styles.line} /> : null}
    </View>
  );
}

/** Finished results, then the one that is running. */
export function SelfTestList({ results, running }: { results: readonly SelfTestResult[]; running: string | null }) {
  if (results.length === 0 && !running) return null;
  return (
    <Card padded={false} style={{ gap: 0 }}>
      {results.map((r, i) => (
        <ResultRow key={r.id} name={r.name} detail={r.detail} ms={r.ms} status={r.status} last={!running && i === results.length - 1} />
      ))}
      {running ? <ResultRow name={running} detail="" status="running" last /> : null}
    </Card>
  );
}

/** Selectable plain-text report (no clipboard module in the app): long-press to copy. */
export function ReportBlock({ text }: { text: string }) {
  return (
    <Card>
      <Text selectable style={[type.footnote, type.number, { color: color.secondary }]}>
        {text}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, position: 'relative' },
  titleLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  chip: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, minWidth: 58, alignItems: 'center' },
  line: { position: 'absolute', left: space.lg, right: 0, bottom: 0, height: 1, backgroundColor: color.hairline },
});
