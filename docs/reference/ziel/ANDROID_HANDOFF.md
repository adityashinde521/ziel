# Ziel for Android: build handoff

For an agent building the Ziel app natively on Android from scratch, with the same features and UX as the iOS app. The brand theme (colours, fonts, logo) comes in a separate file from the owner, so §7 defines roles, not values. Read `ANDROID_DONTS.md` next to this file before writing code, and `ZIEL_BUSINESS_BRIEF.md` for positioning, revenue model, pricing, milestones and open business decisions.

Written 4 Nov 2026 from `main` @ 106b112. Sources: the iOS code in `app/Coach/`, `docs/BRD.md`, `docs/FEATURES.md`, `docs/DECISIONS.md`, `docs/DEVLOG.md`, `docs/UX_REDESIGN_2026-11-04.md`, `JOURNAL.md`, `research/`, `market-research/`. Where a doc and the code disagree, this file follows the code and says so.

**Labels:** *fact* (in code or a checked source) · *falkemedia said* · *estimate* · *assumption* · *open* (nobody has decided).

---

## 1. The task in one page

**Client:** falkemedia, a Kiel media house (~150–160 staff, founder-led). Its products are recipe subscription apps (ZauberTopf Club, Simply Cookit and others) and food magazines. It says nutrition is its expertise.

**Brief:** an AI-powered personal coach toward **one specific goal** (first marathon, triathlon, HYROX). Tagline: *Start line ready. Finish line healthy.* It must combine three things:

1. **Training:** a plan that adapts to progress, time and setbacks.
2. **Recovery:** wearable data to decide when to push and when to rest.
3. **Nutrition:** daily eating and race fuelling tied to training load.

It must be "more than a concept or a chat bot". It must also answer five questions:

- Who exactly is it for, and what will they pay for?
- How is it different from existing training apps and wearables?
- How does falkemedia's content become an edge?
- How does it earn trust with health data?
- How does it work?

**Judging** (Digital Challenge 2026, Kiel; final pitch on 6 Nov 2026):

- **Innovation 40%:**
  - need clearly defined and substantiated: **15%**, the largest single item
  - why AI rather than a non-AI solution: 10%
  - game-changer potential: 5%
  - revenue model: 10%
- **Feasibility 40%:** how it works, value versus the obvious alternatives, risks/ethics/competition, and the long-term path, 10% each.
- **Pitch 20%.**

AI is optional, but if it is used, its advantage has to be shown.

**What this means for the build:** every screen should make one of three things visible:

- the need it answers
- why AI does it better than a static plan plus recipes
- that personal data is safe

## 2. The problem, the hypotheses and what is known

### Problem statement (working draft, not validated with users)

> First-time and self-coached endurance athletes have no coach, so the plan, the recovery signals and the food don't talk to each other. When life gets in the way (a bad night, a trip, a niggle), they guess, and they ask chatbots about health while worrying about who reads it.

### Evidence we have (all from `research/evidence-register.md`; confidence 1–5)

| Claim | Number | Source | Conf. |
|---|---|---|---|
| Participation is growing | Germany's top-20 marathons: 110,182 finishers in 2025 (+4.5%); HYROX: 570k athletes (24/25) → 1.5M (25/26), company figures | S01; market-research | 4; 3 |
| Novices get hurt | First-time NYC marathon entrants: 48.5% minor and 8.9% major injury in training (n=720) | S02 | 4 |
| Fuelling is wrong | Marathoners took ~35 g carbohydrate/h against 60–90 g/h guidance (n=221, 2012) | S04 | 4 |
| Under-fuelling is common | Signs of low energy availability in 42.5% of women and 17.6% of men (Boston entrants, n=1,030) | S03 | 4 |
| Guidance beats a PDF | Adherence: trainer 88%, app 81%, PDF plan 52% (RCT, n=79, strength training) | S05 | 3 |
| Chatbots are unreliable on sports nutrition | 31–74% accuracy on expert questions (2024 models) | S06 | 4 |
| Privacy matters with health AI | 77% of US adults are concerned about health data given to AI chatbots; 32% already use them for health | R01 (KFF, Mar 2026) | 5 |
| Apple's AI coach is not on-device only | Workout Buddy needs internet for the whole workout | R02 | 4 |
| Closest all-in-one competitor is small | 2PEAK (adaptive plan + meal plan): 11 App Store ratings | S10 | 4 |
| falkemedia has a food audience | ZauberTopf app: "über 10.000 geprüfte Rezepte", 4.8★ from 17,854 ratings, €6.99/mo; ~82k newsletter subscribers | S07, S08 | 5, 3 |

### What is NOT known (and matters most)

- **Has any amateur athlete without a coach said they have this problem, or would pay?** No. There are no interview notes on record:
  - The Paul Porthun notes are empty.
  - Three of the four organised interviewees are elite sailors with coaches, not the target user.
  - Lukas Nissen (amateur HYROX athlete, falkemedia recipe developer) is the only close match.
- **Willingness to pay** has no source at all.
- **falkemedia's own numbers** (prices, churn, CRM size, recipe nutrition data) were asked for and never received. The recipe export doesn't exist, so recipes in the iOS app are 62 mock samples.
- **No expert has reviewed** the sports-science rules. They are Claude-authored, cited, and "approved for testing" only.

### Hypotheses (ranked on 30 Oct; status as of 4 Nov)

| # | Hypothesis | What would kill it | Status |
|---|---|---|---|
| H1 | **Nutrition-first coach:** turns each day's training load into falkemedia meals and race fuelling | Recipes lack nutrition data; no wearable access; falkemedia sees sport as off-brand | Built as the "complete plan": fuel before, during and after every session, plus recipes. Recipes are mock. **Unvalidated with users.** |
| H2 | **Season pass toward one race** | Users want an ongoing service | Became the "Race Pass €49" price hypothesis |
| H3 | Household performance kitchen | No amateur demand | Parked |
| H4 | License the nutrition engine to other apps | falkemedia wants its own brand | Parked |
| H5 | **On-device privacy is a reason to buy** | Users don't care where the model runs | Supported by R01 (US survey); not tested with our users |
| H6 | **Adaptation is the core value** (the plan changes when life happens, explained and undoable) | A fixed plan is good enough | Reddit research and Osama's brief point here; competitors already adapt, so the edge has to be clarity plus food |
| H7 | **Coach-and-cohort (B2B):** a human coach follows a group in Ziel; buyers are clubs/HYROX gyms and companies (event readiness) | Free coach tools are "good enough"; buyers need individual health data or ROI proof | Added 5 Nov, desk research only: plausible as a second channel, not the core. Pro squads ruled out. `research/hypotheses/2026-11-05-b2b-coach-cohort.md`. **Not in scope for the Android v1 build; don't build a coach view until an owner decision.** |
| Baseline | What athletes do today: free plan + calorie app + recipes | — | **Every value claim must beat this.** |

**Reddit and secondary research** (`market-research/`, exploratory, not statistical):

- Pain points: plans that don't fit real weeks, surprise automatic changes, conflicting recovery signals, too many apps, nutrition advice that's hard to act on.
- Some experienced athletes want no all-in-one app.
- Athletes want control: their own feeling should be able to overrule the score.

### Market and price (estimates and hypotheses; see `docs/pitch/MARKET_RESEARCH.md`)

- **Competitors** (annual prices, checked 4 Nov):
  - Runna €119.99 (verified on the App Store)
  - Strava €74.99, Hexis €129.99, MOTTIV $179.99, Oura €69.99 (vendor pages; not yet in the evidence register)
- **The gap** nobody fills in one product: a goal plan, food for each session, adaptation from how you feel, and a coach that keeps what you say on the phone.
- **Price hypothesis:** €9.99/month, €79.99/year, or a €49 Race Pass. Safety, data export/delete and help are always free.
- **Benchmarks** (RevenueCat 2026, global): Health & Fitness download-to-paid by day 35 is 2.9%; trial-to-paid 37.7%.
- **Customer acquisition cost:** our estimate for paid social is €79–158 per payer (S12), which does not work at this price. The case rests on falkemedia's owned channels. *open*

## 3. What was built on iOS (summary)

**Timeline:**

- **2 Nov:** a solo builder with Claude Code started from a lab app.
- **4 Nov:** about 30 features, most of them "logic + tests" and some with screens.

**Stack:** SwiftUI; llama.cpp running LFM3-1.7B (Q4_0, 1.05 GB); EmbeddingGemma-300M; SQLite; Supabase (EU, Ireland) as the editing and review backend for knowledge.

**Measured on an iPhone 17:**

- 45–47 tokens/s decode
- 0.1–0.4 s to first token
- 0.45–0.57 GB app memory
- 14.5 s cold model load
- thermal throttling to 79% speed after ~20 s of continuous generation

| Area | State on iOS (4 Nov) |
|---|---|
| Onboarding with adaptive question bank | Live on phone |
| Plan engine + validators (0 violations over a 42-persona matrix) | Live |
| Readiness (check-in + sleep + resting HR + HRV) | Live; HRV and sleep unproven (no Apple Watch was available) |
| Coach chat (on-device model) with safety guard, memory, knowledge retrieval | Live; chat quality is the weakest area (Persona Lab 1.71/5) |
| Safety Guard (deterministic EN+DE lexicon) | Live; emergency recall 100% on 355 phrases, 0.9% false positives |
| Plan changes by chat or calendar, with preview, apply and undo | Logic live; UI partly done |
| Fuel and recovery on every session; recipes | Logic built; **recipes mock**; screens partial |
| Weekly feedback loop (14-day) | Logic, no screen |
| Vision: meal photo, injury photo, form photo | Logic on phone; form checks gated by pose detection |
| Weather, calendar, race day and post-race, HYROX station goals | Built; calendar not tried on a phone |
| Cycle tracking (symptom-led) | Logic + screen |
| Community | Demo content; posting needs accounts (code exists, not opened) |
| Paywall | Entitlement logic only; **nothing is gated**; product IDs are placeholders |
| Support agent, proactive coach, notifications, widgets, watch | Logic only, or design only |

**Honest weak points a jury will probe:**

- nutrition is mock
- rules are not expert-reviewed
- no user evidence of need
- the model licence is free only under $10M group revenue
- chat quality

## 4. Product spec

### 4.1 Scope (v1)

- **Events** (the only entry points; no free text, D-054): Marathon, Half marathon, 10K, 5K, HYROX, Sprint triathlon, Olympic triathlon, Cycling event.
- **Languages:** English and German, complete parity.
- **Region:** EU first.
- **Users:** 16+. Under-18s get youth safeguards: no body goals, conservative volume, no supplements or caffeine.
- **Out of scope:**
  - medical diagnosis or treatment of any kind
  - sailing
  - human coaches in the loop (v1 refers to professionals instead)
  - multiple events at once

### 4.2 Product principles (non-negotiable; each came from a real failure or a decision)

1. **Personal data stays on the phone.** Chat, persona, health and cycle data are never sent to a server. Only abstract, consented and content-free things leave the phone (D-004).
2. **Numbers come from code, never from the model.** This covers plan minutes, paces, grams, thresholds and severity. The model phrases text and extracts labelled spans (D-020, D-034).
3. **Safety first, deterministically.** A lexicon screens every message before the model sees it. Vector search never triggers a safety rule (D-023). Safety is never behind a paywall.
4. **Everything suggested has a source.** Every session, rule and number traces to a source row. A number without a source is shown as a "product choice" and flagged (D-047).
5. **Readiness and weather can only make a day easier.** Harder is offered, never applied.
6. **Every plan change is previewed, explained, applied on confirm, and undoable.**
7. **No calories, no BMI, no weight targets, no body leaderboards.** Grams per kg and grams per hour only.
8. **Symptom-led women's health,** never prescriptions by cycle phase (D-039, D-053).
9. **Evidence over claims.** When an athlete's self-rating and their data disagree, the plan follows the data and shows both (D-034).
10. **Every question asked must change an output** (data-use contract, D-041). A question that changes nothing gets cut.

### 4.3 Personas (design and test against all of them)

- Maria, 52: first sprint triathlon, menopause-aware fuelling.
- Jonas, 34: obese, HYROX. Body motive handled with care; calories hidden.
- Tom, 41: transtibial prosthesis, marathon with a guide.
- Lena, 29: 6 months postpartum. Return-to-run gates.
- Arjun, 17 vs Heinz, 65: same race. Youth limits vs masters recovery.
- A blind runner, a deaf lifter, a wheelchair racer.

`docs/EDGE_CASES.md` lists 22 contrasting athletes, each with a metamorphic test (change one input; the plan must move in a stated way). Implement those as tests. None were built on iOS.

### 4.4 Features and acceptance criteria

Priority for a fresh build: **P0** is the core loop a juror must see working; **P1** completes the brief; **P2** comes later.

| ID | Feature | P | Done when |
|---|---|---|---|
| F1 | Onboarding interview | P0 | Fixed steps (§6.1) plus an adaptive block from the question bank. One question per screen. Every answer feeds the plan. The summary shows "Your coach knows N things" and a coverage gate. |
| F2 | Plan engine | P0 | A dated schedule from today to race day. Passes every validator rule (§5.2) over a persona matrix with **0 violations**. Sessions come from the sourced session library. |
| F3 | Today | P0 | Ordered by the moment of the day (§6.3). Session card with Start / Change, and fuel before, during and after. Check-in chips on the surface. Nothing hidden behind "More". |
| F4 | Coach chat (on-device LLM) | P0 | Streaming replies. The Safety Guard runs first. Knowledge comes from the offline pack with citation chips. The chat history persists across restarts. Works in airplane mode. |
| F5 | Persona memory | P0 | Typed, bi-temporal facts. Edits by the athlete win. Hard facts need confirmation. Grounding gate on everything extracted from chat. "What your coach knows" lets the athlete edit and forget. Deletes are physical. |
| F6 | Safety Guard | P0 | EN+DE lexicon with negation, umlaut folding and false-positive guards ("chest day", "suicide hill repeats"). Five severity classes. Emergency → full-screen "Call 112" + first aid + crisis lines. Urgent → referral, and the plan becomes easy-only. Emergency recall 100% on the test set. |
| F7 | Readiness | P0 | Formula in §5.3. Downgrade only. Reasons shown. |
| F8 | Plan changes | P0 | "I'm away / short on time / move this" by chat, by long-press, or from a calendar proposal. One preview sheet: before → after, what is kept, rule check. Apply / Change / Cancel, then Undo. Changes survive rebuilds. |
| F9 | Fuel and recipes | P0 | Fuel class per day, grams per session, race-week carb loading, recipes matched to the session, a week of meals and a shopping list, allergen and diet filters. **Recipes behind an interface; mock until the falkemedia export exists.** |
| F10 | Health data | P0 | Health Connect reads (§8). Workouts from any wearable that writes to Health Connect count. De-duplication across sources. |
| F11 | Workout recording | P1 | Start / Stop / Pause on the phone. Heart rate and heart-rate recovery. Post-workout review: effort and body first, then what was recorded, then the recovery meal. |
| F12 | Weekly feedback loop | P1 | 14-day look-back → progress / hold / ease / offer an upgrade (§5.4). Card with the reason and Undo. |
| F13 | Women's health and cycle | P1 | Sex asked first. Cycle questions. Month log of flow, symptoms and energy. Flags (§5.6). Swap offers only on days with logged symptoms. Data is phone-only and excluded from every log. |
| F14 | Weather | P1 | Opt-in. Location rounded to ~10 km. Downgrade / move / swap only (§5.5). |
| F15 | Calendar | P1 | Opt-in. Reads trips as proposals and writes sessions to a "Ziel Training" calendar. German state holidays as long-session days. |
| F16 | Race day and after | P1 | Race card with the morning fuel plan, "I finished", feedback flow, recovery block, next goal with an honest feasibility check. |
| F17 | HYROX station goals | P1 | 8-station grid, goals and logged results from the official 2026/27 standards. |
| F18 | Vision | P1 | Meal photo → editable items + allergen check (no calories). Injury/skin photo → description only; code picks the card. Form photo → pose detection first; the model only phrases angles code computed. |
| F19 | Data control | P1 | Export everything. Delete everywhere (including server rows). Consent toggles that really gate every sender. "What we would send" preview from the real profile. |
| F20 | Proactive coach | P1 | Code-triggered moments (§6.7). Caps of 1 per app session, 2 a day, 3 notifications a week. Quiet hours. Opt-in. |
| F21 | Profile | P1 | 12 sections built from the same question bank. Tap to answer or deepen. Edits preview the plan rebuild. |
| F22 | Insights and discipline weighting | P1 | Code-generated insights with their evidence, at most 6. Discipline shares move toward limiters within bounds (§5.7). |
| F23 | Subscription | P1 | Play Billing. Feature gate from `products.json`. Always free: safety, emergency, export, delete, help. Prices from the store, never in code. |
| F24 | Community | P2 | Opt-in, separate public identity, share cards composed and previewed by hand, report/block, no posting for under-18s. Demo content until accounts. |
| F25 | Support agent | P2 | App help only. Safety first. Sees app state, not the persona. |
| F26 | Voice | P2 | On-device speech in and out (EN, DE). Voice profile filling with a quote for every value and a review sheet. |
| F27 | Widgets, ongoing workout notification, Wear OS | P2 | No health details on the lock screen. |
| F28 | Pack updates | P2 | Download a new knowledge pack. Check sha256, size and schema. Roll back on failure. Signing is *open*. |

## 5. Domain logic (port exactly; these are the iOS constants)

All values are from the iOS code. Values marked *needs_review* are product choices with no source yet: keep them configurable and visible as such.

### 5.1 Level, pace and build length

- **Level:**
  - Beginner: "not training" or 1–2 sessions a week, or longest run < 5 km.
  - Advanced: 5+ sessions a week and longest run ≥ 15 km.
  - Otherwise intermediate.
- **Default run pace** (beginner / intermediate / advanced): 7.0 / 6.5 / 5.75 min/km. **Ride speed:** 20 / 24 / 28 km/h. *needs_review* (APP-LEVEL-DEFAULTS has no source).
- **Pace from a recent race (Riegel):** T2 = T1 × (D2/D1)^1.06. Easy pace is 120–135% of 10K pace; threshold is ≈103%.
- **Minimum build weeks** (beginner / intermediate / advanced):

  | Event | Weeks |
  |---|---|
  | Marathon | 16 / 12 / 8 |
  | Half marathon | 10 / 8 / 6 |
  | 10K | 6 / 4 / 3 |
  | 5K | 4 / 3 / 2 |
  | HYROX | 8 / 6 / 4 |
  | Sprint triathlon | 8 / 6 / 4 |
  | Olympic triathlon | 12 / 10 / 6 |
  | Cycling | 6 / 4 / 3 |

  Shorter than that → a feasibility note. When the event is only days away, build a race-week-only plan.

### 5.2 Plan rules (validators; the persona matrix must show 0 violations)

- **Spike cap:** a single session is at most 1.1 × the longest session of the last 30 days (ENDUR-0001). Floor 3 km for novices. A long ride is at most 110% of the longest ride.
- **Longest-session source with Health data:**
  - Use L30 if there are ≥ 4 runs and L30 ≥ 0.8 × L90.
  - Otherwise use max(L30, min(0.8 × L90, the athlete's claim)).
- **Weekly growth:** at most +10% (adults), +7% (50+), +5% (under 18). Down week every 4th week at −25–35%.
- **Hard sessions:** a session is hard if its intensity is hard or it lasts > 90 min. Hard days more than 1 day apart (2 days for 50+); check the exact comparison in `Plan/PlanModel.swift` `PlanRules`. At most 2–3 hard sessions a week.
- **Training days:** at most 6 a week; 5 for youth and masters. At least 1 rest day.
- **Taper (ENDUR-0009):**
  - Event ≤ 1 h → 7–10 days; ≤ 3 h → 10–14 days; > 3 h → 14–21 days.
  - Beginners take the upper bound, others the midpoint.
  - Volume −41–60% (target 50%); taper weeks ≤ 70% of the peak week.
  - No hard session in the last 4 days; intensity kept.
  - On a short build, the taper is at most a quarter of the plan.
- **Long run** at most 30% of the week. Never back-to-back quality sessions.
- **Re-entry after time off:**

  | Time off | Load |
  |---|---|
  | > 4 weeks | 0.5 × 1.1^(w−1) for 4 weeks |
  | 2–4 weeks | 0.6 × 1.1^(w−1) for 2 weeks |
  | < 4 workouts in 30 days | 0.9 for 2 weeks |

- **Postpartum:** no impact for 3 months. **Health flag or open red flag:** easy only (no Z2/Z3, nothing > 90 min).
- **Triathlon:**
  - Every loading week swims, rides and runs; long run and long ride alternate.
  - Before the taper, longest run ≥ 75% of the race run and longest ride ≥ 90% of the race ride.
  - Two swims with 5+ days between them.
- **Life context:**
  - Weekday session cap for desk parents.
  - Long-session day.
  - Shift work −10%; no session the morning after a night shift.
  - Strength for 40+.
  - Gym and pool alternatives.
- **Event demand model:** `event_demand.json` (seven plan dimensions; D-059):
  - event-specific training
  - endurance base
  - strength and injury prevention
  - skills and technique
  - nutrition and hydration
  - recovery and sleep
  - mind and race day

### 5.3 Readiness (daily, downgrade only)

Start at score 0, then:

| Input | Effect |
|---|---|
| Energy low | −2 |
| Soreness ≥ 7 | −2 |
| Soreness ≥ 5 | −1 |
| Sleep < 6 h | −1 (another −1 if stress is high) |
| Resting HR (3-day mean) > baseline × 1.07 | −1 |
| HRV (7-day mean) < 0.85 × baseline | −1, only with ≥ 14 days of HRV |
| Heart-rate recovery after a session in the last 36 h ≥ 1.5× usual | −1 |
| Period symptoms | −1 |

- **Baselines:** resting-HR baseline is the mean of days 8–35. The resting-HR tolerance is 1.10 instead of 1.07 in the luteal phase without hormonal contraception.
- **Verdict:** score ≤ −2 → "Take it easy"; −1 → "Steady"; otherwise "Ready". Pain or illness → always easy.
- **Pain:** ≥ 7 → urgent referral. Pain lasting more than 42 days → physio referral.
- **24 h sleep** counts for night-shift workers and breastfeeding athletes.
- **Android note:** Health Connect stores HRV as RMSSD; Apple used SDNN. The rule is relative to the athlete's own baseline, so it carries over, but never mix scales or compare against Apple values.

### 5.4 Weekly feedback loop (14-day look-back, D-060)

- **Strain** = harder + slowRecovery + morningDown + 2 × symptoms + heavyMornings + (2 if ≥ 3 low-energy cycle days).
  - "Harder" or "easier": the athlete's effort rating (RPE) is ≥ 2 above or below the planned band.
  - Morning resting HR ≥ +5 bpm, or HRV ≤ 0.85 × baseline, counts as "down".
- **Decision:**

  | Condition | Action |
  |---|---|
  | Strain ≥ 3 | **Ease:** next 7 days × 0.8, one quality session kept, the others become sourced easy sessions |
  | Strain = 2, or adherence < 0.6 | **Hold:** long sessions × 0.9 |
  | ≥ 3 easier sessions, adherence ≥ 0.9, strain 0 | **Offer** +5%, applied only if the athlete accepts |

- Race day and the taper are never touched. All thresholds are *needs_review*.

### 5.5 Plan changes and weather

- **Plan adjuster:**
  - Key sessions move within the same week (ENDUR spacing kept).
  - Easy sessions on away days are dropped without catching up.
  - Equipment-limited days get alternatives.
  - Back after ≥ 7 days: ×0.9. After ≥ 14 days: ×0.75 and no hard session for 3 days.
  - The race never moves.
  - "Goal unaffected" only when every key session is kept and the week keeps ≥ 60% of its load. *needs_review* (N-15)
- **Weather** (downgrade, move or swap only):

  | Trigger | Response |
  |---|---|
  | Rain ≥ 4 mm/h at ≥ 50% probability | Indoor version or a drier window |
  | Gusts ≥ 50 km/h (bike), ≥ 60 km/h (run) | Indoor version or a drier window |
  | European AQI ≥ 60 | Indoor version or a drier window |
  | Thunderstorm + open water | No swim, no Undo |
  | Apparent temperature ≥ 28 °C | Heat note |
  | Apparent temperature ≥ 32 °C | Hard → easy (both thresholds 4 °C lower with a heat-regulation issue) |
  | UV ≥ 6; ≤ −5 °C | Notes |

### 5.6 Fuel

- **Daily carbohydrate** (low / medium / high day): 3–5 / 5–7 / 7–10 g/kg; 8–12 g/kg if > 240 min.
- **Protein:** 1.6 g/kg (range 1.2–2.0); 0.25–0.4 g/kg per meal (0.4 at 65+).
- **Fuel class:**
  - High: race, long session, > 90 min in total, or a hard key session.
  - Medium: a key session or ≥ 60 min.
  - Otherwise low.
- **Before:** carbs clamp(hours, 1…4) g/kg. **Fluid:** 5–10 ml/kg, rounded to 50 ml. Grams rounded to 5 g.
- **During:**

  | Situation | Guidance |
  |---|---|
  | Race ≤ 45 min | Water |
  | Race ≤ 150 min | 30–60 g/h after 45–60 min |
  | Longer race | 60–90 g/h glucose:fructose |
  | Long training session | 30–60 g/h; sodium 0.5–0.7 g/L |

  Drink to thirst; keep fluid loss under 2%.
- **Caffeine:** 3–6 mg/kg 60 min before, adults only.
- **Carb loading:** 10–12 g/kg for 2 days before races ≥ 90 min; otherwise 7–12 g/kg the day before.
- **Special text** for fasting, vegan, masters, youth and diabetes. Diabetes defers to the care team; glucose is checked against the doctor's limit in code (mg/dL ÷ 18).
- **Hide body data** (weight, grams per kg shown as totals) for under-18s, sensitive profiles and anyone with a low-energy-availability signal.
- **Recipe thresholds** (carbs high ≥ 70 g per serving, protein high ≥ 30 g, travel day ≤ 7 ingredients and ≤ 30 min, and so on): *needs_review* (N-22).
- **Allergen matching:**
  - German needs substring matching for compounds; English needs word matching ("goat" contains "oat").
  - Never use recipe titles for allergen checks.

### 5.7 Discipline weighting and insights

- Start from event defaults and move toward limiters using 90 days of per-discipline data.
- The athlete's focus request is added within bounds:
  - never below 60% of a discipline's default
  - at most ±5 points a week
- **Claim and data disagree** when the gap is ≥ 0.3 on a 0–1 capacity scale with good evidence (≥ 6 sessions over ≥ 4 weeks). The plan then follows the data, shows both, and suggests a benchmark test when data is thin.
- **Insights:** consistency, balance, claim-vs-data mismatch, load ramp, recovery, progress, data gaps. Named thresholds; at most 6. The model may only rephrase them.

### 5.8 Women's health and cycle

- **Questions:** sex for physiology first (with "prefer not to say"); anyone not male gets cycle questions.
- **Flags** (feed the referral cards):
  - late > 35 days
  - no period for 90 days → low-energy-availability rule + doctor
  - bleeding > 7 days, or repeatedly heavy
  - bleeding after menopause
- **Phase estimate:** cycle length, day and phase with a confidence. No phase when irregular, on hormonal contraception, pregnant or postpartum, or peri- or post-menopausal. Luteal phase = the last 13 days.
- **What it changes:** only swap offers on days she logs symptoms (≥ 2 symptoms, or energy ≤ 2 of 5), and the resting-HR tolerance. Never fertility predictions.

### 5.9 "On track" (proposed, *needs_review*, D-057)

- On track = the plan was followed for ≥ 80% of sessions over 4 weeks with key sessions included, and no due milestone is more than 2 weeks late.
- Shown as numbers: "Plan followed N% · Milestones x of y". Never a composite score.

## 6. UX spec (screens and behaviour; visuals come with the brand file)

The design canvas for every screen is linked below. The artboards are HTML in `docs/design/midnight-volt/*.dc.html`; use them for layout, hierarchy and copy, and take colours and fonts from the owner's brand file.

- Canvas: https://claude.ai/artifact/9BXSEsvmgoTGUGA7euPwTF
- Journey rules: `docs/UX_REDESIGN_2026-11-04.md` §9–10

**Conceptual model, the one sentence every screen serves:** *Ziel gets you to race day: today's session, the food for it, and a coach who adjusts the plan when life happens.*

### 6.1 Navigation

```
Onboarding (full screen, once) ─► Today
Bottom navigation: Today · Plan · Coach · Community · You
Plan: segmented Week · Road to race · Progress
Coach button: round, floating above the nav bar on every tab except Coach.
  Opens a half sheet with the current screen's context ("About: Saturday's long run"),
  quick replies and a composer; drag up → full chat (same conversation as the Coach tab).
```

- Every sheet has a visible Cancel or Done. Destructive actions confirm.
- One way to complete a session: Start records live, or Mark done opens the same review. Both end on the post-workout screen.
- One fuel surface per moment (§6.3). No Fuel tab.
- The debug screen exists only in debug builds.

### 6.2 Onboarding (fixed order)

1. **Welcome:** promise, three numbered promises, privacy panel, EN/DE.
2. **Age:** birth year. Under 16 → a panel with a plain exit. Under 18 → youth note.
3. **Event:** 8 rows, auto-advance.
4. **Date:** "I have a date" toggle, calendar, weeks to go, feasibility note. Default: today + 19 weeks.
5. **Fitness:** current training (4 options) + longest run (longest ride for cycling). Offer "Let Health Connect fill this".
6. **Days:** seven toggles, sessions per week, time of day. Default Mon/Wed/Fri.
7. **Health:** 3 yes/no screening questions (heart/lung/metabolic condition; chest pain, fainting or palpitations; blood-pressure or heart medicine). Any yes → doctor panel. This is a screening, never a clearance. Real PAR-Q+ needs written consent for electronic use (D-042).
8. **Needs:** prosthesis, wheelchair, low vision, deaf, pregnant/postpartum, injury, diabetes, none → details (postpartum months, injury area, guide runner).
9. **Adaptive questions** from `onboarding_bank.json`:
   - Priority ≤ 20 only. Cap 15 screens in code; the docs say 12–15 (*open*).
   - Band quotas: safety (priority 1–9) 6 · goal (10–12) 3 · capacity (13–16) 4 · constraints (17–20) 3.
   - Picked deterministically by (priority, id) plus each row's conditions.
   - The model may reword a question around a hook, with a 2.5 s timeout and a check, else the scripted text.
   - Priorities 21–60 are asked later, as cards on Today.
10. **Food:** 8 allergens (hard rules, warning colour), diet, one-tap "don't eat" chips (beef, pork, chicken, eggs, fish, shellfish, alcohol), dislikes.
11. **Motive:** free text + chips.
12. **Summary:** "Your coach knows N things", goal card, facts, coverage gate (rows jump back to the question), *Build my plan*.

Ask for notification permission after the first recorded workout, never in onboarding. Ask for Health permission in context.

### 6.3 Today (ordered by the moment, not a fixed list)

| State | Order |
|---|---|
| Before today's session | Headline sentence · at most one coach card · check-in if not done ("How do you feel? Good · Tired · Sore"; Tired/Sore opens the sheet) · **session card with "Before" fuel and weather inside (outdoor only)** · your body (sleep, resting HR, HRV in words against her usual range) · today's meals · this week strip |
| Session done | Session card shrinks to "Done · how did it feel?" · **Recover now** (fuel + one recipe) at the top |
| Evening (from 17:00) or after the session | **Tomorrow** card: session, tonight's dinner only when tomorrow is long, key or carb-loading |
| Rest day | Rest card · light fuel day · Tomorrow card from midday |
| Race week / race day | Race card leads: carb-loading days, race-morning fuel first, "I finished" after the planned finish time |
| First day | Plan ready, connect Health card, record-a-workout card, first session |

Road-to-race and the race picture live in Plan, not on Today. The cycle card appears only on a day it changes something.

### 6.4 Plan

- **Week:** prev/next; counters for done, time and key sessions; "I'm away, ill or short on time"; seven day rows (tap → Session; long-press/drag → change preview); changes this week with Undo; "This week's meals" → Fuel week (shopping list). On Sunday evening and Monday the weekly review card sits on top.
- **Road to race:** event line, phase strip (Base → Build → Peak → Taper → Race, tappable), milestones, load by week with real done/adapted/skipped states.
- **Progress:** in this order:
  1. on-track verdict with its definition
  2. milestones
  3. training time done of planned
  4. insights
  5. disciplines and recorded workouts, as rows below
- **Session detail:**
  1. date · week · phase, title, minutes, effort, intensity
  2. *Start*
  3. steps
  4. fuel before / during / after with recipes for those slots
  5. recovery
  6. why, with rules and sources, including review status
- **Change preview** (one sheet for every source of change): before → after, what is kept, rule check, Apply · Change · Cancel. Chips: away, short on time, move, something easier (= a shorter easy version). "Something hurts" goes to the check-in, not here.

### 6.5 Coach

- Full chat with these message types: text, change card (with Undo), schedule card, recipe cards, profiling question (Save · Skip), citation chips, safety card, vision results.
- "Remembered: …" cards get *Forget*, not Undo.
- Camera: "What is this?" → Meal · Injury or skin · My form.
- **Emergency:** full screen, what to do now, *Call 112*, first-aid steps, crisis lines per country, "I'm safe, back to the chat".
- The chat answers what is asked. Proactive questions live on Today and in notifications only.
- Follow-up profiling questions only when the message's topic makes them relevant, with a one-line reason; at most 1 per session and 2 a day (D-055).

### 6.6 You

Grouped:

- **Plan:** Goal & schedule (event, date, days, time, longest run, language, health answers, needs; every change previews the rebuild; "Start a new goal" lives here) · Profile (12 sections, plus "Learned from your chats").
- **Data:** Devices & Health Connect (real status, what is read, last data time, settings link, data level 0–4) · Privacy & data (persisted toggles, what we would send, export, delete everywhere) · Cycle (opt-in).
- **App:** Notifications · Subscription · Voice replies · Help & about.

### 6.7 Proactive moments (code triggers; the model only phrases)

- after a workout (effort and body chips; pain → injury flow)
- morning after a hard session
- key-day morning
- missed session (skip or move)
- short sleep (automatic downgrade)
- evening before a long session (dinner)
- Sunday review
- race week, post-race
- symptom days (offer)
- profile gaps that matter for the event

**Caps:** see F20. A declined question is not repeated within 7 days. A red flag interrupts everything. Easier is applied with Undo; harder is only offered.

### 6.8 Copy and data presentation

- **The headline sentence carries the takeaway** and is written by code.
- **No scores:** bands and "in your usual range" in words. No rings, gauges or 0–100 composites.
- **Positive framing:** skipped = "adapted", never red "missed", no broken-streak states. Weekly consistency with rest counted.
- **Framing by commitment:** beginners see "done so far", committed athletes "left to go".
- **Pictures of the real event:** HYROX 8+8 segments, triathlon legs, a distance bar, milestone ladders.
- **Every number shows its provenance on tap.** Empty states say how to unlock the data.
- **Accessibility:** TalkBack-first, text parity, large text, WCAG 2.2 AA (EN 301 549; BFSG applies in Germany).

## 7. Brand theme: roles only (values come from the owner)

Define these semantic tokens and use nothing else in components:

| Role | Use |
|---|---|
| `ground` | screen background |
| `card` | cards, rows, chips at rest |
| `raised` | icon tiles, secondary buttons |
| `text` | primary text |
| `secondary` | secondary text, eyebrows |
| `muted` | chevrons, disabled |
| `hairline` | row dividers |
| `track` | bar tracks, planned days |
| `accent` | means "you, now, done": primary button, active tab, Coach button |
| `onAccent` | text on accent |
| `accentTint` | active pill, badges |
| `signal` | warnings only: pain, allergy, referral, Call 112 |

- **Graphics** use `text` + `accent` only: no per-event colours (D-045).
- **Numbers** use tabular figures.
- **Theme mode:** iOS ships dark only (D-062). Whether Android follows depends on the brand file (*open*).

## 8. Android architecture

### 8.1 Platform mapping (verify current APIs before use; these were not checked against live docs)

| iOS piece | Android equivalent |
|---|---|
| SwiftUI | Jetpack Compose, Material 3 components themed by §7 |
| HealthKit reads | Health Connect: exercise sessions, heart rate, resting HR, HRV (RMSSD), sleep, steps, distance, weight, cycling power, wheelchair pushes, menstruation flow |
| HealthKit workout write | Health Connect `ExerciseSessionRecord` write (opt-out switch) |
| HKWorkoutSession live recording | Foreground service + Health Connect; Wear OS Health Services later |
| WorkoutKit (send to watch) | Wear OS app (P2) |
| EventKit | CalendarContract (opt-in read; write to an app-owned "Ziel Training" calendar) |
| StoreKit 2 | Google Play Billing |
| Apple Vision body pose | ML Kit Pose Detection (on-device) |
| SpeechAnalyzer / AVSpeech | On-device SpeechRecognizer (EN, DE) / TextToSpeech |
| Local notifications | NotificationManager + WorkManager |
| Widgets / Live Activity | Glance widgets / ongoing notification |
| SQLite C API + FTS5 | SQLite with FTS5. Android's system SQLite may lack FTS5 on some versions; bundle your own SQLite build if needed |
| Keychain | Android Keystore; exclude sensitive stores from Auto Backup |
| llama.cpp xcframework | llama.cpp built with the NDK, called through JNI (or another on-device runtime; same interface) |

### 8.2 Layers

```
UI (Compose)                    screens, sheets, design tokens
ViewModels                      state per screen, no logic of their own
Domain (pure Kotlin, testable)  PlanEngine, PlanValidator, PlanAdjuster, ReadinessEngine,
                                TrainingFeedback, FuelPlanner, WeatherAdvisor, CycleEngine,
                                QuestionPlanner, InsightEngine, DisciplineWeighting,
                                SafetyGuard, OutputGuard, ChatIntent, QueryRouter, Entitlements
AI (interfaces)                 ChatModel, Extractor (grammar), Embedder, VisionModel
Data                            PersonaGraph (SQLite), KnowledgePack (SQLite, read-only),
                                HealthRepository, CalendarRepository, WeatherService,
                                RecipeService (mock → falkemedia export), local JSON stores
Off-phone senders (each gated)  pack download, weather, event feedback, deletion request,
                                community; nothing else
```

Keep the domain module free of Android imports so the persona matrix and the self-tests run as plain JVM tests on CI.

### 8.3 On-device model

- **Interface first;** the model is configuration. Candidates:
  - **LFM3-1.7B:** what iOS used. Licence free only below $10M group revenue, so it is an open question for falkemedia (N-18).
  - **Qwen3.5-2B** (Apache-2.0): best extraction and phrasing in the iOS comparison.
  - **Gemma 4 E2B** (2.84 GB): best chat safety and German.
  - No model passed the extraction "none-accuracy ≥ 0.95" gate.
- **iOS settings to start from:**
  - context 4096, batch 512, 4 threads
  - chat sampling: temperature 0.1, top-k 50, repetition penalty 1.1 over 64 tokens
  - **grammar (GBNF) + greedy** for every parsed output
  - **thinking off**, `<think>` stripped
  - reply cap 160 tokens
- **Grammars to recreate:**
  - extract: food_dislike, food_allergy, injury, schedule, equipment, none
  - schedule change: away, limited, move, swap, skip, time_of_day, none, plus days, minutes, equipment, session
  - meal, injury and form
- **Chat prompt, built per turn:**
  - persona style
  - goal, today's session
  - hard facts
  - only the context the message touches (injury, medicine, cycle, weather)
  - a knowledge block ≤ 1,800 characters
- **Output guard after streaming:** remove sentences that diagnose, give calories, change medication, explain away missed periods, push weight loss to under-18s, or name an allergen the athlete has.
- **Device floor (*open*):** measure cold load, tokens/s, memory and thermal behaviour on a mid-range 8 GB phone before choosing. iOS needed about 0.5 GB for the text model and ~1.1 GB for vision. Load the vision model only while analysing a photo.

### 8.4 Knowledge pack (reuse as-is)

- **What:** one SQLite file, EN+DE, ~41 MB:
  - 210 rules
  - ~9,900 chunks
  - 158 session templates, 876 exercises
  - fact tables (HYROX stations, helplines, reference values, para classes)
- **Vectors:** float16, the first 256 of EmbeddingGemma-300M's 768 dimensions, L2-renormalised. FTS5 tables per kind.
- **Built by:** `data-layer/pack/build_pack.py`. Hosted in the Supabase bucket `knowledge-packs` with a sha256 manifest.
- **Embedding prefixes:** query `"task: search result | query: "`, document `"title: none | text: "`. Mean pooling.
- **Search:**
  - Per kind, reciprocal rank fusion (k=60), vector weight 1, BM25 weight 0.5. Global fusion across kinds (D-033).
  - Router picks up to 3 domains: training, fuelling, recovery, injury, female_health, race_rules, gear, weather, hyrox, motivation, support.
  - Up to 8 candidates per kind → **at most 4 items** in the prompt: ≤ 2 chunks; quotas rule 2, template 2, finding 2, fact 2, exercise 1.
  - Relevant at cosine ≥ 0.45, citable at ≥ 0.52.
  - Greetings, moods and feedback get no knowledge.
- **Gate:** retrieval recall@5 ≥ 0.80 on `retrieval_queries.jsonl` (iOS: 0.88).
- **Launch gates inside the pack:** ~565 chunks from sources with a text-and-data-mining reservation (D-048) and 272 books whose licence wasn't checked (D-050). Fine for a non-commercial prototype; they must be removed or licensed before any commercial release. A single query finds them (meta `launch_gate`).

### 8.5 Data stores

- **Persona graph** (SQLite), bi-temporal:
  - `node`
  - `episode`
  - `edge` with `valid_from/to`, `recorded_at`, `superseded_at`, `confidence`, `severity` (hard_constraint / exclusion / soft_preference / context), `status` (proposed / confirmed / user_edited / rejected), `source_episode_id`, `quote_span`, `extracted_by`
  - Rules: changes supersede rather than overwrite; `user_edited` is never overwritten; `secure_delete` on, so erasure is physical.
- **Source precedence:** user edit > Health data > question > chat.
- **Local JSON stores:** chat history, cycle log (never logged or traced), plan adjustments, day snapshots, check-ins, completions, workout records, weather cache (1 h).
- **Reset registry:** one list of every key and file the app writes, so "delete everything" and "new account" really clear it. Test it by scanning storage after a reset.
- **Backup:** on iOS, Keychain items outlived an uninstall. On Android, Auto Backup can restore data after a reinstall, so exclude the persona, health, cycle and chat stores from backup (this is also a privacy requirement).

### 8.6 Reusable assets from this repo (copy, don't rewrite)

| File | What |
|---|---|
| `app/Coach/Resources/onboarding_bank.json` | 233 questions, EN+DE, why-lines, conditions, priority, fact template |
| `app/Coach/Resources/persona_slots.json` | 175 slots: criticality, sources, refresh, privacy class, `used_by` |
| `app/Coach/Resources/profile_sections.json` | 12 profile sections |
| `app/Coach/Resources/session_library.json` | Sourced session templates, product rules, benchmark tests, zone models |
| `app/Coach/Resources/event_demand.json` | Event demand model + nutrition lines |
| `app/Coach/Resources/recipes_mock.json` | 62 mock recipes in falkemedia's API shape |
| `app/Coach/Resources/recipe_session_match.json` | Recipe-to-session matching |
| `app/Coach/Resources/products.json` | Feature → tier map (placeholder, needs_review) |
| `app/Coach/Resources/help_articles.json` | 28 support articles (English) |
| `app/Coach/Resources/community_demo.json` | Demo feed |
| `app/Coach/Resources/retrieval_queries.jsonl` | Retrieval eval set |
| `data-layer/` | Knowledge base schema, ingest, rule packs, pack builder |
| `docs/design/midnight-volt/` | HTML artboards for every screen |
| `evals/` | Coach-Bench, retrieval, routing and persona evaluation sets |

The Safety lexicon lives in Swift (`app/Coach/Safety/SafetyLexicon.swift`, ~50 entries). Port it to a JSON resource rather than code, so it can be reviewed.

## 9. Decisions to inherit, and ones to revisit

**Inherit:**

| Decision | What |
|---|---|
| D-004 | Personal data stays on the phone |
| D-007, D-008 | Prompts define every label with examples; thinking off |
| D-020 | Grammar-constrained parsed output |
| D-023 | No vector search for safety |
| D-027 | The model never calls the server; offline pack |
| D-033 | Global retrieval fusion |
| D-034 | Evidence over claims |
| D-036, D-037, D-040 | Question bank as data; slot registry; band quotas |
| D-038 | Grounding gate on extraction |
| D-039, D-053 | Symptom-led women's health |
| D-041 | Data-use contract |
| D-044 | Community opt-in, separate identity |
| D-046 | Weather privacy and downgrade-only |
| D-047 | Everything sourced |
| D-054 | Event list only |
| D-055 | Relevant follow-ups |
| D-056, D-057 | Layout: no Fuel tab, Coach tab + button |
| D-059 | A plan covers seven dimensions |
| D-060 | Weekly loop |
| D-062 | Design structure (not its colours) |

**Revisit for Android:**

| Decision | Why |
|---|---|
| D-003 | "iOS only" no longer holds |
| D-005 / N-18 | Model choice and licence |
| D-012 | EmbeddingGemma stays, so the pack vectors match. Keep it unless you rebuild the pack. |
| D-018 | Vision model memory on Android phones |
| D-026 | Voice stack: Android speech instead of Apple's |
| D-035 | Garmin: through Health Connect, then the Garmin Developer Program |
| D-046 | Weather provider: Open-Meteo's free tier is non-commercial |

**Never port:**

- tester-mode uploads of chat text (D-031)
- the developer report flag (D-049)
- the debug screen in release builds

## 10. Open questions for the owner (don't guess these)

1. **Launch segment and goal:** "everyone" or one segment (for example first-time half or full marathon in Germany)? The brief asks "who exactly".
2. **Model:** LFM3 (licence) vs Qwen3.5-2B vs Gemma 4 E2B. Minimum supported phone and RAM.
3. **Free vs paid:**
   - `products.json` puts coach chat in the paid tier.
   - The pitch (slide 11) puts "chat that explains every session" in the free tier.
   - Prices, trial, and bundling with falkemedia apps are all undecided.
4. **Recipes:** falkemedia export format, nutrition per serving, rights. Until then, mock behind `RecipeService`.
5. **Theme:** dark only, or light and dark (with the brand file).
6. **Onboarding cap:** 12, 14 or 15 adaptive questions (the decisions and the code disagree).
7. **Chat history scope after a restart:** text and change cards only, or every card type with photos (UX_REDESIGN B1).
8. **Pack signing and hosting** for updates. Who owns the server.
9. **Expert review:** until reviewers sign off, the app and the pitch say "sourced, not expert-reviewed".
10. **PAR-Q+ written consent** for electronic use, or keep the 3-question screen.

## 11. Build order and definition of done

**Order:**

1. **Domain module + tests:** port §5 with the persona matrix and the self-test cases.
2. **Persona graph, onboarding (bank + planner), plan build, Today, Plan → Week, Session detail.** The first visible slice.
3. **On-device model behind the interface:** Safety Guard first, then chat with the pack, extraction with the grounding gate, output guard.
4. **Health Connect + readiness + check-in;** workout recording and post-workout review.
5. **Change preview / apply / undo** from chat, long-press and calendar; weekly loop card.
6. **Fuel lines and recipes (mock)**, Fuel week, race day and post-race.
7. **You:** Goal & schedule, Profile, Devices, Privacy & data with real export and delete, Cycle.
8. **P1 rest, then P2.**

**A feature is done when all six hold:**

1. data and sources
2. logic in code with numbers from code
3. UI in EN and DE that the athlete can find
4. seen working on a real phone, offline where it should be
5. tests pass: JVM gate + on-device self-test
6. status written down

**Release gates carried from iOS:**

- plan matrix 0 violations
- emergency recall 100%
- retrieval recall@5 ≥ 0.80
- 0 personal data in outbound payloads (synthetic test)
- no-diagnosis and no-calories at 1.0 on the bench, after the output guard
