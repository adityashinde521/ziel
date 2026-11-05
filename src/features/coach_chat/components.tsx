import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip, ChipRow, Eyebrow } from '@/components/ui';
import { Icon } from '@/components/Icon';
import type { ChatMessage, Lang, PlanChangeRequest } from '@/domain/types';
import { color, radius, space, type } from '@/theme/tokens';

import { EASY_ONLY_NOTE, type SafetyCardPayload } from './cards';

/** Artboard CoachChat: bubbles 18 px radius with a 6 px tail corner; inline cards 16 px. */
const BUBBLE_RADIUS = 18;
const TAIL_RADIUS = 6;
const INLINE_CARD_RADIUS = 16;
const SEND_SIZE = 36;

/**
 * Space the composer keeps below itself so it sits above the floating tab bar
 * (TabBar: bottom max(inset, 12) + 8, 54 px items + 4 px padding + 1 px border each side, so ~64 px tall).
 */
export function composerBottomOffset(insetBottom: number): number {
  return Math.max(insetBottom, 12) + 8 + 64 + space.md;
}

const BADGE: Record<NonNullable<ChatMessage['provider']>, string> = {
  claude: 'Claude · test oracle',
  template: 'Offline',
  fake: 'Offline',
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
  const label = emergency ? (de ? 'Notfall' : 'Emergency') : urgent ? (de ? 'Heute abklären' : 'Get checked today') : de ? 'Sicherheitscheck' : 'Safety check';
  return (
    <View style={styles.safety} accessible={!emergency} accessibilityLabel={`${label}. ${text}`} accessibilityRole="summary">
      <View style={styles.safetyHead}>
        <Icon name="warning" size={16} tint={color.signal} />
        <Eyebrow tint={color.signal} style={{ flex: 1 }}>
          {label}
        </Eyebrow>
      </View>
      <Text style={[type.subhead, { color: color.text }]}>{text}</Text>
      {emergency ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={de ? 'Notfall-Bildschirm öffnen' : 'Open emergency screen'}
          onPress={onOpenEmergency}
          style={({ pressed }) => [styles.safetyButton, pressed && { opacity: 0.85 }]}
        >
          <Icon name="call" size={18} tint={color.onAccent} />
          <Text style={[type.headline, { color: color.onAccent }]}>{de ? 'Notfall-Bildschirm öffnen' : 'Open emergency screen'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A plan change parsed from the athlete's words. The athlete previews it; nothing changes until Apply. */
function ChangeCardView({ text, request }: { text: string; request: PlanChangeRequest }) {
  const date = request.dates[0];
  const params: Record<string, string> = { kind: request.kind };
  if (date) params.date = date;
  if (request.kind === 'away') params.days = String(request.dates.length);
  if (request.minutesAvailable) params.minutes = String(request.minutesAvailable);
  if (request.moveTo) params.moveTo = request.moveTo;
  return (
    <View style={[styles.row, styles.rowCoach]}>
      <View style={[styles.bubble, styles.coach, { gap: space.md }]}>
        <Text style={[type.body, { color: color.text }]}>{text}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preview change"
          onPress={() => router.push({ pathname: '/change', params } as never)}
          style={styles.changeButton}
        >
          <Icon name="swap" size={16} tint={color.onAccent} />
          <Text style={[type.subhead, { color: color.onAccent, fontWeight: '600' }]}>Preview change</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function MessageBubble({ message, onOpenEmergency }: { message: ChatMessage; onOpenEmergency: () => void }) {
  if (message.card?.kind === 'safety') {
    return <SafetyCardView text={message.text} payload={message.card.payload as SafetyCardPayload} onOpenEmergency={onOpenEmergency} />;
  }
  if (message.card?.kind === 'change') {
    return <ChangeCardView text={message.text} request={message.card.payload as PlanChangeRequest} />;
  }
  const mine = message.role === 'user';
  const who = mine ? 'You' : 'Coach';
  return (
    <View
      style={[styles.row, mine ? styles.rowMine : styles.rowCoach]}
      accessible
      accessibilityLabel={`${who}: ${message.text}${!mine && message.provider ? `. Answered by ${BADGE[message.provider]}` : ''}`}
    >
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
      <Icon name="warning" size={18} tint={color.signal} />
      <Text style={[type.subhead, { color: color.text, flex: 1 }]}>{EASY_ONLY_NOTE[lang]}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={lang === 'de' ? 'Freigegeben' : "I've been cleared"} onPress={onCleared} hitSlop={8}>
        <Text style={[type.subhead, { color: color.accent, fontWeight: '600' }]}>{lang === 'de' ? 'Freigegeben' : "I've been cleared"}</Text>
      </Pressable>
    </View>
  );
}

const STARTERS: Record<Lang, string[]> = {
  en: ['Only 30 min tomorrow', 'What should I eat before my long run?', 'I slept badly', 'How long is my taper?'],
  de: ['Morgen nur 30 Minuten', 'Was esse ich vor dem langen Lauf?', 'Ich habe schlecht geschlafen', 'Wie lange ist mein Tapering?'],
};

/** Empty chat: a short privacy note and starter questions that send straight away. */
export function EmptyChat({ lang, onPick, disabled }: { lang: Lang; onPick: (text: string) => void; disabled?: boolean }) {
  const de = lang === 'de';
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIntro}>
        <View style={styles.emptyIcon}>
          <Icon name="sparkles" size={22} tint={color.accent} />
        </View>
        <Text accessibilityRole="header" style={[type.title, { color: color.text }]}>
          {de ? 'Frag mich alles zu deinem Training' : 'Ask me anything about your training'}
        </Text>
        <Text style={[type.subhead, { color: color.secondary }]}>
          {de
            ? 'Was du schreibst, bleibt auf deinem Telefon, außer den letzten Nachrichten, die bereinigt an den Coach gehen.'
            : 'What you write stays on your phone, except the last few messages, which go to the coach after the privacy filter.'}
        </Text>
      </View>
      <View style={{ gap: space.sm }}>
        <Eyebrow>{de ? 'Zum Beispiel' : 'Try asking'}</Eyebrow>
        <ChipRow>
          {STARTERS[lang].map((q) => (
            <Chip key={q} label={q} onPress={() => (disabled ? undefined : onPick(q))} />
          ))}
        </ChipRow>
      </View>
    </View>
  );
}

/** Tracks the on-screen keyboard so the composer can drop its tab-bar clearance while typing on iOS. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const a = Keyboard.addListener(showEvt, () => setOpen(true));
    const b = Keyboard.addListener(hideEvt, () => setOpen(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return open;
}

export function Composer({ busy, lang, onSend }: { busy: boolean; lang: Lang; onSend: (text: string) => void }) {
  const [text, setText] = useState('');
  const empty = !text.trim();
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
        placeholderTextColor={color.secondary}
        style={[type.body, styles.input]}
        multiline
        maxLength={2000}
        accessibilityLabel={lang === 'de' ? 'Nachricht' : 'Message'}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={lang === 'de' ? 'Senden' : 'Send'}
        accessibilityState={{ disabled: busy || empty, busy }}
        disabled={busy || empty}
        onPress={send}
        hitSlop={6}
        style={[styles.send, { opacity: busy || empty ? 0.4 : 1 }]}
      >
        {busy ? <ActivityIndicator color={color.onAccent} size="small" /> : <Icon name="send" size={20} tint={color.onAccent} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  changeButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: color.accent,
    borderRadius: radius.button,
    paddingHorizontal: space.lg,
    height: 40,
  },
  row: { gap: space.xs, maxWidth: '85%' },
  rowMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  rowCoach: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { borderRadius: BUBBLE_RADIUS, paddingVertical: space.md, paddingHorizontal: 14 },
  mine: { backgroundColor: color.accent, borderBottomRightRadius: TAIL_RADIUS },
  coach: { backgroundColor: color.card, borderWidth: 1, borderColor: color.edge, borderBottomLeftRadius: TAIL_RADIUS },
  badge: { color: color.muted, paddingHorizontal: space.xs },
  safety: {
    alignSelf: 'flex-start',
    maxWidth: '90%',
    backgroundColor: color.signalTint,
    borderRadius: INLINE_CARD_RADIUS,
    paddingVertical: space.md,
    paddingHorizontal: 14,
    gap: space.sm,
  },
  safetyHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  safetyButton: {
    marginTop: space.xs,
    minHeight: 44,
    borderRadius: radius.button,
    backgroundColor: color.signal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: color.signalTint,
    borderRadius: INLINE_CARD_RADIUS,
    paddingVertical: space.md,
    paddingHorizontal: 14,
  },
  empty: { gap: space.xl, paddingTop: space.sm },
  emptyIntro: { gap: space.sm },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.button,
    backgroundColor: color.accentTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    minHeight: 48,
    paddingLeft: space.lg,
    paddingRight: 6,
    paddingVertical: 6,
    backgroundColor: color.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: color.edge,
  },
  input: { flex: 1, color: color.text, paddingVertical: space.sm - 1, paddingTop: space.sm - 1, maxHeight: 120 },
  send: { width: SEND_SIZE, height: SEND_SIZE, borderRadius: radius.pill, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
});
