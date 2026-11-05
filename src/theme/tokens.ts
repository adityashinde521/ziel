/**
 * Midnight / Volt design system. Values from docs/reference/ziel/UX_REDESIGN_2026-11-04.md §3 and the
 * artboards in docs/design/midnight-volt/ (CSS read 5 Nov 2026). Components use these roles and nothing else.
 */
export const color = {
  ground: '#05070A',
  card: '#12161C',
  raised: '#1D232B',
  text: '#F2F5F8',
  secondary: '#97A0AD',
  muted: '#556070',
  hairline: 'rgba(255,255,255,0.07)',
  /** Card edge (artboard: inset 0 0 0 1px rgba(255,255,255,.05)). */
  edge: 'rgba(255,255,255,0.06)',
  track: 'rgba(255,255,255,0.12)',
  accent: '#C6F432',
  onAccent: '#000000',
  /** color-mix(accent 22%, card). */
  accentTint: '#3A4721',
  /** Warnings only: pain, referral, allergy, Call 112. */
  signal: '#FFA36C',
  signalTint: '#3A2A22',
  /** Frosted tab bar fill (rgba(18,22,28,.80)); RN has no backdrop blur, so slightly more opaque. */
  bar: 'rgba(18,22,28,0.94)',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 32 } as const;

export const radius = {
  tile: 8,
  button: 12,
  card: 20,
  chip: 18,
  pill: 999,
  /** Legacy aliases used by stream code; prefer the named roles above. */
  sm: 8,
  md: 20,
  lg: 20,
} as const;

/** Bottom padding every scrolling screen needs so content clears the floating tab bar. */
export const TAB_BAR_CLEARANCE = 120;

export const size = { button: 50, buttonSecondary: 44, chip: 36, row: 60, tile: 30, fab: 62 } as const;

/** Type scale (UX spec §3): large title 34/41 · title 22/28 · headline 17/22 · body 17/22 · subhead 15/20 · footnote 13/18 · caption 12/16. */
export const type = {
  hero: { fontSize: 34, lineHeight: 41, fontWeight: '800' as const, letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.3 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' as const },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400' as const, letterSpacing: -0.1 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
  /** Eyebrows: 13 px uppercase footnote in secondary (not monospaced). */
  eyebrow: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const, letterSpacing: 0.6, textTransform: 'uppercase' as const },
  /** Tabular figures for every number. */
  number: { fontVariant: ['tabular-nums' as const] },
} as const;

export type ColorRole = keyof typeof color;
