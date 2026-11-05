import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { slmStore } from '@/ai/slm/state';
import { Card, ConceptBadge, Footnote, H1, H2, Row, Screen } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import { summarise, transparencyLog } from '@/data/transparencyLog';
import { EVENT_NAMES, weeksToGo } from '@/domain/plan';
import { toSanitizedFacts } from '@/domain/sanitizer';
import type { AthleteProfile } from '@/domain/types';
import { statusLine } from '@/features/model_picker/format';
import { MODEL_PICKER_EN } from '@/features/model_picker/strings';
import { deleteEverything, exportAllData } from '@/features/privacy/dataControl';
import { ExpandRow, ExportSheet, OutboundList, PrivacyHeadline, TelemetryList, WhatWeWouldSend } from '@/features/privacy/PrivacySections';
import { readStoredKey } from '@/features/privacy/storageReader';
import { recentSpans } from '@/telemetry/span';
import { color, radius, size, space, type } from '@/theme/tokens';

const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function todayISO(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** "Marathon · 26 Apr 2027 · 24 weeks" */
function goalLine(p: AthleteProfile): string {
  const [y, m, d] = p.raceDate.split('-').map(Number);
  const weeks = weeksToGo(todayISO(), p.raceDate);
  return `${EVENT_NAMES[p.event]} · ${d} ${MONTH[(m ?? 1) - 1]} ${y} · ${weeks} week${weeks === 1 ? '' : 's'}`;
}

/** Ziel never asks for a name, so the avatar carries the goal's initials. */
function initials(p: AthleteProfile | null): string {
  if (!p) return '?';
  const words = EVENT_NAMES[p.event].split(/\s+/);
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

type Section = 'outbound' | 'send' | 'telemetry';

function Soon() {
  return <Text style={[type.footnote, { color: color.muted }]}>Soon</Text>;
}

/** You: grouped settings (You artboard). Privacy first: everything that leaves the phone is listed here. */
export default function YouScreen() {
  const rows = useStore(transparencyLog);
  const profile = useStore(profileStore);
  const { current: plan } = useStore(planStore);
  const slm = useStore(slmStore);
  const [tick, setTick] = useState(0);
  const [exportJson, setExportJson] = useState<string | null>(null);
  const [open, setOpen] = useState<Section | null>(null);

  useFocusEffect(useCallback(() => setTick((t) => t + 1), []));

  const summary = useMemo(() => summarise(rows), [rows]);
  const facts = useMemo(() => (profile ? toSanitizedFacts(profile, plan, null, { skill: 'coach_chat' }) : null), [profile, plan]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- tick re-reads the ring buffer (not a store)
  const spans = useMemo(() => recentSpans().slice(-20).reverse(), [tick]);
  const exporting = !!process.env.EXPO_PUBLIC_OTLP_URL;
  const toggle = (s: Section) => setOpen((cur) => (cur === s ? null : s));
  const shown = Math.min(rows.length, 15);

  const confirmDelete = () =>
    Alert.alert(
      'Delete everything?',
      'Your plan, profile, check-ins, chat and the outbound log are removed from this phone. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: () => {
            deleteEverything();
            router.replace('/onboarding');
          },
        },
      ],
    );

  return (
    <Screen style={styles.content}>
      <H1 style={styles.inset}>You</H1>

      <Card style={styles.profile}>
        <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no">
          <Text style={[type.title, { color: color.text }]}>{initials(profile)}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <H2>Your goal</H2>
          <Text style={[type.subhead, type.number, { color: color.secondary }]}>
            {profile ? goalLine(profile) : 'Finish onboarding to set your goal.'}
          </Text>
        </View>
      </Card>

      <View style={styles.group}>
        <H2 style={styles.inset}>Privacy</H2>
        <Card padded={false} style={styles.list}>
          <PrivacyHeadline summary={summary} />
          <ExpandRow
            icon="cloud"
            title="What left your phone"
            detail={rows.length === 0 ? 'Nothing yet' : `Last ${shown} request${shown === 1 ? '' : 's'}`}
            expanded={open === 'outbound'}
            onToggle={() => toggle('outbound')}
          >
            <OutboundList rows={rows.slice(0, 15)} />
          </ExpandRow>
          <ExpandRow
            icon="lock"
            title="What we would send"
            detail="Your profile as a coach question carries it"
            expanded={open === 'send'}
            onToggle={() => toggle('send')}
          >
            <WhatWeWouldSend facts={facts} />
          </ExpandRow>
          <ExpandRow
            icon="pulse"
            title="Telemetry"
            detail={exporting ? 'Names, timings, counts to the test collector' : 'Names, timings, counts, kept on this phone'}
            expanded={open === 'telemetry'}
            onToggle={() => toggle('telemetry')}
            last
          >
            <TelemetryList spans={spans} exporting={exporting} onRefresh={() => setTick((t) => t + 1)} />
          </ExpandRow>
        </Card>
        <Footnote style={styles.note}>
          Personal data stays on this phone by default. Pilot mode sends anonymised questions to Claude; everything that leaves is listed here.
        </Footnote>
      </View>

      <View style={styles.group}>
        <H2 style={styles.inset}>Data</H2>
        <Card padded={false} style={styles.list}>
          <Row icon="sparkles" tint={slm.status === 'ready' ? color.accent : undefined} title={MODEL_PICKER_EN.rowTitle} detail={statusLine(slm)} onPress={() => router.push('/model')} />
          <Row icon="heart" title="Devices & Health Connect" detail="Watch and health sync" trailing={<ConceptBadge label="Later" />} />
          <Row
            icon="download"
            title="Export my data"
            detail="One readable file with everything Ziel keeps"
            onPress={() => setExportJson(JSON.stringify(exportAllData(readStoredKey), null, 2))}
          />
          <Row icon="trash" tint={color.signal} title="Delete everything" detail="Plan, profile, logs and chat. Asks before deleting." onPress={confirmDelete} last />
        </Card>
      </View>

      <View style={styles.group}>
        <H2 style={styles.inset}>App</H2>
        <Card padded={false} style={styles.list}>
          <Row icon="pulse" title="Self-test" detail="Run every scenario on this phone" onPress={() => router.push('/selftest')} />
          <View style={styles.quiet}>
            <AppRow glyph="notifications-outline" title="Notifications" />
            <AppRow glyph="card-outline" title="Subscription" />
            <AppRow glyph="information-circle-outline" title="Help & about" last />
          </View>
        </Card>
      </View>

      <ExportSheet visible={exportJson != null} json={exportJson ?? ''} onClose={() => setExportJson(null)} />
    </Screen>
  );
}

/** Quiet not-yet-built row (App group): Ionicons glyph not in the shared set, "Soon" trailing. */
function AppRow({ glyph, title, last }: { glyph: 'notifications-outline' | 'card-outline' | 'information-circle-outline'; title: string; last?: boolean }) {
  return (
    <View style={styles.appRow} accessible accessibilityLabel={`${title}, coming soon`}>
      <View style={styles.tile}>
        <Ionicons name={glyph} size={17} color={color.text} />
      </View>
      <Text style={[type.subhead, { flex: 1, color: color.text, fontWeight: '600' }]}>{title}</Text>
      <Soon />
      {!last ? <View style={styles.line} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 22 },
  inset: { paddingHorizontal: space.xs },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: size.row, height: size.row, borderRadius: size.row / 2, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
  group: { gap: space.sm },
  list: { gap: 0 },
  note: { paddingHorizontal: space.lg },
  quiet: { opacity: 0.7 },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: size.row, paddingHorizontal: space.lg, position: 'relative' },
  tile: { width: size.tile, height: size.tile, borderRadius: radius.tile, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', left: 60, right: 0, bottom: 0, height: 1, backgroundColor: color.hairline },
});
