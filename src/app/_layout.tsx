import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { initStorage } from '@/data/storage';
import { color } from '@/theme/tokens';

initStorage();

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: color.ground },
          headerTintColor: color.text,
          contentStyle: { backgroundColor: color.ground },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      </Stack>
    </>
  );
}
