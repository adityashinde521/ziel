import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { Body, Button, Card, H1, H2, Screen } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import { summarise, transparencyLog } from '@/data/transparencyLog';
import { toSanitizedFacts } from '@/domain/sanitizer';
import { deleteEverything, exportAllData } from '@/features/privacy/dataControl';
import { ExportSheet, OutboundList, PrivacyHeadline, TelemetryList, WhatWeWouldSend } from '@/features/privacy/PrivacySections';
import { readStoredKey } from '@/features/privacy/storageReader';
import { recentSpans } from '@/telemetry/span';

/** You: privacy dashboard first (plan Part 5, stream F). Everything that leaves the phone is listed here. */
export default function YouScreen() {
  const rows = useStore(transparencyLog);
  const profile = useStore(profileStore);
  const { current: plan } = useStore(planStore);
  const [tick, setTick] = useState(0);
  const [exportJson, setExportJson] = useState<string | null>(null);

  useFocusEffect(useCallback(() => setTick((t) => t + 1), []));

  const summary = useMemo(() => summarise(rows), [rows]);
  const facts = useMemo(() => (profile ? toSanitizedFacts(profile, plan, null, { skill: 'coach_chat' }) : null), [profile, plan]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- tick re-reads the ring buffer (not a store)
  const spans = useMemo(() => recentSpans().slice(-20).reverse(), [tick]);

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
    <Screen>
      <H1>You</H1>
      <PrivacyHeadline summary={summary} />
      <OutboundList rows={rows.slice(0, 15)} />
      <WhatWeWouldSend facts={facts} />
      <TelemetryList spans={spans} exporting={!!process.env.EXPO_PUBLIC_OTLP_URL} onRefresh={() => setTick((t) => t + 1)} />
      <Card>
        <H2>Your data</H2>
        <Body muted>One readable file with everything Ziel keeps on this phone.</Body>
        <Button kind="secondary" label="Export my data" onPress={() => setExportJson(JSON.stringify(exportAllData(readStoredKey), null, 2))} />
        <Body muted>Plan, profile, logs and chat. Asks before deleting.</Body>
        <Button kind="danger" label="Delete everything" onPress={confirmDelete} />
      </Card>
      <ExportSheet visible={exportJson != null} json={exportJson ?? ''} onClose={() => setExportJson(null)} />
    </Screen>
  );
}
