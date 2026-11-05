# Ziel — Brand Design Kit

Version 1.0 · 5 Nov 2026. Source of truth for colour, type and shape in the app: `src/theme/tokens.ts` (Midnight / Volt). This kit adds the brand rules around it: logo, voice, imagery, slides.

---

## 1. Essence

| | |
|---|---|
| **Promise** | Start line ready. Finish line healthy. |
| **Belief** | Every person with a big goal deserves a coach who knows them — without giving their life away. |
| **Personality** | Calm · honest · precise · warm · quietly confident |
| **Never** | Loud · preachy · shaming · hype · "AI magic" |
| **One word** | *Ziel* — goal, finish line |

## 2. Logo

**Wordmark:** `ziel` in lowercase, heavy weight (800), tight tracking (−0.6), followed by a **Volt dot** — the finish line reached.

```
ziel●        ● = Volt #C6F432, diameter = x-height × 0.45, baseline-aligned
```

| Use | Rule |
|---|---|
| On dark (default) | Wordmark in Text `#F2F5F8`, dot in Volt |
| On light | Wordmark in Ground `#05070A`, dot in Volt only on large sizes; else Ground |
| App icon | Volt dot centred on Ground, rounded square; no wordmark |
| Clear space | Height of the "z" on every side |
| Minimum size | 64 px wide (wordmark), 24 px (dot icon) |
| Don't | Capitalise, stretch, outline, add gradients, recolour the dot, put on photos without a dark scrim |

**Co-brand:** "Ziel · by falkemedia" — falkemedia logo at 60% of the wordmark height, hairline divider between.

## 3. Colour (Midnight / Volt)

Dark first. One accent. Signal only for warnings.

| Role | Hex | Use | Share |
|---|---|---|---|
| Ground | `#05070A` | Background | ~70% |
| Card | `#12161C` | Cards, rows | ~20% |
| Raised | `#1D232B` | Tiles, secondary buttons | |
| Text | `#F2F5F8` | Primary text | |
| Secondary | `#97A0AD` | Captions, eyebrows | |
| Muted | `#556070` | Disabled, rest days | |
| **Volt** | `#C6F432` | "You, now, done": primary action, today, the dot | ≤ 5% |
| On Volt | `#000000` | Text on Volt | |
| Volt tint | `#3A4721` | Selected tab, Recommended badge | |
| **Signal** | `#FFA36C` | Pain, allergy, referral, *Call 112* — nothing else | rare |

Rules: graphics use Text + Volt only (no per-sport colours). Never put Volt text on white. Signal never decorates.

## 4. Typography

| Platform | Typeface |
|---|---|
| iOS | SF Pro (system) |
| Android | Roboto (system) |
| Slides / print | Inter (free, close to both) |

| Style | Size / line | Weight | Use |
|---|---|---|---|
| Hero | 34 / 41 | 800, −0.6 tracking | The headline sentence ("24 weeks to race day") |
| Title | 22 / 28 | 700 | Section titles |
| Headline | 17 / 22 | 600 | Card titles, buttons |
| Body | 17 / 22 | 400 | Text |
| Subhead | 15 / 20 | 400 | Rows, chat |
| Footnote | 13 / 18 | 400 | Explanations |
| Eyebrow | 13 / 18 | 600, UPPERCASE, +0.6 | Labels above titles |

**Every number uses tabular figures.** Slides: same ratios, Hero at 72–96 pt.

## 5. Shape and layout

Cards 20 px radius with a 1 px edge (`rgba(255,255,255,.06)`) · buttons 12 px, 50 px tall (primary) / 44 px (secondary) · chips 36 px pills · rows 60 px with 30 px icon tiles (8 px radius) · screen padding 16 · floating pill tab bar · round Volt Coach button (62 px).

## 6. Iconography

Stroke icons only (Ionicons outline set, ~1.9 px stroke). No emoji. Icons name meaning, not decoration: sun = Today, calendar = Plan, chat = Coach, person = You, flask = Fueling Lab, shield = Privacy, warning = Signal only.

## 7. Data visualisation

Road-to-race bars in Track grey, **this week in Volt**, "you are here" marker. Week dots: done = Volt check, today = ring, planned = filled muted, rest = small dot. No rings, gauges or 0–100 scores — bands and words ("in your usual range").

## 8. Voice and tone

We sound like a calm coach who has seen it all. Short sentences. Active voice. Plain words.

| Do | Don't |
|---|---|
| "Easy today. You slept less than six hours." | "Your readiness score is 42/100." |
| "Adapted" | "Missed" / red crosses / broken streaks |
| "Sourced, not yet expert-reviewed." | "Science-backed", "medically proven" |
| "Stays on your phone by default." | "100% private", "nothing ever leaves" |
| "Something hurts? Let's check in." | Diagnosing ("sounds like a strain") |
| "Grams per hour" | Calories, BMI, weight targets |

**Microcopy patterns:** headline = the takeaway, written by code · every change says why · every number can be tapped for its source · beginners see "done so far", committed athletes "left to go".

## 9. Imagery

Real amateurs, not models. Early morning, dusk, rain, kitchen tables. Dark scrims so white text reads. Food shot top-down, natural light, real portions (falkemedia style). Never: six-packs, before/after bodies, scales, extreme suffering as aspiration.

## 10. Motion

Calm and quick (150–250 ms). Cards rise, nothing bounces. The Volt dot "completes" on milestones — one small celebration, never confetti storms.

## 11. Slides (jury deck)

- **Ground** background, one idea per slide, one line of Hero text, at most three numbers.
- Numbers huge in Volt, label in Secondary under it.
- Screens shown on a dark phone frame, never cropped mid-word.
- Source in Footnote at the bottom of any slide with a statistic.
- Section rhythm by Golden Circle: **WHY** (slides 1–3) · **HOW** (4–6) · **WHAT** (7–10) · ask (11).
- Final slide: wordmark `ziel●` + promise, nothing else.

## 12. Accessibility

Text on Ground and Card passes WCAG AA (Text and Secondary ≥ 4.5:1; Volt on Ground ≥ 12:1). Every control has a screen-reader label. Icons always have text. Large text never truncates numbers.
