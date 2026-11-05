import { useMemo, useState } from 'react';
import { Modal, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, Caption, Card, H2 } from '@/components/ui';
import type { OutboundRow, OutboundSummary } from '@/data/transparencyLog';
import type { SanitizedFacts } from '@/domain/sanitizer';
import type { SpanRecord } from '@/telemetry/span';
import { color, radius, space, type } from '@/theme/tokens';

const ENDPOINT_LABEL: Record<OutboundRow['endpoint'], string> = {
  claude_proxy: 'Claude (pilot)',
  otlp: 'Telemetry',
  model_download: 'Model download',
  pack_download: 'Knowledge pack',
};

function when(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  return days <= 0 ? `today ${hh}:${mm}` : days === 1 ? `yesterday ${hh}:${mm}` : `${days} days ago`;
}

function Mono({ children }: { children: string }) {
  return <Text style={styles.mono}>{children}</Text>;
}

export function PrivacyHeadline({ summary }: { summary: OutboundSummary }) {
  const endpoints = Object.entries(summary.byEndpoint)
    .map(([k, n]) => `${ENDPOINT_LABEL[k as OutboundRow['endpoint']]} ${n}`)
    .join(' · ');
  return (
    <Card>
      <Caption>Privacy</Caption>
      <Text style={[type.title, type.number, { color: color.text }]}>
        This week: {summary.requests} request{summary.requests === 1 ? '' : 's'} left your phone ·{' '}
        <Text style={{ color: summary.personalFieldsOut === 0 ? color.accent : color.signal }}>
          {summary.personalFieldsOut} personal field{summary.personalFieldsOut === 1 ? '' : 's'}
        </Text>
      </Text>
      {endpoints ? <Body muted>{endpoints}</Body> : null}
      {summary.blocked > 0 ? (
        <Body muted>
          {summary.blocked} request{summary.blocked === 1 ? ' was' : 's were'} stopped on the phone because it contained personal data.
        </Body>
      ) : null}
      <Body muted>
        Personal data stays on this phone by default. Pilot mode sends anonymised questions to Claude; everything that leaves is listed here.
      </Body>
    </Card>
  );
}

export function OutboundList({ rows }: { rows: readonly OutboundRow[] }) {
  return (
    <Card>
      <H2>What left your phone</H2>
      {rows.length === 0 ? <Body muted>Nothing yet.</Body> : null}
      {rows.map((r) => (
        <View key={r.id} style={styles.row}>
          <View style={styles.rowHead}>
            <Text style={[type.headline, { color: color.text, flex: 1 }]}>
              {ENDPOINT_LABEL[r.endpoint]} · {r.purpose}
            </Text>
            {r.blocked ? <Text style={[type.caption, styles.blocked]}>STOPPED</Text> : null}
          </View>
          <Text style={[type.caption, { color: color.secondary }]}>{when(r.at)}</Text>
          <Mono>{r.fieldsOut.length ? r.fieldsOut.join(', ') : 'no fields'}</Mono>
        </View>
      ))}
    </Card>
  );
}

export function WhatWeWouldSend({ facts }: { facts: SanitizedFacts | null }) {
  return (
    <Card>
      <H2>What we would send</H2>
      <Body muted>Built from your real profile and plan, exactly as a coach question would carry it.</Body>
      {facts ? (
        Object.entries(facts).map(([k, v]) => (
          <View key={k} style={styles.factRow}>
            <Text style={[type.caption, { color: color.secondary, width: 120 }]}>{k}</Text>
            <Text style={[type.body, { color: color.text, flex: 1 }]}>{Array.isArray(v) ? v.join(', ') : v}</Text>
          </View>
        ))
      ) : (
        <Body muted>Finish onboarding to see your preview.</Body>
      )}
      <Body muted>Never: your name, birth year, race date, weight, health values, motive, food dislikes.</Body>
    </Card>
  );
}

export function TelemetryList({ spans, exporting, onRefresh }: { spans: readonly SpanRecord[]; exporting: boolean; onRefresh: () => void }) {
  return (
    <Card>
      <H2>Telemetry</H2>
      <Body muted>
        {exporting
          ? 'What we measure, as sent to the test collector: names, timings, counts. Never text or health values.'
          : 'What we measure, kept on this phone (no collector set in this build). Never text or health values.'}
      </Body>
      {spans.length === 0 ? <Body muted>No spans yet.</Body> : null}
      {spans.map((s, i) => (
        <View key={`${s.name}-${s.startMs}-${i}`} style={styles.row}>
          <View style={styles.rowHead}>
            <Text style={[type.headline, { color: s.ok ? color.text : color.signal, flex: 1 }]}>{s.name}</Text>
            <Text style={[type.caption, type.number, { color: color.secondary }]}>{s.durationMs} ms</Text>
          </View>
          <Mono>
            {Object.entries(s.attributes)
              .map(([k, v]) => `${k}=${String(v)}`)
              .join('  ') || 'no attributes'}
          </Mono>
        </View>
      ))}
      <Button kind="secondary" label="Refresh" onPress={onRefresh} />
    </Card>
  );
}

export function ExportSheet({ visible, json, onClose }: { visible: boolean; json: string; onClose: () => void }) {
  const [shareError, setShareError] = useState<string | null>(null);
  const size = useMemo(() => `${Math.max(1, Math.round(json.length / 1024))} KB`, [json]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.sheetHead}>
          <H2>Your data</H2>
          <Caption>{size}</Caption>
        </View>
        <ScrollView style={styles.jsonBox} contentContainerStyle={{ padding: space.md }}>
          <Text selectable style={styles.mono}>
            {json}
          </Text>
        </ScrollView>
        {shareError ? <Body muted>{shareError}</Body> : null}
        <View style={styles.sheetActions}>
          <Button
            label="Share file"
            onPress={() => {
              Share.share({ title: 'Ziel data export', message: json }).catch(() => setShareError('Sharing is not available here.'));
            }}
          />
          <Button kind="secondary" label="Done" onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  mono: { fontFamily: 'monospace', fontSize: 12, color: color.secondary },
  row: { gap: 2, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.hairline },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  blocked: { color: color.signal, letterSpacing: 0.6 },
  factRow: { flexDirection: 'row', gap: space.sm, paddingVertical: 2 },
  sheet: { flex: 1, backgroundColor: color.ground, padding: space.lg, gap: space.md },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  jsonBox: { flex: 1, backgroundColor: color.card, borderRadius: radius.md },
  sheetActions: { gap: space.sm },
});
