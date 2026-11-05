import { Platform } from 'react-native';

import { oracleRequested } from './oracle';

describe('Claude test oracle gate (dev-only, iOS-only)', () => {
  const env = process.env.EXPO_PUBLIC_ORACLE;
  const os = Platform.OS;

  afterEach(() => {
    process.env.EXPO_PUBLIC_ORACLE = env;
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  });

  it('is on for iOS in a development run when asked for', () => {
    process.env.EXPO_PUBLIC_ORACLE = 'claude';
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    expect(oracleRequested()).toBe(true);
  });

  it('is never on for Android, so Android always tests the on-device model', () => {
    process.env.EXPO_PUBLIC_ORACLE = 'claude';
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    expect(oracleRequested()).toBe(false);
  });

  it('is off when not asked for', () => {
    delete process.env.EXPO_PUBLIC_ORACLE;
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    expect(oracleRequested()).toBe(false);
  });
});
