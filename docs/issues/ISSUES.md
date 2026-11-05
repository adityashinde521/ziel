# Issues and branches

Convention (set 5 Nov 2026):

- One GitHub issue per workstream, created in the order below on `adityashinde521/ziel` (empty repo, so numbers are 1–9).
- Branch per issue: `<issue#>-<slug>`, e.g. `2-plan-onboarding-today`.
- Commits follow Conventional Commits with the issue in the footer: `feat(today): decision card with reasons` … `Refs #2` / `Closes #2`.
- Labels: one `type:`, one or more `area:`, one `priority:`. Milestones: "Backup demo 7 Nov", "On-device SLM 18 Dec".
- `scripts/create-issues.sh` creates the labels, milestones and these issues in this order. Run it once.

| # | Branch | Title | Labels | Milestone |
|---|---|---|---|---|
| 1 | `1-foundation` | chore: Expo Router foundation, skill contracts, telemetry facade | type: chore, area: build, priority: p0 | Backup demo 7 Nov |
| 2 | `2-plan-onboarding-today` | feat(today): plan engine, onboarding and Today decision card | type: feat, area: plan, area: today, priority: p0 | Backup demo 7 Nov |
| 3 | `3-life-happened` | feat(plan): life happened — change preview, apply, undo | type: feat, area: life-happened, priority: p0 | Backup demo 7 Nov |
| 4 | `4-session-fuel` | feat(fuel): session fuel, recipes and Fueling Lab | type: feat, area: fuel, priority: p0 | Backup demo 7 Nov |
| 5 | `5-coach-chat-safety` | feat(coach): coach chat, Safety Guard, Claude provider and proxy | type: feat, area: coach, area: safety, priority: p0 | Backup demo 7 Nov |
| 6 | `6-privacy-telemetry` | feat(privacy): sanitizer, transparency log, OpenTelemetry, You screen | type: feat, area: privacy, area: telemetry, priority: p0 | Backup demo 7 Nov |
| 7 | `7-integration-android-build` | chore(build): integrate streams and produce Android build via EAS | type: chore, area: build, priority: p0 | Backup demo 7 Nov |
| 8 | `8-pitch-script` | docs(pitch): 6-minute script for three speakers and jury Q&A | type: docs, area: pitch, priority: p1 | Backup demo 7 Nov |
| 9 | `9-on-device-slm` | feat(slm): llama.rn provider, model download, shadow replay, promotion | type: feat, area: slm, priority: p1 | On-device SLM 18 Dec |

## Issue bodies

### 1 · chore: Expo Router foundation, skill contracts, telemetry facade
Expo Router skeleton (Today, Plan, Coach, You, onboarding), shared domain types, `CoachModel` interface + `FakeModel`, four skill contracts with pre-registered gates, span facade with attribute allowlist + test, persisted stores on expo-sqlite kv-store, Android backup off, Ziel data pack and references copied in. Sanitizer and transparency-log seams pinned.
**Done when:** tsc, lint and jest green. ✅ (commits a165db4, 5670dc1)

### 2 · feat(today): plan engine, onboarding and Today decision card
Port handoff §5.1–5.3. `buildPlan`, `validatePlan`, `assessReadiness` (downgrade only). Onboarding fixed steps + adaptive block + "Demo: Lena". Today screen with check-in and Push / Steady / Protect card. Plan week view.
**Gates:** persona matrix (≥ 20) 0 violations; adjusted session never harder than planned.

### 3 · feat(plan): life happened — change preview, apply, undo
Port handoff §5.5. `previewChange`, `applyChange`, `undoChange`, EN+DE phrase parser with grounding. `/change` screen.
**Gates:** 0 new violations over the sweep; race date never moves; undo restores the exact plan.

### 4 · feat(fuel): session fuel, recipes and Fueling Lab
Port handoff §5.6. `planSessionFuel`, `MockRecipeService` with allergen/diet filters, Fueling Lab progression (RaceReady H3). `/session/[id]` screen, `SessionFuelCard`.
**Gates:** 0 allergen conflicts; no calories anywhere; lab branches unit-tested.

### 5 · feat(coach): coach chat, Safety Guard, Claude provider and proxy
Port `SafetyLexicon.swift` to JSON + TS matcher; ≥ 300 EN+DE phrases. Output guard. `ClaudeProvider` behind the sanitizer; dev proxy `server/claude-proxy.mjs`. Chat screen, emergency screen.
**Gates:** emergency recall 100%; false positives ≤ 2%; guard removes diagnosis/calorie/allergen sentences.

### 6 · feat(privacy): sanitizer, transparency log, OpenTelemetry, You screen
`sanitizeForCloud` + `toSanitizedFacts`; transparency summary; OTLP exporter wired to the span facade; local Jaeger compose; You screen with privacy dashboard, "what we would send", spans, export, delete everything.
**Gates:** 0 personal fields in outbound payloads over ≥ 10 synthetic personas.

### 7 · chore(build): integrate streams and produce Android build via EAS
Merge 2–6, wire Today fuel card, OTel init in root layout, `eas.json` with a development/preview profile, EAS cloud build (no local Android SDK on the build machine), demo path run in flight mode, backup screen recording.

### 8 · docs(pitch): 6-minute script for three speakers and jury Q&A
11-slide outline from the plan Part 6, ~2:00 per speaker, honesty lines, live vs concept list, Q&A sheet. Adapt one of the team's sample decks; no generated PPTX.

### 9 · feat(slm): llama.rn provider, model download, shadow replay, promotion
`SlmProvider` on llama.rn (GGUF, Qwen3.5-2B Q4 first), model download screen, memory budget (ctx 2048), per-completion grammar check, shadow replay off the hot path, per-skill promotion config driven by the gates.
