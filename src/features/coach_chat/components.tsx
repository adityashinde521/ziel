import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ChatMessage, Lang } from '@/domain/types';
import { color, radius, space, type } from '@/theme/tokens';

import { EASY_ONLY_NOTE, type SafetyCardPayload } from './cards';

const BADGE: Record<NonNullable<ChatMessage['provider']>, string> = {
  claude: 'Claude · pilot',
  template: 'Offline template',
  fake: 'Offline template',
  slm: 'On device',
};

export function ProviderBadge({ provider }: { provider: NonNullable<ChatMessage['provider']> }) {
  return (
    <Text accessibilityLabel={`Answered by ${BADGE[provider]}`} style={[type.caption, styles.badge]}>
      {BADGE[provider]}
    </Text>
  );
}

function SafetyCardView({ text, payload, onOpenEmergency }: { text: string; payload: SafetyCardPayload; onOpenEmergency: () => void }) {
  const emergency = payload.severity === 'emergency';
  const urgent = payload.severity === 'urgent';
  const de = payload.lang === 'de';
  return (
    <View style={[styles.safety, (emergency || urgent) && { borderColor: color.signal }]} accessibilityRole="summary">
      <Text style={[type.caption, styles.safetyLabel, (emergency || urgent) && { color: color.signal }]}>
        {emergency ? (de ? 'Notfall' : 'Emergency') : urgent ? (de ? 'Heute abklären' : 'Get checked today') : de ? 'Hinweis' : 'Safety note'}
      </Text>
      <Text style={[type.body, { color: color.text }]}>{text}</Text>
      {emergency ? (
        <Pressable accessibilityRole="button" onPress={onOpenEmergency} style={styles.safetyButton}>
          <Text style={[type.headline, { color: color.text }]}>{de ? 'Notfall-Bildschirm öffnen' : 'Open emergency screen'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function MessageBubble({ message, onOpenEmergency }: { message: ChatMessage; onOpenEmergency: () => void }) {
  if (message.card?.kind === 'safety') {
    return <SafetyCardView text={message.text} payload={message.card.payload as SafetyCardPayload} onOpenEmergency={onOpenEmergency} />;
  }
  const mine = message.role === 'user';
  return (
    <View style={[styles.row, mine ? styles.rowMine : styles.rowCoach]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.coach]}>
        <Text style={[type.body, { color: mine ? color.onAccent : color.text }]}>{message.text}</Text>
      </View>
      {!mine && message.provider ? <ProviderBadge provider={message.provider} /> : null}
    </View>
  );
}

export function RedFlagBanner({ lang, onCleared }: { lang: Lang; onCleared: () => void }) {
  return (
    <View style={styles.banner}>
      <Text style={[type.body, { color: color.text, flex: 1 }]}>{EASY_ONLY_NOTE[lang]}</Text>
      <Pressable accessibilityRole="button" onPress={onCleared} hitSlop={8}>
        <Text style={[type.headline, { color: color.accent }]}>{lang === 'de' ? 'Freigegeben' : "I've been cleared"}</Text>
      </Pressable>
    </View>
  );
}

export function Composer({ busy, lang, onSend }: { busy: boolean; lang: Lang; onSend: (text: string) => void }) {
  const [text, setText] = useState('');
  const send = () => {
    const t = text.trim();
    if (!t || busy) return;
    setText('');
    onSend(t);
  };
  return (
    <View style={styles.composer}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={lang === 'de' ? 'Schreib deinem Coach' : 'Message your coach'}
        placeholderTextColor={color.muted}
        style={[type.body, styles.input]}
        multiline
        maxLength={2000}
        accessibilityLabel={lang === 'de' ? 'Nachricht' : 'Message'}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={lang === 'de' ? 'Senden' : 'Send'}
        disabled={busy || !text.trim()}
        onPress={send}
        style={[styles.send, { opacity: busy || !text.trim() ? 0.4 : 1 }]}
      >
        {busy ? <ActivityIndicator color={color.onAccent} /> : <Text style={[type.headline, { color: color.onAccent }]}>↑</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.xs, maxWidth: '85%' },
  rowMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  rowCoach: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { borderRadius: radius.lg, paddingVertical: space.sm, paddingHorizontal: space.md },
  mine: { backgroundColor: color.accent },
  coach: { backgroundColor: color.card },
  badge: { color: color.muted, paddingHorizontal: space.sm },
  safety: { backgroundColor: color.card, borderRadius: radius.md, borderWidth: 1, borderColor: color.hairline, padding: space.lg, gap: space.sm },
  safetyLabel: { color: color.secondary, textTransform: 'uppercase', letterSpacing: 0.6 },
  safetyButton: { backgroundColor: color.signal, borderRadius: radius.pill, paddingVertical: space.sm, alignItems: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.raised, borderRadius: radius.md, padding: space.md },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, padding: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.hairline, backgroundColor: color.ground },
  input: { flex: 1, color: color.text, backgroundColor: color.card, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm, maxHeight: 120 },
  send: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
});
