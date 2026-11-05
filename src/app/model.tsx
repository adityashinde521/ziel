import Constants, { ExecutionEnvironment } from 'expo-constants';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { getNetworkStateAsync, NetworkStateType } from 'expo-network';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { readDeviceInfo } from '@/ai/slm/deviceInfo';
import { cancelDownload, chooseTemplateOnly, deleteModel, pauseDownload, resumeDownload, startDownload } from '@/ai/slm/modelStore';
import { slmStore } from '@/ai/slm/state';
import { Icon } from '@/components/Icon';
import { Body, Button, Eyebrow, Footnote, H1, Screen } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { assessDevice } from '@/domain/device/capability';
import type { DeviceInfo } from '@/domain/device/types';
import { BackBar, DeviceCard, DownloadPanel, OptionCard } from '@/features/model_picker/components';
import { defaultTick, largestFirst } from '@/features/model_picker/format';
import { MODEL_PICKER_EN as S } from '@/features/model_picker/strings';
import { color, space } from '@/theme/tokens';

/** Running inside the Expo Go app (development preview), not the Ziel build that contains the model runtime. */
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const KEEP_AWAKE_TAG = 'ziel-model-download';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Store calls may be sync or async; a failure lands in slmStore as 'failed', so the UI only swallows the promise. */
function run(fn: () => unknown) {
  void Promise.resolve()
    .then(fn)
    .catch(() => undefined);
}

/** Model choice (plan A7): device card, three options with fit and Recommended, download with progress. */
export default function ModelScreen() {
  const slm = useStore(slmStore);
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [cellular, setCellular] = useState(false);
  const [ticked, setTicked] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    Promise.resolve(readDeviceInfo())
      .then((d) => live && setDevice(d))
      .catch(() => undefined);
    getNetworkStateAsync()
      .then((n) => live && setCellular(n.type === NetworkStateType.CELLULAR))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  // A model on disk (ready) or partly on disk (downloading/paused/failed) already holds its space: without this the
  // free-disk check drops the in-flight model as the file grows, and the picker jumps back to "Download".
  const onDiskId = slm.status === 'none' ? null : slm.selectedId;
  const assessment = useMemo(() => (device ? assessDevice(device, undefined, onDiskId ? [onDiskId] : []) : null), [device, onDiskId]);
  const options = useMemo(() => (assessment ? largestFirst(assessment.options) : []), [assessment]);

  // Until the user ticks one: the model in the store, else the recommended one.
  const tickedId = ticked ?? (assessment ? defaultTick(assessment, slm) : null);
  const choice = options.find((o) => o.model.id === tickedId);
  const busy = slm.status === 'downloading' || slm.status === 'paused' || slm.status === 'verifying';
  const active = !!choice && slm.selectedId === choice.model.id;

  // Expo Go has no llama.rn native module: a model downloaded here could never run. Stop any download started
  // before this check existed, so the phone does not fill up with a 1–3 GB file it cannot use.
  useEffect(() => {
    if (inExpoGo && busy) run(cancelDownload);
  }, [busy]);

  // Screen off → Android Doze cuts the network and the download stalls. Keep the screen on while it runs.
  const downloading = slm.status === 'downloading' || slm.status === 'verifying';
  useEffect(() => {
    if (!downloading) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    return () => {
      void Promise.resolve(deactivateKeepAwake(KEEP_AWAKE_TAG)).catch(() => undefined);
    };
  }, [downloading]);

  return (
    <Screen tabBar={false}>
      <BackBar onBack={goBack} />

      <View style={styles.hero}>
        <Eyebrow>{S.eyebrow}</Eyebrow>
        <H1>{S.title}</H1>
        <Body muted>{S.lead}</Body>
      </View>

      {!device || !assessment ? (
        <Footnote style={styles.inset}>{S.checking}</Footnote>
      ) : (
        <>
          <DeviceCard device={device} flightReady={slm.status === 'ready'} />

          <View style={styles.options} accessibilityRole="radiogroup">
            {options.map((o) => (
              <OptionCard key={o.model.id} option={o} ticked={o.model.id === tickedId} locked={busy} onTick={() => setTicked(o.model.id)} />
            ))}
          </View>
          {assessment.recommendedId === null ? <Footnote style={styles.inset}>{S.noneFits}</Footnote> : null}

          {cellular && !(active && slm.status === 'ready') ? (
            <View style={styles.cellular}>
              <Icon name="warning" size={16} tint={color.signal} />
              <Footnote style={{ flex: 1 }}>{S.cellular}</Footnote>
            </View>
          ) : null}

          {inExpoGo ? (
            <View style={styles.cellular}>
              <Icon name="info" size={16} tint={color.secondary} />
              <Footnote style={{ flex: 1 }}>{S.expoGo}</Footnote>
            </View>
          ) : null}

          {choice ? (
            <DownloadPanel
              slm={slm}
              active={active}
              bytes={choice.model.bytes}
              canDownload={choice.fit !== 'no' && !busy && !inExpoGo}
              actions={{
                onDownload: () => run(() => startDownload(choice.model.id)),
                // Retry continues from the partial file when one exists (resumeDownload falls back to a fresh start).
                onRetry: () => run(slm.selectedId === choice.model.id ? resumeDownload : () => startDownload(choice.model.id)),
                onPause: () => run(pauseDownload),
                onResume: () => run(resumeDownload),
                onCancel: () => run(cancelDownload),
                onDelete: () => run(deleteModel),
              }}
            />
          ) : null}
        </>
      )}

      <Button
        label={S.templateOnly}
        kind="ghost"
        onPress={() => {
          run(chooseTemplateOnly);
          goBack();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.sm, paddingHorizontal: space.xs },
  inset: { paddingHorizontal: space.xs },
  options: { gap: space.md },
  cellular: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
});
