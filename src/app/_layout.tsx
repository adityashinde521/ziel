import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { initStorage } from '@/data/storage';
import { initTelemetry } from '@/telemetry/otel';
import { color } from '@/theme/tokens';

initStorage();
// No-op unless EXPO_PUBLIC_OTLP_URL is set; only allowlisted span attributes are exported.
initTelemetry({ appVersion: Constants.expoConfig?.version });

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
