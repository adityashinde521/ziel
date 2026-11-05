/**
 * Semantic roles only (handoff §7). Components use nothing else.
 * Values are a placeholder dark theme ("midnight volt") until the brand file arrives.
 */
export const color = {
  ground: '#0B0D10',
  card: '#15181D',
  raised: '#1F242B',
  text: '#F4F6F8',
  secondary: '#A3ACB8',
  muted: '#5E6773',
  hairline: '#262B33',
  track: '#2A3038',
  accent: '#C6F432',
  onAccent: '#0B0D10',
  accentTint: '#2C3A10',
  signal: '#FF5A4E',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;

export const type = {
  hero: { fontSize: 34, fontWeight: '800' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '700' as const },
  headline: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '500' as const },
  /** Tabular figures for every number (handoff §7). */
  number: { fontVariant: ['tabular-nums' as const] },
} as const;

export type ColorRole = keyof typeof color;
