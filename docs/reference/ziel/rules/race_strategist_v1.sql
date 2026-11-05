-- =============================================================================
-- Race Strategist rule pack v1  (agent_id = 'race_strategist')
-- The agent had no rules before this file. Covers: drafting (triathlon), wetsuit rules and kit, swim cut-offs and
-- shortening, weak-swimmer rules, swim-segment risk, ear devices, race lightning stops, guides and tethers
-- (low vision), hearing loss, HYROX penalties and kit.
-- Research notes: docs/research/kb_gaps/ (claim, source, date, confidence, limitation per row).
--
-- APPLY ORDER (each file in its own transaction):
--   1. data-layer/ingest/add_sources_kb_gaps_2026-11-04.sql   (kb_source rows this file joins to)
--   2. data-layer/rules/race_strategist_v1.sql                (this file, RACE-0001..0020)
--   3. data-layer/rules/coverage_gaps_v1.sql
--   PATH=/opt/homebrew/opt/postgresql@17/bin:$PATH psql -1 -v ON_ERROR_STOP=1 -d coach -f <file>
--
-- All rows: author 'claude', version 1, status 'needs_review' (no expert has reviewed them; v_pack_rule and
-- build_pack.py ship only 'approved' rows, so the app sees none of these until a reviewer approves them).
-- Rulebook rows are severity 'hard_constraint', precedence 1; planning guidance is 'default', precedence 5.
-- store_mode: summary_only = own-words paraphrase of a rulebook / guideline (all-rights-reserved sources).
-- grade: the evidence_grade scale rates evidence strength; a rulebook is normative, not evidence. Rulebook rows are
-- graded 'expert' (no evidence grade applies) with certainty 'high' meaning "rule text read on 2026-11-04".
-- Rows built on a paper carry that paper's grade (RACE-0010: C, case series).
--
-- Taxonomy mapping (data-layer/taxonomy/taxonomy.json): every row carries
--   applies_when.taxonomy = {dimension, domain, population|null, slot}
-- where slot is the SLOT_BACKLOG key it fills. "taxonomy" is not a router gate key (PackKnowledgeService.gateKeys);
-- "population" is, so population-specific rows also carry applies_when.population.
--
-- Idempotent: evidence_rule upserts on rule_id (a reviewed rule returns to needs_review only if statement, action
-- or numbers changed); rule_source upserts on (rule_id, source_id) and is created only for sources present in
-- kb_source (joined by DOI, or by exact lower-cased title for DOI-less rulebooks).
--
-- Source short names used below:
--   WT2026  World Triathlon Competition Rules 2026 (ed. 13 Dec 2025, amended 31 Mar and 29 Apr 2026)
--   DTU2026 Sportordnung der DTU, Ausgabe 2026
--   HYX-S / HYX-A  HYROX Singles / Adaptive Rulebook 2026/27 (EN)
--   WPA2023 World Para Athletics Rules and Regulations (February 2023)
-- =============================================================================

insert into evidence_rule
  (rule_id, agent_id, domain, title, statement_en, statement_de, rationale_en,
   applies_when, action, numbers, grade, certainty, store_mode,
   severity_class, precedence_rank, author, status, version)
values

-- --------------------------------------------------------------- drafting
('RACE-0001', 'race_strategist', 'race_rules', 'Is my triathlon draft-legal? Age-group default is no',
 'Age-group triathlons are non-drafting by default: under World Triathlon rules, age-group standard, middle and long distance races are draft-illegal and age-group sprints may go either way; in Germany the DTU forbids drafting for age groups at sprint, Olympic (Kurz), middle and long distance. Plan bike pacing as a solo effort unless the race information explicitly says draft-legal, and tell the athlete to check the athlete guide or race briefing.',
 'Triathlons für Altersklassen sind grundsätzlich ohne Windschatten: Nach World-Triathlon-Regeln sind Kurz-, Mittel- und Langdistanz für Altersklassen windschattenfrei, bei Sprints kann der Veranstalter wählen; in Deutschland verbietet die DTU Windschattenfahren für Altersklassen auf Sprint-, Kurz-, Mittel- und Langdistanz. Die Radeinheit wird als Einzelfahrt geplant, sofern die Ausschreibung nicht ausdrücklich Windschattenfreigabe nennt; Athletin oder Athlet soll Ausschreibung oder Wettkampfbesprechung prüfen.',
 'WT2026 §5.5 a) table (age-group column: sprint "both options", standard/middle/long illegal; para triathlon illegal). DTU2026 §25.3 (Altersklassen: verboten from sprint upward; allowed in team relay, cross and winter formats). The two differ for age-group sprints, so the race document decides.',
 '{"sport":["triathlon"],"level":["new","recreational","competitive"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · drafting"}}',
 '{"type":"race_rule","topic":"drafting_status","default":"draft_illegal","ask_user_to_check":"race_briefing","plan_effect":"solo_bike_pacing"}',
 '[]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('RACE-0002', 'race_strategist', 'race_rules', 'Draft zone 12 m, pass within 25 s',
 'In a non-drafting triathlon the draft zone behind every bike is 12 m long, measured from the front wheel. You may enter it only to pass, and must be through it within 25 seconds. You are passed once the other front wheel is ahead of yours; then drop back continuously out of their zone, and do not re-pass before you are out. Stay 35 m behind cars and other race vehicles.',
 'Bei Rennen mit Windschattenverbot ist die Windschattenzone hinter jedem Rad 12 m lang, gemessen ab dem Vorderrad. Sie darf nur zum Überholen befahren werden, und der Überholvorgang muss nach 25 Sekunden abgeschlossen sein. Überholt ist, wessen Vorderrad hinter dem des anderen liegt; dann kontinuierlich aus der Zone zurückfallen lassen und nicht kontern, bevor man draußen ist. Zu Autos und anderen Rennfahrzeugen 35 m Abstand halten.',
 'WT2026 §5.5 c)(iv) and (vi): 12 m and 25 s for all distances since the 2025 update (World Triathlon news 31 Jan 2025, effective 27 Feb 2025); vehicle zone 35 m. DTU2026 §26.1–26.2, §27.2, §28.1–28.3: same 12 m / 25 s, car 35 m, motorbike 15 m. The WT motorbike value is ambiguous in the extracted text and is left out.',
 '{"sport":["triathlon"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · drafting"}}',
 '{"type":"race_rule","topic":"draft_zone","zone_m":12,"pass_s":25,"vehicle_zone_m":35}',
 '[{"name":"bike_draft_zone_length","value":12,"unit":"m","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §5.5 c)(iv); DTU2026 §26.1"},{"name":"max_pass_time","value":25,"unit":"s","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §5.5 c)(iv); DTU2026 §27.2, §28.3"},{"name":"vehicle_draft_zone","value":35,"unit":"m","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §5.5 c)(iv); DTU2026 §26.2"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('RACE-0003', 'race_strategist', 'race_rules', 'Drafting penalties and when they disqualify',
 'A drafting penalty is served in the next penalty box: 30 seconds in a sprint, 1 minute at Olympic distance, 2 minutes at middle and 3 minutes at long distance (DTU also 15 seconds in a super sprint). Riding past the penalty box means disqualification. A second drafting penalty disqualifies you at Olympic distance or shorter, a third at middle or long distance (DTU: more than two penalties of any kind at middle or long distance). Drafting calls cannot be protested.',
 'Eine Windschattenstrafe wird in der nächsten Penalty Box abgesessen: 30 Sekunden auf der Sprintdistanz, 1 Minute auf der Kurzdistanz, 2 Minuten auf der Mittel- und 3 Minuten auf der Langdistanz (DTU zusätzlich 15 Sekunden auf der Supersprintdistanz). Wer an der Penalty Box vorbeifährt, wird disqualifiziert. Die zweite Windschattenstrafe führt bis zur Kurzdistanz zur Disqualifikation, auf Mittel- und Langdistanz die dritte (DTU: mehr als zwei Zeitstrafen gleich welcher Art). Gegen Windschattenstrafen gibt es keinen Protest.',
 'WT2026 §3.3 e)(i), §5.6 c)–g) (durations reduced in 2025: 30 s / 1 / 2 / 3 min). DTU2026 §14.3 a), §14.5, §15.1 b)–c).',
 '{"sport":["triathlon"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · drafting"}}',
 '{"type":"race_rule","topic":"drafting_penalty","penalty_s":{"super_sprint":15,"sprint":30,"standard":60,"middle":120,"long":180},"dsq_at_offence":{"standard_or_shorter":2,"middle_long":3},"skip_penalty_box":"dsq"}',
 '[{"name":"drafting_penalty_sprint","value":30,"unit":"s","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §3.3 e)(i); DTU2026 §14.3 a)"},{"name":"drafting_penalty_standard","value":1,"unit":"min","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §3.3 e)(i); DTU2026 §14.3 a)"},{"name":"drafting_penalty_middle","value":2,"unit":"min","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §3.3 e)(i); DTU2026 §14.3 a)"},{"name":"drafting_penalty_long","value":3,"unit":"min","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §3.3 e)(i); DTU2026 §14.3 a)"},{"name":"drafting_penalty_super_sprint_dtu","value":15,"unit":"s","source_doi":null,"source_title":"DTU2026","pointer":"DTU2026 §14.3 a)"},{"name":"dsq_drafting_offence_standard_or_shorter","value":2,"unit":"offence","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §5.6 e)"},{"name":"dsq_drafting_offence_middle_long","value":3,"unit":"offence","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §5.6 f)"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('RACE-0004', 'race_strategist', 'race_rules', 'Keep to the side; where entering a draft zone is allowed',
 'Ride on the side of the road announced at the briefing and never block: sitting in the middle so others cannot pass earns a penalty. Entering someone''s draft zone without passing is allowed only for safety, at sharp turns, and near aid stations and transitions; the distance differs (World Triathlon 100 m before and after, DTU 500 m around the transition zone), so the briefing decides.',
 'Auf der in der Wettkampfbesprechung genannten Straßenseite fahren und niemals blockieren: Wer mittig fährt und andere am Überholen hindert, erhält eine Strafe. In die Windschattenzone eines anderen darf man ohne Überholen nur aus Sicherheitsgründen, in engen Kurven sowie an Verpflegungsstellen und Wechselzonen einfahren; die Distanz unterscheidet sich (World Triathlon 100 m davor und danach, DTU 500 m um die Wechselzone), maßgeblich ist die Wettkampfbesprechung.',
 'WT2026 §5.5 c)(v)–(vi), §5.7 a) (blocking: yellow card served at the next bike penalty box). DTU2026 §27.3, §29.1. The two exception distances disagree (docs/research/kb_gaps/README.md open question 1).',
 '{"sport":["triathlon"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · drafting"}}',
 '{"type":"race_rule","topic":"blocking_and_zone_entry","ask_user_to_check":"race_briefing"}',
 '[{"name":"zone_entry_exception_wt","value":100,"unit":"m","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §5.5 c)(v)"},{"name":"zone_entry_exception_dtu","value":500,"unit":"m","source_doi":null,"source_title":"DTU2026","pointer":"DTU2026 §27.3 b"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- wetsuits
('RACE-0005', 'race_strategist', 'race_rules', 'Wetsuit allowed, mandatory or banned: age-group water temperatures',
 'For age-group triathletes up to 55-59, wetsuits are banned at 22.0 °C water and above for swims up to 1500 m, and at 24.6 °C and above for longer swims; from age group 60-64 the ban starts at 24.6 °C for all distances. At 15.9 °C and below a wetsuit is mandatory. On cold, windy days the official value is adjusted down (water 22 °C or less with air 15 °C or less). The call is made one hour before the start, so always bring the wetsuit and be ready to swim without it.',
 'Für Altersklassen bis AK 55-59 ist der Neoprenanzug ab 22,0 °C Wassertemperatur bei Schwimmstrecken bis 1500 m verboten, bei längeren Strecken ab 24,6 °C; ab AK 60-64 gilt das Verbot ab 24,6 °C auf allen Distanzen. Bei 15,9 °C und darunter ist er Pflicht. An kalten Tagen wird der Messwert korrigiert (Wasser 22 °C oder weniger bei Luft 15 °C oder weniger). Entschieden wird eine Stunde vor dem Start, also den Neoprenanzug immer mitnehmen und auch ohne ihn schwimmen können.',
 'WT2026 §4.2 a) tables, §4.4 b)–c), e). DTU2026 §21.5–21.6 (same thresholds; DTU adds: no swim below 14.0 °C water, §21.2). Water measured 1 h before the start at 60 cm depth (WT2026 §4.4 e).',
 '{"sport":["triathlon"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · wetsuit rules"}}',
 '{"type":"race_rule","topic":"wetsuit_by_temperature","age_group_to_55_59":{"forbidden_c_le_1500m":22.0,"forbidden_c_gt_1500m":24.6},"age_group_60_plus":{"forbidden_c":24.6},"mandatory_c_max":15.9,"decision":"1h_before_start","advice":"pack_wetsuit_and_train_without"}',
 '[{"name":"wetsuit_forbidden_ag_up_to_1500m","value":22.0,"unit":"C","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §4.2 a); DTU2026 §21.6"},{"name":"wetsuit_forbidden_ag_over_1500m","value":24.6,"unit":"C","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §4.2 a); DTU2026 §21.6"},{"name":"wetsuit_forbidden_ag_60_plus","value":24.6,"unit":"C","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §4.2 a); DTU2026 §21.6"},{"name":"wetsuit_mandatory_at_or_below","value":15.9,"unit":"C","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §4.2 a); DTU2026 §21.6"},{"name":"air_adjustment_trigger_water","value":22,"unit":"C","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §4.4 b); DTU2026 §21.5"},{"name":"air_adjustment_trigger_air","value":15,"unit":"C","source_doi":null,"source_title":"WT2026; DTU2026","pointer":"WT2026 §4.4 b); DTU2026 §21.5"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('RACE-0006', 'race_strategist', 'gear', 'Wetsuit kit limits',
 'A race wetsuit may be at most 5 mm thick anywhere and may cover everything except face, hands and feet; when wetsuits are mandatory it must cover at least the torso. Neoprene swim caps are allowed only when wetsuits are allowed; gloves, socks (unless wetsuits are mandatory), snorkels and flotation aids are not.',
 'Ein Wettkampf-Neoprenanzug darf an keiner Stelle dicker als 5 mm sein und alles außer Gesicht, Händen und Füßen bedecken; bei Neoprenpflicht muss er mindestens den Rumpf bedecken. Neoprenkappen sind nur erlaubt, wenn Neoprenanzüge erlaubt sind; Handschuhe, Socken (außer bei Neoprenpflicht), Schnorchel und Auftriebshilfen nicht.',
 'WT2026 §4.11 d)(i)–(iv) (5 mm, ±0.3 mm tolerance; coverage), §4.11 a)(viii) (neoprene caps), §4.11 f) (illegal swim equipment). Fit and sizing advice has no citable source yet (README open question 9).',
 '{"sport":["triathlon"],"taxonomy":{"dimension":"mind_race_day","domain":"gear","population":null,"slot":"gear · wetsuit"}}',
 '{"type":"race_rule","topic":"wetsuit_kit","max_thickness_mm":5}',
 '[{"name":"wetsuit_max_thickness","value":5,"unit":"mm","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §4.11 d)(i)"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('RACE-0007', 'race_strategist', 'gear', 'First open-water and wetsuit swims before race day',
 'Before a first open-water race, schedule several open-water swims in the race wetsuit: at a lifeguarded venue unless already a confident open-water swimmer, never alone, with a bright cap and a tow float, entering gradually to get used to cold water, and telling someone the plan. Practise swimming without the wetsuit too, in case it is banned on the day.',
 'Vor dem ersten Freiwasserwettkampf mehrere Freiwassereinheiten im Wettkampf-Neoprenanzug einplanen: an bewachten Badestellen, solange man im Freiwasser noch nicht sicher ist, nie allein, mit auffälliger Badekappe und Schwimmboje, langsam ins kalte Wasser gewöhnen und jemandem Bescheid geben. Auch ohne Neoprenanzug üben, falls er am Wettkampftag verboten ist.',
 'Swim England, RLSS UK and British Triathlon outdoor swim safety statement (29 Mar 2021): supervision unless competent, never alone, acclimatise, bright hat, tow float, wetsuit for insulation, tell someone. Practising in the race wetsuit and without it is an authored heuristic (expert) that follows from RACE-0005.',
 '{"sport":["triathlon"],"level":["new","recreational"],"taxonomy":{"dimension":"mind_race_day","domain":"gear","population":null,"slot":"gear · wetsuit"}}',
 '{"type":"plan_hint","topic":"open_water_familiarisation","sessions":"open_water_in_race_wetsuit","safety":["supervised_venue","never_alone","tow_float","bright_cap"]}',
 '[]',
 'expert', 'moderate', 'summary_only', 'default', 5, 'claude', 'needs_review', 1),

('RACE-0008', 'race_strategist', 'race_rules', 'Swim cut-offs and shortened swims',
 'Age-group swim time limits under World Triathlon rules: 30 minutes for 750 m (water below 31 °C), 1 h 10 min for 1500 m, 1 h 40 min for 1501–3000 m and 2 h 20 min for 3001–4000 m; local races can differ. If the athlete''s expected swim time is close to the limit, plan swim work early. Very cold or very warm water shortens or cancels the swim: a 1500 m swim stays full at 13.0–30.9 °C, drops to 750 m at 12.0–12.9 °C or 31.0–31.9 °C, and is cancelled below 12.0 °C or at 32.0 °C and above.',
 'Zeitlimits im Schwimmen für Altersklassen nach World Triathlon: 30 Minuten für 750 m (Wasser unter 31 °C), 1 h 10 min für 1500 m, 1 h 40 min für 1501–3000 m und 2 h 20 min für 3001–4000 m; lokale Rennen können abweichen. Liegt die erwartete Schwimmzeit nahe am Limit, früh Schwimmtraining einplanen. Sehr kaltes oder warmes Wasser verkürzt oder streicht das Schwimmen: 1500 m bleiben bei 13,0–30,9 °C, werden bei 12,0–12,9 °C oder 31,0–31,9 °C auf 750 m verkürzt und entfallen unter 12,0 °C oder ab 32,0 °C.',
 'WT2026 §4.3 (maximum stay in water, age-group column) and §4.4 a) (shortening table, 1500 m row). DTU2026 §21.2 adds: no swim below 14.0 °C water.',
 '{"sport":["triathlon"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · course and cut-offs"}}',
 '{"type":"race_rule","topic":"swim_cutoff","age_group_limit_min":{"750":30,"1500":70,"3000":100,"4000":140},"compare":"predicted_swim_time"}',
 '[{"name":"ag_limit_750m","value":30,"unit":"min","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §4.3"},{"name":"ag_limit_1500m","value":70,"unit":"min","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §4.3"},{"name":"ag_limit_1501_3000m","value":100,"unit":"min","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §4.3"},{"name":"ag_limit_3001_4000m","value":140,"unit":"min","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §4.3"},{"name":"swim_1500_full_min_c","value":13.0,"unit":"C","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §4.4 a)"},{"name":"swim_cancel_below_c","value":12.0,"unit":"C","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §4.4 a)"},{"name":"swim_cancel_from_c","value":32.0,"unit":"C","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §4.4 a)"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- weak swimmers and swim risk
('RACE-0009', 'race_strategist', 'race_rules', 'Resting during the swim is allowed; asking for help ends the race',
 'In a triathlon swim you may stand on the bottom, tread water, float, or rest by holding a buoy or a stationary boat, as long as you do not pull yourself forward. If you are in trouble, raise one arm and call for help: help always comes first, but once officials or lifeguards assist you, your race is over.',
 'Beim Triathlonschwimmen darf man stehen, Wasser treten, sich treiben lassen oder sich an einer Boje oder einem stillstehenden Boot festhalten, solange man sich nicht vorwärtszieht. Bei Problemen einen Arm heben und um Hilfe rufen: Hilfe geht immer vor, aber nach Hilfe durch Rettungskräfte oder Kampfgericht ist der Wettkampf beendet.',
 'WT2026 §4.1 a), c)–d). DTU2026 §18.2 (holding on at suitable points allowed for safety, no advantage; raise an arm in an emergency; no continuation after help).',
 '{"sport":["triathlon"],"population":["weak_swimmer"],"taxonomy":{"dimension":"event_training","domain":"race_rules","population":"weak_swimmer","slot":"race_rules · weak_swimmer"}}',
 '{"type":"race_rule","topic":"swim_rest_and_rescue","may_rest_on":["bottom","buoy","stationary_boat"],"assisted":"retire"}',
 '[]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('RACE-0010', 'race_strategist', 'race_rules', 'The swim is the riskiest leg: screen and start calmly',
 'In a U.S. registry of triathlon deaths and cardiac arrests (1985–2016), most sudden deaths and arrests happened during the swim, and risk was highest in men aged 60 and over. For anyone with symptoms or risk factors, the screening rules apply before race-pace swims. On race day weaker swimmers should start at the back or side of their wave and swim their own pace; any chest pain, unusual breathlessness or dizziness in the water means stop, rest and signal for help.',
 'In einem US-Register zu Todesfällen und Herzstillständen im Triathlon (1985–2016) ereigneten sich die meisten plötzlichen Todesfälle und Herzstillstände beim Schwimmen; am höchsten war das Risiko bei Männern ab 60. Bei Symptomen oder Risikofaktoren gelten vor Schwimmeinheiten im Renntempo die Screening-Regeln. Schwächere Schwimmerinnen und Schwimmer starten am Rand oder hinten in ihrer Startgruppe und schwimmen ihr eigenes Tempo; Brustschmerz, ungewöhnliche Atemnot oder Schwindel im Wasser heißt: anhalten, festhalten, Hilfe signalisieren.',
 'Harris 2017 (Ann Intern Med, case series): 135 events; sudden deaths/arrests in the swim n = 90; 1.74 per 100,000 participants; men 60+ 18.6 per 100,000. Limitations: incomplete case finding, U.S. only, case series. Start-position advice is an authored heuristic (expert); symptom handling defers to the safety_guard red-flag rules.',
 '{"sport":["triathlon"],"population":["weak_swimmer"],"taxonomy":{"dimension":"event_training","domain":"race_rules","population":"weak_swimmer","slot":"race_rules · weak_swimmer"}}',
 '{"type":"plan_hint","topic":"swim_risk","defer_to":"safety_guard:screening","race_day":"start_back_or_side"}',
 '[{"name":"swim_share_of_sudden_deaths_arrests","value":"90 of 135 events","unit":"events","source_doi":"10.7326/m17-0847","pointer":"Abstract, results"},{"name":"incidence_all","value":1.74,"unit":"per 100000 participants","source_doi":"10.7326/m17-0847","pointer":"Abstract, results"},{"name":"incidence_men_60_plus","value":18.6,"unit":"per 100000 participants","source_doi":"10.7326/m17-0847","pointer":"Abstract, results"}]',
 'C', 'low', 'summary_only', 'default', 5, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- ear devices
('RACE-0011', 'race_strategist', 'race_rules', 'No headphones or earbuds in triathlon',
 'Headphones, headsets and earbuds are banned in triathlon on the swim, bike and run, including bone-conduction or smart helmets that cover the ears; only ear-protection plugs are allowed in the swim. Train key sessions without music so race day feels familiar. A watch showing your own data is allowed; using a phone for calls, music or social media is not.',
 'Kopfhörer, Headsets und InEar-Plugs sind im Triathlon beim Schwimmen, Radfahren und Laufen verboten, ebenso Smart-Helme, die die Ohren bedecken; nur Gehörschutzstöpsel sind beim Schwimmen erlaubt. Wichtige Einheiten ohne Musik trainieren, damit der Wettkampftag vertraut ist. Eine Uhr mit eigenen Leistungsdaten ist erlaubt, ein Telefon für Anrufe, Musik oder soziale Medien nicht.',
 'WT2026 §4.11 f) (swim: devices inserted or covering the ears, except ear protection plugs), §5.2 j) (bike: incl. smart helmets), §6.4 a) (run). DTU2026 §7.3 and its Anlage (Kopfhörer/InEarPlugs banned in all disciplines; watch with own data allowed; phone use that distracts banned).',
 '{"sport":["triathlon"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · race rules and penalties"}}',
 '{"type":"race_rule","topic":"ear_devices","banned":["headphones","earbuds","smart_helmet_covering_ears"],"allowed":["ear_protection_plugs_swim","watch_own_data"]}',
 '[]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- lightning at races
('RACE-0012', 'race_strategist', 'weather', 'Races stop for lightning within 5 km',
 'Under World Triathlon rules a race is stopped and the venue evacuated when lightning is within 5 km, and restarts no earlier than 30 minutes after the last lightning. Tell the athlete before race day that a storm can stop, shorten or cancel the race, and that the plan is to follow officials to shelter, not to keep racing.',
 'Nach World-Triathlon-Regeln wird ein Rennen unterbrochen und das Gelände geräumt, wenn Blitze näher als 5 km sind; frühestens 30 Minuten nach dem letzten Blitz geht es weiter. Vor dem Wettkampf erklären, dass ein Gewitter das Rennen stoppen, verkürzen oder absagen kann und dass dann den Anweisungen zum Schutzraum gefolgt wird, nicht weitergelaufen.',
 'WT2026 §10.5 a). The 30-minute wait matches NATA 2013 recommendation 17. DTU2026 has no lightning rule (searched 2026-11-04).',
 '{"sport":["triathlon","run","bike"],"taxonomy":{"dimension":"mind_race_day","domain":"weather","population":null,"slot":"weather · thunder"}}',
 '{"type":"race_rule","topic":"lightning_stop","stop_within_km":5,"resume_after_min":30}',
 '[{"name":"lightning_stop_distance","value":5,"unit":"km","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §10.5 a)"},{"name":"resume_after_last_lightning","value":30,"unit":"min","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §10.5 a)"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- low vision
('RACE-0013', 'race_strategist', 'race_rules', 'Visually impaired triathletes: guide, tethers, tandem',
 'Visually impaired para triathletes (PTVI) race with one guide of the same gender and nationality. Swim: tethered with an elastic, brightly coloured tether up to 80 cm, at most 1.5 m apart. Bike: tandem with the guide as pilot. Run: non-elastic tether (an elbow lead is allowed), at most 0.5 m apart, guide beside or behind at the finish. The guide may never pull or push. PTVI1 athletes wear blackout goggles and glasses. Training should include tethered swims, tandem rides and tethered runs with the race guide.',
 'Sehbehinderte Para-Triathletinnen und -Triathleten (PTVI) starten mit einem Guide gleichen Geschlechts und gleicher Nationalität. Schwimmen: elastische, auffällige Leine bis 80 cm, höchstens 1,5 m Abstand. Rad: Tandem mit Guide als Pilot. Laufen: nicht elastische Leine (Ellenbogenführung erlaubt), höchstens 0,5 m Abstand, im Ziel Guide neben oder hinter der Athletin oder dem Athleten. Der Guide darf nie ziehen oder schieben. PTVI1 tragen Dunkelbrillen. Im Training angeleintes Schwimmen, Tandemfahren und angeleintes Laufen mit dem Wettkampf-Guide einplanen.',
 'WT2026 §17.17 a)(ii), (vii)–(viii), (x); b)(i)–(iii); c)(i); d)(i)–(iii). Training advice is an authored heuristic (expert).',
 '{"sport":["triathlon"],"population":["low_vision"],"taxonomy":{"dimension":"event_training","domain":"race_rules","population":"low_vision","slot":"race_rules · low_vision"}}',
 '{"type":"race_rule","topic":"ptvi_guide","swim_tether_max_cm":80,"swim_max_gap_m":1.5,"other_max_gap_m":0.5,"bike":"tandem","run_tether":"non_elastic"}',
 '[{"name":"swim_tether_max_length","value":80,"unit":"cm","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §17.17 b)(iii)"},{"name":"swim_max_separation","value":1.5,"unit":"m","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §17.17 a)(viii)"},{"name":"bike_run_max_separation","value":0.5,"unit":"m","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §17.17 a)(viii)"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('RACE-0014', 'race_strategist', 'race_rules', 'Guide runners in para athletics running',
 'In World Para Athletics running events, T11 athletes must race with a guide and T12 athletes may choose one. Athlete and guide are joined by a non-elastic tether held in the hand; the athlete sets the cadence and the guide may not push or pull. At mass-participation road races, check the organiser''s own guide-runner rules.',
 'Bei Laufwettbewerben nach World Para Athletics müssen T11-Athletinnen und -Athleten mit Guide starten, T12 dürfen. Beide sind mit einer nicht elastischen, in der Hand gehaltenen Leine verbunden; die Athletin oder der Athlet gibt den Schritt vor, der Guide darf nicht schieben oder ziehen. Bei Volksläufen gelten die Guide-Regeln des Veranstalters.',
 'WPA2023 key finding as recorded in kb_source by the library build on 2026-11-03 (D-047); the PDF was not re-read for this pack (README open question 10). Organiser advice is an authored heuristic.',
 '{"sport":["run"],"population":["low_vision"],"taxonomy":{"dimension":"event_training","domain":"race_rules","population":"low_vision","slot":"race_rules · low_vision"}}',
 '{"type":"race_rule","topic":"guide_runner","t11":"guide_required","t12":"guide_optional","tether":"non_elastic_hand_held"}',
 '[]',
 'expert', 'moderate', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('RACE-0015', 'race_strategist', 'hyrox', 'HYROX with low vision: guide runner and tether',
 'In HYROX any racer may bring their own guide runner, handler or support person for orientation; HYROX does not provide one. Visually impaired racers must use a non-elastic tether about arm''s length (about 50 cm). Guides are not ranked and may not help with the station work itself.',
 'Bei HYROX darf jede Teilnehmerin und jeder Teilnehmer einen eigenen Guide, Handler oder eine Begleitperson zur Orientierung mitbringen; HYROX stellt keinen. Sehbehinderte Teilnehmende müssen eine nicht elastische Leine von etwa Armlänge (rund 50 cm) nutzen. Guides werden nicht gewertet und dürfen bei den Stationen selbst nicht helfen.',
 'HYX-A §8.4 (guide runners) and §8.2 item 6 (tether, non-elastic, about 50 cm).',
 '{"sport":["hyrox"],"population":["low_vision"],"taxonomy":{"dimension":"event_training","domain":"race_rules","population":"low_vision","slot":"race_rules · low_vision"}}',
 '{"type":"race_rule","topic":"hyrox_guide","guide":"own_guide_allowed","tether":"non_elastic","tether_cm":50,"guide_station_help":false}',
 '[{"name":"hyrox_vi_tether_length","value":50,"unit":"cm","source_doi":null,"source_title":"HYROX Adaptive Rulebook 2026/27 (EN)","pointer":"HYX-A §8.2 item 6 (approx.)"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- hearing
('RACE-0016', 'race_strategist', 'race_rules', 'Racing with hearing loss',
 'HYROX has a D/deaf and hard-of-hearing adaptive division and counts hearing aids as adaptive equipment that must be declared at registration. Triathlon has no hearing class, and World Triathlon and the DTU ban devices in or over the ears (ear-protection plugs excepted in the swim) without mentioning hearing aids, so ask the race''s technical delegate before race day whether a hearing aid may be worn, and tell the officials at the briefing that whistles and verbal calls may be missed.',
 'HYROX hat eine Adaptive-Division für gehörlose und schwerhörige Teilnehmende und zählt Hörgeräte zur adaptiven Ausrüstung, die bei der Anmeldung angegeben werden muss. Im Triathlon gibt es keine Startklasse für Hörbehinderung; World Triathlon und DTU verbieten Geräte im oder am Ohr (außer Gehörschutz beim Schwimmen), ohne Hörgeräte zu erwähnen. Deshalb vorab beim Technischen Delegierten klären, ob ein Hörgerät getragen werden darf, und in der Wettkampfbesprechung sagen, dass Pfiffe und Zurufe überhört werden können.',
 'HYX-A division list (D/deaf or hard of hearing) and §8.2 items 1 and 3 (hearing aids are adaptive equipment; declare at registration). WT2026 §4.11 f), §5.2 j), §6.4 a); DTU2026 §7.3. The hearing-aid question is unresolved (README open question 5); the "ask the technical delegate" step is an authored heuristic.',
 '{"population":["hearing"],"taxonomy":{"dimension":"event_training","domain":"race_rules","population":"hearing","slot":"race_rules · hearing"}}',
 '{"type":"plan_hint","topic":"hearing_loss_racing","hyrox":"declare_hearing_aid_at_registration","triathlon":"ask_technical_delegate"}',
 '[]',
 'expert', 'moderate', 'summary_only', 'default', 5, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- HYROX
('RACE-0017', 'race_strategist', 'hyrox', 'HYROX penalties that cost the most',
 'Know the expensive HYROX penalties: a missed run lap costs 3, 5 or 7 minutes depending on whether the run is set up in 4, 3 or 2 laps (disqualification with a 1-lap setup); skipping a run or not finishing a station is a disqualification; stations out of order cost 3 minutes the first time, then disqualification; using the wrong Roxzone IN or OUT arch costs 2 minutes each time. On stations 1–7 you get one warning per station for movement standards, then reps are invalid and penalties follow. Count laps on the watch.',
 'Die teuren HYROX-Strafen kennen: Eine fehlende Laufrunde kostet je nach Aufbau mit 4, 3 oder 2 Runden 3, 5 oder 7 Minuten (bei 1 Runde Disqualifikation); ein ausgelassener Lauf oder eine nicht beendete Station führt zur Disqualifikation; Stationen in falscher Reihenfolge kosten beim ersten Mal 3 Minuten, danach Disqualifikation; der falsche Roxzone-Bogen (IN/OUT) kostet jeweils 2 Minuten. An den Stationen 1–7 gibt es pro Station eine Verwarnung für Bewegungsstandards, danach zählen Wiederholungen nicht und es folgen Strafen. Runden auf der Uhr mitzählen.',
 'HYX-S §12.1–12.2 and penalty table codes 01–04 (Singles 26/27).',
 '{"sport":["hyrox"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · race rules and penalties"}}',
 '{"type":"race_rule","topic":"hyrox_penalties","missing_lap_min":{"4_lap":3,"3_lap":5,"2_lap":7,"1_lap":"dsq"},"wrong_station_order":"3min_then_dsq","wrong_arch_min":2,"station_warnings":1}',
 '[{"name":"missing_lap_4_lap_setup","value":3,"unit":"min","source_doi":null,"source_title":"HYROX Singles Rulebook 2026/27 (EN)","pointer":"HYX-S penalty table code 01"},{"name":"missing_lap_3_lap_setup","value":5,"unit":"min","source_doi":null,"source_title":"HYROX Singles Rulebook 2026/27 (EN)","pointer":"HYX-S penalty table code 01"},{"name":"missing_lap_2_lap_setup","value":7,"unit":"min","source_doi":null,"source_title":"HYROX Singles Rulebook 2026/27 (EN)","pointer":"HYX-S penalty table code 01"},{"name":"wrong_station_order_first","value":3,"unit":"min","source_doi":null,"source_title":"HYROX Singles Rulebook 2026/27 (EN)","pointer":"HYX-S §12.1.2, code 03"},{"name":"wrong_arch","value":2,"unit":"min","source_doi":null,"source_title":"HYROX Singles Rulebook 2026/27 (EN)","pointer":"HYX-S §12.1.4, code 04"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('RACE-0018', 'race_strategist', 'hyrox', 'HYROX kit and fuel: what you may carry',
 'HYROX forbids headphones, phones, ear plugs, body cameras, smart glasses and helmets on the race floor; a phone needed for a medical device requires the Race Director''s approval before race day. Anything not on the permitted list (knee sleeves, gloves, belt, wristbands, hydration pack, prescribed inhalers) is prohibited, and permitted items must be worn from start to finish. Water is available at the Roxzone; any gel or food must be carried from the start, and taking drinks or food from anyone other than the aid stations costs 2 minutes per infringement.',
 'HYROX verbietet auf der Rennfläche Kopfhörer, Telefone, Ohrstöpsel, Körperkameras, smarte Brillen und Helme; ein Telefon für ein Medizingerät braucht vorab die Zustimmung der Rennleitung. Alles, was nicht erlaubt ist (Kniebandagen, Handschuhe, Gürtel, Schweißbänder, Trinkrucksack, verschriebene Inhalatoren), ist verboten, und Erlaubtes muss vom Start bis ins Ziel getragen werden. Wasser gibt es an der Roxzone; Gels oder Essen müssen ab dem Start mitgeführt werden, Getränke oder Essen von anderen als den Verpflegungsstellen kosten 2 Minuten pro Verstoß.',
 'HYX-S §10.1–10.2 (permitted and forbidden items, medical-device note), §10.5 (hydration/nutrition), penalty table code 18 (outside assistance 2 min).',
 '{"sport":["hyrox"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · race rules and penalties"}}',
 '{"type":"race_rule","topic":"hyrox_kit_and_fuel","forbidden":["headphones","phone","ear_plugs","body_camera","smart_glasses","helmet"],"fuel":"carry_from_start","outside_assistance_min":2}',
 '[{"name":"outside_assistance_penalty","value":2,"unit":"min","source_doi":null,"source_title":"HYROX Singles Rulebook 2026/27 (EN)","pointer":"HYX-S penalty table code 18; §10.5"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- wetsuit decision on cold days
('RACE-0019', 'race_strategist', 'race_rules', 'Cold-day swims: the adjusted water temperature',
 'On cold days the wetsuit and swim-length decision uses an adjusted water temperature: when water is 22 °C or below and air 15 °C or below, the official value is lowered (for example, water 18 °C with air 10 °C counts as 14.0 °C), which can make wetsuits mandatory or shorten the swim. In Germany there is no swim below 14.0 °C water or at an air temperature of 5.0 °C or less. Prepare for cold-water entry and a possible duathlon format.',
 'An kalten Tagen wird für Neopren- und Streckenentscheidung eine korrigierte Wassertemperatur verwendet: Liegt das Wasser bei 22 °C oder darunter und die Luft bei 15 °C oder darunter, wird der Wert abgesenkt (zum Beispiel zählt Wasser 18 °C bei Luft 10 °C als 14,0 °C), was Neoprenpflicht oder eine kürzere Strecke bedeuten kann. In Deutschland wird unter 14,0 °C Wassertemperatur oder bei 5,0 °C Luft und darunter nicht geschwommen. Auf kaltes Wasser und ein mögliches Duathlon-Format vorbereiten.',
 'WT2026 §4.4 b) adjustment table (row 18 °C water, column 10 °C air = 14.0 °C). DTU2026 §21.2–21.3, §21.5. The duathlon fallback is common race practice but not quoted from a rule here (expert).',
 '{"sport":["triathlon"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · wetsuit rules"}}',
 '{"type":"race_rule","topic":"cold_swim_adjustment","dtu_no_swim_water_below_c":14.0,"dtu_no_swim_air_at_or_below_c":5.0}',
 '[{"name":"example_adjusted_water","value":14.0,"unit":"C","source_doi":null,"source_title":"WT2026","pointer":"WT2026 §4.4 b) table, water 18 / air 10"},{"name":"dtu_min_water","value":14.0,"unit":"C","source_doi":null,"source_title":"DTU2026","pointer":"DTU2026 §21.2"},{"name":"dtu_min_air","value":5.0,"unit":"C","source_doi":null,"source_title":"DTU2026","pointer":"DTU2026 §21.3"}]',
 'expert', 'high', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- race-week check
('RACE-0020', 'race_strategist', 'race_rules', 'Race-week rules check',
 'In race week, ask the athlete to confirm from the athlete guide or briefing: draft-legal or not, the wetsuit decision time, swim and bike cut-offs, the penalty box location, ear-device rules and the lightning procedure. Where the race document differs from these general rules, the race document wins.',
 'In der Rennwoche die Athletin oder den Athleten bitten, aus Ausschreibung oder Wettkampfbesprechung zu bestätigen: Windschatten erlaubt oder nicht, Zeitpunkt der Neoprenentscheidung, Zeitlimits für Schwimmen und Rad, Ort der Penalty Box, Regeln zu Kopfhörern und das Vorgehen bei Gewitter. Weicht die Ausschreibung von diesen allgemeinen Regeln ab, gilt die Ausschreibung.',
 'WT2026 and DTU2026 both leave several items to the race (draft option for age-group sprints, zone-entry exceptions, cut-offs, wetsuit call one hour before the start). Checklist is an authored heuristic.',
 '{"sport":["triathlon","hyrox","run","bike"],"phase":["taper","race"],"taxonomy":{"dimension":"mind_race_day","domain":"race_rules","population":null,"slot":"race_rules · race rules and penalties"}}',
 '{"type":"checklist","topic":"race_week_rules","items":["draft_status","wetsuit_decision_time","cut_offs","penalty_box","ear_devices","lightning_procedure"]}',
 '[]',
 'expert', 'moderate', 'summary_only', 'default', 5, 'claude', 'needs_review', 1)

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
  ('RACE-0001', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§5.5 a) table: draft-legal / draft-illegal by category', 'supports'),
  ('RACE-0001', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', '§25.3 Übersicht zum Windschattenfahren', 'supports'),
  ('RACE-0002', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§5.5 c)(iv), (vi)', 'supports'),
  ('RACE-0002', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', '§26.1–26.2, §27.2, §28', 'supports'),
  ('RACE-0003', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§3.3 e)(i), §5.6', 'supports'),
  ('RACE-0003', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', '§14.3 a), §14.5, §15.1', 'supports'),
  ('RACE-0004', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§5.5 c)(v), §5.7', 'supports'),
  ('RACE-0004', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', '§27.3, §29.1 (500 m vs WT 100 m)', 'supports'),
  ('RACE-0005', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§4.2 a), §4.4 b)–e)', 'supports'),
  ('RACE-0005', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', '§21.2, §21.5–21.6', 'supports'),
  ('RACE-0006', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§4.11 a)(viii), d), f)', 'supports'),
  ('RACE-0007', null, 'swim england, rlss uk and british triathlon stress outdoor swim safety', 'Safety advice list (29 Mar 2021)', 'supports'),
  ('RACE-0008', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§4.3, §4.4 a)', 'supports'),
  ('RACE-0008', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', '§21.2', 'context'),
  ('RACE-0009', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§4.1 a), c)–d)', 'supports'),
  ('RACE-0009', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', '§18.2', 'supports'),
  ('RACE-0010', '10.7326/m17-0847', null, 'Abstract: results (swim n = 90; 1.74 and 18.6 per 100,000)', 'supports'),
  ('RACE-0011', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§4.11 f), §5.2 j), §6.4 a)', 'supports'),
  ('RACE-0011', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', '§7.3 and Anlage (Kopfhörer, Uhr, Telefon)', 'supports'),
  ('RACE-0012', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§10.5 a)', 'supports'),
  ('RACE-0012', '10.4085/1062-6050-48.2.25', null, 'Recommendation 17: 30-minute rule', 'supports'),
  ('RACE-0013', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§17.17', 'supports'),
  ('RACE-0014', null, 'world para athletics rules and regulations (february 2023)', 'Guide runner rules, T11/T12 (library key finding)', 'supports'),
  ('RACE-0015', null, 'hyrox adaptive rulebook 2026/27 (en)', '§8.4 guide runners; §8.2 item 6 tether', 'supports'),
  ('RACE-0016', null, 'hyrox adaptive rulebook 2026/27 (en)', 'D/deaf division; §8.2 items 1 and 3', 'supports'),
  ('RACE-0016', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§4.11 f), §5.2 j), §6.4 a)', 'context'),
  ('RACE-0017', null, 'hyrox singles rulebook 2026/27 (en)', '§12 and penalty table codes 01–04', 'supports'),
  ('RACE-0018', null, 'hyrox singles rulebook 2026/27 (en)', '§10.1–10.2, §10.5, penalty code 18', 'supports'),
  ('RACE-0019', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', '§4.4 b) adjustment table', 'supports'),
  ('RACE-0019', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', '§21.2–21.3, §21.5', 'supports'),
  ('RACE-0020', null, 'world triathlon competition rules 2026 (edition 13 december 2025, amended 31 march and 29 april 2026)', 'Items left to the race (draft option, cut-offs, wetsuit call)', 'context'),
  ('RACE-0020', null, 'sportordnung der deutschen triathlon union e.v. (spo), ausgabe 2026', 'Ausschreibung / Wettkampfbesprechung exceptions', 'context')
) as v(rule_id, doi, title_lc, pointer, role)
join evidence_rule r on r.rule_id = v.rule_id
join kb_source s
  on (v.doi is not null and s.doi = v.doi)
  or (v.doi is null and lower(s.title) = v.title_lc)
on conflict (rule_id, source_id) do update set
  pointer = excluded.pointer,
  role    = excluded.role;
