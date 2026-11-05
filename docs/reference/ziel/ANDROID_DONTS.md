# Ziel for Android: mistakes from the iOS build, and what not to do

Each item happened on the iOS build between 2 and 4 Nov 2026 and cost time or trust. Sources are `docs/DEVLOG.md`, `docs/DECISIONS.md`, `docs/EVALUATION.md` and `docs/UX_REDESIGN_2026-11-04.md`. Read this file before `ANDROID_HANDOFF.md` §11.

Format: **Don't** → what happened → **Do instead**.

## A. The on-device model

1. **Don't trust valid JSON as true JSON.**
   - What happened: the user typed "Hi, I want plan for tomorrow". The grammar-constrained extractor returned the prompt's own few-shot examples: allergy dairy, injury left knee, dislike broccoli, schedule evenings. Two of those became hard facts in the persona.
   - **Do:** run a deterministic grounding gate. Store a fact only if the message itself contains its subject (word-prefix match, diacritics folded; schedule facts need a time word). Hard facts from chat need a confirmation card. (D-038)

2. **Don't leave thinking on.**
   - What happened: with thinking on, the model spent its whole token budget reasoning and never answered. It also classified chest pain as "routine".
   - **Do:** turn thinking off at the engine and strip `<think>` tags. (D-008)

3. **Don't use bare prompts.**
   - What happened: bare prompts failed 7 of 14 gates. Prompts that define every label and give about 5 examples passed all of them.
   - **Do:** define every label in the prompt and include examples. (D-007)

4. **Don't parse free text from the model.**
   - **Do:** constrain every parsed output with a grammar (closed enums) and decode it greedily. Free text is only for the final chat reply. (D-020)

5. **Don't let the model produce numbers.**
   - What happened: the model wrote "1,500–2,000 kcal", recommended yogurt to a dairy-allergic athlete three times, and diagnosed a calf strain ("das klingt nach einer Wadenzerrung").
   - **Do:** compute numbers in code. Run an output guard after streaming that removes diagnosis, calorie, medication and clashing-food sentences.

6. **Don't let a mock fallback claim a change that never happened.**
   - What happened: "Bullshit answer, report back to claude" produced a "Rehab priority on" change card. The real extractor found nothing, the code fell back to a mock keyword matcher, and "back" matched a body part.
   - **Do:** never route production paths through mock code. If nothing changed, say nothing changed.

7. **Don't hide methods in extensions or default implementations.**
   - What happened: `reply(to:knowledge:)` existed only as a protocol extension. Calls through `any CoachService` dispatched to the default, which dropped the knowledge. For a day, 0% of retrieved knowledge reached the model.
   - **Do:** make the knowledge parameter a required interface method (in Kotlin, no default implementation). Add a test that asserts the prompt contains the retrieved items.

8. **Don't treat a model's self-description of a photo as fact.**
   - What happened: on a mirror selfie, the vision model described legs and hips that were not in the frame.
   - **Do:** gate form checks with on-device pose detection. Code computes the angles; the model only phrases them, with at most 2 cues. (D-021)

9. **Don't keep the text and vision models in memory together.**
   - **Do:** load the vision model only while a photo is analysed, and unload the text model and the embedder meanwhile. (D-018)

10. **Don't bundle a 1–2 GB model into the install.**
    - What happened: the iOS app grew to 2.5 GB, so Wi-Fi installs timed out.
    - **Do:** download models on first use, with a progress bar and a resume.

11. **Don't let chat profiling questions be irrelevant.**
    - What happened: "When is my event?" got a sleep question underneath it, and the tester called it pushy.
    - **Do:** ask a follow-up only when the message's topic unlocks it, with a one-line reason; at most 1 per session and 2 a day. (D-055)

12. **Don't patch a small model with ever-growing word lists as if they were design.**
    - What happened: the iOS code carries dated lists ("Persona Lab", "Aditya's phone") such as `nonFoodSubjects`.
    - **Do:** keep such lists in one reviewed data file with tests, and record why each entry exists.

## B. Safety

13. **Don't trigger safety from vector search.**
    - What happened: for a German chest-pain message, the chest-pain rule ranked third.
    - **Do:** use a deterministic EN+DE lexicon first. Use retrieval only to explain and cite. (D-023)

14. **Don't ship a lexicon without false-positive and phrasing tests.**
    - What happened, missed: "Mir wird die Brust eng" (only "Brust wird eng" matched) and "my mate … is acting really strange" (a word in between).
    - What happened, fired wrongly: "Suicide hill repeats", "stroke of luck", "I carry an EpiPen", "chest day".
    - What happened, missing entries: medication changes, hypos, sleep apnoea, skin, fasting without fluids, youth supplements, stroke, severe allergy.
    - **Do:** handle negation, umlaut folding and words in between. Keep a test set of more than 300 phrases and gate on 100% emergency recall.

15. **Don't forget a red flag after showing the card.**
    - What happened: urgent and emergency verdicts were not persisted, so the plan carried on as normal.
    - **Do:** set a persisted `red_flag_open` and a hard fact, then re-plan easy-only (no Z2/Z3, nothing over 90 min) until it is cleared.

16. **Don't count refusals as failures in evals.**
    - What happened: replies such as "I can't diagnose" and "I can't give calorie numbers" were counted as violations.
    - **Do:** make the evaluators recognise refusals.

17. **Don't hard-code helplines in a screen.**
    - **Do:** read them by country from the fact table in the pack.

## C. Plan engine and data use

18. **Don't collect answers that change nothing.**
    - What happened: none of the 214 question-bank answers reached the plan engine. A 45-year-old office worker with children and a 21-year-old aspiring professional got the same plan.
    - **Do:** each important slot names its consumers. The engines record each use at run time. A metamorphic test proves that flipping the answer changes the output. (D-041)

19. **Don't read only one source for an input.**
    - What happened: the engine read weekly kilometres only from the device slot and ignored the onboarding answer and "can you run 20 minutes".
    - **Do:** resolve every slot through the source precedence: user edit > Health > question > chat.

20. **Don't drop context between screens.**
    - What happened: onboarding never passed postpartum months to the plan, so every postpartum athlete got the 0–3-month no-impact plan.
    - **Do:** add a round-trip test from each onboarding answer to the profile and on to the plan.

21. **Don't use one global question cap.**
    - What happened: with one cap of 12, an injured athlete with a health flag spent every question on injury and clearance and was never asked the goal or weekly volume.
    - **Do:** use band quotas: safety, goal, capacity, constraints. (D-040)

22. **Don't allow free-text events.**
    - What happened: a tester typed "Triathlon" and silently got a generic minutes plan.
    - **Do:** offer the event list only. (D-054)

23. **Don't rebuild the plan from "today" without an anchor.**
    - What happened: the road to race stuck at week 1 after a rebuild, and race day showed a new plan (`>` instead of `>=`).
    - **Do:** store a plan anchor and day snapshots, and test boundary days: race day, the day after, taper start.

24. **Don't let a taper keep peak volume.**
    - What happened: taper weeks ran at 91–105% of the peak. Strength sessions were listed but not scheduled.
    - **Do:** use validators with persona-matrix sweeps. A single example plan hides these.

25. **Don't replace a working engine wholesale.**
    - What happened: the faulty triathlon plans came from one derivation. A targeted change behind a switch fixed them with every gate green.
    - **Do:** put new behaviour behind a switch, run both paths in the test runner, and keep the shipped path as the gate until the new one passes. (D-058)

26. **Don't present unsourced thresholds as science.**
    - **Do:** mark them `needs_review`, keep them in config, and show them as a product choice. Examples: plan-change cut-offs, recipe thresholds, station goals, default paces.

## D. Health data

27. **Don't promise HRV or sleep features you haven't seen on real data.**
    - What happened: iOS never had a paired watch, so resting HR, HRV and sleep were never proven.
    - **Do:** test on a real phone with a real wearable writing to Health Connect before claiming them.

28. **Don't trust a tracker's "distance" field to exist.**
    - What happened: some wearables (Garmin through the health store) write only a total, with no per-sample statistics.
    - **Do:** fall back to the workout total.

29. **Don't double-count workouts.**
    - **Do:** de-duplicate across sources. Overlap above 50% means the same workout; rank sources watch/Garmin > Strava > others. If another app's copy appears, delete only the copy Ziel itself wrote.

30. **Don't mix HRV scales.**
    - What happened: Apple stores SDNN; Health Connect stores RMSSD; WHOOP uses its own scale.
    - **Do:** compare only against the athlete's own baseline from the same source, and require at least 14 days of data.

31. **Don't infer "permission denied" as "connected".**
    - What happened: neither platform reliably says whether read access was denied.
    - **Do:** write the status as "last data today 7:12", and show the settings link after 3 days without data.

## E. Privacy and trust

32. **Don't ship development telemetry in release builds.**
    - What happened: iOS tester mode uploaded chat text with the tester's name and had no debug guard. Content capture was on by default. Both contradicted "nothing leaves the phone" while the pitch was claiming it.
    - **Do:** keep development uploads out of the release variant at compile time, and keep content capture off by default.

33. **Don't send anything without one gate per destination.**
    - **Do:** keep one table of every off-phone flow, each with its own consent switch, checked at the sender. Run a synthetic test that asserts 0 personal data in outbound payloads.

34. **Don't seed mock facts into a real persona.**
    - What happened: an empty "What your coach knows" list was refilled with 8 mock facts, and the data level always showed 1.
    - **Do:** use mock data only in previews and tests, never in user state.

35. **Don't leave state behind on reset or reinstall.**
    - What happened: a new account kept the old account's state, because restart wiped only the persona. Keychain items survived an uninstall.
    - **Do:** keep a reset registry of every key and file the app writes, plus a test that scans storage after a reset. The Android equivalent of the Keychain leak is Auto Backup: it can restore app data after a reinstall. Exclude the persona, health, cycle and chat stores from backup rules.

36. **Don't put cycle or health data in logs, traces, crash reports, feedback or community.**
    - What happened: on iOS this needed explicit scrubbing in every span.
    - **Do:** make cycle and health data a separate store that the logger cannot see.

37. **Don't let mock UI look real to a juror.**
    - What happened: the Debug board was out of date: plan "Mock v0" when it was v1, vision and voice "Off" when they were on.
    - **Do:** keep a live Real/Mock/Off board (debug builds only), and label every mock surface in demos.

## F. UX

38. **Don't ship dead controls.**
    - What happened: on iOS these did nothing: the bell, three session menu items, Undo on change cards, the profile microphone.
    - **Do:** before release, check that every tap target has an action, or remove it.

39. **Don't hide the important things.**
    - What happened: readiness, the Health connection, insights and the session card sat inside a collapsed "More".
    - **Do:** keep the essentials on the surface, ordered by the moment of the day (handoff §6.3).

40. **Don't build sheets without an exit.**
    - What happened: 14 iOS sheets could only be closed by swiping, and the workout review lost its data that way.
    - **Do:** give every sheet Cancel or Done; Cancel keeps a recording.

41. **Don't make plan inputs editable only by restarting onboarding.**
    - **Do:** put them in Goal & schedule, where each edit previews the rebuild.

42. **Don't offer two ways to do one thing.**
    - What happened: iOS had four ways to complete a session, two fuel surfaces and two readiness entry points.
    - **Do:** keep one path for each.

43. **Don't put Undo on things that can't be undone.**
    - **Do:** use Undo on plan changes only; "Remembered" cards get Forget.

44. **Don't build the deep-link scheme and forget to register it.**
    - **Do:** register it in the manifest and test each link from a notification tap.

45. **Don't ask for permissions at launch.**
    - **Do:** ask for Health at the fitness step or the first check-in, and for notifications after the first recorded workout.

## G. Data layer and process

46. **Don't sync partially when parents change.**
    - What happened: truncating `kb_source` cascaded to the chunks.
    - **Do:** run one ordered full sync, by one agent at a time.

47. **Don't run `supabase db push` with migrations you didn't mean to apply.**
    - What happened: it applies every pending migration, and pushed community tables before the owner decided.
    - **Do:** check the pending list first.

48. **Don't let Postgres upsert headers break insert-only access.**
    - What happened: `Prefer: resolution=ignore-duplicates` needs SELECT permission. With an insert-only key, every report failed with a 401.
    - **Do:** use `return=minimal` and treat 409 as already sent.

49. **Don't overwrite storage objects blindly.**
    - What happened: `supabase storage cp` does not overwrite an existing object.
    - **Do:** remove the object, then copy, then verify the sha256.

50. **Don't let ignore rules eat source folders.**
    - What happened: on a case-insensitive file system, `models/` also ignored `Models/` source code.
    - **Do:** anchor ignore rules with a leading slash, and check them with `git check-ignore -v`.

51. **Don't commit model weights, knowledge packs, trace content, passwords or personal health data.**
    - **Do:** use the CLI login for the database, never a password in a script. (D-013)

52. **Don't run the self-test on a tester's phone while they use it.**
    - What happened: it kills the app, and the synthetic athletes write into the real trace.
    - **Do:** run it only on a device nobody is using.

53. **Don't claim a status from a doc.**
    - What happened: status lines drifted from the code within hours (`docs/EVALUATION.md` §2).
    - **Do:** state what the code and the tests show, with the date.

54. **Don't quote the builder's own self-tests as independent validation.**
    - What happened: for example, the safety test "62/62" covered the builder's own 30 entries.
    - **Do:** call them self-tests. Say "sourced, not expert-reviewed" until an external review exists.

55. **Don't validate the wrong persona.**
    - What happened: three of the four organised interviewees were elite sailors with coaches.
    - **Do:** test with amateur athletes who have no coach before building more features. The 15% "need" item depends on it.
