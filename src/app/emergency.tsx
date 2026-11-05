import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Button, Card, Eyebrow, H1, H2, Row } from '@/components/ui';
import { safetyStore } from '@/data/chatStore';
import { useStore } from '@/data/persistedStore';
import { profileStore } from '@/data/profileStore';
import type { Lang } from '@/domain/types';
import { emergencyCopy } from '@/features/coach_chat/cards';
import { color, radius, size, space, type } from '@/theme/tokens';

function dial(number: string) {
  Linking.openURL(`tel:${number.replace(/\s/g, '')}`).catch(() => undefined);
}

/**
 * Emergency (handoff §6.5, F6; artboard Emergency): full screen, what to do now, Call 112, first-aid steps,
 * crisis lines, "I'm safe, back to the chat". Works offline; nothing here depends on a model or the network.
 */
export default function EmergencyScreen() {
  const params = useLocalSearchParams<{ card?: string; lang?: string }>();
  const safety = useStore(safetyStore);
  const profile = useStore(profileStore);
  const lang: Lang = params.lang === 'de' || params.lang === 'en' ? params.lang : (profile?.language ?? 'en');
  const copy = emergencyCopy(params.card ?? safety.cardId, lang);
  const de = lang === 'de';

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/coach');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.intro}>
          <View style={styles.eyebrowRow}>
            <Icon name="warning" size={16} tint={color.signal} />
            <Eyebrow tint={color.signal}>{de ? 'Notfall' : 'Emergency'}</Eyebrow>
          </View>
          <H1>{copy.title}</H1>
          <Text style={[type.body, { color: color.secondary }]}>{copy.now}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={de ? '112 anrufen' : 'Call 112'}
          accessibilityHint={de ? 'Öffnet die Telefon-App' : 'Opens the phone app'}
          onPress={() => dial('112')}
          style={({ pressed }) => [styles.call, pressed && { opacity: 0.85 }]}
        >
          <Icon name="call" size={26} tint={color.onAccent} />
          <Text style={[type.title, styles.callText]}>{de ? '112 anrufen' : 'Call 112'}</Text>
        </Pressable>

        <View style={styles.section}>
          <H2 style={styles.inset}>{de ? 'Was jetzt zu tun ist' : 'What to do now'}</H2>
          <Card padded={false}>
            {copy.steps.map((step, i) => (
              <View key={step} style={styles.step} accessible accessibilityLabel={`${de ? 'Schritt' : 'Step'} ${i + 1}: ${step}`}>
                <View style={styles.stepNo}>
                  <Text style={[type.headline, type.number, { color: color.signal }]}>{i + 1}</Text>
                </View>
                <Text style={[type.body, { color: color.text, flex: 1 }]}>{step}</Text>
                {i < copy.steps.length - 1 ? <View style={styles.stepLine} /> : null}
              </View>
            ))}
          </Card>
        </View>

        <View style={styles.section}>
          <Eyebrow style={styles.inset}>{de ? 'Krisentelefon (Deutschland)' : 'Crisis line (Germany)'}</Eyebrow>
          <Card padded={false}>
            <Row
              icon="call"
              tint={color.signal}
              title="0800 111 0 111"
              detail={de ? 'TelefonSeelsorge · kostenlos, rund um die Uhr' : 'TelefonSeelsorge · free, day and night (German)'}
              onPress={() => dial('0800 111 0 111')}
            />
            <Row
              icon="call"
              tint={color.signal}
              title="0800 111 0 222"
              detail={de ? 'TelefonSeelsorge · kostenlos, rund um die Uhr' : 'TelefonSeelsorge · free, day and night (German)'}
              onPress={() => dial('0800 111 0 222')}
              last
            />
          </Card>
        </View>

        <View style={styles.panel}>
          <Icon name="info" size={18} tint={color.secondary} />
          <Text style={[type.subhead, { color: color.text, flex: 1 }]}>
            {de
              ? 'Bis eine Ärztin oder ein Arzt dich freigibt, bleibt dein Plan locker.'
              : 'Until a doctor clears you, your plan stays easy only.'}
          </Text>
        </View>

        <Button kind="secondary" label={de ? 'Mir geht es gut, zurück zum Chat' : "I'm safe, back to the chat"} onPress={back} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  content: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.xxl, gap: 22 },
  intro: { paddingHorizontal: space.xs, gap: space.sm },
  inset: { paddingHorizontal: space.xs },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  call: {
    minHeight: 64,
    borderRadius: radius.button,
    backgroundColor: color.signal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  callText: { color: color.onAccent, fontWeight: '800' },
  section: { gap: space.sm },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingHorizontal: space.lg, paddingVertical: 14, position: 'relative' },
  stepNo: {
    minWidth: size.tile,
    minHeight: size.tile,
    paddingHorizontal: space.xs,
    borderRadius: radius.tile,
    backgroundColor: color.signalTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: { position: 'absolute', left: 60, right: 0, bottom: 0, height: 1, backgroundColor: color.hairline },
  panel: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, backgroundColor: color.raised, borderRadius: 16, padding: space.lg },
});
