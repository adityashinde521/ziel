# Ziel: business brief

Companion to `ANDROID_HANDOFF.md`. The handoff says what to build; this file says what the product is for, who pays, and what is still undecided. 5 Nov 2026, from `docs/BRD.md` v0.26, `docs/PLAN.md` v1.2, `docs/DECISIONS.md`, `JOURNAL.md` (to J-030), `docs/pitch/*`, `docs/EVALUATION.md` and `research/evidence-register.md`.

**Labels:**
- *fact* (code or a checked register row; row id given)
- *owner* (the project owner said it; journal date)
- *estimate*
- *hypothesis*
- *open*

**Rule from the decision log:** no business decision has been logged. B-001 to B-007 cover process only. N-02 (segment) and N-03 (business model) are still open, so everything below on price and segment is a hypothesis, however settled it looks on a slide.

---

## 1. Positioning

**One line** (`docs/pitch/VALUE_FEATURES.md`, *owner*-approved 4 Nov): a coach you can tell anything. It plans your whole goal around your body and your life, and changes the plan when you need it, without your data leaving your phone.

**The gap** (*opinion*, from the competitor scan): no product combines these four things:
- a goal plan;
- food for each session;
- adaptation from how you feel;
- an AI coach that keeps what you say on the phone.

| Competitor | Annual price | Nutrition | Source |
|---|---|---|---|
| Runna (owned by Strava) | €119.99 | No | S09, *fact* |
| Strava | €74.99 | No | vendor page, not in register |
| Strava + Runna bundle | $149.99 / £119.99 (no € price found) | No | vendor page, not in register |
| Hexis | €129.99 | Core | vendor page, not in register |
| MOTTIV | $179.99 | Free tier | vendor page, not in register |
| Oura | €69.99 | Meal tracking | vendor page, not in register |
| 2PEAK (adaptive plan + meal plan) | — | Yes | S10: 11 App Store ratings |
| Apple Workout Buddy | — | No | R02: needs internet for the whole workout |

**Why privacy sells** (*fact*, R01, KFF, Mar 2026, US adults):
- 77% are concerned about health data given to AI chatbots.
- 32% already use chatbots for health.
- Limit: this is US data, not German athletes.

**Moat** (*opinion*; deck slide 9): the moat is the combination, not one piece:
- on-device privacy;
- near-zero inference cost per user;
- content: cited sports library plus falkemedia recipes;
- code-set numbers, so every answer can be checked;
- works offline.

**The model is not the moat.** Open models get swapped as better ones arrive.

**Framing rule** (*owner*, 4 Nov, J-025 lines): "dont think from falkemedias perspective, think from the app."
- The case stands on the athletes' problem. falkemedia fills a gap: food and owned channels.
- falkemedia is not the centre of the story.

**Weak spots in the positioning:**
- **"Recipes as the edge" is weakened by the only target-group interview** (J-026). The amateur HYROX athlete, Lukas, trusts how he feels over his watch, and he asked ChatGPT about race fuelling.
- **The recipes have not been delivered.** The app has 62 mock recipes in falkemedia's API shape.
- **No expert has reviewed the rules.** The 210 rules are Claude-authored and approved for testing only (D-032).

## 2. Target group (*open*, N-02)

- **The brief asks for "one specific goal" and "who exactly".** The BRD §1 still says "for everyone".
- **Product scope, v1** (BRD §3):
  - running from 5 km to marathon;
  - HYROX;
  - sprint and Olympic triathlon;
  - English and German, EU first.
- **Inclusion stays a design principle,** not the launch segment (`docs/EVALUATION.md` §7):
  - blind and deaf athletes;
  - para athletes;
  - older and postpartum athletes;
  - teenagers.
- **Leading candidate** (*hypothesis*): first-time and self-coached amateur endurance athletes without a coach, starting with a first half marathon, marathon or HYROX.
  - Participation is growing (S01).
  - Novices get hurt (S02).
  - They fuel wrongly (S03, S04).
- **Evidence gap:** no amateur without a coach has been asked about the problem or about price.
  - Three of the four organised interviewees are elite sailors with coaches (flag 1). They are useful for H7, not for the consumer case.
  - Willingness to pay has no source at all.

## 3. Revenue model (*hypothesis*; N-03 open)

**Freemium consumer subscription.** The *owner* accepted the free/paid split on 4 Nov (J-025 lines), with the paid tier named "Premium". No price is decided.

| | Free (€0, forever) | Premium |
|---|---|---|
| Price | — | €9.99/month · €79.99/year · **Race Pass €49** (one goal, to race day) · 2-week trial |
| Plan | Plan to race day | Plan rebuilt after a bad week; chat that changes the plan |
| Coach | Chat that explains every session | (as above) |
| Recovery | Daily readiness | — |
| Food | — | Recipes matched to each session; race-week fuelling |
| Always free, enforced in code | Safety guard, emergency cards, data export and deletion, help and support | |

**Pricing logic:**
- **"Free explains the plan; Premium changes it and feeds you."**
- **A paywall is never triggered by health data.**
- **The Race Pass ends with the race by design,** so the next goal is the renewal trigger.

**Conflict to resolve before building the paywall** (*open*):
- `app/Coach/Resources/products.json` makes `coach_chat`, `wearable_recovery` and `cycle_pattern` paid.
- The deck makes explaining chat and daily readiness free.
- `products.json` is a placeholder (`needs_review` everywhere except the always-free rows).
- **Build the tier map as config, not code,** so the decision can land late.

**Unit economics** (*estimate*, `docs/pitch/MARKET_RESEARCH.md`):

| Input | Value | Status |
|---|---|---|
| Health & Fitness download-to-paid by day 35 | 2.9% | *fact*, S11 (RevenueCat 2026, global, US-skewed) |
| Trial-to-paid | 37.7% | *fact*, S11 |
| Annual subscribers still subscribed after year 1 | ~28% | derived from S11, all categories |
| LTV | ≈ €94 = €79.99 × 0.85 store fee ÷ 0.72 | *estimate*; the 15% store fee is still to be verified |
| CAC target for 3:1 | < €31 | *estimate*; 3:1 is a rule of thumb |
| **CAC through paid social** | **€79–158 per payer** | *estimate*, S12. **Does not work at this price** |
| Inference cost per user | ≈ €0 (on-device) | *fact* for inference. The LFM3 licence is free only below $10M group revenue (N-18); Qwen3.5-2B and Gemma 4 are Apache-2.0 |

**So the case rests on falkemedia's owned channels** (*hypothesis*):
- ~82k newsletter subscribers (S08).
- The ZauberTopf app: 4.8★ from 17,854 ratings, €6.99/month, €59.99/year (S07).
- "Millions of readers," which is falkemedia's own unquantified claim (E04).
- Unproven: whether food readers become endurance athletes. That is the first number to measure, in a launch to the existing base before any paid acquisition.

**Bundling** (*open*): a discount for subscribers to existing falkemedia apps would need a server-side check that doesn't exist. S14 (Disney+ bundle churn) is weak evidence (confidence 2).

**Market size** (*estimate*, labelled on the deck):
- SAM floor ≈ 350k = 123,608 German top-15 marathon finishers × 2.32 (global half-to-marathon ratio), plus 61,031 DTU members.
- SAM upper ≈ 860k = 10% of 8.6M runners who use a tracker.
- SOM: 10k payers in year 3, an assumption.

## 4. Future revenue (*hypotheses*, deck slide 13)

| Channel | Status |
|---|---|
| Race bundles: the plan sold with the race entry (B2B2C) | Idea; no partner talks |
| **Coaches, clubs and companies (H7)** | Desk research done: plausible second channel, not the core. Best fit: amateur clubs and HYROX gyms. Possible: company "get the team to the city run". No: pro squads. Sell on engagement and event readiness, never on health or cost ROI (Illinois and BJ's RCTs found none). Needs athlete-invited coach access and aggregate-only employer views (`research/hypotheses/2026-11-05-b2b-coach-cohort.md`) |
| Human coaches and doctors onboarded and sold to | *owner* idea, 4 Nov; consent and regulation caveats |
| Health-insurer prevention course (§20 SGB V) | Possible later. Certification forces a fixed 8–12-unit course with a human course leader |
| Kitchen devices: send a recipe to a connected cooker | Fits the ZauberTopf and Simply Cookit brands; no partner talks |
| More goals: ultra, Ironman, cycling, para-sport | Larger market |

## 5. Plan and milestones

BRD §10. `docs/PLAN.md` still runs to 18 Dec; BRD v0.17+ is corrected (flag 13, N-01).

| Date | Milestone |
|---|---|
| 4 Nov 2026 | Interim pitch (done) |
| **6 Nov 2026** | Challenge final: deck at 12:00, 6-minute pitch at IHK Kiel; demo with mock parts labelled |
| 18 Dec 2026 | Fuller demo with real wearable data, if falkemedia continues (to confirm) |
| 26 Mar 2027 | TestFlight MVP, all release gates passed |
| Jun 2027 | EU launch, EN + DE |
| H2 2027 | Community, form correction, Garmin and Google direct |
| H1 2028 | India (Hindi, Indian English) |

Android was "out of scope for now" in BRD §3. It sits in "Later" on the deck as "Android (open on-device model) and direct Garmin". This handoff starts it early.

## 6. Success measures (BRD §2)

| Goal | Measure | Target |
|---|---|---|
| Athletes finish | Event completion, user-confirmed | > 70% of those who reach race week |
| Adherence | Planned sessions done within ±20% of target load | ≥ 75% median |
| Nobody hurt by the plan | Injuries per 1,000 h (opt-in) | Below published recreational benchmarks; zero hard-rule violations |
| Trust | Suggestions accepted or edited | ≥ 80% |
| For everyone | Task completion with blind, deaf, para, older and low-literacy users | ≥ 90% |
| Privacy | PII in outbound payloads in synthetic tests | 0 |
| Retention | D7, D30, week-12 plan retention | Set after pilot |

**Add for the business case:**
- download-to-paid;
- trial-to-paid;
- Race Pass → next-goal renewal;
- CAC by channel (owned versus paid).

## 7. Features as the buyer sees them

Ranked by *owner* on 4 Nov (`docs/pitch/VALUE_FEATURES.md`). Full acceptance criteria are in handoff §4.4.

1. **A coach you can tell anything:** on-device, offline.
2. **One plan for the whole goal:** training, strength, fuel and recovery as one week.
3. **A plan that listens:** daily readiness, a 14-day feedback loop, every change explained, with Undo.
4. **Built around your body and life:** cycle, postpartum, masters, fasting, shifts, diet.
5. **Inclusive from the first screen:** wheelchair, blind and deaf athletes.
6. **Advice you can check:** sources, red-flag referral cards, numbers from code.
7. **A coach that checks in at the right moment:** capped at 1 per app session and 3 notifications a week.
8. **Fits into the day:** calendar, weather, holidays, watch, widget, any wearable through the platform health store.
9. **Progress you can see:** an "on track" rule, roadmap, race and post-race phases.

**Build features don't sell and stay out of marketing:**
- support agent, paywall, accounts;
- tracing, validators, packs, evals.

## 8. Claims: what may and may not be said

**May say:**
- Human support plus self-tracking raises activity (H7 note).
- Personal data stays on the phone **by default**.
- Prices are hypotheses.
- The rules are cited and approved for testing.

**Never say:**
- "nothing leaves the phone" (tester mode exists);
- "medically reviewed";
- "prevents injury";
- "validated willingness to pay";
- "works with Garmin/WHOOP today" (only through the platform health store);
- any Runna subscriber number (S16);
- "falkemedia recipes" as shipped.

**Known pitch errors to fix** (`docs/pitch/SPEAKER_SLIDES_9-14.md` §5):
- Runna is shown in $ instead of €.
- The Strava + Runna bundle is shown in €.
- Three competitor prices are not in the register.

## 9. Open business decisions (from `docs/DECISIONS.md`)

| ID | Decision | Who |
|---|---|---|
| N-02 | One launch segment and one goal | Team |
| N-03 | Business model and price, with rough unit economics | Business lead, with Katrin Hartung (Finance) |
| N-06 | Sailing in or out (proposed: out; sailors as expert interviewees) | Team, confirm with falkemedia |
| N-18 | LFM3 licence for a falkemedia product (< $10M rule), or switch to Apache-2.0 models | Owner + Finance |
| — | falkemedia numbers never received: app prices and churn, CRM size (BRD claims 340k, unverified), recipe nutrition data, in-house sports-nutrition expertise, whether falkemedia would build this | Ask through Max Kleinsorg |
| — | What falkemedia data may appear in a public pitch (flag 7) | falkemedia |
| — | App name "Ziel": no trademark search done; falkemedia may prefer its own brand (D-027b) | Business lead |
| — | H7 (coach and cohort): go or no-go after 3–5 coach and 2–3 HR interviews | Owner |
