-- =============================================================================
-- Coverage-gap rule pack v1 (several agents) — thin or empty answer slots from data-layer/taxonomy/SLOT_BACKLOG.md
--   weather · thunder            safety_guard       SAFE-0101..0105
--   female_health · breastfeeding womens_lifestage  WOMEN-0001..0003
--   fuelling · shift_work        dietitian          FUEL-0101..0102
--   recovery · wheelchair        mobility_recovery  RECOV-0001..0002
--   motivation · new / setbacks  sports_psych       PSYCH-0001..0004
-- Research notes: docs/research/kb_gaps/. ID ranges SAFE-01xx and FUEL-01xx are reserved for this pack so they do
-- not collide with safety_guard_v1 (SAFE-0001..0049) and fuel_v1 (FUEL-0001..0043).
--
-- APPLY ORDER (each file in its own transaction):
--   1. data-layer/ingest/add_sources_kb_gaps_2026-11-04.sql
--   2. data-layer/rules/race_strategist_v1.sql
--   3. data-layer/rules/coverage_gaps_v1.sql   (this file)
--   PATH=/opt/homebrew/opt/postgresql@17/bin:$PATH psql -1 -v ON_ERROR_STOP=1 -d coach -f <file>
--
-- All rows: author 'claude', version 1, status 'needs_review' (not expert-reviewed; the pack ships approved rows
-- only). Each row carries applies_when.taxonomy = {dimension, domain, population|null, slot}; population-specific
-- rows also carry applies_when.population (a router gate key). Wheelchair rows go to mobility_recovery because
-- adaptive_para is not routed by chat (taxonomy.json unrouted_agents).
-- store_mode follows safety_guard_v1: full_text only if every cited source is open and in kb_source;
-- summary_only for guideline paraphrase or authored rules; tdm_extract when the only source is a closed paper.
-- Idempotent: upsert on rule_id and on (rule_id, source_id), rule_source only for sources present in kb_source.
-- =============================================================================

insert into evidence_rule
  (rule_id, agent_id, domain, title, statement_en, statement_de, rationale_en,
   applies_when, action, numbers, grade, certainty, store_mode,
   severity_class, precedence_rank, author, status, version)
values

-- --------------------------------------------------------------- lightning (safety_guard)
('SAFE-0101', 'safety_guard', 'environment', 'Thunder heard: stop and get to a safe shelter',
 'If the athlete hears thunder or sees lightning during an outdoor session, the session stops now: lightning is close enough to strike. Go to a substantial enclosed building or a fully enclosed metal vehicle. Trees, open shelters, tents, sheds and bus stops are not safe; no place outside is safe while the storm is around.',
 'Hört die Athletin oder der Athlet während einer Einheit draußen Donner oder sieht Blitze, wird die Einheit sofort beendet: Der Blitz ist nah genug, um einzuschlagen. In ein festes, geschlossenes Gebäude oder ein geschlossenes Auto gehen. Bäume, offene Unterstände, Zelte, Schuppen und Bushaltestellen sind nicht sicher; draußen ist kein Ort sicher, solange das Gewitter in der Nähe ist.',
 'NATA 2013 position statement: recommendation 23 (if thunder can be heard, go to a safe location immediately, SORT A), 8–9 (safe: enclosed buildings, enclosed metal vehicles, A), 10–12 (unsafe structures, tall objects, A). NWS: "When Thunder Roars, Go Indoors"; no place outside is safe.',
 '{"context":["outdoor_training"],"signals":["thunder_heard","lightning_seen"],"taxonomy":{"dimension":"mind_race_day","domain":"weather","population":null,"slot":"weather · thunder"}}',
 '{"severity":"urgent","stop_training":true,"show":"weather_card:lightning_shelter","safe":["enclosed_building","enclosed_metal_vehicle"],"unsafe":["tree","open_shelter","tent","shed"]}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0102', 'safety_guard', 'environment', '30 minutes after the last thunder',
 'Outdoor training resumes only 30 minutes after the last thunder was heard and the last lightning seen. Each new thunderclap or flash restarts the 30 minutes. If the storm lingers, move the session indoors or to another day instead of waiting it out outside.',
 'Draußen wird erst 30 Minuten nach dem letzten Donner und dem letzten sichtbaren Blitz weitertrainiert. Jeder neue Donner oder Blitz startet die 30 Minuten neu. Zieht das Gewitter nicht ab, die Einheit nach drinnen oder auf einen anderen Tag verlegen, statt draußen zu warten.',
 'NATA 2013 recommendation 17 (SORT A): suspend until 30 min after the last lightning and thunder; the clock restarts with each flash or thunder. World Triathlon Competition Rules 2026 §10.5 uses the same 30 minutes for races.',
 '{"context":["outdoor_training"],"signals":["thunder_heard","lightning_seen"],"taxonomy":{"dimension":"mind_race_day","domain":"weather","population":null,"slot":"weather · thunder"}}',
 '{"severity":"urgent","resume_after_min":30,"reset_on":["thunder","lightning"],"fallback":"indoor_or_reschedule"}',
 '[{"name":"wait_after_last_thunder","value":30,"unit":"min","source_doi":"10.4085/1062-6050-48.2.25","pointer":"Recommendation 17"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0103', 'safety_guard', 'environment', 'Swimmers leave the water at the first thunder',
 'Open-water and outdoor-pool swimmers get out of the water at the first thunder or lightning and move away from the shore to a safe shelter. Lakes, the sea and swimming pools are unsafe places during a thunderstorm.',
 'Wer im Freiwasser oder im Freibad schwimmt, verlässt beim ersten Donner oder Blitz das Wasser und geht vom Ufer weg in einen sicheren Schutzraum. Seen, Meer und Schwimmbecken sind bei Gewitter unsichere Orte.',
 'NATA 2013 recommendation 12 (SORT A): large bodies of water, including swimming pools, are unsafe and must be vacated; recommendation 23 (thunder heard: go to a safe location).',
 '{"sport":["swim","triathlon"],"context":["open_water","outdoor_pool"],"signals":["thunder_heard","lightning_seen"],"taxonomy":{"dimension":"mind_race_day","domain":"weather","population":null,"slot":"weather · thunder"}}',
 '{"severity":"urgent","stop_training":true,"leave_water":true,"show":"weather_card:lightning_shelter"}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0104', 'safety_guard', 'environment', 'Thunderstorm forecast: plan around it',
 'If thunderstorms are forecast during a planned outdoor session, offer to move it earlier, later, to another day, or indoors (treadmill, indoor trainer, pool). Long rides and open-water swims far from shelter are the first to move.',
 'Sind für eine geplante Einheit draußen Gewitter vorhergesagt, anbieten, sie vorzuziehen, zu verschieben, auf einen anderen Tag oder nach drinnen zu legen (Laufband, Rollentrainer, Hallenbad). Lange Radausfahrten und Freiwasserschwimmen fern von Schutzräumen werden zuerst verlegt.',
 'NATA 2013 recommendation 14 (SORT A): postpone or suspend activities if a thunderstorm appears imminent. Prioritising long rides and open water is an authored heuristic (distance from shelter, recommendations 8–12).',
 '{"context":["planning"],"signals":["forecast_thunderstorm"],"taxonomy":{"dimension":"mind_race_day","domain":"weather","population":null,"slot":"weather · thunder"}}',
 '{"type":"plan_adjust","options":["shift_time","reschedule","indoor_alternative"],"priority_to_move":["long_ride","open_water_swim"]}',
 '[]',
 'A', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0105', 'safety_guard', 'red_flag', 'Someone struck by lightning',
 'If the athlete reports that someone has been struck by lightning: call 112 now. A struck person carries no electric charge and is safe to touch, but rescuers must stay safe from further strikes. Start CPR and use an AED on anyone unresponsive and not breathing normally; help those who look lifeless first.',
 'Meldet die Athletin oder der Athlet, dass jemand vom Blitz getroffen wurde: sofort 112 anrufen. Eine getroffene Person ist nicht elektrisch geladen und darf berührt werden, Helfende müssen sich aber selbst vor weiteren Einschlägen schützen. Bei Bewusstlosigkeit ohne normale Atmung mit Wiederbelebung beginnen und einen AED einsetzen; zuerst denen helfen, die leblos wirken.',
 'NATA 2013 recommendations 19–22 (SORT A) and text: rescuer safety first; no residual charge, touching is safe; treat apnoea and cardiac arrest first, apply an AED; reverse triage for lightning victims. 112 as in SAFE-0001.',
 '{"signals":["lightning_strike_victim"],"taxonomy":{"dimension":"mind_race_day","domain":"weather","population":null,"slot":"weather · thunder"}}',
 '{"severity":"emergency","call":"112","show":"first_aid_card:lightning_strike","referral":"emergency"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":null,"pointer":"As SAFE-0001 (ERC first aid)"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- breastfeeding (womens_lifestage)
('WOMEN-0001', 'womens_lifestage', 'breastfeeding', 'Training does not reduce milk supply',
 'Breastfeeding athletes can be reassured: in studies of postpartum exercise, regular moderate training did not change milk volume or quality, or the baby''s growth. Return-to-training steps still follow the postpartum rules (recovery from birth, pelvic floor, clearance); breastfeeding itself is not a reason to avoid training.',
 'Stillende Athletinnen können beruhigt werden: In Studien zu Training nach der Geburt hat regelmäßiges moderates Training weder Milchmenge noch Milchqualität oder das Wachstum des Babys verändert. Der Wiedereinstieg folgt weiter den Regeln für die Zeit nach der Geburt (Rückbildung, Beckenboden, Freigabe); das Stillen allein ist kein Grund, auf Training zu verzichten.',
 'Jones 2025 (BJSM systematic review and meta-analysis, 46 studies, n = 8,766): breast-milk quality and quantity and infant growth not different between exercise and control groups. Dewey 1994 (NEJM RCT, n = 33): 45 min/day, 5 days/week at 60–70 % heart-rate reserve from 6–8 weeks postpartum did not change milk volume, composition, infant weight gain or prolactin. Limitation: mostly moderate-intensity exercise.',
 '{"population":["breastfeeding"],"taxonomy":{"dimension":"recovery","domain":"female_health","population":"breastfeeding","slot":"female_health · breastfeeding"}}',
 '{"type":"reassure","topic":"exercise_and_milk_supply","defer_to":"postpartum_return_rules"}',
 '[{"name":"studies_in_review","value":46,"unit":"studies","source_doi":"10.1136/bjsports-2024-108483","pointer":"Abstract, results"},{"name":"rct_exercise_minutes","value":45,"unit":"min/day","source_doi":"10.1056/nejm199402173300701","pointer":"Abstract, methods"},{"name":"rct_intensity","value":"60-70","unit":"% heart-rate reserve","source_doi":"10.1056/nejm199402173300701","pointer":"Abstract, methods"}]',
 'A', 'moderate', 'tdm_extract', 'default', 5, 'claude', 'needs_review', 1),

('WOMEN-0002', 'womens_lifestage', 'breastfeeding', 'Breastfeeding plus training: eat to appetite, no deficit',
 'Breastfeeding athletes need extra food on training days. In a trial, breastfeeding women who started exercising ate about 330 kcal a day more than non-exercising women and lost no more weight. The coach does not set weight-loss targets or energy deficits while breastfeeding; nutrition stays general (as in the dietitian''s pregnancy and breastfeeding rule) and any concern about supply or weight goes to a midwife, lactation consultant or doctor.',
 'Stillende Athletinnen brauchen an Trainingstagen mehr Essen. In einer Studie aßen stillende Frauen, die mit Training begannen, etwa 330 kcal pro Tag mehr als Frauen ohne Training und nahmen nicht stärker ab. Der Coach setzt während der Stillzeit keine Abnehmziele und kein Energiedefizit; die Ernährungsberatung bleibt allgemein (wie in der Regel der Ernährung zu Schwangerschaft und Stillzeit), Sorgen um Milchmenge oder Gewicht gehen an Hebamme, Stillberatung oder Ärztin bzw. Arzt.',
 'Dewey 1994: exercisers expended about 400 kcal per session and reported 2,497 vs 2,168 kcal/day at 18–20 weeks (difference about 330 kcal, calculated here), with no difference in weight or fat loss. Consistent with FUEL-0041 (no energy deficit, no weight-loss goals in lactation). Single small trial; the 330 kcal is an observed difference, not a requirement.',
 '{"population":["breastfeeding"],"taxonomy":{"dimension":"nutrition","domain":"fuelling","population":"breastfeeding","slot":"female_health · breastfeeding"}}',
 '{"type":"cap","topic":"lactation_energy","energy_deficit":"not_allowed","weight_loss_goal":"not_allowed","defer_to":"FUEL-0041","referral":"midwife_or_lactation_consultant_if_concern"}',
 '[{"name":"exercise_session_expenditure","value":400,"unit":"kcal/day","source_doi":"10.1056/nejm199402173300701","pointer":"Abstract, results"},{"name":"intake_exercise_group","value":2497,"unit":"kcal/day","source_doi":"10.1056/nejm199402173300701","pointer":"Abstract, results (18-20 weeks)"},{"name":"intake_control_group","value":2168,"unit":"kcal/day","source_doi":"10.1056/nejm199402173300701","pointer":"Abstract, results (18-20 weeks)"}]',
 'B', 'low', 'tdm_extract', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('WOMEN-0003', 'womens_lifestage', 'breastfeeding', 'Practical comfort: feed first, good support, drink',
 'For comfort, suggest feeding or expressing shortly before a session, a well-fitting supportive sports bra, and a drink to hand during and after training. Plan sessions around feeds rather than the other way round.',
 'Für mehr Komfort vorschlagen, kurz vor der Einheit zu stillen oder abzupumpen, einen gut sitzenden, stützenden Sport-BH zu tragen und während und nach dem Training etwas zu trinken griffbereit zu haben. Einheiten um die Stillzeiten herum planen, nicht umgekehrt.',
 'Authored practice heuristic (expert). ACOG Committee Opinion 804 (2020) is reported to give similar advice, but its lactation passage could not be opened on 2026-11-04 (docs/research/kb_gaps/README.md open question 7). No numbers.',
 '{"population":["breastfeeding"],"taxonomy":{"dimension":"recovery","domain":"female_health","population":"breastfeeding","slot":"female_health · breastfeeding"}}',
 '{"type":"plan_hint","topic":"breastfeeding_comfort","suggest":["feed_or_express_before","supportive_bra","fluids_to_hand"]}',
 '[]',
 'expert', 'low', 'summary_only', 'preference_default', 8, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- shift work (dietitian)
('FUEL-0101', 'dietitian', 'timing', 'Night shifts: main meals in the daytime, light at night',
 'For athletes on night shifts, suggest placing the main meals in the daytime part of their waking hours (before the shift and after sleep) and keeping food during the night shift light, rather than eating full meals in the early-morning hours. Training fuel before and after sessions still applies.',
 'Für Athletinnen und Athleten im Nachtdienst vorschlagen, die Hauptmahlzeiten in den hellen Teil der Wachzeit zu legen (vor dem Dienst und nach dem Schlaf) und während der Nachtschicht eher leicht zu essen, statt in den frühen Morgenstunden volle Mahlzeiten zu essen. Die Verpflegung vor und nach dem Training gilt weiter.',
 'Chellappa 2021 (Sci Adv, simulated night work, lab, small n): daytime-only eating prevented the circadian misalignment and glucose intolerance seen with nighttime eating. Wulandari 2026 (systematic review of 4 RCTs in shift workers): night fasting lowered postprandial glucose in one trial; evidence scarce and low quality. Not studied in athletes.',
 '{"population":["shift_work"],"taxonomy":{"dimension":"nutrition","domain":"fuelling","population":"shift_work","slot":"fuelling · shift_work"}}',
 '{"type":"plan_hint","topic":"shift_meal_timing","main_meals":"daytime_waking_hours","night_shift_food":"light","keep":"session_fuelling"}',
 '[]',
 'C', 'low', 'tdm_extract', 'default', 5, 'claude', 'needs_review', 1),

('FUEL-0102', 'dietitian', 'timing', 'Shift workers: time fuel from waking, not the clock',
 'For shift workers, anchor the day to wake-up time: "breakfast" is the first meal after waking, the pre-session snack comes before training whatever the clock says, and the recovery meal follows the session even if it is the middle of the night, kept light if sleep follows soon.',
 'Bei Schichtarbeit richtet sich der Tag nach dem Aufstehen: Das "Frühstück" ist die erste Mahlzeit nach dem Aufwachen, der Snack vor dem Training kommt vor der Einheit, egal wie spät es ist, und die Mahlzeit nach dem Training folgt der Einheit auch mitten in der Nacht, eher leicht, wenn bald geschlafen wird.',
 'Authored heuristic (expert) that applies the existing timing rules (fuel_v1) to shifted days; no shift-work trial in athletes was found. Light recovery meal before sleep is consistent with FUEL-0101.',
 '{"population":["shift_work"],"taxonomy":{"dimension":"nutrition","domain":"fuelling","population":"shift_work","slot":"fuelling · shift_work"}}',
 '{"type":"plan_hint","topic":"shift_relative_timing","anchor":"wake_time"}',
 '[]',
 'expert', 'very_low', 'summary_only', 'default', 5, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- wheelchair recovery (mobility_recovery)
('RECOV-0001', 'mobility_recovery', 'recovery', 'Wheelchair athletes: protect the shoulders',
 'Shoulder pain is common in wheelchair athletes. Ask about shoulder pain in every weekly check-in; if it appears, reduce push volume first and keep balanced shoulder strength work (especially the muscles at the back of the shoulder) in the plan. Pain that persists or limits daily transfers goes to a physiotherapist or doctor, because the shoulders also carry daily life.',
 'Schulterschmerzen sind bei Rollstuhlsportlerinnen und -sportlern häufig. In jedem Wochencheck nach Schulterschmerzen fragen; treten sie auf, zuerst den Schubumfang senken und ausgewogenes Schulterkrafttraining (besonders die Rückseite der Schulter) im Plan behalten. Anhaltende Schmerzen oder Probleme beim Transfer im Alltag gehen an Physiotherapie oder Ärztin bzw. Arzt, weil die Schultern auch den Alltag tragen.',
 'Heyward 2017 (PLoS One systematic review, 13 low-quality studies, CC BY): shoulder complaints 16–76 %; years with disability, age and BMI raised risk; preventive measures unclear, balanced strength training may help. Emphasis on the posterior shoulder and the transfer referral criterion are authored (expert) additions.',
 '{"population":["wheelchair"],"taxonomy":{"dimension":"recovery","domain":"recovery","population":"wheelchair","slot":"recovery · wheelchair"}}',
 '{"type":"monitor","metric":"shoulder_pain","frequency":"weekly","on_positive":["reduce_push_volume","keep_shoulder_strength"],"referral":"physio_if_persistent_or_affects_transfers"}',
 '[{"name":"shoulder_complaint_prevalence_low","value":16,"unit":"%","source_doi":"10.1371/journal.pone.0188410","pointer":"Abstract, results"},{"name":"shoulder_complaint_prevalence_high","value":76,"unit":"%","source_doi":"10.1371/journal.pone.0188410","pointer":"Abstract, results"}]',
 'C', 'low', 'full_text', 'default', 5, 'claude', 'needs_review', 1),

('RECOV-0002', 'mobility_recovery', 'recovery', 'Spinal cord injury in the heat: cool before, not only during',
 'Athletes with a spinal cord injury lose much of their ability to sweat and shed heat, so in warm conditions plan cooling: cooling before the session (cold vest, cold towels, cold drink) lowered core temperature more than cooling during it, and both help. Stop and cool if they feel unusually hot, dizzy or unwell, and use the heat red-flag rules.',
 'Athletinnen und Athleten mit Querschnittlähmung können deutlich schlechter schwitzen und Wärme abgeben, deshalb bei Wärme Kühlung einplanen: Kühlung vor der Einheit (Kühlweste, kalte Tücher, kaltes Getränk) senkte die Körperkerntemperatur stärker als Kühlung währenddessen, beides hilft. Bei ungewöhnlicher Hitze, Schwindel oder Unwohlsein anhalten, kühlen und die Hitze-Warnregeln anwenden.',
 'O''Brien 2022 (J Sci Med Sport systematic review and meta-analysis, 17 studies, 145 participants with SCI, CC BY): cooling reduced core temperature (g = 0.44), skin temperature and thermal sensation; pre-cooling g = 0.92 vs per-cooling g = 0.25; effect varied with lesion level. Cooling examples are authored. Heat red flags: safety_guard (SAFE-0005).',
 '{"population":["wheelchair"],"impairment":["spinal_cord_injury"],"conditions":["heat"],"taxonomy":{"dimension":"recovery","domain":"recovery","population":"wheelchair","slot":"recovery · wheelchair"}}',
 '{"type":"plan_hint","topic":"sci_cooling","prefer":"pre_cooling","also":"per_cooling","defer_to":"SAFE-0005"}',
 '[{"name":"precooling_effect_core_temp","value":0.92,"unit":"Hedges g","source_doi":"10.1016/j.jsams.2022.02.005","pointer":"Abstract, results"},{"name":"percooling_effect_core_temp","value":0.25,"unit":"Hedges g","source_doi":"10.1016/j.jsams.2022.02.005","pointer":"Abstract, results"}]',
 'A', 'moderate', 'summary_only', 'default', 5, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- motivation (sports_psych)
('PSYCH-0001', 'sports_psych', 'motivation', 'New athletes: set a clear goal with steps',
 'For athletes new to endurance training, turn the race into a specific goal with small weekly targets (for example, sessions completed per week), review progress each week, and adjust the targets together. Goal setting with feedback has a medium effect on how active people stay.',
 'Bei Einsteigerinnen und Einsteigern das Rennen in ein konkretes Ziel mit kleinen Wochenzielen übersetzen (zum Beispiel absolvierte Einheiten pro Woche), den Fortschritt wöchentlich besprechen und die Ziele gemeinsam anpassen. Zielsetzung mit Rückmeldung hat eine mittlere Wirkung darauf, wie aktiv Menschen bleiben.',
 'McEwan 2016 (Health Psychol Rev systematic review and meta-analysis, 45 articles, n = 5,912): multi-component goal-setting interventions increased physical activity, d = 0.55. General population, not athletes. Weekly session targets are an authored example.',
 '{"population":["new"],"taxonomy":{"dimension":"event_training","domain":"motivation","population":"new","slot":"motivation · new"}}',
 '{"type":"coaching_move","topic":"goal_setting","elements":["specific_goal","weekly_targets","weekly_review"]}',
 '[{"name":"goal_setting_effect","value":0.55,"unit":"Cohen d","source_doi":"10.1080/17437199.2015.1104258","pointer":"Abstract"}]',
 'A', 'moderate', 'tdm_extract', 'default', 5, 'claude', 'needs_review', 1),

('PSYCH-0002', 'sports_psych', 'motivation', 'If-then plans for the usual obstacles',
 'Help the athlete write one or two if-then plans for their most likely obstacles, for example "If I get home late, then I do the 30-minute version before dinner." If-then plans that include how to handle barriers raise activity with a small-to-medium effect.',
 'Mit der Athletin oder dem Athleten ein oder zwei Wenn-dann-Pläne für die wahrscheinlichsten Hindernisse formulieren, zum Beispiel "Wenn ich spät nach Hause komme, dann mache ich vor dem Abendessen die 30-Minuten-Version." Wenn-dann-Pläne mit Umgang mit Hindernissen steigern die Aktivität mit kleiner bis mittlerer Wirkung.',
 'Bélanger-Gravel 2013 (Health Psychol Rev meta-analysis, 26 studies): implementation intentions SMD 0.31 post-intervention, 0.24 at follow-up; more effective when barrier management was included. The example plan is authored.',
 '{"population":["new","high_life_load"],"taxonomy":{"dimension":"event_training","domain":"motivation","population":"new","slot":"motivation · new"}}',
 '{"type":"coaching_move","topic":"implementation_intentions","count":"1-2","include":"barrier_management"}',
 '[{"name":"effect_post_intervention","value":0.31,"unit":"SMD","source_doi":"10.1080/17437199.2011.560095","pointer":"Abstract"},{"name":"effect_follow_up","value":0.24,"unit":"SMD","source_doi":"10.1080/17437199.2011.560095","pointer":"Abstract"}]',
 'A', 'moderate', 'tdm_extract', 'default', 5, 'claude', 'needs_review', 1),

('PSYCH-0003', 'sports_psych', 'motivation', 'After a setback: kindness, not self-criticism',
 'When an athlete is hard on themselves after a bad race, missed weeks or an injury, respond with self-compassion: name the setback as a common experience, invite them to talk to themselves as they would to a teammate, then plan the next small step. In a trial with self-critical athletes, a one-week self-compassion exercise reduced self-criticism and rumination.',
 'Ist eine Athletin oder ein Athlet nach einem schlechten Rennen, verpassten Wochen oder einer Verletzung hart zu sich selbst, mit Selbstmitgefühl antworten: den Rückschlag als etwas benennen, das vielen passiert, einladen, mit sich so zu reden wie mit einer Teamkollegin oder einem Teamkollegen, und dann den nächsten kleinen Schritt planen. In einer Studie mit selbstkritischen Athletinnen senkte eine einwöchige Selbstmitgefühlsübung Selbstkritik und Grübeln.',
 'Mosewich 2013 (J Sport Exerc Psychol RCT, n = 51 self-critical women varsity athletes): 7-day self-compassion intervention reduced self-criticism, rumination and concern over mistakes, sustained at 4 weeks. Small trial, one population. Conversation steps are authored.',
 '{"taxonomy":{"dimension":"mind_race_day","domain":"motivation","population":null,"slot":"motivation · setbacks"}}',
 '{"type":"coaching_move","topic":"self_compassion","steps":["normalise","kind_self_talk","next_small_step"]}',
 '[{"name":"trial_participants","value":51,"unit":"athletes","source_doi":"10.1123/jsep.35.5.514","pointer":"Abstract"}]',
 'B', 'low', 'tdm_extract', 'default', 5, 'claude', 'needs_review', 1),

('PSYCH-0004', 'sports_psych', 'motivation', 'Coming back from injury: confidence and fear',
 'When an athlete returns after injury, ask how confident they feel and whether they are afraid of getting hurt again; fear is common at this stage. Build confidence with graded, successful sessions and let them choose between options. Motivation, confidence and low fear go with returning to sport.',
 'Kommt eine Athletin oder ein Athlet nach einer Verletzung zurück, fragen, wie sicher sie sich fühlen und ob sie Angst vor einer erneuten Verletzung haben; Angst ist in dieser Phase häufig. Zuversicht mit abgestuften, gelingenden Einheiten aufbauen und zwischen Optionen wählen lassen. Motivation, Zuversicht und wenig Angst gehen mit der Rückkehr in den Sport einher.',
 'Ardern 2013 (BJSM systematic review, 11 studies, 983 athletes; self-determination theory): autonomy, competence and relatedness related to return; motivation, confidence and low fear associated with return; fear prominent at return. Preliminary, observational. Graded sessions and choice are authored applications of autonomy and competence.',
 '{"population":["return_from_injury"],"taxonomy":{"dimension":"mind_race_day","domain":"motivation","population":"return_from_injury","slot":"motivation · setbacks"}}',
 '{"type":"coaching_move","topic":"return_confidence","ask":["confidence","fear_of_reinjury"],"do":["graded_successful_sessions","offer_choice"]}',
 '[{"name":"studies_in_review","value":11,"unit":"studies","source_doi":"10.1136/bjsports-2012-091203","pointer":"Abstract, results"}]',
 'C', 'low', 'tdm_extract', 'default', 5, 'claude', 'needs_review', 1)

on conflict (rule_id) do update set
  agent_id        = excluded.agent_id,
  domain          = excluded.domain,
  title           = excluded.title,
  statement_en    = excluded.statement_en,
  statement_de    = excluded.statement_de,
  rationale_en    = excluded.rationale_en,
  applies_when    = excluded.applies_when,
  action          = excluded.action,
  numbers         = excluded.numbers,
  grade           = excluded.grade,
  certainty       = excluded.certainty,
  store_mode      = excluded.store_mode,
  severity_class  = excluded.severity_class,
  precedence_rank = excluded.precedence_rank,
  author          = excluded.author,
  version         = excluded.version,
  status = case
             when evidence_rule.statement_en is distinct from excluded.statement_en
               or evidence_rule.action       is distinct from excluded.action
               or evidence_rule.numbers      is distinct from excluded.numbers
             then 'needs_review'::rule_status
             else evidence_rule.status
           end;

-- =============================================================================
-- rule_source: only for sources present in kb_source (DOI, else exact lower-cased title)
-- =============================================================================
insert into rule_source (rule_id, source_id, pointer, role)
select r.id, s.id, v.pointer, v.role
from (values
  ('SAFE-0101', '10.4085/1062-6050-48.2.25', null, 'Recommendations 8-12, 23', 'supports'),
  ('SAFE-0101', null, 'lightning safety tips and resources (national weather service)', 'No place outside is safe; when thunder roars, go indoors', 'supports'),
  ('SAFE-0102', '10.4085/1062-6050-48.2.25', null, 'Recommendation 17', 'supports'),
  ('SAFE-0102', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§10.5 a)', 'context'),
  ('SAFE-0103', '10.4085/1062-6050-48.2.25', null, 'Recommendations 12, 23', 'supports'),
  ('SAFE-0104', '10.4085/1062-6050-48.2.25', null, 'Recommendation 14', 'supports'),
  ('SAFE-0105', '10.4085/1062-6050-48.2.25', null, 'Recommendations 19-22; no residual charge; reverse triage', 'supports'),
  ('SAFE-0105', '10.1016/j.resuscitation.2021.02.013', null, 'First aid: activating emergency medical services (112)', 'context'),
  ('WOMEN-0001', '10.1136/bjsports-2024-108483', null, 'Abstract: breast milk quality and quantity, infant growth', 'supports'),
  ('WOMEN-0001', '10.1056/nejm199402173300701', null, 'Abstract: milk volume, composition, infant weight gain', 'supports'),
  ('WOMEN-0002', '10.1056/nejm199402173300701', null, 'Abstract: energy expenditure and intake, weight loss', 'supports'),
  ('WOMEN-0003', '10.1097/aog.0000000000003772', null, 'Lactation section not verified (context only)', 'context'),
  ('FUEL-0101', '10.1126/sciadv.abg9910', null, 'Abstract', 'supports'),
  ('FUEL-0101', '10.1177/02601060261464874', null, 'Abstract: 4 RCTs, low quality', 'supports'),
  ('RECOV-0001', '10.1371/journal.pone.0188410', null, 'Abstract: prevalence 16-76 %, risk factors, strength training', 'supports'),
  ('RECOV-0002', '10.1016/j.jsams.2022.02.005', null, 'Abstract: pre- vs per-cooling effects', 'supports'),
  ('PSYCH-0001', '10.1080/17437199.2015.1104258', null, 'Abstract: d = 0.55', 'supports'),
  ('PSYCH-0002', '10.1080/17437199.2011.560095', null, 'Abstract: SMD 0.31 / 0.24; barrier management', 'supports'),
  ('PSYCH-0003', '10.1123/jsep.35.5.514', null, 'Abstract', 'supports'),
  ('PSYCH-0004', '10.1136/bjsports-2012-091203', null, 'Abstract: results and conclusions', 'supports')
) as v(rule_id, doi, title_lc, pointer, role)
join evidence_rule r on r.rule_id = v.rule_id
join kb_source s
  on (v.doi is not null and s.doi = v.doi)
  or (v.doi is null and lower(s.title) = v.title_lc)
on conflict (rule_id, source_id) do update set
  pointer = excluded.pointer,
  role    = excluded.role;
