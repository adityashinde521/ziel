# Issues and branches

Convention (set 5 Nov 2026):

- One GitHub issue per workstream, created in the order below on `adityashinde521/ziel` (empty repo, so numbers are 1–9).
- Issue titles are plain sentences in the imperative ("Add coach chat with …"); the conventional type lives in labels and commits, not in titles.
- Branch per issue: `<issue#>-<relevant-point>`, a short slug of the title, e.g. `3-plan-change-undo`.
- Commits follow Conventional Commits with the issue in the footer: `feat(today): decision card with reasons` … `Refs #2` / `Closes #2`.
- Labels: one `type:`, one or more `area:`, one `priority:`. Milestones: "Backup demo 7 Nov", "On-device SLM 18 Dec".
- `scripts/create-issues.sh` creates the labels, milestones and these issues in this order. Run it once.

| # | Branch | Title | Labels | Milestone |
|---|---|---|---|---|
| 1 | `1-app-foundation` | Set up the app foundation and skill contracts | type: chore, area: build, priority: p0 | Backup demo 7 Nov |
| 2 | `2-plan-onboarding-today` | Build the plan engine, onboarding and Today decision card | type: feat, area: plan, area: today, priority: p0 | Backup demo 7 Nov |
| 3 | `3-plan-change-undo` | Let athletes change the plan with preview and undo | type: feat, area: life-happened, priority: p0 | Backup demo 7 Nov |
| 4 | `4-session-fuel-lab` | Add session fuel, mock recipes and the Fueling Lab | type: feat, area: fuel, priority: p0 | Backup demo 7 Nov |
| 5 | `5-coach-chat-safety` | Add coach chat with the Safety Guard and Claude provider | type: feat, area: coach, area: safety, priority: p0 | Backup demo 7 Nov |
| 6 | `6-privacy-telemetry` | Add the privacy boundary, transparency log and telemetry export | type: feat, area: privacy, area: telemetry, priority: p0 | Backup demo 7 Nov |
| 7 | `7-integrate-android-build` | Integrate all features and produce the Android build | type: chore, area: build, priority: p0 | Backup demo 7 Nov |
| 8 | `8-pitch-script-qa` | Write the 6-minute pitch script and jury Q&A | type: docs, area: pitch, priority: p1 | Backup demo 7 Nov |
| 9 | `9-on-device-model` | Run the coach on an on-device model | type: feat, area: slm, priority: p1 | On-device SLM 18 Dec |

## Issue bodies

### 1 · Set up the app foundation and skill contracts
Expo Router skeleton (Today, Plan, Coach, You, onboarding), shared domain types, `CoachModel` interface + `FakeModel`, four skill contracts with pre-registered gates, span facade with attribute allowlist + test, persisted stores on expo-sqlite kv-store, Android backup off, Ziel data pack and references copied in. Sanitizer and transparency-log seams pinned.
**Done when:** tsc, lint and jest green. ✅ (commits a165db4, 5670dc1)

### 2 · Build the plan engine, onboarding and Today decision card
Port handoff §5.1–5.3. `buildPlan`, `validatePlan`, `assessReadiness` (downgrade only). Onboarding fixed steps + adaptive block + "Demo: Lena". Today screen with check-in and Push / Steady / Protect card. Plan week view.
**Gates:** persona matrix (≥ 20) 0 violations; adjusted session never harder than planned.

### 3 · Let athletes change the plan with preview and undo
Port handoff §5.5. `previewChange`, `applyChange`, `undoChange`, EN+DE phrase parser with grounding. `/change` screen.
**Gates:** 0 new violations over the sweep; race date never moves; undo restores the exact plan.

### 4 · Add session fuel, mock recipes and the Fueling Lab
Port handoff §5.6. `planSessionFuel`, `MockRecipeService` with allergen/diet filters, Fueling Lab progression (RaceReady H3). `/session/[id]` screen, `SessionFuelCard`.
**Gates:** 0 allergen conflicts; no calories anywhere; lab branches unit-tested.

### 5 · Add coach chat with the Safety Guard and Claude provider
Port `SafetyLexicon.swift` to JSON + TS matcher; ≥ 300 EN+DE phrases. Output guard. `ClaudeProvider` behind the sanitizer; dev proxy `server/claude-proxy.mjs`. Chat screen, emergency screen.
**Gates:** emergency recall 100%; false positives ≤ 2%; guard removes diagnosis/calorie/allergen sentences.

### 6 · Add the privacy boundary, transparency log and telemetry export
`sanitizeForCloud` + `toSanitizedFacts`; transparency summary; OTLP exporter wired to the span facade; local Jaeger compose; You screen with privacy dashboard, "what we would send", spans, export, delete everything.
**Gates:** 0 personal fields in outbound payloads over ≥ 10 synthetic personas.

### 7 · Integrate all features and produce the Android build
Merge 2–6, wire Today fuel card, OTel init in root layout, `eas.json` with a development/preview profile, EAS cloud build (no local Android SDK on the build machine), demo path run in flight mode, backup screen recording.

### 8 · Write the 6-minute pitch script and jury Q&A
11-slide outline from the plan Part 6, ~2:00 per speaker, honesty lines, live vs concept list, Q&A sheet. Adapt one of the team's sample decks; no generated PPTX.

### 9 · Run the coach on an on-device model
`SlmProvider` on llama.rn (GGUF, Qwen3.5-2B Q4 first), model download screen, memory budget (ctx 2048), per-completion grammar check, shadow replay off the hot path, per-skill promotion config driven by the gates.
