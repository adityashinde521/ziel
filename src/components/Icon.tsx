import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { color } from '@/theme/tokens';

/**
 * One semantic icon set (UX spec §3: stroke glyphs, no emoji). Screens name the meaning, not the glyph,
 * so the set can be swapped in one place.
 */
const GLYPH = {
  today: 'sunny-outline',
  plan: 'calendar-clear-outline',
  coach: 'chatbubble-ellipses-outline',
  you: 'person-circle-outline',
  run: 'walk-outline',
  ride: 'bicycle-outline',
  swim: 'water-outline',
  strength: 'barbell-outline',
  hyrox: 'flame-outline',
  mobility: 'body-outline',
  rest: 'moon-outline',
  fuel: 'restaurant-outline',
  drop: 'water-outline',
  lab: 'flask-outline',
  heart: 'heart-outline',
  sleep: 'bed-outline',
  weather: 'partly-sunny-outline',
  check: 'checkmark',
  checkCircle: 'checkmark-circle',
  chevron: 'chevron-forward',
  back: 'chevron-back',
  close: 'close',
  add: 'add',
  remove: 'remove',
  send: 'arrow-up',
  shield: 'shield-checkmark-outline',
  lock: 'lock-closed-outline',
  cloud: 'cloud-upload-outline',
  pulse: 'pulse-outline',
  download: 'download-outline',
  trash: 'trash-outline',
  warning: 'warning-outline',
  call: 'call',
  undo: 'arrow-undo-outline',
  swap: 'swap-horizontal-outline',
  time: 'time-outline',
  airplane: 'airplane-outline',
  flag: 'flag-outline',
  trophy: 'trophy-outline',
  sparkles: 'sparkles-outline',
  info: 'information-circle-outline',
  book: 'book-outline',
  leaf: 'leaf-outline',
} as const satisfies Record<string, ComponentProps<typeof Ionicons>['name']>;

export type IconName = keyof typeof GLYPH;

export function Icon({ name, size = 20, tint = color.text }: { name: IconName; size?: number; tint?: string }) {
  return <Ionicons name={GLYPH[name]} size={size} color={tint} accessibilityElementsHidden importantForAccessibility="no" />;
}

/** Discipline → icon, used by session rows and the week strip. */
export const DISCIPLINE_ICON: Record<string, IconName> = {
  run: 'run',
  ride: 'ride',
  swim: 'swim',
  strength: 'strength',
  hyrox: 'hyrox',
  mobility: 'mobility',
  rest: 'rest',
};
