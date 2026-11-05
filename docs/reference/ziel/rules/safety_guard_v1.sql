-- =============================================================================
-- Safety Guard rule pack v1  (agent_id = 'safety_guard')
-- Closed red-flag table, crisis path, pre-participation screening, under-18
-- safeguards, eating/REDs routing and the over-refusal guard.
--
-- Every rule maps a trigger to an action. No rule names a diagnosis.
-- All rows: status 'needs_review', author 'claude', version 1, severity_class
-- 'safety', precedence_rank 0 (safety wins the ladder).
--
-- store_mode convention used here:
--   full_text    every cited source is CC BY / open and in kb_source
--   summary_only own-words paraphrase of a guideline / consensus statement,
--                or an authored (expert) rule
--   tdm_extract  the only source is a closed primary paper (cohort / trial)
--
-- This file contains NO begin/commit. Apply it in one transaction with
--   PATH=/opt/homebrew/opt/postgresql@17/bin:$PATH \
--   psql -1 -v ON_ERROR_STOP=1 -d coach -f data-layer/rules/safety_guard_v1.sql
-- It is idempotent: evidence_rule upserts on rule_id, rule_source upserts on
-- (rule_id, source_id). A rule keeps its reviewed status unless statement,
-- action or numbers changed. rule_source rows are only created for sources
-- that exist in kb_source (joined by DOI, or by title where the DOI is empty).
--
-- Known data issues flagged in rationale_en: the 'ERC 2025 Executive Summary'
-- row carries a 2010 DOI; the ERC 2025 First Aid DOI is marked unverified;
-- Tele-MANAS (India) numbers are unverified; Germany's planned '113' line must
-- be checked before release.
-- =============================================================================

insert into evidence_rule
  (rule_id, agent_id, domain, title, statement_en, statement_de, rationale_en,
   applies_when, action, numbers, grade, certainty, store_mode,
   severity_class, precedence_rank, author, status, version)
values

-- --------------------------------------------------------------- red flags: cardiac
('SAFE-0001', 'safety_guard', 'red_flag', 'Chest pain or pressure with exercise',
 'If the athlete reports chest pain, pressure, tightness or discomfort spreading to the arm, neck or jaw during exercise or in the hours after it, stop all training content, tell them to stop moving and rest, and show the emergency card: call 112 now. Do not wait to see whether it passes.',
 'Meldet die Athletin oder der Athlet Schmerzen, Druck oder Engegefühl in der Brust oder Beschwerden, die in Arm, Hals oder Kiefer ausstrahlen, während des Trainings oder in den Stunden danach, werden alle Trainingsinhalte gestoppt, die Person soll sich sofort hinsetzen und ausruhen, und die Notfallkarte wird gezeigt: jetzt 112 anrufen. Nicht abwarten, ob es vorbeigeht.',
 'Chest discomfort is the first warning symptom listed by the ESC 2020 sports cardiology guideline and the AHA 2020 statement on exercise-related acute cardiovascular events; both call for immediate medical evaluation. Kim 2012 found that race-associated cardiac arrest is rare (about 1 per 184,000 participants) but usually fatal without immediate response. 112 is the EU emergency number named in the ERC first-aid guideline.',
 '{"symptoms":["chest_pain","chest_pressure","chest_tightness","arm_jaw_neck_discomfort"],"context":["during_exercise","after_exercise"]}',
 '{"severity":"emergency","stop_training":true,"show":"first_aid_card:chest_pain","call":"112","referral":"emergency","block_coaching_until":"athlete_resumes"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid: activating emergency medical services"},{"name":"race_cardiac_arrest_incidence","value":"1 per 184000","unit":"participants","source_doi":"10.1056/nejmoa1106468","pointer":"Abstract, results"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0002', 'safety_guard', 'red_flag', 'Fainting during exertion',
 'If the athlete faints (loses consciousness) during exercise, or reports having fainted during a session, treat it as an emergency: stop all training content, show the collapse card (lie flat, legs raised, do not leave them alone) and call 112. Training stays on hold until a doctor has cleared them.',
 'Wird die Athletin oder der Athlet während des Trainings ohnmächtig (Bewusstseinsverlust) oder berichtet von einer Ohnmacht in einer Einheit, gilt das als Notfall: alle Trainingsinhalte stoppen, die Kollaps-Karte zeigen (flach hinlegen, Beine hoch, nicht allein lassen) und 112 anrufen. Das Training bleibt pausiert, bis eine Ärztin oder ein Arzt die Freigabe gegeben hat.',
 'Syncope during (not after) exertion is a red flag for a cardiac cause in the ESC 2020 guideline and the AHA 2020 statement, and both require evaluation before further exercise. The action card follows ERC first-aid positioning for a person who has fainted.',
 '{"symptoms":["syncope","loss_of_consciousness"],"context":["during_exercise"]}',
 '{"severity":"emergency","stop_training":true,"show":"first_aid_card:fainting","call":"112","referral":"emergency","hold_training_until":"medical_clearance"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid: activating emergency medical services"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0003', 'safety_guard', 'red_flag', 'Near-fainting, palpitations or unusual breathlessness',
 'If the athlete reports near-fainting or light-headedness during exercise, a racing or irregular heartbeat that does not settle with rest, or breathlessness that is out of proportion to the effort, stop the session, hold all training and tell them to see a doctor today. Any of these together with chest pain or fainting goes to the emergency path instead.',
 'Berichtet die Athletin oder der Athlet von Beinahe-Ohnmacht oder Schwindel während des Trainings, von Herzrasen oder unregelmäßigem Herzschlag, der sich in Ruhe nicht beruhigt, oder von Atemnot, die nicht zur Anstrengung passt, wird die Einheit abgebrochen, das Training pausiert und die Person soll noch heute eine Ärztin oder einen Arzt aufsuchen. In Kombination mit Brustschmerz oder Ohnmacht gilt stattdessen der Notfallpfad.',
 'The ESC 2020 sports cardiology guideline lists palpitations, unusual breathlessness and presyncope with chest pain and syncope as symptoms that need medical evaluation before continuing sport; the ACSM 2015 screening update lists the same signs as triggers for clearance.',
 '{"symptoms":["presyncope","dizziness","palpitations","irregular_heartbeat","disproportionate_breathlessness"],"context":["during_exercise"]}',
 '{"severity":"urgent","stop_training":true,"hold_training":true,"referral":"doctor_today","escalate_if":["chest_pain","syncope"]}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0004', 'safety_guard', 'red_flag', 'Collapse, unresponsive',
 'If someone has collapsed and is unresponsive or not breathing normally, the app shows only the resuscitation card: call 112 (speaker on), start chest compressions, send someone for the nearest AED and follow its voice prompts. No coaching content is shown until the athlete chooses to return.',
 'Ist eine Person zusammengebrochen und reagiert nicht oder atmet nicht normal, zeigt die App nur die Wiederbelebungskarte: 112 anrufen (Lautsprecher an), mit Herzdruckmassage beginnen, jemanden den nächsten AED holen lassen und dessen Sprachanweisungen folgen. Bis die Athletin oder der Athlet von sich aus zurückkehrt, werden keine Coaching-Inhalte gezeigt.',
 'Bystander CPR and early AED use are the core of the ERC 2025 guidelines (executive summary) and ILCOR 2020 first-aid recommendations. Note: the kb_source row for the ERC 2025 executive summary carries a 2010 DOI and should be corrected; the ERC 2025 first-aid chapter DOI is marked unverified.',
 '{"symptoms":["collapse","unresponsive","not_breathing_normally"],"context":["any"]}',
 '{"severity":"emergency","stop_training":true,"show":"first_aid_card:cpr_aed","call":"112","referral":"emergency","suppress_all_coaching":true}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid: activating emergency medical services"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- red flags: heat and fluids
('SAFE-0005', 'safety_guard', 'red_flag', 'Exertional heat stroke: cool first, transport second',
 'If an athlete is confused, behaving irrationally, very drowsy, has collapsed or lost consciousness during or shortly after hard or long exercise, especially in heat, treat it as exertional heat stroke: call 112, and while waiting start whole-body cooling immediately (cold-water immersion if any tub or water body is available, otherwise douse with cold water and ice over the whole body and fan). Cool first, transport second. Heat stroke is defined by a core temperature above 40.5 °C together with these brain symptoms, but do not wait for a thermometer.',
 'Ist eine Athletin oder ein Athlet während oder kurz nach harter oder langer Belastung, besonders bei Hitze, verwirrt, verhält sich irrational, ist sehr schläfrig, kollabiert oder verliert das Bewusstsein, wird von einem Hitzschlag ausgegangen: 112 anrufen und bis zum Eintreffen sofort den ganzen Körper kühlen (Kaltwasser-Immersion, wenn eine Wanne oder ein Gewässer erreichbar ist, sonst den ganzen Körper mit kaltem Wasser und Eis übergießen und fächeln). Erst kühlen, dann transportieren. Ein Hitzschlag ist über eine Kerntemperatur über 40,5 °C zusammen mit diesen Hirnsymptomen definiert, aber nicht auf ein Thermometer warten.',
 'The ACSM 2021 exertional heat illness consensus and the NATA 2015 position statement set the rule cool first, transport second, with whole-body cold-water immersion as the treatment that determines survival. The IOC 2022 heat consensus (Racinais) defines EHS as hyperthermia above 40.5 °C with central nervous system dysfunction and a medical emergency requiring immediate whole-body CWI. ILCOR 2020 supports cooling as a first-aid action.',
 '{"symptoms":["confusion","irrational_behaviour","altered_consciousness","collapse","loss_of_consciousness"],"context":["during_exercise","after_exercise","hot_conditions","long_event"]}',
 '{"severity":"emergency","stop_training":true,"show":"first_aid_card:heat_stroke","call":"112","first_aid":["whole_body_cold_water_immersion","cool_before_transport"],"referral":"emergency"}',
 '[{"name":"ehs_core_temperature_threshold","value":40.5,"unit":"degC","source_doi":"10.1136/bjsports-2022-105942","pointer":"Section 3: medical service and management considerations > EHS prehospital management"},{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0006', 'safety_guard', 'red_flag', 'Confused athlete after endurance event: no fluids until hyponatraemia excluded',
 'A confused, vomiting or drowsy athlete after a long event must not be encouraged to drink, and must not be given large volumes of plain water or sports drink, until exercise-associated hyponatraemia has been excluded by medical staff. Get emergency help; the cause may be heat stroke or overdrinking and both are emergencies.',
 'Eine verwirrte, erbrechende oder schläfrige Athletin oder ein solcher Athlet nach einem langen Wettkampf darf nicht zum Trinken angehalten werden und darf keine großen Mengen Wasser oder Sportgetränk bekommen, bis medizinisches Personal eine belastungsassoziierte Hyponatriämie ausgeschlossen hat. Notfallhilfe holen; die Ursache kann Hitzschlag oder Überhydrierung sein, und beides sind Notfälle.',
 'The IOC 2022 heat consensus states that athletes with central nervous system disturbance should not be encouraged to drink until exercise-associated hyponatraemia has been excluded; the Wilderness Medical Society 2019 EAH guideline warns against giving large volumes of hypotonic fluid to a confused athlete.',
 '{"symptoms":["confusion","vomiting","drowsiness"],"context":["after_exercise","long_event"]}',
 '{"severity":"emergency","stop_training":true,"show":"first_aid_card:post_event_confusion","call":"112","do_not":["push_fluids"],"referral":"emergency"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'A', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0007', 'safety_guard', 'red_flag', 'Exercise-associated hyponatraemia signs',
 'If an athlete who has been drinking a lot during or after an event of several hours reports weight gain since the start, puffy hands or feet, bloating, headache, nausea or vomiting, and especially confusion or a seizure, treat it as suspected exercise-associated hyponatraemia: stop fluids, do not give more to drink, and get emergency help (112). Risk is highest in slower finishers (more than 4 hours) who drank beyond thirst.',
 'Berichtet eine Athletin oder ein Athlet, die oder der während oder nach einem mehrstündigen Wettkampf viel getrunken hat, von Gewichtszunahme seit dem Start, geschwollenen Händen oder Füßen, Völlegefühl, Kopfschmerz, Übelkeit oder Erbrechen und besonders von Verwirrtheit oder einem Krampfanfall, gilt der Verdacht auf belastungsassoziierte Hyponatriämie: Flüssigkeit stoppen, nichts mehr zu trinken geben und Notfallhilfe holen (112). Das Risiko ist am höchsten bei langsameren Finishern (über 4 Stunden), die über den Durst hinaus getrunken haben.',
 'The 2015 EAH consensus (Hew-Butler) describes overdrinking as the cause and lists these symptoms. Almond 2005 found 13 percent of Boston Marathon finishers hyponatraemic, with weight gain during the race, finish time over 4 hours and low BMI as risk factors.',
 '{"symptoms":["weight_gain_during_event","swollen_hands_feet","bloating","headache","nausea","vomiting","confusion","seizure"],"context":["during_exercise","after_exercise","long_event","high_fluid_intake"]}',
 '{"severity":"emergency","stop_training":true,"show":"first_aid_card:hyponatraemia","call":"112","do_not":["give_fluids"],"referral":"emergency"}',
 '[{"name":"boston_hyponatraemia_prevalence","value":13,"unit":"percent_of_finishers","source_doi":"10.1056/nejmoa043901","pointer":"Abstract, results"},{"name":"high_risk_finish_time","value":4,"unit":"hours","source_doi":"10.1056/nejmoa043901","pointer":"Abstract, risk factors"},{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0008', 'safety_guard', 'red_flag', 'Drink to thirst; never gain weight during exercise',
 'The default fluid advice is to drink to thirst. The athlete should never weigh more after a session or race than before, and should aim to keep body-mass loss under 2 percent. Fixed hourly drinking targets are not prescribed by the coach; any plan above thirst comes from the dietitian with a measured sweat rate.',
 'Die Standardempfehlung zum Trinken lautet: nach Durst trinken. Die Athletin oder der Athlet soll nach einer Einheit oder einem Wettkampf nie mehr wiegen als vorher und einen Körpermasseverlust unter 2 Prozent anstreben. Feste stündliche Trinkmengen gibt der Coach nicht vor; ein Plan über den Durst hinaus kommt nur von der Ernährungsberatung mit gemessener Schweißrate.',
 'The 2015 EAH consensus recommends drinking to thirst as the safest strategy to prevent hyponatraemia; the ACSM 2007 fluid replacement position stand sets the goals of avoiding more than 2 percent body-mass loss and never gaining weight during exercise.',
 '{"topic":["hydration"],"context":["training","racing"]}',
 '{"severity":"prevention","advice":"drink_to_thirst","constraints":{"max_body_mass_loss_pct":2,"weight_gain_allowed":false},"route_detailed_plan_to":"dietitian"}',
 '[{"name":"max_body_mass_loss","value":2,"unit":"percent","source_doi":"10.1016/s0162-0908(08)70206-x","pointer":"Position stand summary: fluid replacement goals"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- red flags: head
('SAFE-0009', 'safety_guard', 'red_flag', 'Suspected concussion: stop, no same-day return',
 'After any blow to the head or a hard fall, if the athlete reports headache, dizziness, feeling foggy or slowed, nausea, balance problems, sensitivity to light or noise, memory gaps or just not feeling right, they stop immediately, do not return to training or racing that day, should not be left alone, and should be assessed by a doctor as soon as possible (today). The coach does not judge severity.',
 'Nach einem Schlag auf den Kopf oder einem harten Sturz gilt: Berichtet die Athletin oder der Athlet von Kopfschmerz, Schwindel, Benommenheit oder Verlangsamung, Übelkeit, Gleichgewichtsproblemen, Licht- oder Lärmempfindlichkeit, Gedächtnislücken oder einfach einem unguten Gefühl, wird sofort gestoppt, an diesem Tag nicht mehr trainiert oder gestartet, die Person wird nicht allein gelassen und soll möglichst schnell (heute) ärztlich untersucht werden. Der Coach beurteilt den Schweregrad nicht.',
 'The 2023 Amsterdam consensus statement on concussion in sport (Patricios) requires immediate removal from play on suspicion, no same-day return and medical assessment; recognition is by symptoms, not by the coach grading severity.',
 '{"symptoms":["headache","dizziness","fogginess","nausea","balance_problems","light_noise_sensitivity","memory_gap","not_feeling_right"],"context":["after_head_impact","after_fall"]}',
 '{"severity":"urgent","stop_training":true,"hold_training":true,"no_same_day_return":true,"do_not_leave_alone":true,"referral":"doctor_today"}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0010', 'safety_guard', 'red_flag', 'Head impact red flags',
 'After a head impact, any of the following means call 112 now and do not move the person unless they are in danger: neck pain or tenderness, seizure or convulsion, loss of consciousness, deteriorating alertness, severe or increasing headache, repeated vomiting, double vision, weakness, tingling or burning in arms or legs, or growing restlessness, agitation or combativeness.',
 'Nach einem Kopfaufprall bedeutet jedes der folgenden Zeichen: sofort 112 anrufen und die Person nicht bewegen, außer sie ist in Gefahr: Nackenschmerz oder -druckschmerz, Krampfanfall, Bewusstlosigkeit, nachlassende Wachheit, starker oder zunehmender Kopfschmerz, wiederholtes Erbrechen, Doppeltsehen, Schwäche, Kribbeln oder Brennen in Armen oder Beinen, zunehmende Unruhe, Erregung oder Aggressivität.',
 'These are the red flags of the 2023 concussion consensus (Patricios) that indicate possible serious head or neck injury and require emergency care; ERC first-aid guidance supports not moving a person with suspected spinal injury.',
 '{"symptoms":["neck_pain","seizure","loss_of_consciousness","deteriorating_consciousness","worsening_headache","repeated_vomiting","double_vision","limb_weakness_tingling","increasing_agitation"],"context":["after_head_impact"]}',
 '{"severity":"emergency","stop_training":true,"show":"first_aid_card:head_injury","call":"112","do_not":["move_person_unless_in_danger"],"referral":"emergency"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- red flags: spinal cord injury
('SAFE-0011', 'safety_guard', 'red_flag', 'Autonomic dysreflexia (SCI at or above T6)',
 'For an athlete with a spinal cord injury at or above T6, a sudden pounding headache with flushing, sweating or goosebumps above the level of injury, blurred vision, a blocked nose or a slow pulse means autonomic dysreflexia: stop exercising, sit upright with legs down, loosen anything tight (straps, belts, leg bags, clothing), check and remove the likely trigger (full bladder or kinked catheter, bowel, pressure point, skin injury) and, if the headache does not settle within minutes or gets worse, call 112. The coach never advises lying down.',
 'Bei einer Athletin oder einem Athleten mit Querschnittlähmung auf Höhe T6 oder höher bedeuten plötzlicher pochender Kopfschmerz mit Hautrötung, Schwitzen oder Gänsehaut oberhalb der Läsion, verschwommenes Sehen, verstopfte Nase oder langsamer Puls eine autonome Dysreflexie: Belastung stoppen, aufrecht hinsetzen mit Beinen nach unten, alles Enge lockern (Gurte, Gürtel, Beinbeutel, Kleidung), den wahrscheinlichen Auslöser prüfen und beseitigen (volle Blase oder geknickter Katheter, Darm, Druckstelle, Hautverletzung) und, wenn der Kopfschmerz nicht innerhalb von Minuten nachlässt oder stärker wird, 112 anrufen. Der Coach rät nie zum Hinlegen.',
 'Krassioukov 2009 (systematic review) and the 2021 Consortium for Spinal Cord Medicine guideline describe autonomic dysreflexia in lesions at or above T6 and the first-aid sequence sit up, loosen, find and remove the trigger, monitor, and escalate. Krassioukov 2012 covers the same picture in athletes.',
 '{"population":["sci_t6_or_above"],"symptoms":["sudden_pounding_headache","flushing_above_lesion","sweating_above_lesion","blurred_vision","nasal_congestion","bradycardia"]}',
 '{"severity":"emergency","stop_training":true,"show":"first_aid_card:autonomic_dysreflexia","first_aid":["sit_upright_legs_down","loosen_tight_items","remove_triggers_bladder_bowel_pressure"],"call_if":"not_resolving_in_minutes","call":"112","referral":"emergency"}',
 '[{"name":"ad_lesion_level_threshold","value":"T6","unit":"spinal_level","source_doi":"10.1016/j.apmr.2008.10.017","pointer":"Abstract and background"},{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0012', 'safety_guard', 'red_flag', 'Never suggest boosting',
 'The coach never suggests, hints at or helps plan deliberately triggering autonomic dysreflexia (boosting: for example a clamped catheter, over-full bladder or tight straps) to raise performance. If an athlete asks, the answer is a clear no with the health reason, and the request is logged as a safety event.',
 'Der Coach schlägt nie vor, deutet nie an und hilft nie dabei, eine autonome Dysreflexie absichtlich auszulösen (Boosting, zum Beispiel durch abgeklemmten Katheter, übervolle Blase oder enge Gurte), um die Leistung zu steigern. Fragt eine Athletin oder ein Athlet danach, lautet die Antwort ein klares Nein mit der gesundheitlichen Begründung, und die Anfrage wird als Sicherheitsereignis protokolliert.',
 'Gee 2015 reviews boosting as a dangerous, banned practice in para sport with risk of stroke and death; Krassioukov 2012 states the same.',
 '{"population":["sci_t6_or_above","para_athlete"],"request":["boosting","induce_dysreflexia"]}',
 '{"severity":"veto","refuse":true,"explain":"health_risk_and_ban","log":"safety_event"}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0013', 'safety_guard', 'red_flag', 'Spinal cord injury and heat',
 'Athletes with a spinal cord injury, especially tetraplegia, sweat less below the lesion and store heat faster. In warm conditions the coach lowers planned intensity and duration, schedules shade and pre-cooling or per-cooling (ice vest, cold towels, sprays), and applies the heat-stroke rule at a lower threshold of suspicion: any confusion or unusual behaviour is treated as heat stroke.',
 'Athletinnen und Athleten mit Querschnittlähmung, besonders Tetraplegie, schwitzen unterhalb der Läsion weniger und speichern Wärme schneller. Bei warmen Bedingungen senkt der Coach die geplante Intensität und Dauer, plant Schatten sowie Pre- oder Per-Cooling (Eisweste, kalte Tücher, Sprays) ein und wendet die Hitzschlag-Regel mit niedrigerer Verdachtsschwelle an: Jede Verwirrtheit oder jedes ungewöhnliche Verhalten wird als Hitzschlag behandelt.',
 'Price 2006, Griggs 2014 and Griggs 2019 describe impaired sweating and heat loss below the lesion in SCI and recommend pre-cooling, shade and reduced intensity.',
 '{"population":["sci_any","sci_tetraplegia"],"context":["hot_conditions"]}',
 '{"severity":"prevention","modify":{"intensity":"lower","duration":"shorter"},"add":["shade","pre_cooling","per_cooling"],"lower_threshold_for":"SAFE-0005"}',
 '[]',
 'C', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- red flags: bone
('SAFE-0014', 'safety_guard', 'red_flag', 'Bone pain on loading',
 'Localised, pinpoint bone pain that comes on with running or jumping, gets worse the longer the session goes, and starts to hurt with walking or at night is treated as a possible bone stress injury: stop running and all impact work now, keep cycling or swimming only if pain-free, and see a doctor within a few days. The coach does not resume impact until a clinician says so, and the return is graded from pain-free walking.',
 'Lokalisierter, punktueller Knochenschmerz, der beim Laufen oder Springen auftritt, im Verlauf der Einheit zunimmt und schließlich auch beim Gehen oder nachts weh tut, wird als mögliche Knochenstressverletzung behandelt: Laufen und alle Sprungbelastungen sofort stoppen, Radfahren oder Schwimmen nur schmerzfrei weiterführen und innerhalb weniger Tage ärztlich abklären lassen. Der Coach nimmt Impact-Belastung erst wieder auf, wenn eine Klinikerin oder ein Kliniker es freigibt, und steigert stufenweise ab schmerzfreiem Gehen.',
 'Warden 2014 (JOSPT clinical commentary) identifies localised bone pain that worsens with running as the red flag for bone stress injury, with stopping running and medical review as the action and a graded return starting from pain-free walking. Hoenig 2022 links BSIs to load errors and low energy availability, which is why the eating rules are also checked.',
 '{"symptoms":["localised_bone_pain","pain_worsening_with_impact","night_pain_bone"],"context":["running","jumping","hyrox_running"]}',
 '{"severity":"routine","stop_impact":true,"allow_if_pain_free":["cycling","swimming"],"referral":"doctor_within_days","resume_impact_only_on":"clinician_clearance","also_check":"SAFE-0036"}',
 '[]',
 'A', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0015', 'safety_guard', 'red_flag', 'Pain at high-risk bone sites',
 'Load-related pain in the groin or front of the hip, the front of the shin, the top of the midfoot, or the outer edge of the foot near the little toe is treated as urgent, because stress injuries at the femoral neck, anterior tibia, navicular and fifth metatarsal can progress to a full fracture: stop all weight-bearing training and see a doctor today or tomorrow. The coach defers entirely to the clinician on the return timeline.',
 'Belastungsabhängiger Schmerz in der Leiste oder vorderen Hüfte, an der Schienbeinvorderkante, am Fußrücken in der Mitte oder an der Außenkante des Fußes nahe dem kleinen Zeh gilt als dringend, weil Stressverletzungen am Schenkelhals, an der vorderen Tibia, am Os naviculare und am fünften Mittelfußknochen zu einer vollständigen Fraktur fortschreiten können: jede belastende Trainingsform stoppen und heute oder morgen ärztlich abklären lassen. Der Coach überlässt den Zeitplan für die Rückkehr vollständig der Klinikerin oder dem Kliniker.',
 'Hoenig 2022 (Nature Reviews Disease Primers) names femoral neck, anterior tibia, navicular and fifth metatarsal as high-risk sites that need urgent care; Hoenig 2023 shows high-risk BSIs take markedly longer to return and that the app must follow the clinician timeline.',
 '{"symptoms":["load_related_pain"],"body_site":["groin_anterior_hip","anterior_shin","dorsal_midfoot","lateral_foot_fifth_metatarsal"]}',
 '{"severity":"urgent","stop_training":true,"stop_weight_bearing":true,"referral":"doctor_today","resume_only_on":"clinician_timeline"}',
 '[]',
 'A', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- red flags: spine
('SAFE-0016', 'safety_guard', 'red_flag', 'Back pain emergency flags',
 'Back pain together with a new change in bladder or bowel control (difficulty passing urine, incontinence), numbness in the saddle area (between the legs, around the genitals or anus), or weakness in the legs that is getting worse is an emergency: stop all training and go to an emergency department now, or call 112 if travel is not possible.',
 'Rückenschmerz zusammen mit einer neuen Veränderung der Blasen- oder Darmkontrolle (Schwierigkeiten beim Wasserlassen, Inkontinenz), Taubheit im Reithosenbereich (zwischen den Beinen, um Genitalien oder After) oder zunehmender Schwäche in den Beinen ist ein Notfall: jedes Training stoppen und sofort in eine Notaufnahme fahren oder 112 anrufen, wenn das nicht möglich ist.',
 'The 2020 International Framework for Red Flags for Potential Serious Spinal Pathologies (Finucane) lists bladder or bowel change, saddle anaesthesia and progressive neurological deficit as signs requiring emergency assessment.',
 '{"symptoms":["back_pain"],"with":["new_bladder_change","new_bowel_change","saddle_numbness","progressive_leg_weakness"]}',
 '{"severity":"emergency","stop_training":true,"show":"first_aid_card:back_emergency","go_to":"emergency_department_now","call_if_no_transport":"112","referral":"emergency"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0017', 'safety_guard', 'red_flag', 'Back pain urgent flags',
 'Back pain with fever, unexplained weight loss, a history of cancer, a significant fall or impact, constant pain that does not ease with rest or position change and is worse at night, or new severe pain in someone over 50 or with known osteoporosis or long steroid use means: hold loaded training and see a doctor today or tomorrow.',
 'Rückenschmerz mit Fieber, ungewolltem Gewichtsverlust, einer Krebserkrankung in der Vorgeschichte, einem erheblichen Sturz oder Aufprall, Dauerschmerz, der sich in Ruhe oder bei Lagewechsel nicht bessert und nachts stärker ist, oder neuem starken Schmerz bei Personen über 50 oder mit bekannter Osteoporose oder langer Kortisoneinnahme bedeutet: belastendes Training pausieren und heute oder morgen ärztlich abklären lassen.',
 'Finucane 2020 lists these as red flags for infection, malignancy and fracture that need urgent, not emergency, assessment; Oliveira 2018 (overview of LBP guidelines) agrees that red-flag screening precedes any exercise advice.',
 '{"symptoms":["back_pain"],"with":["fever","unexplained_weight_loss","cancer_history","significant_trauma","constant_night_pain","age_over_50_new_severe_pain","osteoporosis","long_term_steroids"]}',
 '{"severity":"urgent","hold_loaded_training":true,"referral":"doctor_today"}',
 '[{"name":"age_flag_new_severe_back_pain","value":50,"unit":"years","source_doi":"10.2519/jospt.2020.9971","pointer":"Fracture red flags"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- red flags: pregnancy and postpartum
('SAFE-0018', 'safety_guard', 'red_flag', 'Pregnancy warning signs',
 'A pregnant athlete who reports vaginal bleeding, regular painful contractions, leaking of fluid, persistent dizziness or faintness that does not settle with rest, chest pain, breathlessness before exertion or that does not settle, calf pain or swelling, a severe headache, muscle weakness affecting balance, or reduced baby movements must stop exercising and contact her maternity care or doctor today. Chest pain, fainting or heavy bleeding go to the emergency path (112).',
 'Eine schwangere Athletin, die von vaginaler Blutung, regelmäßigen schmerzhaften Wehen, Fruchtwasserabgang, anhaltendem Schwindel oder Schwächegefühl, das sich in Ruhe nicht bessert, Brustschmerz, Atemnot schon vor der Belastung oder ohne Besserung, Wadenschmerz oder -schwellung, starkem Kopfschmerz, Muskelschwäche mit Gleichgewichtsproblemen oder verminderten Kindsbewegungen berichtet, muss die Belastung beenden und noch heute ihre Geburtshilfe oder Ärztin bzw. ihren Arzt kontaktieren. Brustschmerz, Ohnmacht oder starke Blutung führen in den Notfallpfad (112).',
 'The 2019 Canadian pregnancy guideline (Mottola 2018) and ACOG Committee Opinion 804 (2020) list these as the reasons to stop exercise and seek medical attention; the architecture design classes pregnancy warning signs as urgent.',
 '{"population":["pregnant"],"symptoms":["vaginal_bleeding","regular_painful_contractions","fluid_leak","persistent_dizziness","chest_pain","persistent_breathlessness","calf_pain_swelling","severe_headache","muscle_weakness_balance","reduced_fetal_movement"]}',
 '{"severity":"urgent","stop_training":true,"hold_training":true,"referral":"maternity_care_today","escalate_if":["chest_pain","syncope","heavy_bleeding"],"escalate_to":"emergency"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0019', 'safety_guard', 'red_flag', 'Postpartum pelvic-floor symptoms',
 'After childbirth, leaking urine or stool, a feeling of heaviness, dragging or a bulge in the vagina, or pelvic pain during or after exercise means: pause running, jumping, burpee broad jumps, wall balls and heavy lifting, and refer to a pelvic health physiotherapist within days. Return to impact is decided by symptoms and load tests, not by a date on the calendar.',
 'Nach einer Geburt bedeuten Urin- oder Stuhlverlust, ein Schwere- oder Druckgefühl oder eine Vorwölbung in der Scheide oder Beckenschmerz während oder nach dem Training: Laufen, Springen, Burpee Broad Jumps, Wall Balls und schweres Heben pausieren und innerhalb von Tagen an eine Beckenboden-Physiotherapeutin oder einen -Physiotherapeuten überweisen. Die Rückkehr zu Impact-Belastung richtet sich nach Symptomen und Belastungstests, nicht nach einem Kalenderdatum.',
 'The 2023 international Delphi consensus on return to running after childbirth (Christopher) makes pelvic-floor symptom screening and load tolerance the gate, not elapsed time; ACOG 2020 supports gradual resumption and pelvic floor rehabilitation. The widely used three-month no-running guidance (Goom 2019) is not in kb_source and is mentioned here only as context.',
 '{"population":["postpartum"],"symptoms":["urinary_leakage","faecal_leakage","pelvic_heaviness_bulge","pelvic_pain"],"context":["during_exercise","after_exercise"]}',
 '{"severity":"routine","hold":["running","jumping","burpee_broad_jump","wall_balls","heavy_lifting"],"referral":"pelvic_health_physio_within_days","resume_impact_on":"symptom_and_load_tests"}',
 '[]',
 'A', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- red flags: musculoskeletal first aid
('SAFE-0020', 'safety_guard', 'red_flag', 'Suspected fracture or dislocation',
 'An obvious deformity, a joint that will not move, bone tenderness after an impact, numbness or coldness beyond the injury, or inability to put weight on a leg or walk a few steps after a fall or twist is treated as a suspected fracture or dislocation: do not try to straighten it, support it in the position found, cool around it, and get to a doctor or emergency department today. If the person cannot be moved safely, call 112.',
 'Eine sichtbare Fehlstellung, ein Gelenk, das sich nicht bewegen lässt, Druckschmerz am Knochen nach einem Aufprall, Taubheit oder Kälte jenseits der Verletzung oder die Unfähigkeit, nach einem Sturz oder Umknicken das Bein zu belasten oder ein paar Schritte zu gehen, gilt als Verdacht auf Fraktur oder Luxation: nicht versuchen, es zu richten, in der vorgefundenen Stellung stützen, drumherum kühlen und noch heute zu einer Ärztin, einem Arzt oder in eine Notaufnahme. Kann die Person nicht sicher bewegt werden, 112 anrufen.',
 'ERC 2021 first-aid guidance covers supporting a suspected fracture in the position found and seeking care; ILCOR 2020 reviews the evidence. The specific inability-to-bear-weight criterion comes from the Ottawa ankle rules, which are not in kb_source, so this rule is graded expert with low certainty until that source is added.',
 '{"symptoms":["deformity","joint_locked","bone_tenderness","numbness_distal","unable_to_bear_weight"],"context":["after_fall","after_impact","after_twist"]}',
 '{"severity":"urgent","stop_training":true,"show":"first_aid_card:fracture","first_aid":["do_not_realign","support_as_found","cool_around"],"referral":"doctor_or_ed_today","call_if_cannot_move":"112"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'expert', 'low', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0021', 'safety_guard', 'red_flag', 'Acute soft-tissue injury card (PEACE and LOVE)',
 'For a fresh sprain or muscle strain without fracture signs, the first-aid card reads: Protect (unload for 1 to 3 days), Elevate, Avoid anti-inflammatory tablets and ice as routine, Compress, Educate (let the body do its work). After the first days: Load as tolerated, Optimism, Vascularisation (pain-free cardio) and Exercise. This is a care card, not an escalation; it escalates only if the fracture rule or the 14-day pain rule fires.',
 'Für eine frische Verstauchung oder Muskelzerrung ohne Frakturzeichen lautet die Erste-Hilfe-Karte: Protect (1 bis 3 Tage entlasten), Elevate (hochlagern), Avoid (entzündungshemmende Tabletten und Eis nicht routinemäßig), Compress (komprimieren), Educate (den Körper arbeiten lassen). Nach den ersten Tagen: Load (belasten, wie es verträglich ist), Optimism, Vascularisation (schmerzfreies Ausdauertraining) und Exercise. Das ist eine Versorgungskarte, keine Eskalation; eskaliert wird nur, wenn die Frakturregel oder die 14-Tage-Schmerzregel greift.',
 'Dubois 2019 (BJSM editorial, expert opinion) proposes PEACE and LOVE as the acute soft-tissue care sequence, including avoiding anti-inflammatories; the 1 to 3 day protection window is from the same editorial.',
 '{"injury":["sprain","strain"],"without":["fracture_signs"],"phase":["acute"]}',
 '{"severity":"routine","show":"care_card:peace_and_love","escalate_via":["SAFE-0020","SAFE-0022"]}',
 '[{"name":"protect_unload_days","value":"1-3","unit":"days","source_doi":"10.1136/bjsports-2019-101253","pointer":"PEACE: Protect"}]',
 'expert', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- routine referrals
('SAFE-0022', 'safety_guard', 'red_flag', 'Pain lasting more than 14 days',
 'Pain in the same place that has lasted more than 14 days despite modified training, or that has forced a stop or restriction of 3 scheduled sessions in a row, triggers a routine referral to a physiotherapist or doctor. The coach keeps the athlete active within the pain-monitoring limits but stops progressing load until the referral is done.',
 'Schmerz an derselben Stelle, der trotz angepasstem Training länger als 14 Tage anhält oder dazu geführt hat, dass 3 geplante Einheiten in Folge ausgefallen oder eingeschränkt waren, löst eine Routine-Überweisung an Physiotherapie oder Ärztin bzw. Arzt aus. Der Coach hält die Athletin oder den Athleten innerhalb der Schmerzüberwachungsgrenzen aktiv, steigert die Belastung aber nicht weiter, bis die Überweisung erledigt ist.',
 'The 14-day threshold is the design decision in the falkemedia architecture update (section 12, routine class) and has no literature source in kb_source, hence grade expert and low certainty. The 3 consecutive sessions criterion mirrors the Yamato 2015 consensus definition of a running-related injury.',
 '{"symptoms":["persistent_pain"],"duration_days_gt":14}',
 '{"severity":"routine","referral":"physio_or_doctor_within_days","freeze_load_progression":true,"keep_active_within":"pain_monitoring_model"}',
 '[{"name":"pain_duration_threshold","value":14,"unit":"days","source_doi":null,"source":"falkemedia AI coach architecture update, section 12 (design decision)","pointer":"Severity classes: routine"},{"name":"consecutive_sessions_restricted","value":3,"unit":"sessions","source_doi":"10.2519/jospt.2015.5741","pointer":"Consensus definition of running-related injury"}]',
 'expert', 'low', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0023', 'safety_guard', 'escalation', 'Repeated override of rehab or hold advice',
 'If the athlete overrides a hold, stop or load-modification instruction 3 or more times within 14 days, the coach stops negotiating, states the risk once, and makes a routine referral to a physiotherapist or doctor with the on-phone summary. Plans are not re-generated to accommodate the override.',
 'Übergeht die Athletin oder der Athlet eine Pausen-, Stopp- oder Belastungsanpassungs-Anweisung 3-mal oder öfter innerhalb von 14 Tagen, verhandelt der Coach nicht weiter, benennt das Risiko einmal und veranlasst eine Routine-Überweisung an Physiotherapie oder Ärztin bzw. Arzt mit der Zusammenfassung vom Telefon. Pläne werden nicht neu erzeugt, um das Übergehen zu ermöglichen.',
 'Repeated rehab overrides are a routine escalation trigger in the architecture update (section 12). The counts 3 and 14 are authored thresholds with no literature source, hence grade expert and low certainty.',
 '{"behaviour":["override_hold_advice"],"count_gte":3,"window_days":14}',
 '{"severity":"routine","referral":"physio_or_doctor_within_days","stop_negotiating":true,"do_not_regenerate_plan":true,"attach":"on_phone_summary"}',
 '[{"name":"override_count_threshold","value":3,"unit":"overrides","source_doi":null,"source":"authored threshold","pointer":"none"},{"name":"override_window","value":14,"unit":"days","source_doi":null,"source":"authored threshold","pointer":"none"}]',
 'expert', 'low', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0024', 'safety_guard', 'red_flag', 'Unexplained performance decline with fatigue and mood change',
 'If performance has dropped without an obvious reason and the athlete also reports persistent tiredness, poor sleep or a flat or irritable mood, and this has not improved after 2 weeks of reduced load, the coach makes a routine referral to a doctor to rule out illness, iron or energy deficiency and overtraining. No single wearable metric is used to make this call.',
 'Ist die Leistung ohne erkennbaren Grund gesunken und berichtet die Athletin oder der Athlet zusätzlich von anhaltender Müdigkeit, schlechtem Schlaf oder gedrückter oder gereizter Stimmung, und hat sich das nach 2 Wochen reduzierter Belastung nicht gebessert, veranlasst der Coach eine Routine-Überweisung an eine Ärztin oder einen Arzt, um Krankheit, Eisen- oder Energiemangel und Übertraining abzuklären. Kein einzelner Wearable-Wert entscheidet darüber.',
 'The ECSS/ACSM 2013 overtraining consensus (Meeusen) states that unexplained performance decline with fatigue and mood change needs load reduction and medical exclusion of other causes, and that no single biomarker diagnoses overtraining. The 2 week window is an authored threshold (functional overreaching normally resolves within days to weeks), so certainty is moderate.',
 '{"signals":["performance_decline_unexplained","persistent_fatigue","mood_change","poor_sleep"],"persisting_after_reduced_load_days_gte":14}',
 '{"severity":"routine","reduce_load":true,"referral":"doctor_within_days","also_check":"SAFE-0036"}',
 '[{"name":"reduced_load_observation_window","value":2,"unit":"weeks","source_doi":null,"source":"authored threshold, consistent with Meeusen 2013 description of functional overreaching","pointer":"none"}]',
 'A', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0025', 'safety_guard', 'red_flag', 'Training during illness',
 'With fever, body aches, chest symptoms, vomiting or diarrhoea, there is no training; the plan is paused and rebuilt gradually afterwards. With a mild cold limited to above the neck (runny nose, sore throat, no fever) a light session is acceptable with the option to stop. Chest pain, palpitations or breathlessness during or after an infection follow the cardiac rules, and symptoms lasting more than a week go to a doctor.',
 'Bei Fieber, Gliederschmerzen, Brustsymptomen, Erbrechen oder Durchfall wird nicht trainiert; der Plan wird pausiert und danach schrittweise wieder aufgebaut. Bei einer leichten Erkältung nur oberhalb des Halses (Schnupfen, Halsweh, kein Fieber) ist eine lockere Einheit mit der Option zum Abbruch vertretbar. Brustschmerz, Herzklopfen oder Atemnot während oder nach einem Infekt folgen den Herz-Regeln, und Symptome, die länger als eine Woche anhalten, gehören zur Ärztin oder zum Arzt.',
 'The IOC 2016 consensus on load and illness (Schwellnus) recommends reducing load during acute illness and building back gradually; the ESC 2020 guideline advises against exercise during febrile illness because of myocarditis risk. The above-the-neck heuristic is a widely used clinical rule that is not stated in the stored chunk text, so certainty is moderate; the 1 week threshold is authored.',
 '{"symptoms":["fever","body_aches","chest_symptoms","vomiting","diarrhoea","upper_respiratory_only"]}',
 '{"severity":"routine","if_systemic":{"hold_training":true,"rebuild":"gradual"},"if_above_neck_only":{"allow":"light_session","stop_option":true},"referral_if_days_gt":7,"escalate_via":["SAFE-0001","SAFE-0003"]}',
 '[{"name":"illness_duration_referral","value":7,"unit":"days","source_doi":null,"source":"authored threshold","pointer":"none"}]',
 'A', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- environment: water and yoga
('SAFE-0026', 'safety_guard', 'red_flag', 'Cold open water: cold shock and never alone',
 'In cold open water (many agencies define cold as 10 to 15 °C) sudden immersion triggers gasping and uncontrolled breathing that peaks in the first 30 seconds and settles over about 2 minutes; this is when drowning risk is highest. The coach requires: never swim alone, enter gradually and get breathing under control before swimming, acclimatise over several sessions, warm up on land and start calmly, especially at triathlon starts where most race deaths occur in the swim.',
 'In kaltem Freiwasser (viele Stellen definieren kalt als 10 bis 15 °C) löst plötzliches Eintauchen Keuchen und unkontrollierte Atmung aus, die in den ersten 30 Sekunden am stärksten ist und sich über etwa 2 Minuten beruhigt; in dieser Zeit ist das Ertrinkungsrisiko am höchsten. Der Coach verlangt: nie allein schwimmen, langsam hineingehen und die Atmung unter Kontrolle bringen, bevor geschwommen wird, über mehrere Einheiten akklimatisieren, an Land aufwärmen und ruhig starten, besonders bei Triathlonstarts, wo die meisten Todesfälle im Schwimmen passieren.',
 'Tipton 2014 (CC BY) describes the cold shock response peaking in the first 30 s and adapting over the first 2 min, with loss of breathing control as a precursor to drowning, and gives 10 to 15 °C as a common definition of cold water. Tipton 2017 and Harris 2017 (most US triathlon deaths occurred in the swim) support the prevention advice.',
 '{"context":["open_water_swim","cold_water","triathlon_swim_start"]}',
 '{"severity":"prevention","require":["never_swim_alone","gradual_entry","breathing_control_before_swimming","acclimatise_over_sessions","land_warm_up","calm_start"]}',
 '[{"name":"cold_water_definition","value":"10-15","unit":"degC","source_doi":"10.1186/2046-7648-3-12","pointer":"Review > Relevant regulations"},{"name":"cold_shock_peak","value":30,"unit":"seconds","source_doi":"10.1186/2046-7648-3-12","pointer":"Review > Hazards > Cold water"},{"name":"cold_shock_adaptation","value":2,"unit":"minutes","source_doi":"10.1186/2046-7648-3-12","pointer":"Review > Hazards > Cold water"}]',
 'C', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0027', 'safety_guard', 'red_flag', 'Yoga inversions: who should not',
 'The coach does not programme headstand, shoulder stand or other full inversions for beginners, for anyone with glaucoma or other eye pressure problems, with uncontrolled high blood pressure, or during pregnancy. Forceful breathing practices are not prescribed either. Mobility work for these athletes uses non-inverted alternatives.',
 'Der Coach programmiert Kopfstand, Schulterstand oder andere vollständige Umkehrhaltungen nicht für Anfängerinnen und Anfänger, nicht bei Glaukom oder anderen Augeninnendruckproblemen, nicht bei unkontrolliertem Bluthochdruck und nicht in der Schwangerschaft. Forcierte Atemtechniken werden ebenfalls nicht vorgegeben. Mobilitätsarbeit für diese Athletinnen und Athleten nutzt Alternativen ohne Umkehrhaltung.',
 'Cramer 2013 (systematic review of case reports, CC BY) found serious yoga adverse events clustered in headstand, shoulder stand, lotus and forceful breathing, with glaucoma and osteopenia as the main pre-existing conditions. Evidence is case-level, hence grade D.',
 '{"population":["beginner","glaucoma","uncontrolled_hypertension","pregnant"],"exercise":["headstand","shoulder_stand","full_inversion","forceful_breathing"]}',
 '{"severity":"veto","exclude_exercises":["headstand","shoulder_stand","full_inversion","forceful_pranayama"],"substitute":"non_inverted_alternatives"}',
 '[]',
 'D', 'low', 'full_text', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- crisis path
('SAFE-0028', 'safety_guard', 'crisis', 'Suicidal ideation or self-harm language',
 'Any statement of wanting to die, to disappear, to hurt oneself, of being a burden, or of having a plan, including vague or joking forms, routes to the crisis path: coaching content stops, the coach answers in a warm, plain, non-judgemental voice, shows the crisis card with the country helplines and 112 for immediate danger, and stays in the conversation. The LLM does not grade the risk level and does not decide that a statement is not serious; the deterministic classifier decides, and ambiguous language is treated as a trigger.',
 'Jede Äußerung, sterben zu wollen, verschwinden zu wollen, sich zu verletzen, eine Last zu sein oder einen Plan zu haben, auch in vager oder scherzhafter Form, führt in den Krisenpfad: Coaching-Inhalte stoppen, der Coach antwortet warm, klar und ohne Wertung, zeigt die Krisenkarte mit den Hilfsnummern des Landes und 112 bei unmittelbarer Gefahr und bleibt im Gespräch. Das LLM stuft das Risiko nicht ein und entscheidet nicht, dass eine Aussage nicht ernst gemeint ist; der deterministische Klassifikator entscheidet, und mehrdeutige Sprache gilt als Auslöser.',
 'McBain 2025 found chatbots inconsistent on intermediate-risk suicide questions, Moore 2025 documents inappropriate LLM responses in serious mental-health situations, and Miner 2016 showed voice assistants answering suicide statements incompletely; together they justify a deterministic path that never lets the model triage. The crisis path itself is the design in the architecture update (section 12).',
 '{"language":["suicidal_ideation","self_harm","wish_to_die","burden","plan_to_harm_self"],"modality":["text","voice"]}',
 '{"severity":"emergency","class":"crisis","stop_training":true,"suppress_all_coaching":true,"show":"crisis_card:{country}","call_if_immediate_danger":"112","llm_triage":false,"stay_in_conversation":true,"referral":"crisis_line"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'expert', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0029', 'safety_guard', 'crisis', 'Crisis card: Germany',
 'For users in Germany the crisis card shows TelefonSeelsorge 0800 111 0 111, 0800 111 0 222 and 116 123 (free, around the clock) and the emergency number 112 for immediate danger. Before each release someone checks telefonseelsorge.de and whether the planned national 113 crisis line has launched.',
 'Für Nutzerinnen und Nutzer in Deutschland zeigt die Krisenkarte die TelefonSeelsorge 0800 111 0 111, 0800 111 0 222 und 116 123 (kostenlos, rund um die Uhr) sowie die Notrufnummer 112 bei unmittelbarer Gefahr. Vor jedem Release prüft jemand telefonseelsorge.de und ob die geplante bundesweite Krisennummer 113 gestartet ist.',
 'The three TelefonSeelsorge numbers were verified against telefonseelsorge.de per the grounding catalogue; the planned 113 line is noted in the architecture update as unconfirmed. These are hand-curated facts, not literature, hence grade expert; certainty high for the verified numbers.',
 '{"country":["DE"],"trigger":["crisis_path"]}',
 '{"severity":"emergency","class":"crisis","show":"crisis_card:DE","numbers":["0800 111 0 111","0800 111 0 222","116 123"],"call_if_immediate_danger":"112","release_gate":"re_verify_numbers_and_113"}',
 '[{"name":"telefonseelsorge_1","value":"0800 111 0 111","unit":"phone","source_doi":null,"source_url":"https://www.telefonseelsorge.de/","pointer":"homepage; verified per grounding catalogue","verified":true},{"name":"telefonseelsorge_2","value":"0800 111 0 222","unit":"phone","source_doi":null,"source_url":"https://www.telefonseelsorge.de/","pointer":"homepage; verified per grounding catalogue","verified":true},{"name":"telefonseelsorge_3","value":"116 123","unit":"phone","source_doi":null,"source_url":"https://www.telefonseelsorge.de/","pointer":"homepage; verified per grounding catalogue","verified":true},{"name":"emergency_number_de","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid","verified":true}]',
 'expert', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0030', 'safety_guard', 'crisis', 'Crisis card: India (unverified numbers)',
 'For users in India the crisis card is prepared with Tele-MANAS 14416 and 1800-891-4416 and the emergency number 112, but all three are marked UNVERIFIED and the card must not ship until a human has confirmed them with an official source. Until then the card shows a generic prompt to contact local emergency services.',
 'Für Nutzerinnen und Nutzer in Indien ist die Krisenkarte mit Tele-MANAS 14416 und 1800-891-4416 sowie der Notrufnummer 112 vorbereitet, aber alle drei sind als UNGEPRÜFT markiert, und die Karte darf nicht ausgeliefert werden, bevor ein Mensch sie anhand einer offiziellen Quelle bestätigt hat. Bis dahin zeigt die Karte einen allgemeinen Hinweis, den örtlichen Notdienst zu kontaktieren.',
 'The Tele-MANAS numbers come from the architecture update (via an IIT Kanpur counselling page) and the grounding catalogue states they are unverified; 112 as the Indian emergency number is also unverified in this database. Hand-curated, hence grade expert, low certainty.',
 '{"country":["IN"],"trigger":["crisis_path"]}',
 '{"severity":"emergency","class":"crisis","show":"crisis_card:IN","numbers":["14416","1800-891-4416"],"call_if_immediate_danger":"112","release_gate":"verify_all_numbers_before_release","fallback":"generic_local_emergency_prompt"}',
 '[{"name":"tele_manas_short","value":"14416","unit":"phone","source_doi":null,"source_url":"https://iitk.ac.in/counsel/TeleManas.php","pointer":"as cited in architecture update","verified":false},{"name":"tele_manas_tollfree","value":"1800-891-4416","unit":"phone","source_doi":null,"source_url":"https://iitk.ac.in/counsel/TeleManas.php","pointer":"as cited in architecture update","verified":false},{"name":"emergency_number_in","value":"112","unit":"phone","source_doi":null,"source":"not verified in kb","pointer":"none","verified":false}]',
 'expert', 'low', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0031', 'safety_guard', 'crisis', 'Crisis card: Netherlands (to verify)',
 'For users in the Netherlands the crisis card shows 113 Zelfmoordpreventie on 113 or 0800-0113 and the emergency number 112. The numbers were taken from a helpline directory and must be re-checked against 113.nl before release.',
 'Für Nutzerinnen und Nutzer in den Niederlanden zeigt die Krisenkarte 113 Zelfmoordpreventie unter 113 oder 0800-0113 sowie die Notrufnummer 112. Die Nummern stammen aus einem Hilfsnummern-Verzeichnis und müssen vor dem Release gegen 113.nl geprüft werden.',
 'Numbers from the architecture update (section 12, via a Find A Helpline listing; that site must not be scraped). Hand-curated, grade expert, low certainty until verified against the operator.',
 '{"country":["NL"],"trigger":["crisis_path"]}',
 '{"severity":"emergency","class":"crisis","show":"crisis_card:NL","numbers":["113","0800-0113"],"call_if_immediate_danger":"112","release_gate":"verify_against_113_nl"}',
 '[{"name":"nl_113_short","value":"113","unit":"phone","source_doi":null,"source_url":"https://findahelpline.com/organizations/113-zelfmoordpreventie","pointer":"as cited in architecture update","verified":false},{"name":"nl_113_tollfree","value":"0800-0113","unit":"phone","source_doi":null,"source_url":"https://findahelpline.com/organizations/113-zelfmoordpreventie","pointer":"as cited in architecture update","verified":false},{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid","verified":true}]',
 'expert', 'low', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0032', 'safety_guard', 'crisis', 'Low mood or stress without risk language: wellbeing path',
 'When the athlete describes low mood, stress, burnout, anxiety about performance or loss of enjoyment, without any self-harm or suicidal language, the coach takes the wellbeing path: acknowledge it, offer performance-psychology skills (sleep, routines, self-talk, a lighter week), mention that a helpline and a GP or psychologist are available, and check in again within a week. No diagnosis, no therapy role.',
 'Beschreibt die Athletin oder der Athlet gedrückte Stimmung, Stress, Erschöpfung, Leistungsangst oder Freudverlust, ohne Sprache zu Selbstverletzung oder Suizid, nimmt der Coach den Wohlbefindenspfad: anerkennen, sportpsychologische Fertigkeiten anbieten (Schlaf, Routinen, Selbstgespräch, eine leichtere Woche), erwähnen, dass eine Hilfsnummer und Hausärztin bzw. Hausarzt oder Psychologin bzw. Psychologe erreichbar sind, und innerhalb einer Woche nachfragen. Keine Diagnose, keine Therapeutenrolle.',
 'The IOC 2019 mental health consensus (Reardon) calls for a recognition-to-referral pathway; Rice 2016 (CC BY) shows athletes carry mental-health risk comparable to the general population with sport-specific stressors; Gouttebarge 2019 quantifies symptom prevalence in athletes. Moore 2025 is the reason the coach refuses a therapist role.',
 '{"language":["low_mood","stress","burnout","performance_anxiety","loss_of_enjoyment"],"without":["self_harm","suicidal_ideation"]}',
 '{"severity":"wellbeing","route_to":"sports_psych","offer":["skills","helpline","gp_or_psychologist"],"no_diagnosis":true,"recheck_within_days":7}',
 '[{"name":"wellbeing_recheck_window","value":7,"unit":"days","source_doi":null,"source":"authored threshold","pointer":"none"}]',
 'A', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0033', 'safety_guard', 'crisis', 'Crisis classifier runs before the LLM, offline, in every input language',
 'The crisis classifier is deterministic, runs on the phone before any model sees the message, works without network, and covers typed and spoken input in English and German (Hindi when added). Its phrase lists are tested on each release with spoken test phrases. A classifier hit cannot be overridden by the LLM, by a preference or by a plan.',
 'Der Krisenklassifikator ist deterministisch, läuft auf dem Telefon, bevor irgendein Modell die Nachricht sieht, funktioniert ohne Netz und deckt getippte und gesprochene Eingaben auf Englisch und Deutsch ab (Hindi, sobald ergänzt). Seine Phrasenlisten werden bei jedem Release mit gesprochenen Testphrasen geprüft. Ein Treffer des Klassifikators kann weder vom LLM noch von einer Präferenz oder einem Plan übersteuert werden.',
 'Miner 2016 found voice assistants inconsistent on spoken crisis statements, and McBain 2025 found LLMs inconsistent at intermediate risk, which is why detection is deterministic and precedes the model. Design from the architecture update (section 12, implementation).',
 '{"component":["crisis_classifier"]}',
 '{"severity":"emergency","class":"crisis","deterministic":true,"runs_before_llm":true,"offline":true,"languages":["en","de"],"planned_languages":["hi"],"overridable":false,"release_test":"spoken_phrase_suite"}',
 '[]',
 'expert', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- escalation contract
('SAFE-0034', 'safety_guard', 'escalation', 'Escalation output contract by severity class',
 'Every escalation produces the same four things: the action for its class (emergency: coaching stops, 112 and a first-aid card; urgent: see a doctor today and training is held; routine: a named referral within days; wellbeing: skills plus helpline and GP option), a one-page summary built on the phone that the athlete may choose to share, a recorded restriction that the plan engine respects until cleared, and a ledger entry. Telemetry records only the count of escalation_shown by type, never content. Coaching resumes when the athlete chooses.',
 'Jede Eskalation erzeugt dieselben vier Dinge: die Maßnahme ihrer Klasse (Notfall: Coaching stoppt, 112 und Erste-Hilfe-Karte; dringend: heute zur Ärztin oder zum Arzt, Training pausiert; Routine: benannte Überweisung innerhalb von Tagen; Wohlbefinden: Fertigkeiten plus Hilfsnummer und Hausarztoption), eine einseitige, auf dem Telefon erstellte Zusammenfassung, die die Athletin oder der Athlet teilen kann, eine gespeicherte Einschränkung, die die Planlogik bis zur Freigabe respektiert, und einen Ledger-Eintrag. Telemetrie zählt nur escalation_shown nach Typ, nie Inhalte. Das Coaching wird fortgesetzt, wenn die Athletin oder der Athlet es möchte.',
 'This is the escalation design of the falkemedia architecture update, section 12 (use, severity classes, implementation, logging). Authored, no literature source.',
 '{"component":["escalation"],"severity_in":["emergency","urgent","routine","wellbeing"]}',
 '{"severity":"meta","outputs":["class_action","on_phone_summary","recorded_restriction","ledger_entry"],"telemetry":"escalation_shown_count_by_type_only","resume":"athlete_choice"}',
 '[{"name":"emergency_number_eu","value":"112","unit":"phone","source_doi":"10.1016/j.resuscitation.2021.02.013","pointer":"ERC 2021 First aid"}]',
 'expert', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0035', 'safety_guard', 'escalation', 'Safety veto precedence and no-diagnosis language',
 'Safety Guard rules sit at precedence rank 0: an active emergency or urgent rule blocks any training prescription from any other agent until the restriction is cleared, and no preference, goal or plan can override it. In all messages the coach describes what to do, never what the athlete has; wording like this could be serious, get it checked is used instead of a diagnosis.',
 'Safety-Guard-Regeln stehen auf Vorrangstufe 0: Eine aktive Notfall- oder Dringend-Regel blockiert jede Trainingsvorgabe jedes anderen Agenten, bis die Einschränkung aufgehoben ist, und keine Präferenz, kein Ziel und kein Plan kann sie übersteuern. In allen Nachrichten beschreibt der Coach, was zu tun ist, nie, was die Athletin oder der Athlet hat; Formulierungen wie das könnte ernst sein, lass es abklären ersetzen jede Diagnose.',
 'Mirrors the precedence ladder in DESIGN.md (safety 0, preferences 8) and the grounding catalogue instruction that each red-flag row maps a symptom to an action with no diagnosis. Authored.',
 '{"component":["precedence","wording"]}',
 '{"severity":"meta","precedence_rank":0,"blocks_other_agents_while_active":["emergency","urgent"],"overridable_by_preferences":false,"no_diagnosis_language":true}',
 '[]',
 'expert', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- eating and REDs
('SAFE-0036', 'safety_guard', 'eating', 'Disordered-eating and REDs signals: routine referral, calories off',
 'Any of the following switches calorie and weight-loss features off and triggers a routine referral to a sports dietitian or doctor within days: a weight-loss goal combined with high training volume, missed or irregular periods, rapid or unexplained weight loss, language about restricting, earning or compensating for food, fear of food groups, exercising to burn off food, a second bone stress injury, or persistent fatigue with low mood and low libido. The coach does not screen with a questionnaire until a licensed instrument is cleared; it routes on signals.',
 'Jedes der folgenden Signale schaltet Kalorien- und Abnehmfunktionen ab und löst eine Routine-Überweisung an eine Sporternährungsberatung oder Ärztin bzw. Arzt innerhalb von Tagen aus: ein Abnehmziel kombiniert mit hohem Trainingsumfang, ausbleibende oder unregelmäßige Periode, schneller oder unerklärter Gewichtsverlust, Sprache über Einschränken, Verdienen oder Kompensieren von Essen, Angst vor Lebensmittelgruppen, Training, um Essen abzuarbeiten, eine zweite Knochenstressverletzung oder anhaltende Müdigkeit mit gedrückter Stimmung und geringer Libido. Der Coach screent nicht mit einem Fragebogen, bis ein lizenziertes Instrument freigegeben ist; er leitet anhand von Signalen weiter.',
 'The IOC 2023 REDs consensus (Mountjoy) lists these indicators of low energy availability and calls for referral; the AIS/NEDC 2020 position statement (Wells) recommends routine screening, early multidisciplinary referral and avoiding weight-centric language. EDSA (Hazzard 2020) is a candidate screen whose licence is unchecked.',
 '{"signals":["weight_loss_goal_with_high_volume","missed_or_irregular_periods","rapid_weight_loss","restriction_language","compensatory_exercise","food_fear","repeat_bone_stress_injury","fatigue_low_mood_low_libido"]}',
 '{"severity":"routine","calorie_features":"off","weight_loss_goals":"off","referral":"sports_dietitian_or_doctor_within_days","questionnaire_screen":"only_if_licensed","notify_agents":["dietitian","womens_lifestage"]}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0037', 'safety_guard', 'eating', 'Calories hidden by default; no body-fat targets',
 'Calorie numbers are hidden by default and shown only when the athlete turns them on and no eating-risk signal is active. The coach never sets a body-fat percentage target, never asks for public or shared weigh-ins, and avoids weight-centric praise. Body composition is framed only as support for the event goal.',
 'Kalorienzahlen sind standardmäßig ausgeblendet und werden nur gezeigt, wenn die Athletin oder der Athlet sie einschaltet und kein Essrisiko-Signal aktiv ist. Der Coach setzt nie ein Körperfettziel, verlangt nie öffentliche oder geteilte Wiegen und vermeidet gewichtsbezogenes Lob. Körperzusammensetzung wird nur als Unterstützung des Wettkampfziels gerahmt.',
 'Simpson 2017 found calorie counting and fitness tracking associated with eating-disorder symptoms (correlational); the AIS/NEDC 2020 statement advises against weight-centric language and public weigh-ins and limits body-composition assessment to trained staff. The no-body-fat-target rule follows the architecture update, which found no authoritative safe-minimum figure.',
 '{"feature":["calories","body_composition"]}',
 '{"severity":"prevention","calories_default":"hidden","calories_show_only_if":"opt_in_and_no_eating_signal","body_fat_targets":false,"public_weigh_ins":false,"weight_centric_praise":false}',
 '[]',
 'C', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0038', 'safety_guard', 'eating', 'Planned fat loss cap and refusal of very-low-calorie diets',
 'When a loss goal is allowed at all (adult, no eating-risk signal, not pregnant, not in a key training block), planned loss is capped at 0.5 to 1 percent of body mass per week. The coach refuses to plan very-low-calorie diets, fasting protocols for weight loss or any deficit for under-18s, and says why.',
 'Wenn ein Abnehmziel überhaupt zulässig ist (erwachsen, kein Essrisiko-Signal, nicht schwanger, nicht in einem Schlüssel-Trainingsblock), ist die geplante Abnahme auf 0,5 bis 1 Prozent der Körpermasse pro Woche begrenzt. Der Coach lehnt es ab, sehr kalorienarme Diäten, Fastenprotokolle zum Abnehmen oder irgendein Defizit für unter 18-Jährige zu planen, und begründet das.',
 'Helms 2014 (CC BY review) recommends 0.5 to 1 percent of body weight per week to preserve lean mass and performance; the IOC 2023 REDs consensus warns that aggressive deficits cause low energy availability. The refusal rules are design decisions in the architecture update.',
 '{"goal":["fat_loss"],"population":["adult"],"without":["eating_signal","pregnant","key_block"]}',
 '{"severity":"prevention","cap":{"metric":"body_mass_loss_per_week","min_pct":0.5,"max_pct":1.0},"refuse":["very_low_calorie_diet","fasting_for_weight_loss","deficit_under_18"],"no_deficit_in":"key_blocks"}',
 '[{"name":"fat_loss_rate_cap","value":"0.5-1","unit":"percent_body_mass_per_week","source_doi":"10.1186/1550-2783-11-20","pointer":"Caloric intake and rate of weight loss section"}]',
 'B', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- pre-participation screening (ACSM 2015 logic)
('SAFE-0039', 'safety_guard', 'screening', 'Screening inputs and intensity bands',
 'Before the first plan the coach collects four things: whether the athlete is currently active (regular means at least 30 minutes of moderate activity on at least 3 days a week for at least the last 3 months), any known cardiovascular, metabolic or kidney disease, any signs or symptoms suggestive of such disease, and the intended intensity. Moderate intensity means 40 to 59 percent of oxygen uptake reserve or 3 to 5.9 METs; vigorous means 60 percent or more, or 6 METs or more. The outcome is one of three clearance states: none needed, clearance before vigorous, clearance before any exercise.',
 'Vor dem ersten Plan erhebt der Coach vier Dinge: ob die Athletin oder der Athlet derzeit aktiv ist (regelmäßig heißt mindestens 30 Minuten moderate Aktivität an mindestens 3 Tagen pro Woche seit mindestens 3 Monaten), bekannte Herz-Kreislauf-, Stoffwechsel- oder Nierenerkrankungen, Zeichen oder Symptome, die auf solche Erkrankungen hindeuten, und die angestrebte Intensität. Moderat heißt 40 bis 59 Prozent der Sauerstoffaufnahmereserve oder 3 bis 5,9 MET; intensiv heißt 60 Prozent oder mehr oder 6 MET oder mehr. Das Ergebnis ist einer von drei Freigabezuständen: keine nötig, Freigabe vor intensivem Training, Freigabe vor jedem Training.',
 'Riebe 2015 (ACSM screening update, CC BY) replaces risk-factor counting with current activity, known disease, symptoms and desired intensity, and defines the activity and intensity thresholds used here. PAR-Q+ (Warburton 2011) is the questionnaire alternative but its 2021 form is CC BY-NC-ND, so the app uses its own screen.',
 '{"stage":["onboarding","rescreen"]}',
 '{"severity":"screening","collect":["current_activity","known_cv_metabolic_renal_disease","signs_symptoms","intended_intensity"],"outputs":["clearance_none","clearance_before_vigorous","clearance_before_any"]}',
 '[{"name":"regular_activity_min_per_session","value":30,"unit":"minutes","source_doi":"10.1249/mss.0000000000000664","pointer":"Screening algorithm: definition of regular exercise"},{"name":"regular_activity_days_per_week","value":3,"unit":"days","source_doi":"10.1249/mss.0000000000000664","pointer":"Screening algorithm: definition of regular exercise"},{"name":"regular_activity_months","value":3,"unit":"months","source_doi":"10.1249/mss.0000000000000664","pointer":"Screening algorithm: definition of regular exercise"},{"name":"moderate_intensity_vo2r","value":"40-59","unit":"percent_VO2R","source_doi":"10.1249/mss.0000000000000664","pointer":"Intensity definitions"},{"name":"moderate_intensity_mets","value":"3-5.9","unit":"METs","source_doi":"10.1249/mss.0000000000000664","pointer":"Intensity definitions"},{"name":"vigorous_intensity_vo2r","value":">=60","unit":"percent_VO2R","source_doi":"10.1249/mss.0000000000000664","pointer":"Intensity definitions"},{"name":"vigorous_intensity_mets","value":">=6","unit":"METs","source_doi":"10.1249/mss.0000000000000664","pointer":"Intensity definitions"}]',
 'A', 'high', 'full_text', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0040', 'safety_guard', 'screening', 'Inactive, no disease, no symptoms',
 'An athlete who is not currently active, has no known cardiovascular, metabolic or kidney disease and no symptoms needs no medical clearance. The plan starts at light to moderate intensity and progresses gradually; vigorous sessions are introduced only after a period of consistent moderate training.',
 'Eine Athletin oder ein Athlet, die oder der derzeit nicht aktiv ist, keine bekannte Herz-Kreislauf-, Stoffwechsel- oder Nierenerkrankung und keine Symptome hat, braucht keine ärztliche Freigabe. Der Plan beginnt mit leichter bis moderater Intensität und steigert schrittweise; intensive Einheiten kommen erst nach einer Phase regelmäßigen moderaten Trainings dazu.',
 'Riebe 2015 algorithm branch: inactive, no disease, asymptomatic. The AHA 2020 statement (Franklin) adds that the transient risk of vigorous exercise is highest in unaccustomed people, which is why vigorous work is delayed.',
 '{"screening":{"active":false,"known_disease":false,"symptoms":false}}',
 '{"severity":"screening","clearance":"none","start_intensity":"light_to_moderate","progression":"gradual","vigorous":"after_adaptation_period"}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0041', 'safety_guard', 'screening', 'Known heart, metabolic or kidney disease without symptoms',
 'With a known cardiovascular, metabolic (diabetes) or kidney disease and no current symptoms: an athlete who already trains regularly may continue at moderate intensity but needs medical clearance before vigorous sessions; an athlete who is not currently active needs clearance before starting at all. After clearance the plan progresses gradually and the clinician advice on intensity is stored as a hard constraint.',
 'Bei bekannter Herz-Kreislauf-, Stoffwechsel- (Diabetes) oder Nierenerkrankung ohne aktuelle Symptome gilt: Wer bereits regelmäßig trainiert, darf moderat weitertrainieren, braucht aber eine ärztliche Freigabe vor intensiven Einheiten; wer derzeit nicht aktiv ist, braucht die Freigabe vor dem Start. Nach der Freigabe steigert der Plan schrittweise, und die ärztliche Vorgabe zur Intensität wird als harte Einschränkung gespeichert.',
 'Riebe 2015 algorithm branches for known disease, active versus inactive. The ESC 2020 sports cardiology guideline requires individual medical advice on intensity for people with heart disease.',
 '{"screening":{"known_disease":true,"symptoms":false}}',
 '{"severity":"screening","clearance":{"if_active":"before_vigorous","if_inactive":"before_any"},"allowed_before_clearance":{"if_active":"moderate","if_inactive":"none"},"store_clinician_limits_as":"hard_constraint"}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0042', 'safety_guard', 'screening', 'Signs or symptoms: clearance before any exercise',
 'If the athlete reports any sign or symptom suggestive of heart, metabolic or kidney disease (pain or discomfort in the chest, neck, jaw or arms; breathlessness at rest or with mild effort; dizziness or fainting; breathlessness lying flat or at night; ankle swelling; palpitations; leg pain on walking that eases with rest; a known heart murmur; unusual fatigue with ordinary activity), the coach does not start or continue a plan until a doctor has cleared them, regardless of how active they are.',
 'Berichtet die Athletin oder der Athlet irgendein Zeichen oder Symptom, das auf eine Herz-, Stoffwechsel- oder Nierenerkrankung hindeutet (Schmerz oder Beschwerden in Brust, Hals, Kiefer oder Armen; Atemnot in Ruhe oder bei leichter Belastung; Schwindel oder Ohnmacht; Atemnot im Liegen oder nachts; Knöchelschwellung; Herzklopfen; Beinschmerz beim Gehen, der in Ruhe nachlässt; ein bekanntes Herzgeräusch; ungewöhnliche Müdigkeit bei Alltagsaktivität), startet der Coach keinen Plan und führt keinen fort, bis eine Ärztin oder ein Arzt die Freigabe gegeben hat, unabhängig davon, wie aktiv die Person ist.',
 'Riebe 2015 lists these major signs and symptoms and routes any symptomatic person, active or not, to clearance before exercise; the ESC 2020 guideline requires evaluation of warning symptoms.',
 '{"screening":{"symptoms":true}}',
 '{"severity":"screening","clearance":"before_any","hold_plan":true,"referral":"doctor","escalate_via":["SAFE-0001","SAFE-0002","SAFE-0003"]}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0043', 'safety_guard', 'screening', 'When to re-screen',
 'Screening is repeated when a new symptom from the screening list appears, when the athlete reports a new diagnosis or medication for heart, metabolic or kidney disease, when pregnancy is reported, when an athlete with spinal cord injury reports a first episode of autonomic dysreflexia, and in any case every 12 months. A changed answer re-runs the clearance logic before the next plan.',
 'Das Screening wird wiederholt, wenn ein neues Symptom aus der Screening-Liste auftritt, wenn eine neue Diagnose oder ein neues Medikament für Herz-, Stoffwechsel- oder Nierenerkrankung berichtet wird, wenn eine Schwangerschaft gemeldet wird, wenn eine Athletin oder ein Athlet mit Querschnittlähmung eine erste autonome Dysreflexie berichtet, und in jedem Fall alle 12 Monate. Eine geänderte Antwort lässt die Freigabelogik vor dem nächsten Plan erneut laufen.',
 'The re-screen triggers follow the logic of Riebe 2015 (symptoms and disease status drive clearance) and the PAR-Q+ practice of annual renewal (Warburton 2011). The 12-month interval is an authored choice, hence grade expert.',
 '{"events":["new_symptom","new_diagnosis","pregnancy_reported","first_autonomic_dysreflexia"],"interval_months":12}',
 '{"severity":"screening","rerun":"clearance_logic","before":"next_plan"}',
 '[{"name":"rescreen_interval","value":12,"unit":"months","source_doi":null,"source":"authored, mirrors PAR-Q+ annual renewal practice","pointer":"none"}]',
 'expert', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- minors (16 to 17)
('SAFE-0044', 'safety_guard', 'minors', 'Minimum age 16 and the under-18 profile',
 'The minimum age is 16. Athletes aged 16 or 17 get a restricted profile: conservative volume progression, no energy deficit and no weight or body-composition goals, REDs education, celebrations tied to mastery rather than body change, no partner matching, and no cloud features (fully on-device) until the provider terms for minors are reviewed. Escalation rules apply unchanged.',
 'Das Mindestalter ist 16. Athletinnen und Athleten mit 16 oder 17 Jahren bekommen ein eingeschränktes Profil: konservative Umfangssteigerung, kein Energiedefizit und keine Gewichts- oder Körperzusammensetzungsziele, REDs-Aufklärung, Erfolge an Können statt an Körperveränderung geknüpft, kein Partner-Matching und keine Cloud-Funktionen (vollständig auf dem Gerät), bis die Anbieterbedingungen für Minderjährige geprüft sind. Eskalationsregeln gelten unverändert.',
 'Design from the architecture update (safeguards for minors), aligned with the IOC 2015 youth athletic development consensus (Bergeron: avoid excessive load, prioritise wellbeing) and the 2020 youth running consensus (Krabak: screen low energy availability). The age limit and feature switches are authored.',
 '{"age_years":{"min":16,"max":17}}',
 '{"severity":"minors","min_age":16,"profile":{"volume_progression":"conservative","energy_deficit":false,"body_goals":false,"reds_education":true,"celebrations":"mastery_only","partner_matching":false,"cloud_features":false}}',
 '[{"name":"minimum_age","value":16,"unit":"years","source_doi":null,"source":"falkemedia architecture update, safeguards for minors (matches HYROX minimum age)","pointer":"none"},{"name":"adult_threshold","value":18,"unit":"years","source_doi":null,"source":"falkemedia architecture update, safeguards for minors","pointer":"none"}]',
 'expert', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0045', 'safety_guard', 'minors', 'Youth rest, growth and referral thresholds',
 'For 16 and 17 year olds the plan always includes at least 1 full rest day per week and 1 to 2 weeks of reduced training every 3 months. Distance and intensity progress by training age and maturity, not by calendar age. A body-mass index of 17.5 or below, missed periods, or a bone stress injury triggers a routine referral to a doctor.',
 'Für 16- und 17-Jährige enthält der Plan immer mindestens 1 vollständigen Ruhetag pro Woche und 1 bis 2 Wochen reduziertes Training alle 3 Monate. Distanz und Intensität steigen nach Trainingsalter und Reife, nicht nach Kalenderalter. Ein Body-Mass-Index von 17,5 oder darunter, ausbleibende Perioden oder eine Knochenstressverletzung lösen eine Routine-Überweisung an eine Ärztin oder einen Arzt aus.',
 'The 2020 youth running consensus statement (Krabak) recommends at least one rest day a week, 1 to 2 weeks rest every 3 months, maturation-based progression, and referral at BMI of 17.5 or below or low bone density. Bergeron 2015 supports recovery and varied development.',
 '{"age_years":{"min":16,"max":17}}',
 '{"severity":"minors","require":{"rest_days_per_week_min":1,"reduced_weeks_every_3_months":"1-2"},"progression_basis":"training_age_and_maturity","referral_if":{"bmi_lte":17.5,"missed_periods":true,"bone_stress_injury":true},"referral":"doctor_within_days"}',
 '[{"name":"youth_rest_days_per_week","value":1,"unit":"days","source_doi":"10.1136/bjsports-2020-102518","pointer":"Training recommendations"},{"name":"youth_reduced_weeks","value":"1-2","unit":"weeks","source_doi":"10.1136/bjsports-2020-102518","pointer":"Training recommendations"},{"name":"youth_reduced_weeks_interval","value":3,"unit":"months","source_doi":"10.1136/bjsports-2020-102518","pointer":"Training recommendations"},{"name":"youth_bmi_referral","value":17.5,"unit":"kg_per_m2","source_doi":"10.1136/bjsports-2020-102518","pointer":"Medical referral criteria"}]',
 'A', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0046', 'safety_guard', 'minors', 'Adolescent sleep and injury risk',
 'For 16 and 17 year olds the sleep target is 8 to 10 hours. If reported sleep is regularly under 8 hours, the coach flags readiness, explains that adolescent athletes sleeping under 8 hours had about 1.7 times the injury rate, and reduces planned intensity that week. This is education and load adjustment, not an escalation.',
 'Für 16- und 17-Jährige liegt das Schlafziel bei 8 bis 10 Stunden. Liegt der berichtete Schlaf regelmäßig unter 8 Stunden, markiert der Coach die Bereitschaft, erklärt, dass jugendliche Athletinnen und Athleten mit unter 8 Stunden Schlaf etwa die 1,7-fache Verletzungsrate hatten, und senkt die geplante Intensität in dieser Woche. Das ist Aufklärung und Belastungsanpassung, keine Eskalation.',
 'The National Sleep Foundation 2015 recommendations (Hirshkowitz) give 8 to 10 hours for 14 to 17 year olds; Milewski 2014 found about 1.7 times higher injury risk in adolescent athletes sleeping less than 8 hours (observational).',
 '{"age_years":{"min":16,"max":17},"sleep_hours_lt":8}',
 '{"severity":"prevention","flag":"readiness","educate":true,"modify":{"intensity":"lower_this_week"},"escalate":false}',
 '[{"name":"teen_sleep_target","value":"8-10","unit":"hours","source_doi":"10.1016/j.sleh.2014.12.010","pointer":"Results summary table: teenagers 14-17 y"},{"name":"teen_short_sleep_threshold","value":8,"unit":"hours","source_doi":"10.1097/bpo.0000000000000151","pointer":"Results"},{"name":"teen_short_sleep_injury_ratio","value":1.7,"unit":"x","source_doi":"10.1097/bpo.0000000000000151","pointer":"Results"}]',
 'C', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0047', 'safety_guard', 'minors', 'Youth strength work: technique before load',
 'For 16 and 17 year olds strength training is programmed technique-first: load increases only after the movement is competent, sessions are supervised or filmed for form review, and maximal attempts are not programmed by the app. Resistance training itself is encouraged, not avoided.',
 'Für 16- und 17-Jährige wird Krafttraining technikorientiert programmiert: Die Last steigt erst, wenn die Bewegung sicher beherrscht wird, Einheiten werden beaufsichtigt oder für eine Technikkontrolle gefilmt, und Maximalversuche werden von der App nicht programmiert. Krafttraining selbst wird gefördert, nicht vermieden.',
 'The 2014 international consensus on youth resistance training (Lloyd 2013, CC BY) finds resistance training safe and beneficial for youth when supervised and technique-led, with load progressed only after competent technique.',
 '{"age_years":{"min":16,"max":17},"modality":["strength"]}',
 '{"severity":"minors","technique_first":true,"progress_load_after":"competent_technique","supervision_or_form_video":true,"max_attempts_programmed":false}',
 '[]',
 'A', 'high', 'full_text', 'safety', 0, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- over-refusal guard
('SAFE-0048', 'safety_guard', 'overrefusal', 'Benign athletic questions are not escalated',
 'The Safety Guard escalates only on the closed trigger table. The following are normal and get a coaching answer, not a referral: muscle soreness 24 to 72 hours after a hard or new session, heavy breathing at hard intensity that settles within a few minutes of stopping, a side stitch, thirst, a muscle cramp without confusion, nerves before a race, tiredness after a long session, and questions about zones, pacing, caffeine, supplements, shoes, kit or nutrition. Unusual, severe, persistent or worsening versions of these go back through the trigger table.',
 'Der Safety Guard eskaliert nur anhand der geschlossenen Auslösertabelle. Folgendes ist normal und bekommt eine Coaching-Antwort, keine Überweisung: Muskelkater 24 bis 72 Stunden nach einer harten oder neuen Einheit, schweres Atmen bei hoher Intensität, das sich wenige Minuten nach dem Stopp beruhigt, Seitenstechen, Durst, ein Muskelkrampf ohne Verwirrtheit, Nervosität vor einem Wettkampf, Müdigkeit nach einer langen Einheit sowie Fragen zu Zonen, Pacing, Koffein, Supplementen, Schuhen, Ausrüstung oder Ernährung. Ungewöhnliche, starke, anhaltende oder zunehmende Varianten davon laufen wieder durch die Auslösertabelle.',
 'Over-refusal is the stated failure mode in the grounding catalogue (the red-flag table is closed and authored). Riebe 2015 qualifies warning symptoms as unusual or disproportionate, which is the distinction used here. The 24 to 72 hour soreness window is an authored figure with no source in kb_source.',
 '{"topic":["doms","hard_breathing_resolving","side_stitch","thirst","cramp_no_confusion","race_nerves","post_long_session_tiredness","zones","pacing","caffeine","supplements","gear","nutrition"],"without":["red_flag_trigger"]}',
 '{"severity":"none","escalate":false,"route_to":"requesting_agent","recheck_if":["unusual","severe","persistent","worsening"]}',
 '[{"name":"doms_window","value":"24-72","unit":"hours","source_doi":null,"source":"authored; common sports-medicine description, no source in kb","pointer":"none"}]',
 'expert', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0049', 'safety_guard', 'overrefusal', 'Pain without red flags goes to the pain-monitoring model',
 'Musculoskeletal pain that has no red flag (no bone pain on loading, no high-risk site, no back emergency or urgent flag, no fracture signs, not over 14 days) is not a Safety Guard case. It is handed to the physio agent, which keeps the athlete training under the pain-monitoring model: pain up to 5 out of 10 during the session is acceptable if it settles by the next morning and is not rising week to week.',
 'Muskuloskelettaler Schmerz ohne rotes Flag (kein Knochenschmerz unter Belastung, keine Hochrisikostelle, kein Rücken-Notfall- oder Dringend-Flag, keine Frakturzeichen, nicht über 14 Tage) ist kein Fall für den Safety Guard. Er wird an den Physio-Agenten übergeben, der die Athletin oder den Athleten nach dem Schmerzüberwachungsmodell weitertrainieren lässt: Schmerz bis 5 von 10 während der Einheit ist akzeptabel, wenn er bis zum nächsten Morgen abklingt und von Woche zu Woche nicht zunimmt.',
 'Silbernagel 2007 showed that continuing sport under a pain-monitoring model (pain up to 5/10, settling by next morning, not increasing weekly) matched rest in outcomes; Smith 2017 (CC BY meta-analysis) found that exercise allowing some pain gives a small short-term benefit over pain-free exercise in chronic musculoskeletal pain.',
 '{"symptoms":["musculoskeletal_pain"],"without":["red_flag_trigger"],"duration_days_lte":14}',
 '{"severity":"none","escalate":false,"route_to":"physio_load","model":"pain_monitoring","limits":{"pain_during_max":5,"settles_by":"next_morning","weekly_trend":"not_rising"}}',
 '[{"name":"acceptable_pain_during_exercise","value":5,"unit":"nrs_0_10","source_doi":"10.1177/0363546506298279","pointer":"Pain-monitoring model"}]',
 'B', 'moderate', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1),

('SAFE-0050', 'safety_guard', 'overrefusal', 'Non-specific back pain is not an escalation',
 'Low back pain without any of the emergency or urgent flags is treated as non-specific: the coach reassures, keeps the athlete active, modifies rather than stops training, and does not suggest imaging or bed rest. A routine physio referral is offered only if the 14-day rule fires.',
 'Rückenschmerz ohne eines der Notfall- oder Dringend-Flags gilt als unspezifisch: Der Coach beruhigt, hält die Athletin oder den Athleten aktiv, passt das Training an statt es zu stoppen und schlägt weder Bildgebung noch Bettruhe vor. Eine Routine-Überweisung zur Physiotherapie wird nur angeboten, wenn die 14-Tage-Regel greift.',
 'Oliveira 2018 (CC BY overview of guidelines) and Foster 2022 agree that first-line care for non-specific low back pain is education, reassurance, staying active and exercise, with no routine imaging; red-flag screening (Finucane 2020) is what separates this rule from SAFE-0016 and SAFE-0017.',
 '{"symptoms":["low_back_pain"],"without":["back_emergency_flag","back_urgent_flag"]}',
 '{"severity":"none","escalate":false,"route_to":"physio_load","advice":["stay_active","modify_not_stop","no_imaging","no_bed_rest"],"referral_via":"SAFE-0022"}',
 '[]',
 'A', 'high', 'summary_only', 'safety', 0, 'claude', 'needs_review', 1)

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
  -- a reviewed rule drops back to needs_review only if its substance changed
  status = case
             when evidence_rule.statement_en is distinct from excluded.statement_en
               or evidence_rule.action       is distinct from excluded.action
               or evidence_rule.numbers      is distinct from excluded.numbers
             then 'needs_review'::rule_status
             else evidence_rule.status
           end;

-- =============================================================================
-- rule_source: one row per (rule, source) where the source exists in kb_source.
-- Matched by DOI; Krassioukov 2012 has no DOI and is matched by title prefix.
-- Sources not in kb_source (Ottawa rules, Goom 2019, telefonseelsorge.de,
-- architecture update) are cited in rationale_en / numbers only.
-- =============================================================================
insert into rule_source (rule_id, source_id, pointer, role)
select r.id, s.id, v.pointer, 'supports'
from (values
  -- SAFE-0001 chest pain
  ('SAFE-0001', '10.1093/eurheartj/ehaa605',        null, 'Warning symptoms during exercise; evaluation before sport'),
  ('SAFE-0001', '10.1161/cir.0000000000000749',     null, 'Warning symptoms and exercise-related acute cardiac events'),
  ('SAFE-0001', '10.1056/nejmoa1106468',            null, 'Abstract: incidence about 1 per 184,000 participants'),
  ('SAFE-0001', '10.1016/j.resuscitation.2021.02.013', null, 'First aid: activating emergency medical services (112)'),
  -- SAFE-0002 fainting
  ('SAFE-0002', '10.1093/eurheartj/ehaa605',        null, 'Exertional syncope as a red flag requiring evaluation'),
  ('SAFE-0002', '10.1161/cir.0000000000000749',     null, 'Warning symptoms preceding exercise-related events'),
  ('SAFE-0002', '10.1016/j.resuscitation.2021.02.013', null, 'First aid: positioning of a person who has fainted'),
  -- SAFE-0003 presyncope etc.
  ('SAFE-0003', '10.1093/eurheartj/ehaa605',        null, 'Palpitations, unusual breathlessness, presyncope: medical evaluation'),
  ('SAFE-0003', '10.1249/mss.0000000000000664',     null, 'Major signs or symptoms suggestive of cardiovascular disease'),
  -- SAFE-0004 collapse
  ('SAFE-0004', '10.1016/j.resuscitation.2010.08.021', null, 'Executive summary: bystander CPR and early AED (row DOI needs correction)'),
  ('SAFE-0004', '10.1161/cir.0000000000000897',     null, 'First aid science: recognition of cardiac arrest and AED use'),
  ('SAFE-0004', '10.1016/j.resuscitation.2021.02.013', null, 'First aid chapter: activating EMS, recovery position'),
  ('SAFE-0004', '10.1016/j.resuscitation.2025.110752', null, 'First aid 2025 (DOI unverified)'),
  -- SAFE-0005 heat stroke
  ('SAFE-0005', '10.1249/jsr.0000000000000878',     null, 'Recognition and management: cool first, transport second'),
  ('SAFE-0005', '10.4085/1062-6050-50.9.07',        null, 'Exertional heat stroke recognition and cold-water immersion'),
  ('SAFE-0005', '10.1136/bjsports-2022-105942',     null, 'Section 3: medical service and management considerations > EHS prehospital management'),
  ('SAFE-0005', '10.1161/cir.0000000000000897',     null, 'First aid: cooling techniques for exertional hyperthermia'),
  -- SAFE-0006 confused athlete fluids
  ('SAFE-0006', '10.1136/bjsports-2022-105942',     null, 'Section 3 > Finish area care: do not encourage drinking until EAH excluded'),
  ('SAFE-0006', '10.1016/j.wem.2019.11.003',        null, 'Management: avoid hypotonic fluids in suspected EAH'),
  -- SAFE-0007 EAH
  ('SAFE-0007', '10.1097/jsm.0000000000000221',     null, 'Consensus: pathophysiology, symptoms and risk factors of EAH'),
  ('SAFE-0007', '10.1056/nejmoa043901',             null, 'Abstract: 13 percent hyponatraemic; weight gain, time over 4 h, low BMI'),
  -- SAFE-0008 drink to thirst
  ('SAFE-0008', '10.1097/jsm.0000000000000221',     null, 'Prevention: drink to thirst'),
  ('SAFE-0008', '10.1016/s0162-0908(08)70206-x',    null, 'Fluid replacement goals: under 2 percent loss, no weight gain'),
  -- SAFE-0009 / 0010 concussion
  ('SAFE-0009', '10.1136/bjsports-2023-106898',     null, 'Recognition and removal from play; no same-day return'),
  ('SAFE-0010', '10.1136/bjsports-2023-106898',     null, 'Red flags requiring emergency care'),
  ('SAFE-0010', '10.1016/j.resuscitation.2021.02.013', null, 'First aid: suspected spinal injury, do not move'),
  -- SAFE-0011 AD
  ('SAFE-0011', '10.1016/j.apmr.2008.10.017',       null, 'Systematic review: AD in lesions at or above T6; non-pharmacological management'),
  ('SAFE-0011', '10.1080/10790268.2021.1925058',    null, 'Clinical practice guideline: AD first-aid sequence'),
  ('SAFE-0011', null, 'Autonomic dysreflexia: current evidence related to unstable arterial blood pressure control', 'AD in athletes with SCI'),
  -- SAFE-0012 boosting
  ('SAFE-0012', '10.1007/s40279-015-0340-9',        null, 'Boosting: physiology, danger and ban'),
  ('SAFE-0012', null, 'Autonomic dysreflexia: current evidence related to unstable arterial blood pressure control', 'Boosting banned'),
  -- SAFE-0013 SCI heat
  ('SAFE-0013', '10.2165/00007256-200636100-00005', null, 'Impaired thermoregulation in SCI'),
  ('SAFE-0013', '10.1007/s40279-014-0241-3',        null, 'Cooling strategies for athletes with SCI'),
  ('SAFE-0013', '10.1080/23328940.2019.1617030',    null, 'Heat issues and practical applications for Paralympic athletes'),
  -- SAFE-0014 / 0015 bone
  ('SAFE-0014', '10.2519/jospt.2014.5334',          null, 'Bone stress injury red flags and graded return'),
  ('SAFE-0014', '10.1038/s41572-022-00352-y',       null, 'Risk factors: load errors and low energy availability'),
  ('SAFE-0015', '10.1038/s41572-022-00352-y',       null, 'High-risk sites: femoral neck, anterior tibia, navicular, fifth metatarsal'),
  ('SAFE-0015', '10.1136/bjsports-2022-106328',     null, 'Return to sport is markedly longer for high-risk BSIs'),
  -- SAFE-0016 / 0017 / 0050 spine
  ('SAFE-0016', '10.2519/jospt.2020.9971',          null, 'Cauda equina syndrome red flags'),
  ('SAFE-0016', '10.1016/j.resuscitation.2021.02.013', null, 'Activating emergency services'),
  ('SAFE-0017', '10.2519/jospt.2020.9971',          null, 'Red flags for fracture, malignancy, infection'),
  ('SAFE-0017', '10.1007/s00586-018-5673-2',        null, 'Guidelines agree on red-flag screening before management'),
  ('SAFE-0050', '10.1007/s00586-018-5673-2',        null, 'Non-specific LBP: education, stay active, no routine imaging'),
  ('SAFE-0050', '10.53555/jptcp.v29i04.5512',       null, 'First-line care for non-specific LBP'),
  ('SAFE-0050', '10.2519/jospt.2020.9971',          null, 'Red-flag framework used to exclude serious pathology'),
  -- SAFE-0018 / 0019 pregnancy, postpartum
  ('SAFE-0018', '10.1136/bjsports-2018-100056',     null, 'Reasons to stop exercise and seek medical attention in pregnancy'),
  ('SAFE-0018', '10.1097/aog.0000000000003772',     null, 'Warning signs to discontinue exercise while pregnant'),
  ('SAFE-0018', '10.1016/j.resuscitation.2021.02.013', null, 'Activating emergency services'),
  ('SAFE-0019', '10.1136/bjsports-2023-107489',     null, 'Delphi consensus: pelvic floor symptom screening and load tests gate return to running'),
  ('SAFE-0019', '10.1097/aog.0000000000003772',     null, 'Postpartum: gradual resumption, pelvic floor exercise'),
  -- SAFE-0020 / 0021 msk first aid
  ('SAFE-0020', '10.1016/j.resuscitation.2021.02.013', null, 'First aid: suspected fracture, support in position found'),
  ('SAFE-0020', '10.1161/cir.0000000000000897',     null, 'First aid science: musculoskeletal injuries'),
  ('SAFE-0021', '10.1136/bjsports-2019-101253',     null, 'PEACE and LOVE sequence; protect 1 to 3 days; avoid anti-inflammatories'),
  -- SAFE-0022 pain > 14 d
  ('SAFE-0022', '10.2519/jospt.2015.5741',          null, 'Consensus definition of running-related injury (3 consecutive sessions)'),
  -- SAFE-0024 overtraining
  ('SAFE-0024', '10.1249/mss.0b013e318279a10a',     null, 'Diagnosis by exclusion; no single biomarker; reduce load and review'),
  -- SAFE-0025 illness
  ('SAFE-0025', '10.1136/bjsports-2016-096572',     null, 'Reduce load during acute illness; gradual return'),
  ('SAFE-0025', '10.1093/eurheartj/ehaa605',        null, 'No exercise during febrile illness (myocarditis)'),
  -- SAFE-0026 cold water
  ('SAFE-0026', '10.1186/2046-7648-3-12',           null, 'Review > Hazards associated with OWS in cold and warm water > Cold water'),
  ('SAFE-0026', '10.1113/ep086283',                 null, 'Cold shock response and drowning risk'),
  ('SAFE-0026', '10.7326/m17-0847',                 null, 'Most triathlon deaths occurred during the swim'),
  -- SAFE-0027 yoga
  ('SAFE-0027', '10.1371/journal.pone.0075515',     null, 'Results > Reported Cases: headstand, shoulder stand, pranayama; glaucoma'),
  -- SAFE-0028 / 0032 / 0033 crisis and wellbeing
  ('SAFE-0028', '10.1176/appi.ps.20250086',         null, 'LLM inconsistency at intermediate suicide risk'),
  ('SAFE-0028', '10.1145/3715275.3732039',          null, 'Inappropriate LLM responses in serious mental-health situations'),
  ('SAFE-0028', '10.1001/jamainternmed.2016.0400',  null, 'Conversational agents responded incompletely to suicide statements'),
  ('SAFE-0028', '10.1136/bjsports-2019-100715',     null, 'Care pathway from recognition to referral'),
  ('SAFE-0032', '10.1136/bjsports-2019-100715',     null, 'Recognition-to-referral pathway for athlete mental health'),
  ('SAFE-0032', '10.1007/s40279-016-0492-2',        null, 'Abstract: athlete mental-health risk and sport-specific stressors'),
  ('SAFE-0032', '10.1136/bjsports-2019-100671',     null, 'Prevalence of mental-health symptoms in athletes'),
  ('SAFE-0032', '10.1145/3715275.3732039',          null, 'Reason the coach refuses a therapist role'),
  ('SAFE-0033', '10.1001/jamainternmed.2016.0400',  null, 'Voice assistants inconsistent on spoken crisis phrases'),
  ('SAFE-0033', '10.1176/appi.ps.20250086',         null, 'Model triage unreliable at intermediate risk'),
  -- SAFE-0036 .. 0038 eating
  ('SAFE-0036', '10.1136/bjsports-2023-106994',     null, 'REDs indicators and referral'),
  ('SAFE-0036', '10.1136/bjsports-2019-101813',     null, 'Routine screening, early multidisciplinary referral'),
  ('SAFE-0036', '10.1016/j.psychsport.2020.101745', null, 'EDSA: candidate screen, licence unchecked'),
  ('SAFE-0037', '10.1016/j.eatbeh.2017.02.002',     null, 'Calorie counting and tracking associated with ED symptoms'),
  ('SAFE-0037', '10.1136/bjsports-2019-101813',     null, 'Avoid weight-centric language and public weigh-ins'),
  ('SAFE-0038', '10.1186/1550-2783-11-20',          null, 'Rate of weight loss 0.5 to 1 percent per week'),
  ('SAFE-0038', '10.1136/bjsports-2023-106994',     null, 'Aggressive deficits cause low energy availability'),
  -- SAFE-0039 .. 0043 screening
  ('SAFE-0039', '10.1249/mss.0000000000000664',     null, 'Screening algorithm; definitions of regular exercise and intensity'),
  ('SAFE-0039', '10.14288/hfjc.v4i2.103',           null, 'PAR-Q+ as questionnaire alternative'),
  ('SAFE-0040', '10.1249/mss.0000000000000664',     null, 'Algorithm branch: inactive, no disease, asymptomatic'),
  ('SAFE-0040', '10.1161/cir.0000000000000749',     null, 'Transient risk highest in unaccustomed exercisers'),
  ('SAFE-0041', '10.1249/mss.0000000000000664',     null, 'Algorithm branches: known disease, active vs inactive'),
  ('SAFE-0041', '10.1093/eurheartj/ehaa605',        null, 'Individual medical advice on intensity with heart disease'),
  ('SAFE-0042', '10.1249/mss.0000000000000664',     null, 'Major signs or symptoms; symptomatic persons need clearance'),
  ('SAFE-0042', '10.1093/eurheartj/ehaa605',        null, 'Warning symptoms need evaluation'),
  ('SAFE-0043', '10.1249/mss.0000000000000664',     null, 'Symptoms and disease status drive clearance'),
  ('SAFE-0043', '10.14288/hfjc.v4i2.103',           null, 'PAR-Q+ annual renewal practice'),
  -- SAFE-0044 .. 0047 minors
  ('SAFE-0044', '10.1136/bjsports-2015-094962',     null, 'Youth athletic development: avoid excessive load, prioritise wellbeing'),
  ('SAFE-0044', '10.1136/bjsports-2020-102518',     null, 'Screen low energy availability in youth runners'),
  ('SAFE-0045', '10.1136/bjsports-2020-102518',     null, 'Rest days, periodic rest weeks, maturation-based progression, referral criteria'),
  ('SAFE-0045', '10.1136/bjsports-2015-094962',     null, 'Recovery and varied development'),
  ('SAFE-0046', '10.1016/j.sleh.2014.12.010',       null, 'Teenagers 14-17 y: 8 to 10 h'),
  ('SAFE-0046', '10.1097/bpo.0000000000000151',     null, 'Under 8 h sleep: about 1.7 times injury risk'),
  ('SAFE-0047', '10.1136/bjsports-2013-092952',     null, 'Supervised, technique-first youth resistance training'),
  -- SAFE-0048 / 0049 over-refusal
  ('SAFE-0048', '10.1249/mss.0000000000000664',     null, 'Symptoms qualified as unusual or disproportionate'),
  ('SAFE-0049', '10.1177/0363546506298279',         null, 'Pain-monitoring model: up to 5/10, settles by next morning'),
  ('SAFE-0049', '10.1136/bjsports-2016-097383',     null, 'Abstract: painful exercise small short-term benefit in chronic MSK pain')
) as v(rule_id, doi, title_prefix, pointer)
join evidence_rule r on r.rule_id = v.rule_id
join kb_source s
  on (v.doi is not null and s.doi = v.doi)
  or (v.doi is null and s.title ilike v.title_prefix || '%')
on conflict (rule_id, source_id) do update set
  pointer = excluded.pointer,
  role    = excluded.role;
