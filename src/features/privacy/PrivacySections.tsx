import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { Body, Button, Card, Footnote, H2, IconTile } from '@/components/ui';
import type { OutboundRow, OutboundSummary } from '@/data/transparencyLog';
import type { SanitizedFacts } from '@/domain/sanitizer';
import type { SpanRecord } from '@/telemetry/span';
import { color, radius, size, space, type } from '@/theme/tokens';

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

/* ───────── Privacy headline (You artboard: first row of the Privacy group) ───────── */

export function PrivacyHeadline({ summary }: { summary: OutboundSummary }) {
  const clean = summary.personalFieldsOut === 0;
  const endpoints = Object.entries(summary.byEndpoint)
    .map(([k, n]) => `${ENDPOINT_LABEL[k as OutboundRow['endpoint']]} ${n}`)
    .join(' · ');
  const requests = `${summary.requests} request${summary.requests === 1 ? '' : 's'}`;
  const fields = `${summary.personalFieldsOut} personal field${summary.personalFieldsOut === 1 ? '' : 's'}`;
  return (
    <View
      accessible
      accessibilityLabel={`Privacy. This week: ${requests} left your phone, ${fields}.`}
      style={styles.headline}
    >
      <IconTile name="shield" tint={color.accent} bg={color.accentTint} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.subhead, type.number, styles.strong]}>
          This week: {requests} left your phone ·{' '}
          <Text style={{ color: clean ? color.text : color.signal }}>{fields}</Text>
        </Text>
        {endpoints ? <Footnote style={type.number}>{endpoints}</Footnote> : null}
        {summary.blocked > 0 ? (
          <Footnote style={type.number}>
            {summary.blocked} request{summary.blocked === 1 ? ' was' : 's were'} stopped on the phone because it contained personal data.
          </Footnote>
        ) : null}
      </View>
      {clean ? <Icon name="checkCircle" size={22} tint={color.accent} /> : <Icon name="warning" size={20} tint={color.signal} />}
      <View style={styles.rowLine} />
    </View>
  );
}

/* ───────── Expandable 60 px row with inline detail ───────── */

export function ExpandRow({
  icon,
  title,
  detail,
  expanded,
  onToggle,
  last,
  children,
}: {
  icon: IconName;
  title: string;
  detail?: string;
  expanded: boolean;
  onToggle: () => void;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={detail ? `${title}, ${detail}` : title}
        accessibilityHint={expanded ? 'Hides the details' : 'Shows the details'}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      >
        <IconTile name={icon} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.subhead, styles.strong]} numberOfLines={1}>
            {title}
          </Text>
          {detail ? (
            <Footnote style={type.number} numberOfLines={2}>
              {detail}
            </Footnote>
          ) : null}
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={color.muted} />
        {!expanded && !last ? <View style={styles.rowLine} /> : null}
      </Pressable>
      {expanded ? (
        <View style={styles.detail}>
          {children}
          {!last ? <View style={[styles.rowLine, { left: space.lg }]} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Key/value line inside an expanded section: label left, tabular value right. */
function KeyValue({ label, value, sub, tint = color.text }: { label: string; value: string; sub?: string; tint?: string }) {
  return (
    <View style={styles.kv}>
      <View style={styles.kvHead}>
        <Text style={[type.subhead, { color: tint, flex: 1 }]}>{label}</Text>
        <Text style={[type.footnote, type.number, { color: color.secondary }]}>{value}</Text>
      </View>
      {sub ? <Footnote style={type.number}>{sub}</Footnote> : null}
    </View>
  );
}

/* ───────── Section bodies ───────── */

export function OutboundList({ rows }: { rows: readonly OutboundRow[] }) {
  if (rows.length === 0) return <Footnote>Nothing yet.</Footnote>;
  return (
    <>
      {rows.map((r) => (
        <KeyValue
          key={r.id}
          label={`${ENDPOINT_LABEL[r.endpoint]} · ${r.purpose}`}
          value={r.blocked ? 'Stopped' : when(r.at)}
          tint={r.blocked ? color.signal : color.text}
          sub={`${r.blocked ? `${when(r.at)} · ` : ''}${r.fieldsOut.length ? r.fieldsOut.join(', ') : 'no fields'}`}
        />
      ))}
    </>
  );
}

export function WhatWeWouldSend({ facts }: { facts: SanitizedFacts | null }) {
  return (
    <>
      <Footnote>Built from your real profile and plan, exactly as a coach question would carry it.</Footnote>
      {facts ? (
        Object.entries(facts).map(([k, v]) => (
          <View key={k} style={styles.fact}>
            <Text style={[type.footnote, { color: color.secondary, width: 120 }]}>{k}</Text>
            <Text style={[type.subhead, type.number, { color: color.text, flex: 1, textAlign: 'right' }]}>
              {Array.isArray(v) ? v.join(', ') : String(v)}
            </Text>
          </View>
        ))
      ) : (
        <Footnote>Finish onboarding to see your preview.</Footnote>
      )}
      <Footnote>Never: your name, birth year, race date, weight, health values, motive, food dislikes.</Footnote>
    </>
  );
}

export function TelemetryList({ spans, exporting, onRefresh }: { spans: readonly SpanRecord[]; exporting: boolean; onRefresh: () => void }) {
  return (
    <>
      <Footnote>
        {exporting
          ? 'What we measure, as sent to the test collector: names, timings, counts. Never text or health values.'
          : 'What we measure, kept on this phone (no collector set in this build). Never text or health values.'}
      </Footnote>
      {spans.length === 0 ? <Footnote>No spans yet.</Footnote> : null}
      {spans.map((s, i) => (
        <KeyValue
          key={`${s.name}-${s.startMs}-${i}`}
          label={s.name}
          value={`${s.durationMs} ms`}
          tint={s.ok ? color.text : color.signal}
          sub={
            Object.entries(s.attributes)
              .map(([k, v]) => `${k}=${String(v)}`)
              .join('  ') || 'no attributes'
          }
        />
      ))}
      <Button kind="ghost" label="Refresh" onPress={onRefresh} style={styles.refresh} />
    </>
  );
}

/* ───────── Export sheet (ExportData artboard) ───────── */

export function ExportSheet({ visible, json, onClose }: { visible: boolean; json: string; onClose: () => void }) {
  const [shareError, setShareError] = useState<string | null>(null);
  const fileSize = useMemo(() => `${Math.max(1, Math.round(json.length / 1024))} KB`, [json]);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.grab} />
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onClose} hitSlop={10} style={styles.topSide}>
            <Text style={[type.body, { color: color.accent }]}>Cancel</Text>
          </Pressable>
          <Text style={[type.headline, { color: color.text }]}>Export</Text>
          <View style={styles.topSide} />
        </View>
        <View style={styles.sheetIntro}>
          <H2>Your data, one file</H2>
          <Text style={[type.body, { color: color.secondary }]}>Machine-readable JSON you can keep or move to another service.</Text>
        </View>
        <Card padded={false} style={styles.jsonCard}>
          <View style={styles.jsonHead}>
            <IconTile name="download" />
            <Text style={[type.subhead, styles.strong, { flex: 1 }]}>ziel-export.json</Text>
            <Text style={[type.footnote, type.number, { color: color.secondary }]}>{fileSize}</Text>
          </View>
          <ScrollView contentContainerStyle={{ padding: space.lg }}>
            <Text selectable style={styles.mono}>
              {json}
            </Text>
          </ScrollView>
        </Card>
        {shareError ? <Body muted>{shareError}</Body> : null}
        <View style={styles.sheetActions}>
          <Button
            label="Share file"
            icon="download"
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
  strong: { color: color.text, fontWeight: '600' },
  headline: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: size.row, paddingHorizontal: space.lg, paddingVertical: space.md, position: 'relative' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: size.row, paddingHorizontal: space.lg, position: 'relative' },
  rowLine: { position: 'absolute', left: 60, right: 0, bottom: 0, height: 1, backgroundColor: color.hairline },
  detail: { paddingLeft: 60, paddingRight: space.lg, paddingBottom: space.lg, gap: space.md, position: 'relative' },
  kv: { gap: 2 },
  kvHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  fact: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  refresh: { alignSelf: 'flex-start', paddingHorizontal: 0, height: size.chip },
  mono: { ...type.caption, fontWeight: '400', fontFamily: 'monospace', color: color.secondary },
  sheet: { flex: 1, backgroundColor: color.ground, paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.xl },
  grab: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: color.track, marginTop: space.sm },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  topSide: { minWidth: 64, minHeight: 44, justifyContent: 'center' },
  sheetIntro: { paddingHorizontal: space.xs, gap: space.sm },
  jsonCard: { flex: 1, gap: 0, borderRadius: radius.card },
  jsonHead: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: size.row, paddingHorizontal: space.lg, borderBottomWidth: 1, borderBottomColor: color.hairline },
  sheetActions: { gap: space.md },
});
