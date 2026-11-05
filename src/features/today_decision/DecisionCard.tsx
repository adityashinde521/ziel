import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Footnote } from '@/components/ui';
import { Icon, type IconName } from '@/components/Icon';
import type { PlannedSession, ReadinessResult } from '@/domain/types';
import { color, radius, space, type } from '@/theme/tokens';

import { DECISION_LABEL, DECISION_LINE, reasonsSentence, sessionLine } from './copy';

/**
 * Push / Steady / Protect as a coloured state inside the session card (artboard CheckIn "Good to go" panel):
 * the call, the reasons in words and the adjusted session. No score is shown (handoff §6.8).
 * Push = accent; Steady and Protect = raised; signal only when pain or a referral is involved.
 */
export function DecisionCard({
  result,
  planned,
  explanation,
  provider,
  children,
}: {
  result: ReadinessResult;
  planned: PlannedSession | undefined;
  explanation?: string;
  provider?: string;
  children?: ReactNode;
}) {
  const warn = !!result.referral || result.reasons.includes('pain') || result.reasons.includes('ill');
  const tone = warn ? color.signal : result.decision === 'push' ? color.accent : color.text;
  const bg = warn ? color.signalTint : result.decision === 'push' ? color.accentTint : color.raised;
  const icon: IconName = warn ? 'warning' : result.decision === 'push' ? 'checkCircle' : result.decision === 'steady' ? 'pulse' : 'shield';
  const adjusted = result.adjustedSession;
  const changed = planned && adjusted && (adjusted.minutes !== planned.minutes || adjusted.intensity !== planned.intensity);
  const why = reasonsSentence(result.reasons);
  return (
    <View style={[styles.panel, { backgroundColor: bg }]} accessibilityLabel={`Today's call: ${DECISION_LABEL[result.decision]}`}>
      <View style={styles.head}>
        <Icon name={icon} size={20} tint={tone} />
        <Text style={[type.headline, { color: tone }]}>{DECISION_LABEL[result.decision]}</Text>
      </View>
      <Text style={[type.subhead, { color: color.text }]}>{DECISION_LINE[result.decision]}</Text>
      {why ? <Footnote>{`Why: ${why}.`}</Footnote> : null}
      {explanation ? <Body>{explanation}</Body> : null}
      {result.referral === 'urgent' ? (
        <Text style={[type.subhead, { color: color.signal, fontWeight: '600' }]}>Strong pain: please see a doctor or physio before you train again.</Text>
      ) : null}
      {changed ? (
        <View style={{ gap: 2 }}>
          <Footnote style={type.number}>{`Planned: ${sessionLine(planned)}`}</Footnote>
          <Text style={[type.subhead, type.number, { color: color.text, fontWeight: '600' }]}>{`Now: ${sessionLine(adjusted)}`}</Text>
        </View>
      ) : null}
      {children}
      {provider ? (
        <Text style={[type.caption, { color: color.secondary }]}>
          {provider === 'template' ? 'Explained by the app (offline template)' : provider === 'slm' ? 'Explained on device' : provider === 'claude' ? 'Explained by Claude · test oracle' : `Explained by the coach model (${provider})`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: radius.button + 4, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
