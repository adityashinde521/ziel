import { router, type Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { color, size, type } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Today', icon: 'today' },
  plan: { label: 'Plan', icon: 'plan' },
  coach: { label: 'Coach', icon: 'coach' },
  you: { label: 'You', icon: 'you' },
};

/**
 * Floating frosted pill (artboard .tabs: left/right 14, bottom 26, 54 px items, 27 px radius,
 * active item tinted Volt). The round Coach button (62 px, Volt) floats beside it on every tab except Coach.
 */
export function TabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 8 }]}>
      <View style={styles.nav} accessibilityRole="tablist">
        {state.routes.map((route, i) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const focused = state.index === i;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tab.label}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={[styles.item, focused && styles.itemOn]}
            >
              <Icon name={tab.icon} size={22} tint={focused ? color.accent : color.text} />
              <Text style={[type.caption, styles.label, { color: focused ? color.accent : color.text }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {current !== 'coach' ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Ask your coach" onPress={() => router.navigate('/coach')} style={styles.fab}>
          <Icon name="coach" size={26} tint={color.onAccent} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  nav: {
    flex: 1,
    flexDirection: 'row',
    padding: 4,
    borderRadius: 31,
    backgroundColor: color.bar,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  item: { flex: 1, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', gap: 2 },
  itemOn: { backgroundColor: color.accentTint },
  label: { fontSize: 10, fontWeight: '600' },
  fab: {
    width: size.fab,
    height: size.fab,
    borderRadius: size.fab / 2,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: color.accent,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
});
