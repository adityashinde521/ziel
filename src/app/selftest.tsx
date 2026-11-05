import { router, Stack } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { Body, Button, Eyebrow, Footnote, H1, Screen } from '@/components/ui';
import { BackBar } from '@/features/model_picker/components';
import { platformLine } from '@/features/selftest/platform';
import { formatReport, runSelfTest, summarise, summaryLine, type SelfTestResult } from '@/features/selftest/runner';
import { ReportBlock, SelfTestList } from '@/features/selftest/SelfTestList';
import { space } from '@/theme/tokens';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** On-phone self-test: one button runs every scenario on this device; nothing touches the user's data. */
export default function SelfTestScreen() {
  const [results, setResults] = useState<SelfTestResult[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const alive = useRef(true);
  const platform = useMemo(() => platformLine(), []);

  const runAll = () => {
    if (busy) return;
    alive.current = true;
    setBusy(true);
    setShowReport(false);
    setResults([]);
    void runSelfTest((done, next) => {
      if (!alive.current) return;
      setResults([...done]);
      setRunning(next?.name ?? null);
    }).finally(() => {
      setBusy(false);
      setRunning(null);
    });
  };

  const done = !busy && results.length > 0;
  const summary = results.length ? summaryLine(summarise(results)) : null;
  const report = useMemo(() => (done ? formatReport(results, ['Ziel self-test', platform, new Date().toISOString()]) : ''), [done, results, platform]);

  return (
    <Screen tabBar={false}>
      <Stack.Screen options={{ headerShown: false }} />
      <BackBar
        onBack={() => {
          alive.current = false;
          goBack();
        }}
      />
      <View style={{ gap: space.xs }}>
        <Eyebrow>{platform}</Eyebrow>
        <H1>Self-test</H1>
        <Body muted>Runs every check on this phone with a sample profile. Your plan, profile and chat are not touched.</Body>
      </View>

      <Button label={busy ? 'Running…' : 'Run all'} icon="pulse" onPress={runAll} disabled={busy} />
      {summary ? <Footnote>{summary}</Footnote> : null}

      <SelfTestList results={results} running={running} />

      {done ? <Button kind="secondary" label={showReport ? 'Hide report' : 'Copy report'} onPress={() => setShowReport((v) => !v)} /> : null}
      {done && showReport ? (
        <>
          <Footnote>Long-press the text to select and copy it.</Footnote>
          <ReportBlock text={report} />
        </>
      ) : null}
    </Screen>
  );
}
