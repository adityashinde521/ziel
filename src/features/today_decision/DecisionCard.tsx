import { StyleSheet, Text, View } from 'react-native';

import { Body, Caption, Card } from '@/components/ui';
import type { PlannedSession, ReadinessResult } from '@/domain/types';
import { color, radius, space, type } from '@/theme/tokens';

import { DECISION_LABEL, DECISION_LINE, REASON_TEXT, sessionLine } from './copy';

/** Push / Steady / Protect, the reasons in words and the adjusted session. No score is shown (handoff §6.8). */
export function DecisionCard({
  result,
  planned,
  explanation,
  provider,
}: {
  result: ReadinessResult;
  planned: PlannedSession | undefined;
  explanation?: string;
  provider?: string;
}) {
  const tone = result.decision === 'push' ? color.accent : result.decision === 'steady' ? color.text : color.signal;
  const changed = planned && result.adjustedSession && (result.adjustedSession.minutes !== planned.minutes || result.adjustedSession.intensity !== planned.intensity);
  return (
    <Card style={{ borderWidth: 1, borderColor: tone }}>
      <View style={styles.row}>
        {(['push', 'steady', 'protect'] as const).map((d) => (
          <View
            key={d}
            accessibilityLabel={`${DECISION_LABEL[d]}${d === result.decision ? ', today' : ''}`}
            style={[styles.pill, { backgroundColor: d === result.decision ? tone : color.raised }]}
          >
            <Text style={[type.headline, { color: d === result.decision ? color.onAccent : color.secondary }]}>{DECISION_LABEL[d]}</Text>
          </View>
        ))}
      </View>
      <Text style={[type.title, { color: color.text }]}>{DECISION_LINE[result.decision]}</Text>
      {explanation ? <Body>{explanation}</Body> : null}
      <Caption>Why</Caption>
      {result.reasons.map((r) => (
        <Body key={r} muted>
          · {REASON_TEXT[r]}
        </Body>
      ))}
      {result.referral === 'urgent' ? (
        <Body>Strong pain: please see a doctor or physio before you train again.</Body>
      ) : null}
      <Caption>{changed ? 'Today, adjusted' : 'Today'}</Caption>
      {changed ? (
        <>
          <Body muted>Planned: {sessionLine(planned)}</Body>
          <Text style={[type.headline, type.number, { color: color.text }]}>Now: {sessionLine(result.adjustedSession)}</Text>
        </>
      ) : (
        <Text style={[type.headline, type.number, { color: color.text }]}>{sessionLine(planned)}</Text>
      )}
      {provider ? <Caption>{provider === 'template' ? 'Explained by the app (offline template)' : `Explained by the coach model (${provider})`}</Caption> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
});
