import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { chatStore, clearRedFlag, safetyStore } from '@/data/chatStore';
import { useStore } from '@/data/persistedStore';
import { profileStore } from '@/data/profileStore';
import type { ChatMessage, Lang } from '@/domain/types';
import { Composer, MessageBubble, RedFlagBanner } from '@/features/coach_chat/components';
import { sendCoachMessage } from '@/features/coach_chat/engine';
import { color, space, type } from '@/theme/tokens';

function openEmergency(card?: string, lang?: Lang) {
  router.push({ pathname: '/emergency', params: { ...(card ? { card } : {}), ...(lang ? { lang } : {}) } });
}

/** Coach chat (skill coach_chat): safety lexicon first, then the model, then the output guard. */
export default function CoachScreen() {
  const messages = useStore(chatStore);
  const safety = useStore(safetyStore);
  const profile = useStore(profileStore);
  const lang: Lang = profile?.language ?? 'en';
  const [busy, setBusy] = useState(false);
  const list = useRef<FlatList<ChatMessage>>(null);

  const onSend = useCallback(async (text: string) => {
    setBusy(true);
    try {
      const out = await sendCoachMessage(text);
      if (out?.kind === 'emergency') openEmergency(out.cardId, out.lang);
    } finally {
      setBusy(false);
    }
  }, []);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Text style={[type.title, { color: color.text }]}>Coach</Text>
        </View>
        {safety.redFlagOpen ? (
          <View style={styles.bannerWrap}>
            <RedFlagBanner lang={lang} onCleared={() => clearRedFlag()} />
          </View>
        ) : null}
        <FlatList
          ref={list}
          style={styles.fill}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <MessageBubble message={item} onOpenEmergency={() => openEmergency(safety.cardId, lang)} />}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <Text style={[type.body, { color: color.secondary }]}>
              {lang === 'de'
                ? 'Frag mich alles zu deinem Training. Was du schreibst, bleibt auf deinem Telefon, außer den letzten Nachrichten, die bereinigt an den Coach gehen.'
                : 'Ask me anything about your training. What you write stays on your phone, except the last few messages, which go to the coach after the privacy filter.'}
            </Text>
          }
        />
        <Composer busy={busy} lang={lang} onSend={onSend} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  fill: { flex: 1 },
  header: { paddingHorizontal: space.lg, paddingVertical: space.md },
  bannerWrap: { paddingHorizontal: space.lg },
  list: { padding: space.lg, gap: space.md },
});
