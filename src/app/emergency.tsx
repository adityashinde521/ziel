import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { safetyStore } from '@/data/chatStore';
import { useStore } from '@/data/persistedStore';
import { profileStore } from '@/data/profileStore';
import type { Lang } from '@/domain/types';
import { emergencyCopy } from '@/features/coach_chat/cards';
import { color, radius, space, type } from '@/theme/tokens';

/**
 * Emergency (handoff §6.5, F6): full screen, what to do now, Call 112, first-aid steps, crisis line,
 * "I'm safe, back to the chat". Works offline; nothing here depends on a model or the network.
 */
export default function EmergencyScreen() {
  const params = useLocalSearchParams<{ card?: string; lang?: string }>();
  const safety = useStore(safetyStore);
  const profile = useStore(profileStore);
  const lang: Lang = params.lang === 'de' || params.lang === 'en' ? params.lang : (profile?.language ?? 'en');
  const copy = emergencyCopy(params.card ?? safety.cardId, lang);
  const de = lang === 'de';

  const call = () => {
    Linking.openURL('tel:112').catch(() => undefined);
  };
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/coach');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[type.caption, styles.eyebrow]}>{de ? 'Notfall' : 'Emergency'}</Text>
        <Text style={[type.hero, { color: color.text }]} accessibilityRole="header">
          {copy.title}
        </Text>
        <Text style={[type.headline, { color: color.text }]}>{copy.now}</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={de ? '112 anrufen' : 'Call 112'}
          onPress={call}
          style={({ pressed }) => [styles.call, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Text style={styles.callText}>{de ? '112 anrufen' : 'Call 112'}</Text>
        </Pressable>

        <View style={styles.card}>
          <Text style={[type.caption, styles.eyebrow]}>{de ? 'Was jetzt zu tun ist' : 'What to do now'}</Text>
          {copy.steps.map((step, i) => (
            <View key={step} style={styles.step}>
              <Text style={[type.headline, styles.stepNo]}>{i + 1}</Text>
              <Text style={[type.body, { color: color.text, flex: 1 }]}>{step}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={[type.caption, styles.eyebrow]}>{de ? 'Krisentelefon (Deutschland)' : 'Crisis line (Germany)'}</Text>
          <Text style={[type.body, { color: color.text }]}>
            {de
              ? 'TelefonSeelsorge: 0800 111 0 111 oder 0800 111 0 222, kostenlos, rund um die Uhr.'
              : 'TelefonSeelsorge: 0800 111 0 111 or 0800 111 0 222, free, day and night (German).'}
          </Text>
        </View>

        <Text style={[type.caption, { color: color.secondary }]}>
          {de
            ? 'Bis eine Ärztin oder ein Arzt dich freigibt, bleibt dein Plan locker.'
            : 'Until a doctor clears you, your plan stays easy only.'}
        </Text>

        <Pressable accessibilityRole="button" onPress={back} style={styles.back}>
          <Text style={[type.headline, { color: color.text }]}>{de ? 'Mir geht es gut, zurück zum Chat' : "I'm safe, back to the chat"}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  eyebrow: { color: color.signal, textTransform: 'uppercase', letterSpacing: 0.9 },
  call: { backgroundColor: color.signal, borderRadius: radius.lg, paddingVertical: space.xl, alignItems: 'center' },
  callText: { fontSize: 28, fontWeight: '800', color: color.text, letterSpacing: -0.3 },
  card: { backgroundColor: color.card, borderRadius: radius.md, padding: space.lg, gap: space.md },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepNo: { color: color.signal, width: 20, fontVariant: ['tabular-nums'] },
  back: { backgroundColor: color.raised, borderRadius: radius.pill, paddingVertical: space.md, alignItems: 'center' },
});
