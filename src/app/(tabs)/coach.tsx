import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { slmStore } from '@/ai/slm/state';
import { Footnote, H1 } from '@/components/ui';
import { chatStore, clearRedFlag, safetyStore } from '@/data/chatStore';
import { useStore } from '@/data/persistedStore';
import { profileStore } from '@/data/profileStore';
import type { ChatMessage, Lang } from '@/domain/types';
import { Composer, composerBottomOffset, EmptyChat, MessageBubble, RedFlagBanner, useKeyboardOpen } from '@/features/coach_chat/components';
import { sendCoachMessage } from '@/features/coach_chat/engine';
import { ChooseModelHint } from '@/features/model_picker/components';
import { color, space } from '@/theme/tokens';

function openEmergency(card?: string, lang?: Lang) {
  router.push({ pathname: '/emergency', params: { ...(card ? { card } : {}), ...(lang ? { lang } : {}) } });
}

/** Coach chat (skill coach_chat; artboard CoachChat): safety lexicon first, then the model, then the output guard. */
export default function CoachScreen() {
  const messages = useStore(chatStore);
  const safety = useStore(safetyStore);
  const profile = useStore(profileStore);
  const slm = useStore(slmStore);
  const lang: Lang = profile?.language ?? 'en';
  const [busy, setBusy] = useState(false);
  const list = useRef<FlatList<ChatMessage>>(null);
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  // On iOS the keyboard covers the floating tab bar, so the composer only needs a small gap above it.
  const bottom = keyboardOpen && Platform.OS === 'ios' ? space.sm : composerBottomOffset(insets.bottom);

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
          <H1>Coach</H1>
          <Footnote>{lang === 'de' ? 'Kennt deinen Plan · standardmäßig privat' : 'Knows your plan · private by default'}</Footnote>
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
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => <MessageBubble message={item} onOpenEmergency={() => openEmergency(safety.cardId, lang)} />}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <>
              <EmptyChat lang={lang} disabled={busy} onPick={onSend} />
              {slm.status !== 'ready' ? <ChooseModelHint /> : null}
            </>
          }
        />
        <View style={[styles.composerWrap, { paddingBottom: bottom }]}>
          <Composer busy={busy} lang={lang} onSend={onSend} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  fill: { flex: 1 },
  header: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.md, gap: 2 },
  bannerWrap: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  list: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.lg, gap: 10 },
  composerWrap: { paddingHorizontal: space.lg, paddingTop: space.sm },
});
