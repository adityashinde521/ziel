# Ziel for Android: final approach (approved 5 Nov 2026)

Source of truth for the Android build. Approved plan, red-teamed once; the pitch outline (Part 6) is guidance for adapting one of the team's sample decks.

## Context

Three approaches to the same falkemedia brief exist: **Ziel** (the team's iOS build + Android handoff, ~470 KB of docs, 210 rules, evals), **RaceReady/RaceRunner** (Aditya's evidence‑disciplined strategy + Fueling Lab, no code), and **Apex** (edge‑native closed‑loop narrative, thin). A fourth document, the **Multi‑Agent SLM Android architecture**, adds a privacy boundary (sanitizer + transparency log), hybrid escalation and a proactive trigger engine.

The user wants: (1) a hard test of the three, (2) one combined plan for an **Android app with an on‑device SLM**, built **feature‑first** where Claude stands in for the SLM during development and pilot, with **OpenTelemetry per‑feature telemetry as the improvement loop**, framed scientifically; (3) a **6‑minute, Apple‑launch × Shark‑Tank deck** that fixes yesterday's jury feedback ("technically sound, be specific, you used 18 minutes").

Nothing is built yet in this repo. Tomorrow's demo has to run on what exists (the Ziel iOS app and the HTML artboards); the Android build starts after the final.

---

## Part 1 — Hard test of the three approaches

Scored against the official rubric (Innovation 40 / Feasibility 40 / Pitch 20) and against the user's constraints (Android, on‑device SLM, feature‑first, scientific).

| Criterion (weight) | Ziel | RaceReady | Apex | Multi‑Agent SLM doc |
|---|---|---|---|---|
| Need substantiated (15) | Evidence register, but "for everyone"; 1 target interview | Sharpest persona (Lena, First‑Goal Finisher), honest claim controls | Forum scrape, unsourced | n/a |
| Why AI beats non‑AI (10) | "model understands, code decides" (proven on device) | "one decision a day" with rationale | Claims 72 h CNS‑fatigue prediction (unsupported; ACWR discredited) | Deterministic core + SLM narration |
| Game changer (5) | Privacy + inclusion + fuel in one | Fueling Lab (rehearsed, logged tolerance) | Closed loop recovery→training→nutrition (good framing) | Verifiable privacy (transparency log) |
| Revenue model (10) | Freemium €9.99 / €79.99 / Race Pass €49, CAC gap named | €89.99 + Fueling Pack, 50k‑user Y1 assumption | $25/mo, 9.2× LTV:CAC, unfounded | n/a |
| How it works (10) | **Strongest**: llama.cpp + LFM3, GBNF grammars, safety lexicon, persona graph, 0‑violation plan matrix | Architecture diagram only | 7B/8B models on phone, Qdrant on device: not feasible | LiteRT‑LM/Gemma, sanitizer, proactive engine: feasible |
| Value vs alternatives (10) | Partial, unquantified | Explicit "beat free plan + calorie app" baseline | Table vs TrainingPeaks/Fitbod | n/a |
| Risks/ethics/competition (10) | Thorough (55 don'ts, licence, GDPR Art. 9) | Thorough claim register | Thin | Risk table |
| Long‑term path (10) | Dated milestones to Jun 2027 | Discovery→pilot→controlled eval gates | 3 phases, iOS first | 3‑week MVP build order |
| Pitch (20) | 14 slides, 3 speakers, ran long; breadth is the problem | 6‑min script exists, no demo | Good one‑liners, no substance behind | n/a |
| **Android + on‑device SLM** | iOS, Swift; Android handoff written | Platform‑agnostic, no AI stack | iOS first | Android/Kotlin, assumes native |
| **Feature‑first + Claude fill‑in** | Engine‑first (plan engine, packs) | Feature/hypothesis‑first | Engine‑first | Engine‑first |

**Verdicts**
- **Ziel** wins feasibility and trust but loses the pitch: 28 features, "everyone", nutrition (falkemedia's edge) still mock, rules unreviewed, 18‑minute symptom. Its domain constants (§5 of the handoff), safety lexicon, question bank, session library and eval sets are the most valuable assets of all three and must be reused.
- **RaceReady** wins the story: one persona, one daily decision (Push / Steady / Protect), the Fueling Lab, and claim discipline. It loses because it has no prototype, no AI stack, and its "independent of falkemedia" correction fights the rubric's "Our edge" question.
- **Apex** wins memorability ("closed loop", "start line ready, finish line healthy, powered on your device, fueled by falkemedia") and loses credibility on every technical claim. Keep the framing, drop the science.
- **Multi‑Agent SLM doc** contributes the three pieces none of the others has: a sanitizer as *the* privacy boundary, a transparency log the user can see, and a code‑triggered proactive engine. Its Kotlin stack is replaced by Expo (user's repo decision).

**Combination rule:** RaceReady's narrative and persona + Ziel's domain logic and safety + Apex's closed‑loop framing + the SLM doc's privacy boundary and build loop, on an Expo/Android stack.

---

## Part 2 — The finalised product (what we commit to)

**Name:** Ziel (assumption: keep the team's name; the deck and iOS demo already use it).
**Tagline:** Start line ready. Finish line healthy. On your phone.
**One sentence:** A coach you can tell anything: one plan to race day, one decision every morning, food for every session, and nothing you say leaves your phone.

**Who exactly (commit, stop hedging):** first‑time half‑marathon and marathon finishers in Germany, self‑coached, 28–45, who already own a wearable, 4–8 h/week. Persona: *Lena, 34, Hamburg Marathon in 7 months, Garmin + Oura, two kids, 5 h/week.* HYROX (Lukas) is the second goal, architecturally free because the event model is data (`event_demand.json`). Inclusion stays a design principle, not the launch segment.

**The daily loop (the product in four moments):**
1. **Morning: one decision.** Push / Steady / Protect, computed in code from Ziel's readiness formula (§5.3, downgrade‑only), explained in one sentence by the model.
2. **Life happened.** "Only 30 min", "away Thu–Sun", "knee feels off" → preview before/after, rule check, Apply, Undo (Ziel `PlanAdjuster` rules §5.5).
3. **Fuel for this session.** Grams per kg from code (§5.6), one recipe from falkemedia (behind `RecipeService`, mock until export), and a **Fueling Lab** entry on long sessions: planned g/h, what she actually took, GI symptoms → tolerance history to race day (RaceReady's signature).
4. **A coach you can tell anything.** On‑device chat; safety lexicon first; numbers never from the model; privacy dashboard shows "this week: 0 personal fields left the phone".

**Non‑negotiables (inherited, each from a real failure):** numbers from code never the model (D‑020); deterministic safety before the model (D‑023); readiness only makes a day easier; every change previewed and undoable; every number has a source or is labelled "product choice"; no calories, no BMI; personal data stays on the phone **by default** (tester mode stays out of release builds).

**Business (hypotheses, said as such):** Free = plan + readiness + chat that explains. Premium €9.99/mo, €79.99/yr, Race Pass €49 = plan rebuilt after a bad week, Fueling Lab, recipes. Launch to falkemedia's owned base first (≈82k newsletter, ZauberTopf 17.8k ratings) because paid CAC (€79–158) does not work at this price; the first number to measure is food‑reader → athlete conversion. ≈€0 inference per user on device.

---

## Part 3 — Architecture (Expo/Android, on‑device SLM)

Stack is decided for the repo as it is (Expo SDK 58, new architecture on by default). All native modules need a dev build (`npx expo run:android` / EAS), never Expo Go.

| Concern | Choice | Why |
|---|---|---|
| App | Expo Router, TypeScript, `src/app/` routes, non‑route code in `src/` | AGENTS.md rules |
| On‑device model runtime | **llama.rn** (llama.cpp, GGUF) as primary | Only RN runtime with **GBNF grammar** support, which Ziel's extraction/schedule/meal grammars require; Hexagon/OpenCL optional. Fallback: react‑native‑executorch (LFM2.5 1.2B, Qwen3 0.6B) if llama.rn blocks |
| Model | Qwen3.5‑2B Q4 GGUF first (Apache‑2.0, best extraction in Ziel's comparison); Gemma 4 E2B as alternative; LFM3 only if licence resolved (N‑18). Model is config behind `CoachModel` | Download on first run, never bundled (don't #10) |
| Model provider abstraction | `CoachModel` interface with two implementations: `SlmProvider` (llama.rn) and `ClaudeProvider` (dev/pilot only, via a thin proxy, **through the sanitizer**, **JSON‑schema‑forced output**: decision class, reason ids, phrasing template, so re‑personalisation is a lookup, never free text) | The Claude‑fills‑in loop (Part 4) |
| Memory budget (release gate) | ctx 2048, batch 256, one llama context at a time, unload on background; Qwen3.5‑2B Q4 (~1.6 GB file) gated to ≥ 8 GB devices, Gemma 4 E2B (2.6 GB) to ≥ 12 GB; measure cold load, tok/s, RSS and thermal on a mid‑range phone before any claim | Ziel measured 0.5 GB for a 1.7B Q4 on iPhone 17; Android gives an app ~2–3 GB |
| Grammar per skill | llama.rn sets `grammar` at `initLlama` (per context). Verify per‑completion `grammar` in `CompletionParams` in step 8; if absent, one shared context with a union grammar + a `kind` field, not one context per skill | Avoids a second model load |
| Health data | `react-native-health-connect` (v4 bundles the Expo plugin); minSdk 26 | Garmin/WHOOP/Oura via Health Connect; HRV is RMSSD, compare only to own baseline |
| Storage | `expo-sqlite`: persona graph (bi‑temporal facts), plan, day snapshots, Fueling Lab log, transparency log; Ziel knowledge pack as read‑only SQLite (rules + FTS5 only; no vectors in MVP) | Skip the vector DB; FTS5 + structured context covers the MVP |
| Telemetry | `@opentelemetry/api` + `sdk-trace-base` + fetch‑based OTLP/HTTP exporter → collector (SigNoz or Grafana Tempo, EU). Metro needs `unstable_enablePackageExports`. Span attributes are enums/counts/timings only, enforced by `src/telemetry/allowlist.ts` + a unit test that fails on any attribute outside it; content capture is a compile‑time dev flag | Part 4 loop; "0 personal fields in payloads" is a release gate |
| Cloud sidecar | None for personal data. Only: pack download, model download, OTLP, Claude proxy (dev/pilot) | SLM doc §9, Ziel D‑027 |
| Backup | Exclude persona/health/chat/cycle stores from Android Auto Backup | Don't #35 |

**Layers** (domain is pure TS, no RN imports, runs in Vitest on CI):
```
src/app/            routes (onboarding, today, plan, coach, you)
src/domain/         PlanEngine, PlanValidator, PlanAdjuster, Readiness, FuelPlanner,
                    FuelingLab, SafetyGuard, OutputGuard, Triggers (proactive), Sanitizer
src/ai/             CoachModel interface, SlmProvider (llama.rn), ClaudeProvider (dev),
                    grammars/*.gbnf, prompts/*.ts
src/data/           sqlite repos, HealthRepository, RecipeService (mock), KnowledgePack
src/telemetry/      otel setup, span helpers, privacy scrubber, eval emitters
assets/pack/        onboarding_bank.json, session_library.json, event_demand.json,
                    recipes_mock.json, safety_lexicon.json (ported from Swift), ziel_pack.sqlite
```

---

## Part 4 — The build method: feature‑first, Claude fills in, SLM takes over

This is the user's core idea, framed as an experimental method so it survives the jury's "scientific" probe.

**Thesis.** Every feature is a *coach skill* with a fixed contract. The language model behind the contract is swappable. We validate each skill with the strongest model available (Claude, as oracle), then promote it to the on‑device SLM only when telemetry shows the SLM meets the oracle's gates. The gates are the science; the model is a parameter.

**Skill contract (one per feature, `src/features/<skill>/contract.ts`):**
- `context`: typed context pack (deterministic Room/SQLite queries + Health Connect snapshot)
- `core`: deterministic function that computes every number and the structured decision
- `language`: prompt + GBNF grammar (for parsed outputs) or free text (final reply only) + output guard
- `cards`: typed UI outputs
- `spans`: OTel span names and attributes
- `gates`: measurable release thresholds (e.g. grounding ≥ 0.95, guard violations = 0, p50 first token ≤ 1.5 s, acceptance ≥ 0.8)
- `evals`: golden cases (persona matrix rows, EN+DE phrases, metamorphic tests)

**Promotion ladder per skill:**
1. **Claude‑live (dev):** `ClaudeProvider` serves the `language` step. Claude Code also *writes* the skill, its evals and its tests (the "real‑time development and test engine"). Synthetic personas only; content capture on.
2. **Pilot on Claude:** real testers; `ClaudeProvider` runs **behind the sanitizer** (categorical facts only, no names/dates/raw values; re‑personalised on device). Transparency log records every outbound field. Telemetry: acceptance, override reasons, latency, guard hits.
3. **Shadow SLM:** the SLM replays the same turn **after** the turn, in a background job on charger/Wi‑Fi, or on a bench device from logged (sanitized) turns; never two live inferences per turn, so battery and latency do not poison the acceptance metric. Its output is logged, not shown. OTel compares SLM vs oracle per skill (agreement on decision class, grounding, guard violations, latency).
4. **Promote:** when gates pass for N turns, config flips `provider: slm` for that skill. Cloud path remains only as an opt‑in escalation (SLM doc §4) or is removed for release.
5. **Improvement loop:** any gate regression in the live feed opens a fix (prompt, grammar, rule) → re‑run evals on Claude → re‑test on SLM → re‑promote.

**Why this is scientific:** teacher–student validation with pre‑registered gates, per‑skill metamorphic tests, within‑athlete outcomes (Fueling Lab), and claims limited to what spans measure. Hypotheses carried from RaceReady: H1 replanning → continuity, H2 explanation → usefulness, H3 rehearsal → tolerance, H4 coordination → lower decision burden. Each maps to span attributes.

**What stays out of the MVP (deliberately):** vector retrieval, full 210‑rule pack reasoning, discipline weighting, cycle engine, vision, voice, community, paywall code, coach‑cohort (H7). Claude's wider knowledge covers the long tail in pilot; the SLM gets only promoted skills.

---

## Part 5 — Build order: 48‑hour Android backup demo (target Sat 7 Nov), then the real path

**Priority (user, 5 Nov):** the Android app is a backup demo for the day after tomorrow, built with Claude agents. The pitch work is last. The Ziel iOS app remains the primary demo.

**Method:** Claude Code is the development and test engine. Work is split into independent streams that run as parallel subagents in this repo (shared checkout, disjoint files, no commits by agents; I integrate and commit). `ClaudeProvider` is the only model in the 48‑hour build; llama.rn comes in stream 7 and is cut if it threatens the deadline.

**Tonight (5 Nov) → 6 Nov morning: foundation (sequential, me)**
1. Scaffold: Expo Router, TS strict, Vitest, `src/` layout from Part 3, design tokens (roles from Ziel §7), fake `CoachModel`. Copy Ziel assets into `assets/pack/` (`onboarding_bank.json`, `session_library.json`, `event_demand.json`, `recipes_mock.json`, `recipe_session_match.json`, `persona_slots.json`); port `SafetyLexicon.swift` to `safety_lexicon.json`. Dev build on a phone (`npx expo run:android`). Gate: lint + tsc green, app opens.
2. Contracts: `src/features/<skill>/contract.ts` stubs for the four skills + the OTel bootstrap and attribute allowlist test. This is what the agents build against.

**6 Nov (during and after the final) → 7 Nov midday: parallel streams**

| Stream (agent) | Files | Deliverable | Gate |
|---|---|---|---|
| A Domain | `src/domain/plan*`, `readiness.ts`, `fuel.ts`, tests | Plan engine (level, build weeks, spike cap, +10%, down week, taper), readiness downgrade‑only, fuel grams, adjuster; 22 edge‑case personas as tests | 0 validator violations |
| B Onboarding → Plan → Today | `src/app/(onboarding)/*`, `src/app/today.tsx`, `src/app/plan/*` | 12 fixed steps + adaptive block from the bank; week view; **Today decision card** (Push / Steady / Protect) with the why | Runs on phone with fake model |
| C Life happened | `src/app/plan/change.tsx`, `src/domain/adjust.ts` | Chips + preview before/after + rule check + Apply + Undo | Metamorphic tests |
| D Fuel + Fueling Lab | `src/app/session/*`, `src/domain/fuelingLab.ts`, `RecipeService` | Fuel before/during/after, one recipe, long‑session rehearsal log (planned g/h, taken, GI) | Log round‑trips in SQLite |
| E Coach chat | `src/app/coach.tsx`, `src/ai/claudeProvider.ts`, `src/domain/safety.ts`, `outputGuard.ts` | Streaming chat; lexicon first (300+ phrase test, 100% emergency recall, EN+DE); emergency screen; JSON‑schema output from Claude; output guard; grounding gate on extracted facts | Gates in contract pass |
| F Privacy + telemetry | `src/app/you/privacy.tsx`, `src/telemetry/*`, `src/domain/sanitizer.ts` | Sanitizer in front of `ClaudeProvider`; transparency log; privacy dashboard ("this week: N requests, 0 personal fields"); OTel spans to a local SigNoz | Synthetic payload test = 0 personal fields |
| G Health Connect (optional) | `src/data/health.ts` | Read workouts, RHR, HRV, sleep; de‑dup; readiness from real data | Only if a wearable is on hand |

**7 Nov afternoon:** integrate, run the demo path end to end in flight mode (chat falls back to template when offline, since the model is Claude), label every mock surface, record a backup video.

**After the challenge (the real path):**
8. llama.rn + model download screen; `SlmProvider`; shadow replay; promotion config; memory and thermal measurements on a mid‑range 8 GB phone.
9. Proactive triggers (5 rules, caps), weekly loop card, Health Connect for all testers.
10. Closed pilot with 10–20 amateurs from falkemedia's base; expert review of rules; llama.rn promotion of skills 1 and 3.

Milestones to say aloud: **7 Nov** Android backup demo (Claude‑backed, labelled) · **18 Dec** on‑device model + real wearable data · **Mar 2027** closed beta, all gates green · **Jun 2027** EU launch EN/DE.

---

## Part 6 — The 6‑minute pitch outline (last priority; guidance only, no deck generated)

Three speakers share the 6:00 equally (≈2:00 each; suggested split: speaker 1 slides 1–3, speaker 2 slides 4–7 demo, speaker 3 slides 8–11), hard stop at 6:00. The user has three sample decks and will adapt one later against this plan. This section is the content contract that adaptation must meet.

**Style:** dark, one idea per slide, one huge line, one screen, at most three numbers per slide, no bullets on stage. 11 slides, 16:9. Screens from the Ziel artboards (`docs/design/midnight-volt/*.dc.html`). Speaker script with per‑slide seconds in `docs/pitch/SCRIPT.md`.

**Live vs concept, decided now (the reviewer's top finding):** what the jury *sees running* is the iOS app: onboarding → plan, a plan change with reason and Undo, chat that remembers a fact, a red flag reaching the emergency screen, in flight mode. The **Today decision card** and the **Fueling Lab** are shown as artboards with a visible "Concept · Android, 18 Dec" badge and said aloud as such. The headline promise is phrased to match: "one plan, one coach, food for every session" is live; "one decision every morning" is introduced as what ships on Android.

| # | Slide (title = the sentence spoken) | s | Rubric item |
|---|---|---|---|
| 1 | Cold open: "Lena has a date: 26 April, Hamburg." | 0:25 | hook |
| 2 | "She has a plan, a watch and a kitchen. None of them talk." Persona card on the same slide ("who exactly: self‑coached first‑timers in Germany with a wearable; SAM floor ≈350k"). Numbers: 48.5% of first‑time NYC marathoners injured in training (n=720); 110k finishers at Germany's top‑20 marathons 2025; 77% worried about health data in AI chatbots (**US survey**, KFF 2026) | 0:55 | need 15% |
| 3 | "Ziel: one coach, one goal, nothing leaves your phone." | 0:20 | solution |
| 4–7 | **Demo** (1:50): plan + Life happened with Undo (live) → Coach chat offline + red flag → emergency (live) → Fuel + recipe (live, recipes mock) + Fueling Lab (concept badge) → Today decision card + privacy dashboard (concept badge) | 1:50 | how it works 10%, media 5% |
| 8 | "How it works: code decides, the model speaks, the phone keeps the data." (one diagram; Claude‑oracle → on‑device SLM promotion in one line, with gates) | 0:35 | why AI 10%, risks 10% |
| 9 | "Why not Runna, Garmin or a chatbot." (4‑row table; falkemedia's edge = recipes + owned audience) | 0:35 | differentiation, edge |
| 10 | "Free explains. Premium changes the plan and feeds you." (€9.99 / €79.99 / €49; ≈€0 inference; **CAC €79–158 on paid social vs < €31 needed, so the first test is 0.5% of 82k newsletter readers = 410 payers; kill criterion: < 0.2%**; prices are hypotheses) | 0:45 | revenue 10% |
| 11 | "The ask: 50 athletes from your base, the recipe export, one sports scientist; one engineer with Claude Code to Jun 2027. 18 Dec on Android." + tagline | 0:30 | path 10%, close |

Total ≈ 5:35, leaving 25 s of transition slack. Hard rule from the jury: cut anything that is not on this list. Q&A sheet reuses Ziel's 14 prepared answers plus three new ones (why Android/Expo, why Claude in the loop and how it stays private, what is live vs concept).

**Honesty lines kept in the script:** recipes "in integration, mock today"; rules "sourced, not expert‑reviewed"; "data stays on the phone by default"; prices "hypotheses"; "US survey" on the 77%.

---

## Files to create (execution phase)

- `docs/plan/2026-11-05-final-approach.md` — Parts 1–5 of this file, cleaned up (the design doc the Android build follows). Written first, committed.
- Repo: foundation (Part 5 steps 1–2) tonight, then streams A–G as parallel subagents, integrated on `setup/foundation` (or a `feat/android-mvp` branch off it).
- `docs/pitch/SCRIPT.md` + `docs/pitch/QA.md` — last, only after the app runs (Part 6; three‑speaker split, 11 slides, seconds per slide).
- **No PPTX is generated** (user decision 5 Nov).

## Verification

- App: `npx expo lint`, `npx tsc --noEmit`, Vitest green (persona matrix 0 violations, lexicon 100% emergency recall, allowlist test, sanitizer 0 personal fields); dev build runs the demo path on a real Android phone; spans visible in SigNoz; every mock surface labelled on screen.
- Plan doc: already red‑teamed once by a fresh reviewer (10 findings folded in).
- Script (last): read aloud against a stopwatch; every claim maps to a labelled status (verified / estimate / hypothesis / concept).
- Repo (post‑final): `npx expo lint`, `npx tsc --noEmit`, Vitest persona matrix 0 violations, OTel span visible in collector, app runs on a real Android phone via dev build.

## Assumptions made (say so if wrong)

1. Product name stays **Ziel**; the deck is the team's final deck, Aditya presents all 6 minutes alone unless told otherwise.
2. Expo stays; no Kotlin rewrite. Native modules via dev build.
3. Tomorrow's live demo is the existing iOS app (or artboards); the Android app is promised for 18 Dec.
4. Claude in the pilot runs behind the sanitizer; in release the SLM is default and any cloud path is opt‑in or absent.
