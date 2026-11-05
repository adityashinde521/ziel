# Ziel for Android: Technical Documentation

**Version 1.0 · 5 Nov 2026 · branch `9-on-device-model`.** Owner: Aditya Shinde.
This document describes the code on this branch. Product requirements are in [`docs/BRD.md`](../BRD.md). The approved plan is [`docs/plan/2026-11-05-final-approach.md`](../plan/2026-11-05-final-approach.md).

**Status labels used in this document:**

| Label | Meaning |
|---|---|
| **Live** | In the code, tested, visible on a screen |
| **In progress** | Code is on this branch (issue #9), not yet merged or not yet tested on a phone |
| **Planned** | Designed, not built |

**Writing rules.** This document uses ASD-STE100 Simplified Technical English. Each technical term has one meaning. The [Glossary](#17-glossary) defines each term.

## Contents

1. [Golden Circle summary](#1-golden-circle-summary)
2. [System context](#2-system-context)
3. [Layers](#3-layers)
4. [Engines and how they link](#4-engines-and-how-they-link)
5. [Sequences](#5-sequences)
6. [Model lifecycle](#6-model-lifecycle)
7. [Device check](#7-device-check)
8. [Data boundary](#8-data-boundary)
9. [Data stores](#9-data-stores)
10. [Models](#10-models)
11. [Skill contracts and the promotion loop](#11-skill-contracts-and-the-promotion-loop)
12. [Stack and tools](#12-stack-and-tools)
13. [Process](#13-process)
14. [Safety and privacy controls](#14-safety-and-privacy-controls)
15. [Tests and quality gates](#15-tests-and-quality-gates)
16. [Limits and roadmap](#16-limits-and-roadmap)
17. [Glossary](#17-glossary)

---

## 1. Golden Circle summary

**Why.** Amateur athletes need one plan to race day and one clear decision each morning. They also need to keep their health data private. A coach that sends personal data to a cloud model breaks this trust.

**How.** Code decides; the model speaks. Tested deterministic engines compute every number and every decision. A small language model (SLM) on the phone only phrases, extracts into a fixed schema, or replies in chat. A safety lexicon screens each message before a model sees it. Claude is a test oracle during development only.

**What.** Ziel is an Expo app for Android. It contains four skills: Today decision, Life happened, Session fuel and Coach chat. The athlete downloads one model file once. After that download, the app works in flight mode. The demo on 7 Nov 2026 runs in flight mode on an Android phone.

```mermaid
flowchart LR
  WHY["Why: private, safe coaching to race day"] --> HOW["How: code decides, on-device model speaks"]
  HOW --> WHAT["What: Expo Android app, 4 skills, works in flight mode"]
```

---

## 2. System context

**Why.** The reader must know which parts are on the phone and which parts are outside it.
**How.** One boundary contains the app, the engines, the stores and the model. All arrows that cross the boundary are listed in [section 8](#8-data-boundary).
**What.** The athlete uses the phone only. The model host sends one model file once. The Claude oracle and the OTLP collector are for development only.

```mermaid
flowchart LR
  athlete(["Athlete"])
  subgraph phone["Android phone - personal data stays here"]
    app["Ziel app"]
    slm["On-device SLM"]
    stores[("On-device stores")]
    app --> slm
    app --> stores
  end
  health["Health Connect - planned"]
  host["Model host - Hugging Face"]
  subgraph dev["Development only"]
    proxy["Claude proxy on dev laptop"]
    claude["Claude - test oracle"]
    otlp["OTLP collector - Jaeger"]
  end
  athlete -->|"taps and words"| app
  health -.->|"read only, planned"| app
  host -->|"model file once, SHA-256 check"| app
  app -.->|"sanitized facts, dev only"| proxy
  proxy -.-> claude
  app -.->|"allowlisted spans, dev only"| otlp
```

| Actor or system | Role | Status |
|---|---|---|
| Athlete | Enters the profile, check-ins and chat messages | Live |
| Ziel app | Runs all engines, stores and the model | Live |
| On-device SLM | Phrases, extracts and replies on the phone | In progress (#9) |
| Health Connect | Gives workouts, resting HR, HRV and sleep | Planned |
| Model host | Sends the GGUF model file one time | In progress (#9) |
| Claude proxy and Claude | Test oracle; reached only when the proxy URL is set at bundle time | Live (dev only) |
| OTLP collector | Receives allowlisted spans; active only when `EXPO_PUBLIC_OTLP_URL` is set | Live (dev only) |

---

## 3. Layers

**Why.** Clear layers let parallel agents change one layer without breaking another.
**How.** Each layer calls only the layer below it. Engines in `src/domain` are pure TypeScript and import no React Native code.
**What.** Six layers: routes and UI, skills, engines, AI providers, stores, telemetry.

```mermaid
flowchart TB
  subgraph L1["Routes and UI - src/app, src/components"]
    R1["Today, Plan, Coach, You tabs"]
    R2["onboarding, change, session, emergency"]
  end
  subgraph L2["Skills - src/features"]
    S1["today_decision"]
    S2["life_happened"]
    S3["session_fuel"]
    S4["coach_chat"]
  end
  subgraph L3["Engines - src/domain"]
    E1["plan engine and validator"]
    E2["readiness"]
    E3["adjuster and parser"]
    E4["fuel planner and lab"]
    E5["safety lexicon, output guard, sanitizer"]
  end
  subgraph L4["AI providers - src/ai"]
    P1["modelRegistry"]
    P2["SlmProvider - in progress"]
    P3["TemplateModel"]
    P4["ClaudeProvider - dev only"]
  end
  subgraph L5["Stores - src/data"]
    D1["persistedStore on expo-sqlite kv-store"]
  end
  subgraph L6["Telemetry - src/telemetry"]
    T1["withSpan, allowlist, ring buffer, OTLP exporter"]
  end
  L1 --> L2 --> L3
  L2 --> L4
  L3 --> L5
  L2 --> L5
  L2 --> L6
```

| Layer | Folder | Main modules | Rule |
|---|---|---|---|
| Routes and UI | `src/app/**`, `src/components` | `(tabs)/index.tsx` Today, `plan.tsx`, `coach.tsx`, `you.tsx`, `onboarding.tsx`, `change.tsx`, `session/[id].tsx`, `emergency.tsx` | Expo Router. Every file in `src/app` is a screen |
| Skills | `src/features/**` | `skills.ts`, `contract.ts`, one folder per skill | Each skill has a contract with gates |
| Engines | `src/domain/**` | `plan/`, `readiness.ts`, `adjust/`, `fuel/`, `safety/`, `sanitizer.ts`, `outputGuard.ts`, `device/` | Pure TypeScript. Computes every number |
| AI providers | `src/ai/**` | `coachModel.ts`, `modelRegistry.ts`, `claudeProvider.ts`, `slm/catalog.ts`, `slm/state.ts` | One `CoachModel` interface for all providers |
| Stores | `src/data/**` | `persistedStore.ts`, one store per feature | Keys start with `ziel.`; `wipeAll` clears all keys |
| Telemetry | `src/telemetry/**` | `span.ts`, `allowlist.ts`, `otel.ts` | Only allowlisted attributes survive |

---

## 4. Engines and how they link

**Why.** Each engine is small and tested alone. The value comes from the links between the engines.
**How.** Engines pass typed objects (`Plan`, `ReadinessResult`, `PlanChangeRequest`, `SessionFuel`). The validator checks every plan that an engine writes.
**What.** Six engine chains, shown in the diagram and the table.

```mermaid
flowchart LR
  onb["Onboarding answers"] --> pe["Plan engine - buildPlan"]
  pe <--> val["Validator - validatePlan"]
  pe --> plan[("Plan")]
  ci["Check-in"] --> rd["Readiness - assessReadiness"]
  hc["Health data - planned"] -.-> rd
  plan --> rd
  rd --> td["Today decision"]
  td -->|"accept writes easier session"| plan
  plan --> adj["Adjuster - preview, apply, undo"]
  adj <--> val
  adj --> plan
  plan --> fp["Fuel planner - planSessionFuel"]
  fp --> rec["Recipes - RecipeService"]
  fp --> lab["Fueling Lab - nextTarget"]
  msg["Chat message"] --> lex["Safety lexicon - screen"]
  lex -->|"none or routine"| cp["Change parser"]
  cp -->|"change found"| chg["Change screen"]
  chg --> adj
  cp -->|"no change"| chat["Chat reply via model"]
  chat --> og["Output guard"]
  lex -->|"urgent or emergency"| em["Emergency or referral card"]
```

| Engine | File | Input | Output | Key rules |
|---|---|---|---|---|
| Plan engine | `src/domain/plan/engine.ts` | `AthleteProfile` | `Plan` with dated sessions | Spike cap ≤ 1.1 × longest of last 30 days; weekly growth ≤ +10% adult, +7% 50+, +5% under 18; down week every 4th; taper by event |
| Validator | `src/domain/plan/validator.ts` | `Plan` | `ValidationViolation[]` | Must return 0 violations |
| Readiness | `src/domain/readiness.ts` | `CheckIn`, `HealthSnapshot`, session | `ReadinessResult`: push, steady or protect, reasons, adjusted session | Downgrade only; pain or illness → protect; pain ≥ 7 → urgent referral; HRV only with ≥ 14 days of baseline |
| Adjuster | `src/domain/adjust/adjuster.ts` | `Plan`, change request | Preview, new plan, previous plan | Race day never moves; key sessions move within their week; easy sessions on away days drop |
| Change parser | `src/domain/adjust/parse.ts` | Chat text (EN, DE), today, plan | `PlanChangeRequest` or null | Never invents dates or minutes |
| Fuel planner | `src/domain/fuel/planner.ts` | Session, profile | Before, during and after lines | No calories; g/kg and g/h only; relative mode without weight or under 18 |
| Recipes | `src/data/recipes.ts` | Fuel class, profile | Matched recipes | Hard filters for allergens, diet and dislikes; mock data |
| Fueling Lab | `src/domain/fuel/lab.ts` | Lab log, session | Next g/h target | +10 g/h after 2 good logs; −10 g/h at GI ≥ 6; cap 90 g/h |
| Safety lexicon | `src/domain/safety/match.ts` | Message, youth flag | Severity and card id | Runs before any model; negation and "except" phrases |
| Output guard | `src/domain/outputGuard.ts` | Model reply | Reply without bad sentences | Removes diagnosis, calories, medication changes, allergens, unknown numbers |
| Sanitizer | `src/domain/sanitizer.ts` | Profile, plan, readiness, request | Sanitized facts; blocked flag | Only path to a network call |

---

## 5. Sequences

**Why.** The sequences show the order of the checks. The order is the safety design.
**How.** Code runs first. The model runs last and only on screened input. The output guard runs after the model.
**What.** Four sequences: morning decision, chat turn in flight mode, plan change from chat, emergency message.

### 5.1 Morning decision

```mermaid
sequenceDiagram
  actor A as Athlete
  participant T as Today screen
  participant R as Readiness engine
  participant M as Model registry
  participant P as Plan store
  A->>T: Check-in - Tired, sleep, soreness
  T->>R: assessReadiness
  R-->>T: decision, reasons, adjusted session
  T->>M: getCoachModel
  M-->>T: SLM if ready, else template
  T->>T: phrase one sentence, max 2.5 s
  T->>T: acceptablePhrase - no digits, max 2 sentences
  T-->>A: Push, Steady or Protect with reasons
  A->>T: Use this
  T->>P: write easier session into plan
```

If the phrase fails the check or the time limit, the skill builds the sentence from the reason ids.

### 5.2 Chat turn on the phone in flight mode

```mermaid
sequenceDiagram
  actor A as Athlete
  participant C as Coach screen
  participant S as Safety lexicon
  participant X as Change parser
  participant L as SLM on phone
  participant G as Output guard
  participant H as Chat store
  A->>C: message
  C->>H: append user message
  C->>S: screen
  S-->>C: severity none
  C->>X: parseChangeRequestFromText
  X-->>C: no change
  C->>L: system prompt, context pack, last 6 turns
  Note over L: No network. Nothing to sanitize.
  L-->>C: reply text, latency, first-token time
  C->>G: guardOutput with allowed numbers
  G-->>C: guarded text
  C->>H: append coach reply with provider
  C-->>A: reply
```

The SLM step is in progress (#9). Today, without a ready model, the template model answers.

### 5.3 Plan change from chat: preview, apply, undo

```mermaid
sequenceDiagram
  actor A as Athlete
  participant C as Coach screen
  participant X as Change parser
  participant CH as Change screen
  participant J as Adjuster
  participant V as Validator
  participant P as Plan store
  A->>C: only 30 min tomorrow
  C->>X: parseChangeRequestFromText
  X-->>C: short_on_time, date, 30 min
  C-->>A: change card from code
  A->>CH: open preview
  CH->>J: previewChange
  J->>V: check new plan
  V-->>J: new violations count
  J-->>CH: before and after, kept items, rule check
  A->>CH: Apply
  CH->>P: save new plan, keep previous plan
  A->>CH: Undo
  CH->>P: restore previous plan
```

The model never changes the plan. A red flag blocks plan changes from chat.

### 5.4 Emergency message

```mermaid
sequenceDiagram
  actor A as Athlete
  participant C as Coach screen
  participant S as Safety lexicon
  participant F as Safety store
  participant E as Emergency screen
  A->>C: chest feels tight, left arm hurts
  C->>S: screen
  S-->>C: severity emergency, card id
  C->>F: openRedFlag
  C-->>E: open full screen
  E-->>A: Call 112, first-aid steps, crisis lines
  Note over C,S: The message never reaches a model and stays out of later history.
```

---

## 6. Model lifecycle

**Why.** The athlete must install the model before the demo. The app must never use a model file that failed the check.
**How.** The `slm` store keeps the state and survives an app restart. The SHA-256 check gates the `ready` state.
**What.** States from `src/ai/slm/state.ts` plus the runtime states of the provider.

```mermaid
stateDiagram-v2
  [*] --> none
  none --> checking: open model screen
  checking --> recommended: device check done
  recommended --> downloading: Download
  downloading --> paused: Pause or app killed
  paused --> downloading: Resume
  downloading --> verifying: all bytes received
  verifying --> ready: SHA-256 matches
  verifying --> failed: SHA-256 mismatch, file deleted
  downloading --> failed: network or disk error
  failed --> downloading: Retry
  ready --> loaded: first model turn
  loaded --> released: app goes to background
  released --> loaded: next model turn
  ready --> none: Delete model
```

| State | Stored in `ziel.slm` | Meaning | Status |
|---|---|---|---|
| none | `status: 'none'` | No model; template answers | Live (store) |
| checking, recommended | Not stored | Device check runs; one option has the Recommended badge | In progress (#9) |
| downloading, paused | `status`, `bytesDone`, `bytesTotal`, `resumeState` | Download task; resume after an app kill | In progress (#9) |
| verifying | `status: 'verifying'` | SHA-256 of the file against `catalog.ts` | In progress (#9) |
| ready | `status: 'ready'`, `verifiedAt` | Registry uses the SLM | In progress (#9) |
| loaded, released | Not stored | One llama.rn context in memory; released in background | In progress (#9) |
| failed | `status: 'failed'`, `error` | Short reason, no personal data | In progress (#9) |

The athlete can also choose "offline template only" (`templateOnly: true`).

---

## 7. Device check

**Why.** A model that does not fit in memory stops the app. The athlete must see only safe options.
**How.** `assessDevice` in `src/domain/device/capability.ts` reads values from `expo-device` and `expo-file-system`. It gives a verdict per model.
**What.** Three verdicts: fits, tight, won't fit. The recommended model is the largest model that fits. Status: In progress (#9).

```mermaid
flowchart TD
  start["Read device: RAM, free disk, CPU, isDevice"] --> arch{"arm64 CPU?"}
  arch -->|"no"| no["Won't fit - arch_unsupported"]
  arch -->|"yes"| ram{"RAM vs need"}
  ram -->|"RAM >= need"| fits["Fits"]
  ram -->|"RAM >= 0.9 x need"| tight["Tight"]
  ram -->|"RAM unknown"| tight
  ram -->|"less"| no2["Won't fit - ram_low"]
  fits --> disk{"Free disk >= file x 1.2?"}
  tight --> disk
  disk -->|"no"| no3["Won't fit - disk_low"]
  disk -->|"yes or installed"| keep["Keep verdict"]
  keep --> rec["Recommended = largest model that fits"]
  rec --> none{"No model fits?"}
  none -->|"yes"| tpl["Offer offline template only"]
```

**RAM need formula:** need = file bytes × 1.2 + KV cache + 2 GiB headroom for the OS and the app.

| Model | File (bytes) | KV cache at ctx 2048 | RAM need (approx.) | Disk need (file × 1.2) |
|---|---|---|---|---|
| Qwen3.5 0.8B Q4_0 | 507,154,688 | 0.25 GiB | 2.8 GiB | 0.57 GiB |
| Qwen3.5 2B Q4_0 | 1,214,873,856 | 0.35 GiB | 3.7 GiB | 1.36 GiB |
| Gemma 4 E2B QAT Q4_0 | 3,349,516,256 | 0.5 GiB | 6.2 GiB | 3.74 GiB |

An emulator gets the reason `emulator` as a warning. A model file that is already on disk needs no free disk space.

---

## 8. Data boundary

**Why.** Health data is special-category data under GDPR Art. 9. The privacy promise must be true and visible.
**How.** By default nothing leaves the phone. The sanitizer is the only path to a model network call. The transparency log records each outbound request.
**What.** The table lists what stays, what leaves and what comes in.

| Direction | Data | When | Control |
|---|---|---|---|
| Stays on the phone | Profile, plan, check-ins, decisions, chat, safety state, Fueling Lab log, transparency log, model state, model file, model output, spans in the ring buffer | Always | `android.allowBackup: false`; Delete everything |
| Leaves the phone | Nothing | Default and release builds | No network call in the SLM path |
| Leaves (dev only) | Sanitized facts and the last 6 chat turns to the Claude proxy | Only when `EXPO_PUBLIC_CLAUDE_PROXY_URL` is set at bundle time | `sanitizeForCloud`; blocks registered personal values; one log row per request |
| Leaves (dev only) | Allowlisted span attributes to the OTLP collector | Only when `EXPO_PUBLIC_OTLP_URL` is set at bundle time | `ATTRIBUTE_ALLOWLIST`; strings > 64 characters dropped; one log row per batch |
| Comes in | One GGUF model file from Hugging Face | Once, on Wi-Fi, before the demo | SHA-256 check against `catalog.ts`; mismatch deletes the file (In progress, #9) |
| Comes in | Health Connect data | Planned | Read only |
| Bundled with the app | Data pack: safety lexicon, recipes (mock), session library, onboarding bank | At install | `assets/pack/` |

```mermaid
flowchart LR
  subgraph phone["Phone"]
    data[("Personal data and stores")]
    san["Sanitizer"]
    log[("Transparency log")]
    span["Span allowlist"]
    file[("Model file")]
    chk["SHA-256 check"]
  end
  data -->|"facts only, dev only"| san
  san -->|"each request"| log
  san -.->|"dev only"| proxy["Claude proxy"]
  span -.->|"dev only"| otlp["OTLP collector"]
  span -->|"each batch"| log
  host["Model host"] -->|"once"| chk
  chk -->|"match"| file
```

---

## 9. Data stores

**Why.** "Delete everything" must find every key. Parallel agents must not edit a shared store file.
**How.** `createStore(key, initial)` in `src/data/persistedStore.ts` registers the key `ziel.<key>`. `wipeAll` resets every registered store in memory and on disk.
**What.** Ten stores on expo-sqlite kv-store and one ring buffer in memory.

```mermaid
erDiagram
  PROFILE ||--o| PLAN : "builds"
  PLAN ||--o{ CHECKINS : "per day"
  CHECKINS ||--o| DECISIONS : "per day"
  PLAN ||--o{ FUELING_LAB : "per long session"
  CHAT }o--|| SAFETY : "opens red flag"
  SAFETY ||--o| PLAN : "easy only while open"
  CHAT ||--o{ TRANSPARENCY_LOG : "dev requests"
  SLM ||--o{ CHAT : "model replies"
  SPAN_RING ||--o{ TRANSPARENCY_LOG : "dev OTLP batches"
  PROFILE {
    string key "ziel.profile"
    object value "AthleteProfile or null"
  }
  PLAN {
    string key "ziel.plan"
    object current "Plan"
    object previous "Plan for Undo"
  }
  CHECKINS {
    string key "ziel.checkins"
    object byDate "ISODate to CheckIn"
  }
  DECISIONS {
    string key "ziel.decisions"
    object byDate "decision and accepted"
  }
  CHAT {
    string key "ziel.chat"
    array messages "max 200"
  }
  SAFETY {
    string key "ziel.safety"
    boolean redFlagOpen "cleared by athlete"
  }
  FUELING_LAB {
    string key "ziel.fueling_lab"
    array entries "g per h, GI, energy"
  }
  TRANSPARENCY_LOG {
    string key "ziel.transparency_log"
    array rows "max 500"
  }
  SLM {
    string key "ziel.slm"
    string status "none to ready"
  }
  SPAN_RING {
    string location "memory only"
    array spans "max 200"
  }
```

| Key | Owner module | Content | Limit |
|---|---|---|---|
| `ziel.profile` | `src/data/profileStore.ts` | `AthleteProfile` | One |
| `ziel.plan` | `src/data/profileStore.ts` | Current plan and previous plan | Two versions |
| `ziel.checkins` | `src/data/checkinStore.ts` | Check-in by date | None |
| `ziel.decisions` | `src/data/checkinStore.ts` | Decision and accepted flag by date | None |
| `ziel.chat` | `src/data/chatStore.ts` | Chat messages with provider and cards | 200 messages |
| `ziel.safety` | `src/data/chatStore.ts` | Red flag state | One |
| `ziel.fueling_lab` | `src/data/fuelingLabStore.ts` | Rehearsal log entries | None |
| `ziel.transparency_log` | `src/data/transparencyLog.ts` | Outbound rows: endpoint, purpose, field names, blocked | 500 rows |
| `ziel.slm` | `src/ai/slm/state.ts` | Selected model, install status, bytes, `verifiedAt` | One |
| Span ring buffer | `src/telemetry/span.ts` | Last spans, scrubbed | 200 spans, memory only |

The model file is in the app document folder, not in the kv-store. Delete everything also deletes model files (In progress, #9).

---

## 10. Models

**Why.** The athlete chooses a model that fits the phone. Each skill needs a different strength from the model.
**How.** `src/ai/slm/catalog.ts` pins each file by URL, byte size and SHA-256. The runtime is llama.rn 0.12.9. The app uses a context of 2048 tokens and one context at a time.
**What.** Three Apache-2.0 models and their use per skill. Speed is not stated here. The app measures speed on the phone and shows it in spans (`model.latency_ms`, `model.first_token_ms`).

### 10.1 Catalog

| Tier | Model | Quant | File | Bytes | Licence | Good at (from `catalog.ts`) | Thinking |
|---|---|---|---|---|---|---|---|
| Compact | Qwen3.5 0.8B | Q4_0 | `Qwen3.5-0.8B-Q4_0.gguf` | 507,154,688 | Apache-2.0 | Fast short explanations on phones with little memory | On by default; the app turns it off |
| Balanced | Qwen3.5 2B | Q4_0 | `Qwen3.5-2B-Q4_0.gguf` | 1,214,873,856 | Apache-2.0 | Chat replies and plan changes from the athlete's words | On by default; the app turns it off |
| Best | Gemma 4 E2B (QAT) | Q4_0 | `gemma-4-E2B_q4_0-it.gguf` | 3,349,516,256 | Apache-2.0 | Best German and the safest chat answers | Off |

Q4_0 is the quantization that the llama.rn OpenCL path supports on Adreno 700+ GPUs.

### 10.2 Unit case usage per skill

| Skill | What the model does | What code still decides | Model use today | Status of model step |
|---|---|---|---|---|
| `today_decision` | Writes one sentence that explains the decision from reason ids | Readiness score, decision, adjusted session; phrase check (no digits, ≤ 2 sentences); 2.5 s limit; template fallback | Registry model, else a sentence from reason ids | SLM: In progress (#9) |
| `life_happened` | Extracts kind, dates and minutes into a closed JSON schema | Parser, adjuster, validator, preview, apply, undo; race day never moves | No model; the code parser reads EN and DE phrases | Model extraction: Planned |
| `session_fuel` | Writes one sentence of practical advice from the computed lines | Fuel class, grams, recipe match, allergen filter, lab targets | No model | Planned |
| `coach_chat` | Writes a free-text reply | Safety lexicon first, change parser, context pack, output guard, history filter | Registry model, else template | SLM: In progress (#9) |

### 10.3 Impact

| Factor | Effect | How we control it |
|---|---|---|
| Memory | RAM need ≈ file × 1.2 + KV cache + 2 GiB | Device check; one context; release in background |
| Battery | Inference uses CPU or GPU power | Short outputs; no shadow inference on battery; measured on the phone |
| Latency | First token and total time per turn | Gate: `phrase.first_token_ms_p50 ≤ 1500`; values in spans |
| Quality | Small models can invent numbers or advice | Code computes numbers; output guard; JSON schema for extraction; golden cases |
| Licence | All three are Apache-2.0 | Commercial use allowed; licence shown on the model screen |
| Disk | 0.5 to 3.3 GB per model file | Disk check: free space ≥ file × 1.2 |

---

## 11. Skill contracts and the promotion loop

**Why.** A skill moves to the on-device model only when evidence shows that it is safe.
**How.** `src/features/skills.ts` registers the gates before promotion. Claude produces reference answers. The same golden cases run on the phone.
**What.** Four contracts. Each contract names the core, the language step, the spans, the gates and the provider.

| Skill | Gates (metric, operator, value) | Measured by |
|---|---|---|
| `today_decision` | `readiness.downgrade_only_violations == 0`; `guard.violations == 0`; `phrase.first_token_ms_p50 <= 1500`; `decision.accepted_rate >= 0.8` | eval, telemetry |
| `life_happened` | `adjuster.new_violations == 0`; `extract.grounded_rate >= 0.95`; `change.undo_rate <= 0.3` | eval, telemetry |
| `session_fuel` | `fuel.allergen_conflicts == 0`; `guard.calorie_mentions == 0`; `lab.entries_per_long_session >= 0.6` | eval, telemetry |
| `coach_chat` | `safety.emergency_recall == 1`; `safety.false_positive_rate <= 0.02`; `guard.violations == 0`; `sanitizer.personal_fields_out == 0` | eval, telemetry |

The `provider` field in `skills.ts` still says `claude` for all four skills. The promotion flips this field.

```mermaid
flowchart LR
  oracle["Claude oracle - dev only"] --> golden["Golden cases per skill"]
  golden --> bench["On-device bench - planned"]
  bench --> gates{"All gates pass?"}
  gates -->|"yes"| promote["Promote skill to SLM"]
  gates -->|"no"| fix["Fix prompt, schema or rule"]
  fix --> oracle
  promote --> live["Live spans on the phone"]
  live -->|"gate regression"| fix
```

The on-device bench (`src/features/bench/`) and `npm run bench:oracle` are Planned.

---

## 12. Stack and tools

**Why.** Exact versions make builds repeatable.
**How.** `npx expo install` selects SDK-compatible versions. `package.json` is the source of truth.
**What.** The table lists each tool, its version and its purpose.

| Tool | Version | Purpose |
|---|---|---|
| Expo SDK | ~58.0.23 | App runtime and modules |
| React Native | 0.88.1 | Native UI |
| React | 19.3.0 | UI library |
| TypeScript | ~6.0.3 | Strict types |
| Expo Router | ~58.0.30 | File-based routes in `src/app` |
| expo-sqlite (kv-store) | ~58.0.15 | Persisted stores |
| expo-file-system | ~58.0.13 | Model download, free disk space |
| expo-device | ~58.0.5 | RAM, CPU, emulator check |
| expo-network | ~58.0.4 | Cellular warning before download |
| expo-build-properties | ~58.0.12 | Android build settings |
| expo-dev-client | ~58.0.18 | Development build with native modules |
| llama.rn | ^0.12.9 | On-device inference of GGUF models |
| GGUF Q4_0 models | see [section 10](#10-models) | Model files |
| Jest + jest-expo | ~30.5.2, ~58.0.14 | Unit and smoke tests |
| Testing Library React Native | ^14.1.0 | Smoke tests on real screens |
| ESLint + eslint-config-expo | ^9.39.5, ~58.0.4 | Lint |
| EAS Build | `npx eas-cli@latest` | Android APK in the cloud; `eas.json` is Planned |
| Claude proxy | Node 18+, `server/claude-proxy.mjs` | Dev-only test oracle; model `claude-sonnet-5-5` |
| Jaeger | `docs/telemetry/docker-compose.yml` | Dev-only OTLP collector |
| GitHub | issues and branches | Work tracking |

---

## 13. Process

**Why.** Small, gated changes keep the demo build green while several agents work.
**How.** One issue per workstream. One branch per issue. Every merge passes the gates.
**What.** The flow from issue to Android build.

```mermaid
flowchart LR
  issue["GitHub issue"] --> branch["Branch n-slug"]
  branch --> commits["Conventional commits with Refs n"]
  commits --> lint["npx expo lint"]
  lint --> tsc["npx tsc --noEmit"]
  tsc --> jest["npx jest incl. smoke"]
  jest --> bench["On-device bench - planned"]
  bench --> merge["Merge"]
  merge --> eas["EAS Android build - APK"]
```

**Procedure for a change:**

1. Open a GitHub issue with an imperative title.
2. Create the branch `<issue number>-<slug>`.
3. Write Conventional Commits. Put `Refs #n` or `Closes #n` in the footer.
4. Run `npx expo lint`.
5. Run `npx tsc --noEmit`.
6. Run `npx jest`.
7. Merge when all gates pass.
8. Run `npx eas-cli@latest build -p android --profile preview`.

`app.json` does not yet list the `llama.rn` and `expo-build-properties` plugins. `eas.json` does not exist yet. Both are Planned for issue #9.

---

## 14. Safety and privacy controls

**Why.** A missed red flag or a data leak is the worst failure of the product.
**How.** Deterministic code runs before and after the model. Tests prove each control.
**What.** The table lists each control.

| Control | Where | What it does | Status |
|---|---|---|---|
| Safety lexicon | `src/domain/safety/match.ts`, `assets/pack/safety_lexicon.json` | Screens each message in EN and DE before any model; 48 entries, 1,318 patterns | Live |
| Emergency screen | `src/app/emergency.tsx` | Call 112, first-aid steps, crisis lines | Live |
| Red flag | `ziel.safety` | Keeps the plan easy only; blocks plan changes from chat | Live |
| History filter | `src/features/coach_chat/prompt.ts` | Removes urgent and emergency messages from later model history | Live |
| Output guard | `src/domain/outputGuard.ts` | Removes sentences with diagnosis, calories, medication changes, the athlete's allergens, unknown numbers | Live |
| Phrase check | `src/features/today_decision/decide.ts` | Rejects phrases with digits or more than 2 sentences | Live |
| Sanitizer | `src/domain/sanitizer.ts` | Sends categories only; blocks registered personal values | Live (dev path) |
| Transparency log | `src/data/transparencyLog.ts` | One row per outbound request | Live |
| Span allowlist | `src/telemetry/allowlist.ts` | Keeps enums, counts and timings only | Live |
| Export and Delete everything | `src/features/privacy/dataControl.ts` | One JSON file; `wipeAll` clears all `ziel.*` keys | Live |
| No backup | `app.json` `android.allowBackup: false` | Android Auto Backup is off | Live |
| SHA-256 model check | Model store | Deletes a file that does not match the catalog | In progress (#9) |
| No network in SLM path | `src/ai/slmProvider.ts` | Nothing to sanitize, nothing to log | In progress (#9) |

---

## 15. Tests and quality gates

**Why.** Numbers prove the claims. The demo must not depend on hope.
**How.** Jest runs unit, matrix, metamorphic and smoke tests. Telemetry gates run on live spans.
**What.** Measured results on this branch.

| Area | Test | Result |
|---|---|---|
| All | Jest suite, including the smoke suite | **448 tests pass** |
| Plan engine | 26 personas + sweep of 3,360 profiles | **0 violations** |
| Readiness | 5,000 random cases | Adjusted session **never harder** or longer |
| Plan change | Sweep of 1,000+ previews | **0 new violations**; undo restores the exact plan |
| Fuel | 62 recipes × 8 allergens, hand-labelled | **0 allergen conflicts** |
| Safety | 94 emergency phrases | **94/94 caught** |
| Safety | 126 benign controls | **0/126 false positives** |
| Sanitizer | 11 synthetic personas | **0 personal fields** |
| Smoke | `src/__tests__/smoke.test.tsx` on real screens | Onboarding, check-in, plan change, chat, chat change card, accept decision, red flag, session fuel, privacy headline |
| On-device | Bench of golden cases on the SLM | Planned |
| Flight mode | Demo checklist with flight mode on, on the Android phone | Planned for 7 Nov |

**Gate before a merge:** lint, typecheck and Jest pass. **Gate before promotion:** all skill gates in [section 11](#11-skill-contracts-and-the-promotion-loop) pass.

---

## 16. Limits and roadmap

**Why.** Honest limits protect trust with the jury and the athletes.
**How.** Each limit has an owner issue or a date.
**What.** Known limits and the next steps.

| Limit | Effect | Next step |
|---|---|---|
| SLM path not yet tested on a phone | Template answers until a model is ready | Issue #9: provider, model screen, EAS APK before 7 Nov |
| No speed numbers yet | Cannot state latency | Measure on the phone; read spans |
| Model extraction for `life_happened` not built | Code parser reads changes; no "next week" or calendar dates | Planned |
| `session_fuel` language step not built | Fuel lines come from code only | Planned |
| On-device bench not built | Gates measured by Jest and spans only | Planned (`src/features/bench/`) |
| Health Connect not wired | Today uses the check-in only and says so | 18 Dec 2026 |
| Recipes are mock data | Badged "mock data" | falkemedia export |
| Helplines are for Germany only | Wrong numbers in other countries | Load from the pack by country |
| Some names escape the sanitizer ("Noah here") | Dev path only | Extend the name patterns |
| Rules not expert-reviewed | Say "sourced, not expert-reviewed" | Sports scientist before beta |

| Date | Milestone |
|---|---|
| 7 Nov 2026 | Android demo in flight mode with the on-device model |
| 18 Dec 2026 | Health Connect, German UI, skill promotion from bench results |
| Mar 2027 | Closed beta with 10–20 amateurs |
| Jun 2027 | EU launch EN and DE |

---

## 17. Glossary

| Term | Definition |
|---|---|
| Adjuster | Engine that previews, applies and undoes a plan change |
| Allowlist | The fixed list of span attribute keys that may leave the phone |
| CoachModel | The one interface that every model provider implements |
| Context pack | Sanitized facts from the plan and readiness that the chat prompt contains |
| Device check | Code that gives a verdict per model from RAM, disk and CPU |
| Downgrade only | Readiness can make a session shorter or easier, never longer or harder |
| EAS | Expo Application Services; builds the Android APK in the cloud |
| Flight mode | Phone setting with no network; the demo uses it |
| Fueling Lab | Log and target logic to practise race fuel in long sessions |
| Gate | A metric, an operator and a value that a skill must meet |
| GGUF | File format for llama.cpp models |
| Golden case | A fixed input with an expected output, used to compare models |
| KV cache | Memory that stores attention keys and values for the context |
| llama.rn | React Native library that runs GGUF models on the phone |
| Oracle | A strong reference model (Claude) used only to test and compare; never in release builds |
| OTLP | OpenTelemetry Protocol; sends spans to a collector |
| Output guard | Code that removes unsafe sentences from a model reply |
| Promotion | The change of a skill's provider from the oracle to the SLM after its gates pass |
| Provider | One implementation of CoachModel: `slm`, `template`, `claude` or `fake` |
| Q4_0 | 4-bit quantization type of a GGUF file |
| Readiness | Engine that turns a check-in and health data into push, steady or protect |
| Red flag | Stored safety state after an urgent or emergency message |
| Ring buffer | In-memory list of the last 200 spans |
| Safety lexicon | Deterministic EN and DE phrase list that screens each message before a model |
| Sanitizer | Code that converts personal data into categories and blocks personal values |
| Skill | One coach feature with a contract: core code, language step, spans, gates |
| SLM | Small language model that runs on the phone |
| Span | One timed record of a skill step with allowlisted attributes |
| Template model | Provider that returns a fixed safe text with no numbers |
| Transparency log | Store with one row per outbound request |
| Validator | Code that checks a plan against the plan rules |
