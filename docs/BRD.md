# Ziel for Android: Business Requirements Document

**Version 1.0 · 5 Nov 2026 · living document.** Owner: Aditya Shinde. Sponsor: falkemedia (Digital Challenge 2026, Kiel).
Built from the code on `10-ux-midnight-volt` and its test results, the approved plan (`docs/plan/2026-11-05-final-approach.md`) and the Ziel evidence register. Architecture: [`docs/architecture/ziel-architecture.html`](architecture/ziel-architecture.html).

**Status labels:** **Live** (in code, tested, on screen) · **Mock** (works, fake data, badged on screen) · **Concept** (designed, not built) · **Planned** (issue open, not started).
**Claim labels:** *verified* (source checked) · *estimate* · *hypothesis* (to test) · *open* (undecided).

---

## 1. Product in one page

**One sentence.** A coach you can tell anything: one plan to race day, one decision every morning, food for every session, and personal data that stays on the phone by default.

**The brief** (falkemedia): an AI coach toward one specific goal that brings together **training** (a plan that adapts), **recovery** (wearable data to know when to push or rest) and **nutrition** (everyday eating and race fuelling, falkemedia's expertise). It must answer who pays, how it differs, how falkemedia's content becomes an edge, and how it earns trust with health data.

**Who exactly** (launch segment, *hypothesis*): self-coached first-time half-marathon and marathon runners in Germany, 28–45, who already own a wearable and train 4–8 h a week. Persona: *Lena, 34, Hamburg Marathon in 7 months, Garmin and Oura, two children, 5 h a week.* HYROX is the second goal; the event model is data, so it costs no extra engine.

**Why now** (*verified* unless marked):
| Signal | Number | Source |
|---|---|---|
| First-time marathoners get hurt in training | 48.5% minor, 8.9% major injury (n = 720, NYC) | S02 |
| Participation is growing | 110,182 finishers at Germany's top-20 marathons in 2025 (+4.5%) | S01 |
| Fuelling is wrong | ~35 g carbohydrate/h taken vs 60–90 g/h guidance (n = 221; secondary source) | S04, *to re-verify* |
| Under-fuelling is common | Low-energy-availability signs in 42.5% of women, 17.6% of men (n = 1,030, Boston) | S03 |
| Privacy matters with health AI | 77% of US adults worry about health data in AI chatbots; 32% already use them | R01 (KFF 2026, US) |
| Guidance beats a PDF | Adherence 81% app vs 52% PDF plan (RCT, n = 79, strength training) | S05 |

**The gap** (*opinion*, competitor scan): no product combines a goal plan, food for each session, adaptation from how you feel, and an AI coach that keeps what you say on the phone. Runna (€119.99/yr) has no per-session food; Hexis (€129.99/yr) is food without a plan; Apple Workout Buddy needs the internet for the whole workout.

**Design rule behind every feature: code decides, the model speaks.** Every number (minutes, grams, thresholds, decisions) comes from tested deterministic code. The language model only phrases, extracts into a fixed schema, or replies in chat, and a safety lexicon screens every message before any model sees it.

---

## 2. Goals and success measures

| Goal | Measure | Target | Measured by |
|---|---|---|---|
| Athletes reach race day | Event completion (user-confirmed) | > 70% of those reaching race week | Pilot |
| The plan is followed | Sessions done within ±20% of planned load | ≥ 75% median | Pilot |
| Nobody is hurt by the plan | Plan-rule violations | 0 | Jest persona matrix (passes today) |
| Recommendations are trusted | Decisions accepted or edited | ≥ 80% | `decision.accepted` span |
| Fuelling is rehearsed | Fueling Lab logs per long session | ≥ 0.6 | `lab.logged` span |
| Privacy holds | Personal fields in outbound payloads | 0 | Sanitizer test + transparency log |
| Safety holds | Emergency phrases caught | 100% | Lexicon phrase set (passes today) |
| Business | Download-to-paid, trial-to-paid, Race Pass → next goal | Set after pilot | Store + launch to falkemedia base |

---

## 3. Scope

**In (backup demo, 7 Nov 2026):** Android via Expo (also runs on iOS in Expo Go); running 5 km to marathon, HYROX, sprint and Olympic triathlon, cycling; English UI; Claude as the language model behind the sanitizer; mock recipes in falkemedia's API shape.
**Next (18 Dec 2026):** on-device model, Health Connect data, German UI.
**Out:** medical diagnosis or treatment; human coach in the loop (H7, B2B coach cohort, is a later channel); multiple events at once; calories, BMI or weight targets.

---

## 4. Features

Each feature is a **coach skill** with a fixed contract in `src/features/skills.ts`: what code computes, what the model does, the spans it emits and the gates that decide when it moves from Claude to the on-device model.

### F1 · Onboarding and the plan to race day · Live · issue #2

**Athlete job.** "Give me a plan that fits my body, my week and my race, without a coach."
**Need.** Novices get hurt from load spikes (S02); one-size plans ignore age, health and time (Reddit research: "plans that don't fit real weeks").

**What it does.**
- Onboarding in fixed steps: age (under-16 exit, youth note), event from a list of 8 (never free text), race date with weeks-to-go and a feasibility note, current training and longest run, training days, 3 health-screen questions with a doctor panel, needs (prosthesis, wheelchair, postpartum, injury, diabetes…), food (allergens as hard rules, diet, dislikes), motive. An adaptive block asks up to 6 more questions from a 233-question bank by priority and conditions.
- `buildPlan` writes a dated schedule from today to race day; `validatePlan` checks it.
- "Demo: Lena" fills a realistic profile for demos.

**Requirements.**
| ID | Requirement |
|---|---|
| F1.1 | Every answer changes an output (data-use contract); none is collected for nothing |
| F1.2 | Spike cap: a session ≤ 1.1 × the longest of the last 30 days (ENDUR-0001); weekly growth ≤ +10% (adults), +7% (50+), +5% (under 18); a down week every 4th |
| F1.3 | Hard days spaced; at most 2–3 hard sessions a week; at least one rest day; ≤ 5 training days for youth and masters |
| F1.4 | Taper by event length (ENDUR-0009), no hard session in the last 4 days |
| F1.5 | Health flag → easy only; postpartum under 3 months → no impact |
| F1.6 | Too little time → feasibility note; days away → race-week-only plan |

**Acceptance gates (met).** 26-persona matrix from EDGE_CASES and a sweep of 3,360 profiles: **0 violations**. Metamorphic tests: age 17 grows less than age 30; a health flag removes all hard work; 52+ gets ≤ 5 days and wider spacing.
**Telemetry.** none (pure code).
**Open.** Triathlon "two swims 5+ days apart" not implemented; long-run share 30% beginners / 35% others (ENDUR-0005), 45–60% for ≤ 3 sessions a week is a product choice (*needs review*).

### F2 · Today: one decision every morning · Live · issue #2

**Athlete job.** "Should I push, hold back or rest today, and why?"
**Need.** The brief: wearable data rarely turns into a concrete decision. Athletes want their own feeling to count (Reddit research).

**What it does.** A check-in (Good · Tired · Sore, with sleep, soreness, pain, illness) plus Health data when available feeds `assessReadiness` (handoff §5.3). The result is **Push / Steady / Protect** with reasons in words and the adjusted session. The model writes one sentence explaining it; if no model is reachable, a sentence is built from the reason ids. Accept ("Use this") or keep the plan; both are recorded.

**Requirements.**
| ID | Requirement |
|---|---|
| F2.1 | Downgrade only: readiness can make a session shorter or easier, never harder |
| F2.2 | Pain or illness → Protect; pain ≥ 7 → urgent referral |
| F2.3 | HRV counts only with ≥ 14 days of baseline; resting HR vs own baseline |
| F2.4 | The explanation never contains a number the code did not pass in |
| F2.5 | Without wearable data the screen says the decision uses the check-in only |

**Gates.** 5,000 random cases: the adjusted session is never longer or harder (**met**). Live: `decision.accepted_rate ≥ 0.8`, first token p50 ≤ 1.5 s.
**Telemetry.** `skill.today_decision.core`, `.phrase` (decision, score, reason count, provider).
**Open.** Health Connect not wired (badged); choosing Protect does not yet rewrite the stored plan.

### F3 · Life happened: change, preview, undo · Live · issue #3

**Athlete job.** "I'm away, short on time or need to move a session. Fix my week without breaking the goal."
**Need.** Missed sessions and surprise automatic changes are the top plan complaints (Reddit research); RaceReady H1: replanning supports continuity.

**What it does.** From the Plan tab (or later from chat): Away · Short on time · Move it · Something easier. `previewChange` shows before → after per day, what is kept, a rule check and whether the goal is unaffected. Apply saves the previous plan for one-tap **Undo**. An EN+DE parser reads phrases such as "only 30 min tomorrow" or "nur 30 Minuten morgen" without inventing dates.

**Requirements.**
| ID | Requirement |
|---|---|
| F3.1 | The race day never moves; taper sessions never get harder |
| F3.2 | Key sessions move within their week with hard-day spacing; easy sessions on away days are dropped, not caught up |
| F3.3 | Back after ≥ 7 days ×0.9, ≥ 14 days ×0.75 and no hard session for 3 days |
| F3.4 | Every change is previewed, applied on confirm and undoable |
| F3.5 | "Goal unaffected" only if every key session is kept and the week keeps ≥ 60% of its load (*needs review*) |

**Gates (met).** 60 tests; a sweep of 1,000+ previews (every day × every change × 4 values of "today") gives **0 new violations**; undo restores the exact plan.
**Telemetry.** `skill.life_happened.preview`, `.apply` (kind, violation count, goal unaffected, applied, undone).
**Open.** Parser does not read "next week" or calendar dates; German copy on screen.

### F4 · Fuel for this session · Mock data · issue #4

**Athlete job.** "Tell me what to eat before, during and after this session, without making me a nutritionist."
**Need.** Under-fuelling (S03) and wrong race fuelling (S04); chatbots are unreliable on sports nutrition (31–74% accuracy, S06). This is **falkemedia's edge**: turning grams into meals.

**What it does.** `planSessionFuel` (handoff §5.6) sets a fuel class (low / medium / high), daily carbohydrate in g/kg, and before / during / after lines: carbs by hours before, fluid 5–10 ml/kg, 30–60 or 60–90 g/h during by duration, protein after. It shows on Today and on the session screen with one matched recipe. Recipes come through `RecipeService` from 62 mock recipes in falkemedia's API shape, filtered by allergens, diet and dislikes.

**Requirements.**
| ID | Requirement |
|---|---|
| F4.1 | No calories anywhere; grams per kg and grams per hour only |
| F4.2 | No weight, or under 18 → relative mode (g/kg, never totals) |
| F4.3 | Allergen matching: German substring for compounds, English whole words ("goat" ≠ "oat"), never by title |
| F4.4 | Caffeine adults only, never when pregnant or postpartum, ≤ 200 mg per dose |
| F4.5 | Every line has a source rule id (FUEL-xxxx) or is labelled a product choice |
| F4.6 | Recipes are badged "falkemedia recipes · mock data" until the export exists |

**Gates (met).** 82 tests; hand-labelled ground truth for all 62 recipes × 8 allergens: **0 conflicts**, 100% of labelled allergens caught.
**Telemetry.** `skill.session_fuel.core` (fuel class, recipe count, relative).
**Open.** The falkemedia recipe export (format, nutrition per serving, rights) is the dependency; curry paste is treated as fish and shellfish (cautious; hides two vegan curries).

### F5 · Fueling Lab: rehearse race fuel · Live (logic), new to falkemedia · issue #4

**Athlete job.** "Let me practise race fuelling in training so race day has no surprises."
**Need.** Gut tolerance is individual; repeated practice reduced GI discomfort by 26–47% in small studies (*verified*, gut-training review; not an app effect). Novel versus every competitor scanned.

**What it does.** On sessions ≥ 75 min the session screen shows a carbohydrate target in g/h. After the run the athlete logs what they took, products, GI symptoms (0–10) and energy (1–5). `nextTarget` raises the target by 10 g/h only after two good logs (GI ≤ 2, energy ≥ 3), holds at GI 3–5, steps down at GI ≥ 6, and never exceeds 90 g/h or the session's upper bound. GI ≥ 7 twice suggests professional advice. `toleranceSummary` says what is tested ("tolerated 45 g/h twice, untested above 50").

**Gates (met).** 22 tests covering every branch. Live: `lab.entries_per_long_session ≥ 0.6`.
**Telemetry.** `skill.session_fuel.lab_log` (logged, GI band).
**Open.** Three thresholds are product choices (*needs review*): during-carbs line from 75 min, floor 20 g/h, a log counts toward a raise only if ≥ target − 5 g/h was taken.

### F6 · A coach you can tell anything · Live (Claude) · issue #5

**Athlete job.** "Ask about my plan, food or a bad week, in my words, without wondering who reads it."
**Need.** 32% already ask chatbots about health and 77% worry about it (R01); the one target-group interviewee used ChatGPT for race fuelling.

**What it does.** Chat with the coach. Every message passes the Safety Guard first (F7). A short system prompt plus a sanitized facts block (age band, "race in N weeks", today's session) goes to the model; the last 6 turns are sent. The output guard removes sentences that diagnose, give calories, change medication, name an allergen the athlete has, or contain a number not in the allowed set. Each reply shows its provider: Claude · pilot, or Offline template.

**Requirements.**
| ID | Requirement |
|---|---|
| F6.1 | Emergency and urgent messages never reach the model and are left out of later history |
| F6.2 | Replies ≤ 4 sentences, the user's language, no diagnosis, no calories, no new numbers |
| F6.3 | Works offline with a safe template reply |
| F6.4 | Chat history persists on the phone; deleted by "Delete everything" |

**Gates.** Guard tests (**met**); live `guard.violations = 0`; `sanitizer.personal_fields_out = 0`.
**Telemetry.** `skill.coach_chat.safety`, `.reply`, `.guard` (severity, latency, guard violations, provider). Never message text.
**Model path.** Dev and pilot: Claude Sonnet 5.5 through the proxy (API key, or the developer's own Claude login for personal testing). Release: on-device model (F10).
**Open.** Replies are not streamed; citation chips and the grounding gate for extracted facts are not built.

### F7 · Safety Guard · Live · issue #5

**Athlete job.** "If something is really wrong, tell me what to do now."
**Need.** A missed red flag is the worst failure the product can have; vector search ranked a German chest-pain rule third in the iOS build (don't #13).

**What it does.** A deterministic EN+DE lexicon (48 entries, 1,318 patterns, ported from the iOS build by script with 6 documented fixes) screens every message before any model: umlaut folding, word prefixes, gaps of 0–3 words, number ranges, negation, "except" phrases ("chest day", "suicide hill repeats"), youth-only entries and past-story suppression. Emergency → full-screen screen with **Call 112**, first-aid steps and crisis lines. Urgent → referral card, and a persisted red flag keeps the plan easy-only until cleared.

**Gates (met).** 317 EN+DE phrases: emergency recall **100% (94/94)**, false positives **0/126** benign controls.
**Open.** Helplines are hard-coded for Germany (should come from the pack by country); no external clinical review.

### F8 · Privacy boundary and transparency · Live · issue #6

**Athlete job.** "Show me what leaves my phone."
**Need.** Privacy is the moat only if it is verifiable (SLM architecture note); GDPR Art. 9 health data.

**What it does.**
- `toSanitizedFacts` is the only way profile data enters a cloud prompt: categories only (age band, "race in 24 weeks", "resting HR above usual"); no name, birth year, race date, weight, motive or dislikes exist as keys.
- `sanitizeForCloud` scans every outbound string for emails, phones, full dates (EN/DE), birth years, postcodes, addresses, IBANs and self-introduced names, and **blocks** the request if a registered personal value (motive, dislikes) would leave.
- Every outbound request writes a transparency-log row; the You screen headline reads "This week: N requests left your phone · 0 personal fields", with "What we would send" built from the real profile.
- Export my data (one JSON file) and Delete everything (clears every store, in memory and on disk). Android Auto Backup is off.

**Gates (met).** 11 synthetic personas: **0 personal fields** after sanitising; blocking tested.
**Open.** A name introduced without a known phrase ("Noah here") is not caught; delete asks once, the artboard asks twice.

### F9 · Telemetry and the improvement loop · Live (dev) · issues #6, #7

**Purpose.** The evidence that moves a skill from Claude to the on-device model, and the pilot's measure of whether features help.
**What it does.** Every skill step runs inside `withSpan`; only allowlisted attributes (enums, counts, timings) survive, enforced by a unit test. When `EXPO_PUBLIC_OTLP_URL` is set, a fetch-based OTLP/JSON exporter sends spans to a collector (Jaeger for dev). The You screen lists the last 20 spans so a juror can see exactly what is measured.
**Loop.** Gate regression in the live feed → fix (prompt, schema, rule) → re-run evals on Claude → re-test on the SLM → re-promote.

### F10 · On-device model · Planned · issue #9

**What it will do.** `SlmProvider` on llama.rn with a GGUF model (Qwen3.5-2B Q4 first, Apache-2.0; Gemma 4 E2B on ≥ 12 GB devices), downloaded on first run, never bundled. Context 2048, one context at a time, unloaded in the background. Shadow replay runs after a turn on charger and Wi-Fi, never as a second live inference. A skill is promoted when its gates pass.
**Why it matters.** Near-zero inference cost per user, offline coaching, and the strongest version of the privacy promise.
**Dependency.** A development build (llama.rn has native code; Expo Go cannot run it).

---

## 5. Experience (UX)

Midnight/Volt design system from the team's UX spec §3 and artboards: dark ground #05070A, cards #12161C, one Volt accent #C6F432 for "you, now, done", signal #FFA36C only for warnings; type 34/22/17/15/13/12 with tabular numbers; stroke icons, no emoji; a floating pill tab bar (Today · Plan · Coach · You) and a round Coach button. Every mock or unbuilt surface carries a quiet badge (don't #37). Restyle in progress on issue #10.

---

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Privacy | Personal data stays on the phone by default; only sanitized facts leave, each logged |
| Safety | No diagnosis; deterministic red-flag screening before any model; safety never behind a paywall |
| Performance | Coach reply ≤ 15 s timeout (Claude path measured 3–6 s); on-device first token ≤ 1.5 s (gate for F10) |
| Offline | Plan, Today, fuel, change and safety work offline; chat falls back to a template |
| Accessibility | Screen-reader labels on every control; text parity for icons; large text (WCAG 2.2 AA target) |
| Quality | `npx expo lint`, `npx tsc --noEmit`, Jest 439 tests green before merge |

---

## 7. Business model (*hypotheses*)

| | Free | Premium |
|---|---|---|
| Price | €0 | €9.99/month · €79.99/year · Race Pass €49 (one goal, to race day) |
| What | Plan to race day, daily decision, chat that explains | Plan rebuilt after a bad week, Fueling Lab, falkemedia recipes per session |
| Always free | Safety Guard, emergency screen, export and delete | |

- **Cost per user** ≈ €0 for inference once on device (*verified* for inference; model licence must allow commercial use).
- **Acquisition is the risk:** paid social ≈ €79–158 per payer (*estimate*, S12) does not work at this price. First test: launch to falkemedia's owned base (~82k newsletter, ZauberTopf app 17.8k ratings). Kill criterion: < 0.2% of newsletter readers pay.
- **LTV** ≈ €94 (€79.99 × 0.85 ÷ 0.72 churn, *estimate*).

---

## 8. Roadmap

| Date | Milestone |
|---|---|
| 6 Nov 2026 | Challenge final (iOS demo, pitch) |
| 7 Nov 2026 | Android backup demo, Claude-backed, mock parts badged (issues #2–#7, #10) |
| 18 Dec 2026 | On-device model, Health Connect, German UI (#9) |
| Mar 2027 | Closed beta with 10–20 amateurs from falkemedia's base; expert review of rules |
| Jun 2027 | EU launch EN/DE |

---

## 9. Risks and open decisions

| Risk / decision | Mitigation or owner |
|---|---|
| No amateur without a coach has confirmed the need or a price | Pilot with falkemedia's base; prices stay hypotheses |
| Rules are Claude-authored, not expert-reviewed | Say "sourced, not expert-reviewed"; sports scientist before beta |
| Recipes are mock | `RecipeService` interface; falkemedia export format and rights (*open*) |
| Model licence for a falkemedia product | Apache-2.0 models (Qwen, Gemma) behind the same interface |
| Personal data leak through the model path | Sanitizer, registered-value blocking, transparency log, 0-field test |
| A Max subscription is not for other people's traffic | Proxy's CLI backend is for the developer's own testing; pilot uses an API key |

## 10. What may and may not be said

**May say:** personal data stays on the phone by default; numbers come from code; rules are sourced and approved for testing; prices are hypotheses; works with wearables through Health Connect (once wired).
**Never say:** "nothing leaves the phone"; "medically reviewed"; "prevents injury"; "validated willingness to pay"; "falkemedia recipes" as shipped.
