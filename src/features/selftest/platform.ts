import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/** "Android · release build · 1.0.0" / "iOS · Expo Go · 1.0.0" */
export function platformLine(): string {
  const os = Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : Platform.OS;
  const env =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ? 'Expo Go' : __DEV__ ? 'development build' : 'release build';
  const version = Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? '?';
  return `${os} · ${env} · ${version}`;
}
