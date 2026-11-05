import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SlmState } from '@/ai/slm/state';
import { Icon } from '@/components/Icon';
import { Button, Card, Footnote, Headline } from '@/components/ui';
import type { DeviceInfo, ModelFit } from '@/domain/device/types';
import { color, radius, size, space, type } from '@/theme/tokens';

import { gb, reasonText } from './format';
import { MODEL_PICKER_EN as S } from './strings';

/** Back chevron top bar for a pushed screen (no tab bar). */
export function BackBar({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.topBar}>
      <Pressable accessibilityRole="button" accessibilityLabel={S.back} onPress={onBack} hitSlop={12} style={styles.back}>
        <Icon name="back" size={20} tint={color.accent} />
        <Text style={[type.subhead, { color: color.accent }]}>{S.back}</Text>
      </Pressable>
    </View>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.spec}>
      <Text style={[type.subhead, { color: color.secondary, flexShrink: 1 }]}>{label}</Text>
      <Text style={[type.subhead, type.number, { color: color.text }]}>{value}</Text>
    </View>
  );
}

/** Model name, RAM, free storage, CPU, and "Flight-mode ready" once a model is verified. */
export function DeviceCard({ device, flightReady }: { device: DeviceInfo; flightReady: boolean }) {
  const ram = device.totalMemoryBytes == null ? S.unknown : `${gb(device.totalMemoryBytes)} GB`;
  const disk = device.availableDiskBytes == null ? S.unknown : `${gb(device.availableDiskBytes)} GB`;
  const cpu = device.cpuArchitectures?.length ? device.cpuArchitectures.join(', ') : S.unknown;
  return (
    <Card>
      <Footnote>{S.deviceTitle}</Footnote>
      <Headline>{device.modelName ?? S.unknownPhone}</Headline>
      <View style={{ gap: space.xs }}>
        <Spec label={S.ram} value={ram} />
        <Spec label={S.storage} value={disk} />
        <Spec label={S.cpu} value={cpu} />
      </View>
      {flightReady ? (
        <View style={styles.inline}>
          <Icon name="airplane" size={16} tint={color.accent} />
          <Text style={[type.subhead, { color: color.accent, fontWeight: '600' }]}>{S.flightReady}</Text>
          <Icon name="check" size={16} tint={color.accent} />
        </View>
      ) : null}
    </Card>
  );
}

function Pill({ label, bg, fg, icon }: { label: string; bg: string; fg: string; icon?: 'warning' | 'check' }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={12} tint={fg} /> : null}
      <Text style={[type.caption, { color: fg }]}>{label}</Text>
    </View>
  );
}

function FitPill({ fit }: { fit: ModelFit['fit'] }) {
  if (fit === 'fits') return <Pill label={S.fits} bg={color.accentTint} fg={color.accent} icon="check" />;
  if (fit === 'tight') return <Pill label={S.tight} bg={color.raised} fg={color.text} icon="warning" />;
  return <Pill label={S.wontFit} bg={color.raised} fg={color.muted} />;
}

/** One model option: whole card is the radio; 'no' options are disabled. */
export function OptionCard({ option, ticked, onTick, locked }: { option: ModelFit; ticked: boolean; onTick: () => void; locked?: boolean }) {
  const { model, fit, recommended } = option;
  const disabled = fit === 'no' || !!locked;
  const reason = fit === 'fits' ? null : reasonText(option);
  const fitWord = fit === 'fits' ? S.fits : fit === 'tight' ? S.tight : S.wontFit;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: ticked, disabled }}
      accessibilityLabel={`${model.name}, ${gb(model.bytes)} GB, ${fitWord}${recommended ? `, ${S.recommended}` : ''}`}
      disabled={disabled}
      onPress={onTick}
      style={({ pressed }) => [styles.option, ticked && styles.optionOn, fit === 'no' && styles.optionOff, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.optionHead}>
        <View style={[styles.marker, { borderColor: ticked ? color.accent : color.track }]}>{ticked ? <View style={styles.dot} /> : null}</View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: fit === 'no' ? color.secondary : color.text }]}>
            {model.name} <Text style={[type.subhead, { color: color.secondary }]}>· {model.params}</Text>
          </Text>
          <Text style={[type.subhead, type.number, { color: color.secondary }]}>{gb(model.bytes)} GB</Text>
        </View>
        {recommended ? <Pill label={S.recommended} bg={color.accent} fg={color.onAccent} /> : null}
      </View>
      <Text style={[type.subhead, { color: fit === 'no' ? color.muted : color.text }]}>{model.goodAt}</Text>
      <View style={styles.inline}>
        <FitPill fit={fit} />
        <Pill label={model.licence} bg={color.raised} fg={color.secondary} />
      </View>
      {reason ? <Text style={[type.footnote, type.number, { color: fit === 'no' ? color.muted : color.secondary }]}>{reason}</Text> : null}
    </Pressable>
  );
}

function ProgressBar({ pct }: { pct: number }) {
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }} style={styles.track}>
      <View style={[styles.fill, { width: `${pct}%` }]} />
    </View>
  );
}

export interface DownloadActions {
  onDownload: () => void;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
  onDelete: () => void;
  onRetry: () => void;
}

/**
 * The action area for the ticked model. `active` is true when the store's model is the ticked one,
 * so its download / ready / failed state applies; otherwise the Download button shows.
 */
export function DownloadPanel({
  slm,
  active,
  bytes,
  canDownload,
  actions,
}: {
  slm: SlmState;
  active: boolean;
  bytes: number;
  canDownload: boolean;
  actions: DownloadActions;
}) {
  const status = active ? slm.status : 'none';
  if (status === 'downloading' || status === 'paused') {
    const total = slm.bytesTotal || bytes;
    const pct = total > 0 ? Math.min(100, Math.floor((slm.bytesDone / total) * 100)) : 0;
    return (
      <View style={styles.panel}>
        <ProgressBar pct={pct} />
        <Text style={[type.subhead, type.number, { color: color.secondary }]}>{S.progress(gb(slm.bytesDone), gb(total))}</Text>
        {slm.errorDetail ? <Text style={[type.footnote, { color: color.muted }]}>{slm.errorDetail}</Text> : null}
        <View style={styles.buttons}>
          {status === 'downloading' ? (
            <Button label={S.pause} kind="secondary" onPress={actions.onPause} style={styles.flex} />
          ) : (
            <Button label={S.resume} kind="secondary" onPress={actions.onResume} style={styles.flex} />
          )}
          <Button label={S.cancel} kind="secondary" onPress={actions.onCancel} style={styles.flex} />
        </View>
      </View>
    );
  }
  if (status === 'verifying') {
    return (
      <View style={styles.panel}>
        <ProgressBar pct={100} />
        <Text style={[type.subhead, { color: color.secondary }]}>{S.verifying}</Text>
      </View>
    );
  }
  if (status === 'ready') {
    return (
      <View style={styles.panel}>
        <Text style={[type.headline, { color: color.accent }]}>{S.ready}</Text>
        <Button label={S.deleteModel} kind="secondary" icon="trash" onPress={actions.onDelete} />
      </View>
    );
  }
  if (status === 'failed') {
    return (
      <View style={styles.panel}>
        <View style={styles.inline}>
          <Icon name="warning" size={16} tint={color.signal} />
          <Text style={[type.subhead, { color: color.signal, flex: 1 }]}>{slm.error ? `${S.failed} ${slm.error}` : S.failed}</Text>
        </View>
        {slm.errorDetail ? <Text style={[type.footnote, { color: color.muted }]}>{slm.errorDetail}</Text> : null}
        {slm.resumeState ? <Text style={[type.footnote, { color: color.secondary }]}>{S.progress(gb(slm.bytesDone), gb(slm.bytesTotal || bytes))}</Text> : null}
        <Button label={S.retry} onPress={actions.onRetry} />
      </View>
    );
  }
  return <Button label={S.download(gb(bytes))} icon="download" onPress={actions.onDownload} disabled={!canDownload} />;
}

/** Quiet line under the empty Coach chat when no model is ready yet. */
export function ChooseModelHint() {
  return (
    <View style={styles.hint}>
      <Text style={[type.footnote, { color: color.secondary, flexShrink: 1 }]}>{S.hint}</Text>
      <Pressable accessibilityRole="link" accessibilityLabel={S.hintLink} onPress={() => router.push('/model')} hitSlop={8}>
        <Text style={[type.footnote, { color: color.accent, fontWeight: '600' }]}>{S.hintLink}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { minHeight: size.buttonSecondary, flexDirection: 'row', alignItems: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  spec: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.xs, borderRadius: radius.pill, paddingHorizontal: space.sm + 2, paddingVertical: space.xs },
  option: { backgroundColor: color.card, borderRadius: radius.card, borderWidth: 1, borderColor: color.edge, padding: space.lg, gap: space.md },
  optionOn: { borderColor: color.accent },
  optionOff: { opacity: 0.7 },
  optionHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  marker: { width: space.xl + space.xs, height: space.xl + space.xs, borderRadius: radius.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  dot: { width: space.md, height: space.md, borderRadius: radius.pill, backgroundColor: color.accent },
  panel: { gap: space.md },
  buttons: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
  track: { height: space.sm - 2, borderRadius: radius.pill, backgroundColor: color.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.accent },
  hint: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingTop: space.lg },
});
