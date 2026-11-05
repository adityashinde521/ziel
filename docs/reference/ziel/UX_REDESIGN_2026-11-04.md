# Ziel UX redesign: Midnight / Volt, end to end (4 Nov 2026)

Status: **design for review, nothing built.** Branch `ui-ux/midnight-volt` (from `main` @ 6a74a64). Owner of the review: Aditya. Builder: the app owner (`CONTRIBUTING.md`). App edits start only after this design is approved.

Review canvas (every screen, by flow): https://claude.ai/artifact/JtvMcuEqvC4ERZxeAfV3Lw
Artboard sources are copied to `docs/design/midnight-volt/` so the builder has exact spacing, type and colour per screen.

Source design: Aditya's "Ziel redesign screens" canvas, page *v4 – Dark options*, option **2 · Midnight · Volt** (four artboards: Onboarding, Today, Progress, Profile) plus the *v1 – Monochrome* artboards for Plan week / day / road / progress, post-workout, cycle and the coach sheet, which only existed in light monochrome and are carried into Volt here.

## 1. The problem this fixes

From the code inventory of `app/Coach/` at 6a74a64 (full list in §6):

- **Navigation has no spine.** Five tabs (Today, Roadmap, Coach, Community, You) plus a Debug screen that ships in release builds. The coach is a destination, not an action on what you are looking at.
- **Dead controls.** The Today bell, the three session context-menu items ("I only have 30 minutes", "Move to tomorrow", "Swap for something easier"), the coach change-card "Undo" and the Profile mic all do nothing.
- **Fourteen sheets have no visible close.** Swipe-down is the only exit; `WorkoutReviewSheet` loses the review on swipe.
- **Core plan inputs are not editable.** Event, race date, training days, time of day, birth year, language, longest run, health answers and needs can only be changed by "Restart onboarding" in Debug, which wipes everything without confirmation. Two places in the app tell the user to change them in "You → Profile", where they do not exist.
- **The important things are hidden.** Readiness check-in, the Apple Health connection, insights, the session card and the mock fuel and mind blocks sit inside a collapsed "More" section on Today.
- **Competing surfaces.** Four ways to complete a session, two fuel surfaces (real `FuelTomorrowCard` and mock More → Fuel), two readiness entry points.
- **Mixed visual language.** Eight screens use system `Form`/`List` instead of the design system; the app is forced light (D-028) while the chosen direction is dark.
- **Mock data leaks into real state.** `YouView.load()` writes eight mock facts into an empty persona; data level is always 1; privacy toggles are not persisted.

## 2. Navigation model

Decided by Aditya on 4 Nov 2026: Coach stays a tab **and** is a popup on every screen; dark only; Community stays with demo content; signal colour #FFA36C approved; demo images from the internet.

```
Onboarding (full screen, once) ──► Today
                                       │
   ┌────────┬───────────┬───────────┬──┴────────┬────────────┐
   Today     Plan        Coach       Community    You
             ├ Week      (full chat)              ├ Goal & schedule   (new, editable)
             ├ Road to race                       ├ Profile → sections
             └ Progress                           ├ Devices & Apple Health
                                                  ├ Privacy & data
                                                  └ Cycle (opt-in)
   + Coach popup: round button above the tab bar on every screen except the Coach tab
```

1. **Five tabs: Today · Plan · Coach · Community · You** (the system tab bar, as today). *Roadmap* becomes **Plan** with a segmented control *Week · Road to race · Progress*. *Progress* absorbs Insights, Disciplines, the body trends and the list of recorded workouts, so nothing lives two taps deep in "More".
2. **Coach is a tab and a popup.** The tab holds the full chat. A round Volt button floats above the tab bar on every other screen and opens the Coach popup: a half sheet with the current screen's context ("About: today's brick"), quick replies and the composer, so the plan can be changed from anywhere. Pull up and it becomes the full chat (the same conversation as the tab). The full chat keeps every existing message type (change card, schedule card, recipe cards, profiling bubble, safety card, vision results).
3. **Every sheet has a visible exit.** Top-left *Cancel* or top-right *Done* / *Close*, in the accent. Destructive actions (discard a recording, forget a fact, leave the community, restart onboarding, delete the cycle log) always confirm.
4. **One way to complete a session.** *Start* records live; *Mark done* opens the same review (effort, body, note). Both end on the post-workout screen. The RPE is persisted.
5. **One fuel surface.** *Today's menu* on Today and *This day's menu* in the session detail, both on the real planner. The mock More → Fuel and More → Mind blocks are removed. Logged meals get a visible *Fuel log* (today's menu shows "Logged" rows).
6. **Readiness is on the surface.** "How do you feel? Good · Tired · Sore" chips sit under *Your body* on Today; *Sore* or *Tired* opens the check-in sheet (energy, soreness, pain). The readiness verdict rewrites today's session card.
7. **Apple Health has a home.** Not connected: one card on Today ("Connect Apple Health to see sleep and heart rate"). Connected or denied: *You → Devices & Apple Health* shows real status, what is read, a *Reconnect in Settings* link and the Garmin-via-Health path. The data-level ladder lives there and reads the real level.
8. **Goal & schedule is editable.** New screen under You: event, race date, training days, time of day, longest run, language, health answers, needs. Each change previews the plan rebuild and asks to confirm ("Rebuild my plan around 1 March?").
9. **Debug is DEBUG-only** and reached from You → Testing only in debug builds. Restart onboarding confirms.
10. **German parity.** Every string in the design has a German twin in the string table; the tab is *Du*, the summary copy says *Du → Ziel und Zeitplan*.

What stays as it is: the plan engine, the dashboard logic (D-045 blocks: headline, road to race, today, week strip, race picture), the safety flows (Emergency and Safety sheets, with close buttons added), the community model (demo data, posting disabled until accounts exist), onboarding steps and the question bank.

## 3. Visual system: Midnight / Volt

Taken from the Volt artboards; two tokens added (marked *my call*).

| Token | Value | Use | Replaces in `Theme.swift` |
|---|---|---|---|
| ground | `#05070A` | screen background | `paper` |
| card | `#12161C` | cards, rows, chips at rest | `card` / `panel` |
| raised | `#1D232B` | icon tiles, secondary buttons, avatar | new |
| text | `#F2F5F8` | primary text | `ink` |
| secondary | `#97A0AD` | secondary text, eyebrows | `inkSoft` |
| muted | `#556070` | chevrons, rest-day dots, disabled | `inkFaint` |
| hairline | `rgba(255,255,255,.09)` | row rules | `hairline` |
| track | `rgba(255,255,255,.12)` | bar tracks, segmented background, planned days | new |
| accent (Volt) | `#C6F432` | "you, now, done", primary buttons, links, the active tab, the Coach button | `positive` |
| onAccent | `#000000` | text on accent | new |
| accentTint | `color-mix(accent 22%, card)` | active tab pill, icon badge | new |
| signal | `#FFA36C` *(my call: the Volt set had no warning colour)* | pain, referral, allergy warnings, "Call 112" | `signal` |

Type: SF Pro (system) throughout, tabular numerals for every number. Scale from the mock: large title 34/41 bold · title 22/28 bold · headline 17/22 semibold · body 17/22 · subhead 15/20 · footnote 13/18 · caption 12/16. Eyebrows are 13 px uppercase footnotes in *secondary*, not monospaced: the Volt direction drops the SF Mono eyebrows of design system v1.

Shape: cards 16 px radius, buttons 12 px, chips full pill, icon tiles 8 px. Card padding 18, rows 60 px tall with a 30 px icon tile, hairline inset 60 px. Screen padding 16 (cards) / 20 (text). Primary button 50 px, secondary 44 px, chips 36 px. Tab bar: the system `TabView` bar with five tabs (Liquid Glass on iOS 26, minimise on scroll kept); the artboards draw it as a frosted pill. The Coach popup button is a 62 px round Volt button floating 16 px from the right edge, above the tab bar, on every tab except Coach.

Icons: inline stroke SF-style glyphs (1.9 px stroke). No emoji. Graphics stay ink and accent only (D-045 "no per-event colour"): the race picture, the load skyline, the week strip, the milestone ladder.

Motion as in `docs/DASHBOARD_DESIGN.md` §3 (reactive components), unchanged.

Dark only (Aditya, 4 Nov 2026). The app currently forces light (`.preferredColorScheme(.light)`, D-028), so D-028 is replaced; the new decision goes into `docs/DECISIONS.md` when the repo work starts.

## 4. Screens, by flow

Artboard names are the files on the canvas. "Fix" lines say what changes against the current build.

### Onboarding (page *Onboarding*)

| Artboard | Screen | Fix against current |
|---|---|---|
| `OnWelcome` | Logo, "From your first question to the finish line.", three numbered promises, privacy panel, EN/DE, *Let's start* | Language stays changeable later in You |
| `OnAge` | Birth-year wheel, age band, under-18 note | Under 16: a panel with a plain exit ("Ziel is for athletes 16 and over. Close") instead of a disabled button |
| `OnEvent` | Eight event rows (the Volt artboard, completed) | Auto-advance kept; rows show what each event means |
| `OnDate` | "I have a date" toggle, calendar, weeks to go, feasibility note | — |
| `OnFitness` | Training-now options, longest run slider | — |
| `OnDays` | Seven day toggles, sessions-a-week, time of day | — |
| `OnHealth` | Three screening questions, doctor panel when a Yes | — |
| `OnNeeds` | Multi-select needs, Skip | — |
| `OnQuestion` | One question-bank card (single choice), "Why we ask" | Same card used by Profile answers and the coach's profiling bubble |
| `OnFood` | Allergies, exclusions, diet | Allergies are hard rules: shown with the signal colour |
| `OnMotive` | Free text and motive chips | — |
| `OnSummary` | "Your coach knows N things", goal card, facts, coverage gate, *Build my plan* | Gate rows jump back to the question; copy points to *You → Goal & schedule* |

### Today (page *Today*)

| Artboard | Screen | Fix against current |
|---|---|---|
| `Today` | The dashboard (D-045 blocks) with the Volt layout: date eyebrow, headline sentence and positive read, weather line, key session card (*Start* · *Change*), road to race skyline, this week strip with the week's change and Undo, race picture (triathlon), *Your body* (sleep, resting HR, HRV, "How do you feel?"), today's menu, cycle card when relevant | "More" is gone; no bell; check-in and Health on the surface |
| `TodayHyrox` | The same skeleton for a HYROX athlete: 8-station readiness grid, *Set station goals* and *Log a result* | Shows the goal-specific tile swap |
| `TodayFirstDay` | First day after onboarding: plan built, *Connect Apple Health* card, record-a-workout card, first session | A designed empty state instead of a collapsed More |
| `CheckIn` | Sheet: energy segmented, soreness slider, pain toggle, what changes today, *Save* | Cancel button; the verdict is shown before saving |
| `Weather` | Sheet: 12-hour strip, "Use weather for my plan", city, Open-Meteo credit | Done button |
| `Session` | Session detail (push from Plan, sheet from Today): date · week · phase, title, minutes, effort, intensity panel, *Start*, versions, steps, why (rules and sources), this day's menu | Close button; *Change* opens the change preview; serves Plan → Day too |
| `WhySession` | Sheet: the rules behind the session with citations and review status | Done button; empty state names the missing pack instead of raw ids |
| `WorkoutLive` | Recording: sport, timer, pause, stop, live HR when a watch is present | — |
| `PostWorkout` | After a session: done vs planned, effort and body chips, note or voice, what Health recorded, recover-now meal, progress from this session | Replaces the RPE sheet and the review sheet; Cancel keeps the recording |

### Plan (page *Plan*)

| Artboard | Screen | Fix against current |
|---|---|---|
| `PlanWeek` | Week N with prev/next, done · time · key counters, *I'm away, ill or short on time*, seven day rows, changes this week with Undo | Replaces Roadmap "This week" + WeekView sheet; day rows push `Session` |
| `PlanRoad` | Road to race: event line, phase strip (Base → Build → Peak → Taper → Race, tappable), phase focus, milestones, load by week | Replaces Roadmap; the weeks list shows real done/adapted/skipped states |
| `PlanProgress` | On track card with the definition, training time done of planned, toward race distance, milestones, body last 4 weeks, insights, disciplines, workouts recorded | Absorbs Insights, Disciplines and the data trends from You and More |
| `ChangePreview` | Sheet: before → after for a plan change (shorter, move, away, weather), what is kept, rule check, *Apply* · *Change* · *Cancel* | One sheet for the week long-press, the session *Change*, the coach and calendar proposals; replaces the three dead context-menu items |
| `RaceDay` | Today on race day: race card, *I finished*, *Race moved?*, fuel plan for the morning | Move sheet gets Cancel |
| `PostRaceHome` | After the race: phase headline, *Tell me about the race*, recovery session, *What comes next* | — |
| `RaceFeedback` | One step of the feedback flow (effort 0–10) with Back · Skip · progress | — |
| `NextStep` | Choose what is next: recovery block, same event / new event / keep fit / break, date, honest check, *Start* | Design-system styling instead of a system Form; localised event names |

### Coach (page *Coach*)

| Artboard | Screen | Fix against current |
|---|---|---|
| `CoachSheet` | Half sheet over Today: context line, quick replies, a change card with *Apply* · *Change* · *Cancel*, composer with camera and voice | The floating button's target on every tab |
| `CoachChat` | Full chat: opener, athlete bubble, change card with working *Undo*, schedule card, recipe cards, profiling bubble with Save · Skip, citation chips, composer | Empty state when there is no session today; history persists |
| `CoachPhoto` | Photo flow: "What is this?" (Meal · Injury or skin · My form), then the meal result card with items, portions, allergy warning, *Log this meal* | Cancel on the task sheet; a logged meal appears in Today's menu |
| `Emergency` | Full-screen safety: what to do now, *Call 112*, first-aid steps, *I'm safe, back to the chat* | Headings localised; same layout for the lighter Safety sheet with *Got it* |

### Community (page *Community*)

| Artboard | Screen | Fix against current |
|---|---|---|
| `CommunityIntro` | Why join, what is never shared, *Join* · *Not now* | — |
| `CommunityFeed` | Feed · Groups · Challenges, post rows with kudos and a menu (report, block), *Share* | "Demo content" tag stays until accounts open |
| `ShareComposer` | Kind, text, group, attach last session with field checkboxes, live preview, *Check and post* | Cancel button; the "nothing is sent yet" note stays visible |

### You (page *You*)

| Artboard | Screen | Fix against current |
|---|---|---|
| `You` | Profile card with coverage, then rows: Goal & schedule · Profile · What your coach knows · Devices & Apple Health · Privacy & data · Cycle · Voice replies · Start a new goal; Testing only in debug builds | Debug leaves release builds; mock facts are never written into a real persona |
| `GoalSchedule` | **New.** Event, race date, weeks to go, training days, time of day, longest run, language, health answers, needs; each row edits in place and previews the rebuild | Fixes the biggest dead end |
| `Profile` | The twelve profile sections with completeness rings and "what would help most" | Mic placeholder hidden until it works |
| `ProfileSection` | One section (Body): answered rows (tap to edit, swipe to forget), add detail, "Plan updated" toast | — |
| `Facts` | What your coach knows: kind chips with counts, fact rows, swipe to edit or forget, "Why do you think this?" | Moved out of the You list into its own screen |
| `Devices` | Apple Health status (connected · what is read · last sync), *Reconnect in Settings*, Apple Watch, Garmin and others via Health, data-level ladder with the real level | Replaces the static Devices text and the mock data level |
| `Privacy` | Persisted toggles (EU cloud planning, cloud food photos, analytics), weather, calendar (read trips, write sessions, Bundesland), save workouts to Health, "What we would send" from the real profile, delete everything | Toggles persist; the hard-coded HYROX sample is gone |
| `Cycle` | Day, typical length, next period, month grid, log today, how the plan uses this, Apple Health read toggle, delete the log | Carried from v1 into Volt |

Reference: `Style`, one artboard with the tokens, type scale and the shared components (buttons, chips, rows, segmented control, tab bar, Coach button, bars, week strip).

## 5. Build notes for the app owner (after approval)

- `DesignSystem/Theme.swift`: replace the token values (§3), add `raised`, `track`, `onAccent`, `accentTint`; remove the forced light scheme in `App/CoachApp.swift` and `project.pbxproj`; eyebrows switch from monospaced caption to uppercase footnote.
- `App/CoachApp.swift`: keep the system `TabView` with five tabs (Today · Plan · Coach · Community · You); add a `CoachButton` overlay above the tab bar, hidden on the Coach tab, that presents the Coach popup (medium detent → large). The chat state moves out of `CoachView` into a shared store so the tab and the popup show the same conversation. `RoadmapView` becomes `PlanView` with the segmented control; `WeekView` content becomes the *Week* segment; `InsightsCard`, `DisciplinesView` and the body rows move into the *Progress* segment.
- `TodayView`: delete `More`, the bell, `header`, the mock fuel and mind blocks; add the *Your body* block (health rows + feel chips → `CheckInSheet`), the Health connect card (when not connected), and `FuelTomorrowCard` as *Today's menu*.
- Sheets: add `Cancel`/`Done` toolbars to the fourteen sheets in §6; `WorkoutReviewSheet` gets Cancel-keeps-recording.
- New screens: `GoalScheduleView` (writes `persona.profile` event, date, days, time, language; triggers plan rebuild with `AdjustmentPreviewSheet`), `DevicesView` (real HealthKit status, `UIApplication.openSettingsURLString`), `FactsView` (from the You list section), `FuelLog` list.
- Wire the dead actions: context-menu items and session *Change* → `AdjustmentPreviewSheet`. Coach change-card *Undo*: see open question B2.
- `YouView.load()`: stop seeding `MockMemoryService` facts; `DataLevelView` reads `snapshot.level`; `PrivacyView` toggles persist in `UserDefaults`/the persona store.
- `DebugView` behind `#if DEBUG`; "Restart onboarding" gets `confirmationDialog`.
- Localisation: one string table; the screens listed in §6 (3.8) get German strings.
- Crash paths from the inventory (§6, 3.9) are fixed in passing where a screen is touched.

Estimated size: a multi-day build. The order that makes the demo smooth first: tokens and tabs → Today without More → Plan segments → sheet exits → Goal & schedule → Devices → the rest.

## 6. Inventory the design was checked against

The design was checked against a full code inventory of `app/Coach/` at 6a74a64 (every screen, action, dead end, mock and crash path), made with Claude Code on 4 Nov 2026. That inventory was not kept in the repo; section numbers quoted above ("inventory 3.8" and similar) refer to it, and §1 summarises its findings. Regenerate it from the code before building.

## 7. Decisions and open questions

### Decided by Aditya (4 Nov 2026)

| Question | Answer |
|---|---|
| Coach as a button or a tab | Coach stays a tab, **and** a popup on every screen so the plan can be changed anywhere |
| Dark only | Dark only (replaces D-028) |
| Community in the pitch | Keep it, with demo content |
| Signal colour | `#FFA36C` approved |
| Images | Demo images from the internet. The canvas uses 9 Creative Commons photos (CC BY / CC BY-SA, from Flickr via Openverse), each credited on the screen; the list with sources is `docs/design/midnight-volt/demo-images-credits.json`. Replace them with falkemedia's own images before anything public. |

### Still open: scope

A. **Scope for Nov 6.** §5 is more than two days of work. Suggested minimum for a smooth demo: tokens and dark mode, five tabs plus the Coach popup, Today without More, Plan → Week, sheet exits, Goal & schedule. The rest stays as designed screens in the deck.

### Still open: from the builder check

A builder read the spec and the code and could not plan these without an answer. Ranked by how much a wrong guess costs.

| # | Question | Why it matters | Suggested answer |
|---|---|---|---|
| B1 | **Chat history across relaunch.** Text and change cards only, or every card type (schedule, vision with photos, recipes, profiling)? Wiped by "Delete everything"? Excluded from tester-mode upload? | Text-only is small; full fidelity needs every card type to be saved, plus photo storage | Text and change cards for Nov 6; cards become plain text after a relaunch; wiped with everything else; never uploaded |
| B2 | **What the coach card's "Undo" undoes.** The dead button sits on "Remembered: …" facts, food notes, allergy corrections and the injury re-plan, not only plan changes | Wiring to plan Undo is one line; undoing facts or injuries needs new memory work | Undo only on plan-change cards (as the canvas shows); "Remembered" cards get *Forget* instead, which already exists in You |
| B3 | **Goal & schedule: what happens to history when event or date changes.** Done sessions, plan changes, station results, post-race state | Moving the date can flip Today into post-race mode; keeping or resetting each store is real work | Keep done sessions and station results; drop pending plan changes; confirm before applying; no week-long Undo for Nov 6 (canvas copy updated to match) |
| B4 | **Coach popup context.** Only a label, or does the session on screen (e.g. Saturday in Plan → Week) drive the quick replies and the model prompt? | A label is a wrapper; real context threads the session through the chat and the schedule parser | Pass the session on screen as the target of the quick replies ("Make it shorter" acts on Saturday); the prompt gets that session in place of today's |
| B5 | **German.** One string catalogue (device or profile locale, runtime switch) or keep today's in-code German/English pairs and fill the gaps? | A catalogue touches every file; filling gaps is a fraction | Keep the pairs for Nov 6; fill the screens listed in the inventory 3.8 |
| B6 | **Plan → Progress logic.** "On track", "86% followed" and race-distance bars are not computed anywhere; milestones exist only for beginner runners | Numbers must come from code (D-007) | Designed only for Nov 6; the screen ships with Insights, Disciplines, body rows and workouts, which exist |
| B7 | **Post-workout "Pain".** Does it log a check-in with pain (today becomes rehab), raise a safety referral, or only save with the workout? | Safety behaviour comes from code, not invention | Same as the check-in pain toggle: readiness pain plus the existing referral rules; nothing new |
| B8 | **Change sheet chips.** "Something easier" and weather have no plan-change type; "Something hurts" is a safety matter | Decides which chips are real | Keep away, short on time, move; "Something easier" maps to a shorter easy version; "Something hurts" removed from the sheet and sent to the check-in (canvas updated) |
| B9 | **Today's menu or tomorrow's.** The planner builds tomorrow's food by default; the canvas shows today's | Changes which day the card shows | Today's meals until dinner is done, then tomorrow's; logged meals match by meal type |
| B10 | **Apple Health status.** iOS does not say whether read access was denied | The "connected" copy can only be inferred | Write the Devices copy as "Reading from Apple Health · last data today 7:12", and show the Settings link when no data arrives for 3 days |

## 8. Refinement pass and new screens (4 Nov 2026, 14:23 CET, owner chose Midnight / Volt)

Editable canvas under the owner's account: https://claude.ai/artifact/9BXSEsvmgoTGUGA7euPwTF (the review canvas above belongs to another account and can't be updated from here). Generated from `docs/design/midnight-volt/gen/` (`python3.12 build.py && python3.12 check.py`); demo photos copied into the new canvas, so the image ids in `common.py` now point there.

- **Refinement (shared styles, every screen):** Apple-style negative tracking on large type (−0.6 px titles, −0.35 px section titles, −0.2 px body) instead of positive tracking; eyebrows 12 px with wider tracking; cards 20 px radius with a 1-px inner edge so they read on near-black; padding on one 16/20 rhythm; quieter hairlines (0.07); secondary buttons in text colour, so Volt stays for "you, now, done"; chips with a faint edge; larger, tighter numbers.
- **New page "7 · New in this build" (18 screens):** Today with the morning check card; all coach cards (post-workout, missed session, cycle swap, profile gap); Sunday weekly review; celebration; session with fuel, recipes, recovery and Send to Watch; Send to Watch sheet; two Apple Watch screens (interval, heart-rate cue); Privacy & data (what leaves the phone, export, delete everywhere) with export and delete sheets; Help (support agent) and Report a problem; Subscription (no prices: App Store placeholders); Notifications; share with a photo, photo check, community offline.

## 9. Today follows the athlete's day (owner, 4 Nov 2026, 15:18 CET)

Owner: "we have fuel for tomorrow highlighted above and fuel for today hidden in more section, critically think about the user journey". Today is ordered by the moment of the day and the state of today's session, not by a fixed list; nothing hides behind "More".

| State | Order on Today |
|---|---|
| Before today's session | Headline · at most one coach card · check-in if not done · **today's session card with "Before" fuel and the weather inside it** · your body · today's meals (day fuel level, recipes) · this week |
| Session done | Session card shrinks to "Done · how did it feel?" · **Recover now** (fuel after + one recipe) at the top · then the rest |
| Evening (from 17:00) or after the session | **Tomorrow** card: tomorrow's session, tonight's dinner only when tomorrow is long, key or carb-loading, sleep note |
| Rest day | Rest card · light fuel day · Tomorrow card from midday |
| Race week / race day | Race card leads: carb-loading days, race-morning plan, kit; nothing else above it |

Where fuel lives: before/during/after on the session card and the session screen; the day's food in "Today's meals"; tonight only in the Tomorrow card; the week's meals and shopping list in Fuel week (from "See the week" and Plan). The old "Fuel for tomorrow" card at the top of Today is removed.

## 10. Journey assessment of every screen (owner: "assess all such screens", 4 Nov 2026, 15:19 CET)

Test applied to each screen: does it show what she needs at that moment, in that order, once, with nothing essential hidden and nothing rare on a daily screen?

| Screen | Problem | Change |
|---|---|---|
| Today | Road-to-race skyline and race picture are weekly/occasional information on a daily screen | Move both to Plan → Road to race; Today keeps "N weeks to go" in the eyebrow |
| Today | Cycle card always shown when tracking | Only on a day that changes something (a logged hard day, the swap offer); otherwise it lives in You → Cycle |
| Today | Standalone weather line | Weather inside the session card, and only for outdoor sessions |
| Session | "This day's menu" repeats Today's meals | Session shows only its own fuel (before · during · after) and recipes for those slots; the day's food stays on Today |
| Session | Why and sources above the steps | Order: Start · steps · fuel · recovery · why and sources |
| Post-workout | Health data before "how did it feel" | Ask effort and body first, while it is fresh; then what Health recorded; then Recover now (the same card Today shows after a session); Share offered here |
| Plan → Week | No home for the week's meals and shopping list | "This week's meals" row in Plan → Week opens Fuel week (the Sunday planning moment) |
| Plan → Week | Weekly review only as a sheet | On Sunday evening and Monday the review card sits at the top of Plan → Week as well as on Today |
| Plan → Progress | Too many sections, verdict not first | On-track verdict with its definition first · milestones · training time done of planned · insights; disciplines and recorded workouts below as rows |
| Coach | Proactive questions could appear on Today and again in the chat | Proactive questions live on Today and in notifications only; the chat answers what she asks and shows change cards |
| Community | Composer is the only way in | Share from post-workout and celebration (prefilled, previewed); the composer stays for free posts |
| You | Eight rows with no grouping; Notifications, Subscription, Help missing; "Start a new goal" at the root | Groups: Plan (Goal & schedule · Profile) · Data (Devices & Apple Health · Privacy & data · Cycle) · App (Notifications · Subscription · Voice replies · Help & about). "Start a new goal" moves into Goal & schedule and post-race Next step |
| You | Profile, What your coach knows and Goal & schedule are three "about me" places | Goal & schedule stays (plan inputs, used often); What your coach knows becomes a section inside Profile ("Learned from your chats") |
| Onboarding | Apple Health is first offered on Today after onboarding, so fitness answers are typed by hand | Offer "Let Apple Health fill this" at the fitness step; the Today connect card stays only for those who skipped |
| Permissions | Notification permission has no moment | Ask after the first recorded workout ("Want a nudge after workouts?"), never during onboarding |
| Race day | Race-morning fuel below the race card actions | Race morning: fuel plan first; "I finished" appears after the planned finish time |
