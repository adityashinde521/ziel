import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Claude as a TEST ORACLE for fast prototyping (plan Part 4). Temporary, development only.
 *
 * The product is SLM-driven: release builds run the on-device model and never use this path.
 * During development an iPhone in Expo Go cannot load the native model runtime, so it may borrow Claude
 * (through the sanitizer, logged in the transparency log, captioned "Claude · test oracle") to exercise
 * the same skill contracts. Nothing in the engines changes: the oracle is just another CoachModel.
 */

/** True inside the Expo Go app (development preview), false in the Ziel APK or a release build. */
export function inExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

/**
 * The oracle is on only when ALL hold: asked for (EXPO_PUBLIC_ORACLE=claude), a development run, and iOS.
 * iOS only: the iPhone runs in Expo Go, which cannot load the native model. Android always runs the real
 * on-device model, so the SLM path is what gets tested there.
 */
export function oracleRequested(): boolean {
  const asked = process.env.EXPO_PUBLIC_ORACLE === 'claude';
  const devRun = (typeof __DEV__ !== 'undefined' && __DEV__) || inExpoGo();
  return asked && devRun && Platform.OS === 'ios';
}

/** Path the dev server forwards to the local Claude proxy (metro.config.js). */
export const ORACLE_ROUTE = '/__oracle';

/**
 * Where the phone reaches the oracle. An explicit EXPO_PUBLIC_CLAUDE_PROXY_URL wins (USB, emulator). Otherwise
 * use the same host the phone already loads the app from, so it also works through the Expo tunnel on a guest
 * Wi-Fi that blocks phone-to-laptop traffic.
 */
export function oracleBaseUrl(): string | undefined {
  const explicit = process.env.EXPO_PUBLIC_CLAUDE_PROXY_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return undefined;
  const host = hostUri.split('/')[0] ?? '';
  const tunnel = /\.(exp\.direct|on\.expo\.app|ngrok\.io|ngrok-free\.app)(:\d+)?$/.test(host);
  return `${tunnel ? 'https' : 'http'}://${tunnel ? host.replace(/:\d+$/, '') : host}${ORACLE_ROUTE}`;
}
