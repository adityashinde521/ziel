import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { verifyInstalled } from '@/ai/slm/modelStore';
import { initStorage } from '@/data/storage';
import { initTelemetry } from '@/telemetry/otel';
import { color } from '@/theme/tokens';

initStorage();
// If the store says a model is ready but its file is gone (reinstall, manual delete), reset to "not installed".
try {
  verifyInstalled();
} catch {
  // Web preview and tests have no model files; nothing to verify.
}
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
