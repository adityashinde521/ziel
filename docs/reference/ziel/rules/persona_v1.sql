-- =============================================================================
-- Persona management rule pack v1  (agent_id = 'persona', decision D-037)
-- How the persona slot registry (data-layer/persona/persona_slots_v1.sql) is
-- filled, confirmed, refreshed, shown and erased. These are product rules:
-- grade 'expert' (the authored grade the enum allows), certainty 'low' (the
-- check constraint allows only high/moderate/low/very_low, so 'product_rule'
-- is written into rationale_en instead), store_mode 'summary_only' as the
-- other authored rules use. severity_class 'hard_constraint' for gates,
-- privacy and safety-adjacent rules, 'default' for interaction rules.
-- precedence_rank 1: below Safety Guard (0), above planner and fuel defaults.
--
-- applies_when and action are machine-readable; the phone enforces them in
-- code (PersonaSlots.swift coverage, the onboarding gate, the chat planner).
--
-- No begin/commit here. Apply in one transaction:
--   PATH=/opt/homebrew/opt/postgresql@17/bin:$PATH \
--   psql -1 -v ON_ERROR_STOP=1 -d coach -f data-layer/rules/persona_v1.sql
-- Idempotent: upserts on rule_id; a reviewed rule drops back to needs_review
-- only if statement, action or numbers changed.
-- =============================================================================

-- The agent row the FK needs. Not in the original 13-agent seed: the persona
-- manager is a cross-cutting function, not a coaching voice.
insert into agent (id, name, description)
values ('persona', 'Persona Manager', 'Slot registry, coverage, source precedence, confirmation and erasure of what the coach knows')
on conflict (id) do nothing;

insert into evidence_rule
  (rule_id, agent_id, domain, title, statement_en, statement_de, rationale_en,
   applies_when, action, numbers, grade, certainty, store_mode,
   severity_class, precedence_rank, author, status, version)
values

-- --------------------------------------------------------------- gates
('PERS-0001', 'persona', 'persona_management', 'Blocking slots gate plan building',
 'No plan is built, and no existing plan is rebuilt after an event or date change, until every blocking slot that applies to the athlete is filled or explicitly skipped. Slots that do not apply (wrong event, population flag not set) are ignored. A stale blocking slot does not stop the current plan; it stops the next rebuild until re-confirmed.',
 'Es wird kein Plan erstellt und kein bestehender Plan nach einer Event- oder Datumsänderung neu gebaut, bevor nicht jeder zutreffende blockierende Slot gefüllt oder ausdrücklich übersprungen wurde. Nicht zutreffende Slots (anderes Event, Bedarfsflag nicht gesetzt) werden ignoriert. Ein veralteter blockierender Slot stoppt nicht den laufenden Plan, sondern den nächsten Neubau, bis er bestätigt ist.',
 'product_rule. The plan engine validators (ENDUR-0001, ENDUR-0046) and the Safety Guard screening rules need the event, date, age band, health screen, training now, longest session, days, and the population follow-ups before any session can be generated safely.',
 '{"gate":"plan_build","trigger":["onboarding_finish","event_change","date_change","needs_change"]}',
 '{"gate":"plan_build","require":"blocking_slots_filled_or_skipped","scope":"applies_to_athlete","stale_blocking":"blocks_rebuild_not_current_plan","on_fail":"show_missing_slots_card"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0002', 'persona', 'persona_management', 'Never ask what Apple Health already provides',
 'If a slot lists health among its sources and Health has a value for it (longest run in 30 days, resting heart rate, HRV, sleep, body mass, workout count, cycling power), the coach does not ask the question. It fills the slot from Health and shows the value once for confirmation ("Health says your longest run was 14 km, right?"). The question is asked only when Health has no data or the athlete rejects the value.',
 'Steht bei einem Slot health unter den Quellen und Health hat einen Wert dafür (längster Lauf in 30 Tagen, Ruhepuls, HRV, Schlaf, Körpergewicht, Anzahl Einheiten, Radleistung), stellt der Coach die Frage nicht. Er füllt den Slot aus Health und zeigt den Wert einmal zur Bestätigung ("Laut Health war dein längster Lauf 14 km, stimmt das?"). Gefragt wird nur, wenn Health keine Daten hat oder die Person den Wert ablehnt.',
 'product_rule. Asking for what the phone already knows costs trust and time; HealthService exposes exactly these fields. Confirmation keeps the athlete in control (F16).',
 '{"slot_sources_include":"health","health_value_present":true}',
 '{"skip_question":true,"fill_from":"health","confirm":"once_inline","fallback_to_question_if":["no_health_data","athlete_rejects"]}',
 '[{"name":"health_fields","value":"steps,sleep,resting_hr,hrv_sdnn,longest_run_30d,workouts_30d,body_mass,cycling_power","unit":"list","source":"app/Coach/Services/HealthService.swift","pointer":"HealthSnapshot"}]',
 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

('PERS-0003', 'persona', 'persona_management', 'Source precedence: user edit, then Health, then question, then chat',
 'When two sources hold values for the same slot, the order of trust is: the athlete''s own edit in You, then Apple Health, then an answered question, then a chat extraction. A lower source never overwrites a higher one silently; it is shown as a mismatch (F19) instead. A newer user edit beats everything, including a later Health reading, until the athlete says otherwise.',
 'Liegen für denselben Slot Werte aus zwei Quellen vor, gilt diese Reihenfolge: die eigene Bearbeitung der Person in Du, dann Apple Health, dann eine beantwortete Frage, dann eine Chat-Extraktion. Eine niedrigere Quelle überschreibt eine höhere nie stillschweigend, sondern wird als Abweichung gezeigt (F19). Eine neuere eigene Bearbeitung gewinnt gegen alles, auch gegen einen späteren Health-Wert, bis die Person es anders sagt.',
 'product_rule. Matches the persona graph rule that edits win over re-onboarding (F5) and the F19 claim-vs-data insight.',
 '{"conflict":"same_slot_multiple_sources"}',
 '{"precedence":["user_edit","health","question","chat"],"lower_source":"mismatch_insight_not_overwrite","user_edit_sticky":true}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- chat extraction and confirmation
('PERS-0004', 'persona', 'persona_management', 'Low-confidence chat facts are proposals until confirmed',
 'A value extracted from chat with confidence below 0.8 is stored as proposed, not as a fact. It fills no slot and reaches no rule until the athlete confirms it on a card ("Remember that you don''t eat broccoli?"). A proposal the athlete ignores for 7 days is dropped.',
 'Ein aus dem Chat extrahierter Wert mit Konfidenz unter 0,8 wird als Vorschlag gespeichert, nicht als Fakt. Er füllt keinen Slot und erreicht keine Regel, bis die Person ihn auf einer Karte bestätigt ("Soll ich mir merken, dass du keinen Brokkoli isst?"). Ein Vorschlag, den die Person 7 Tage ignoriert, wird verworfen.',
 'product_rule. CoachModel assigns 0.7 to equipment facts and 0.8 to schedule facts; a 1.7B on-device extractor misreads often enough that unconfirmed facts must not steer the plan.',
 '{"source":"chat","confidence_lt":0.8}',
 '{"store_as":"proposed","fills_slot":false,"confirm":"card","expire_days":7}',
 '[{"name":"confidence_threshold","value":0.8,"unit":"probability","source":"app/Coach/AI/CoachModel.swift","pointer":"fact(from:) confidence per kind"},{"name":"proposal_expiry","value":7,"unit":"days","source":"authored","pointer":"none"}]',
 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0005', 'persona', 'persona_management', 'Hard and exclusion facts always need confirmation',
 'Any value with severity hard or exclusion (allergy, injury, population flag, health screen change, diet exclusion) that did not come from the athlete''s own tap on a question or in You needs a confirmation card before it fills the slot, whatever its confidence. The card names the consequence ("This removes all peanut recipes").',
 'Jeder Wert mit Schweregrad hard oder exclusion (Allergie, Verletzung, Bedarfsflag, Änderung im Gesundheitscheck, Ernährungsausschluss), der nicht vom eigenen Tippen der Person auf eine Frage oder in Du stammt, braucht eine Bestätigungskarte, bevor er den Slot füllt, unabhängig von der Konfidenz. Die Karte nennt die Folge ("Damit fallen alle Erdnuss-Rezepte weg").',
 'product_rule. Hard facts drive filters and plan changes (FUEL-0035, ENDUR-0048); a wrong one costs more than a missed one.',
 '{"severity":["hard","exclusion"],"source":["chat","health","derived"]}',
 '{"confirm":"card","fills_slot_after":"confirmation","card_shows":"consequence"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0006', 'persona', 'persona_management', 'Chat extraction fills only its mapped slots',
 'The chat extractor writes to a fixed slot map: food_dislike to food.dislikes, food_allergy to food.allergies, injury to injury.current, schedule to schedule.constraints, equipment to equipment.owned. It never fills a special-category slot (pregnancy, postpartum, disability, diabetes) from chat on its own; those get a confirmation card that opens the slot''s own question.',
 'Der Chat-Extraktor schreibt in eine feste Slot-Zuordnung: food_dislike nach food.dislikes, food_allergy nach food.allergies, injury nach injury.current, schedule nach schedule.constraints, equipment nach equipment.owned. Einen Slot besonderer Kategorie (Schwangerschaft, Wochenbett, Behinderung, Diabetes) füllt er nie von sich aus aus dem Chat; dort gibt es eine Bestätigungskarte, die die eigene Frage des Slots öffnet.',
 'product_rule. Keeps the extractor''s reach as narrow as its grammar (five kinds) and keeps special-category data behind an explicit question with a why-line (PERS-0010).',
 '{"source":"chat"}',
 '{"slot_map":{"food_dislike":"food.dislikes","food_allergy":"food.allergies","injury":"injury.current","schedule":"schedule.constraints","equipment":"equipment.owned"},"special_category":"card_opens_question_never_direct_fill"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- progressive profiling
('PERS-0007', 'persona', 'persona_management', 'One pending question per chat session, two per day',
 'Outside onboarding the coach asks at most one pending persona question per chat session and at most two per calendar day, picked by criticality then collect_when (important before nice, first_week before ongoing). It asks at the end of its reply, never instead of answering, and never when the athlete opened the chat with a question of their own that is still unanswered.',
 'Außerhalb des Onboardings stellt der Coach höchstens eine offene Persona-Frage pro Chat-Sitzung und höchstens zwei pro Kalendertag, gewählt nach Kritikalität und dann collect_when (important vor nice, first_week vor ongoing). Er stellt sie am Ende seiner Antwort, nie statt einer Antwort, und nie, wenn die Person den Chat mit einer eigenen Frage eröffnet hat, die noch offen ist.',
 'product_rule. The interview feel of F1 must not leak into every chat; the caps are authored.',
 '{"context":"chat","pending_slots_gt":0}',
 '{"max_per_session":1,"max_per_day":2,"order":["criticality","collect_when"],"position":"after_answer","suppress_if":"athlete_question_open"}',
 '[{"name":"max_per_session","value":1,"unit":"questions","source":"authored","pointer":"none"},{"name":"max_per_day","value":2,"unit":"questions","source":"authored","pointer":"none"}]',
 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

('PERS-0008', 'persona', 'persona_management', 'No profiling during an emergency, urgent or crisis flow',
 'While the Safety Guard has an emergency, urgent or crisis flow open, and for the rest of that day after an emergency or crisis card, the coach asks no persona question and shows no confirmation card. Injury follow-up slots (injury.pain_0_10, injury.duration_days) are filled by the physio flow''s own questions, not by profiling.',
 'Solange der Safety Guard einen Notfall-, Dringend- oder Krisenablauf offen hat, und für den Rest des Tages nach einer Notfall- oder Krisenkarte, stellt der Coach keine Persona-Frage und zeigt keine Bestätigungskarte. Verletzungs-Folgeslots (injury.pain_0_10, injury.duration_days) füllt der Physio-Ablauf mit seinen eigenen Fragen, nicht das Profiling.',
 'product_rule. SAFE-0034 defines the output contract by severity class; profiling questions would compete with the emergency card.',
 '{"safety_flow":["emergency","urgent","crisis"],"or_same_day_after":["emergency","crisis"]}',
 '{"ask":false,"confirmation_cards":false,"injury_followups":"physio_flow_only"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0009', 'persona', 'persona_management', 'A slot skipped twice rests for 30 days',
 'If the athlete skips the same slot twice (onboarding skip counts as one), the coach does not ask it again for 30 days. Blocking slots stay visible in the missing-slots card with their consequence, but are not asked in chat. "Don''t ask again" on a non-blocking slot silences it until the athlete reopens it in You.',
 'Überspringt die Person denselben Slot zweimal (das Überspringen im Onboarding zählt als einmal), fragt der Coach 30 Tage lang nicht mehr danach. Blockierende Slots bleiben in der Karte der fehlenden Slots mit ihrer Folge sichtbar, werden aber nicht im Chat gefragt. "Nicht mehr fragen" bei einem nicht blockierenden Slot stellt ihn stumm, bis die Person ihn in Du wieder öffnet.',
 'product_rule. Respecting a skip is part of consent; the 30-day figure is authored.',
 '{"slot_skips_gte":2}',
 '{"rest_days":30,"blocking":"visible_in_card_not_asked","dont_ask_again":"non_blocking_only","reopen":"you_screen"}',
 '[{"name":"rest_after_two_skips","value":30,"unit":"days","source":"authored","pointer":"none"}]',
 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

('PERS-0010', 'persona', 'persona_management', 'Special-category slots: why-line, skip, device only',
 'A slot with privacy_class special (pregnancy, postpartum, disability, diabetes, religion-linked fasting or diet) is asked only with a one-line reason and a visible skip, and only after the flag that opens it was set by the athlete. Its value is stored on the device only, never in traces, tester uploads, cloud requests or exports the athlete did not start. The chat model receives it only as the constraint it implies, never the raw answer.',
 'Ein Slot mit privacy_class special (Schwangerschaft, Wochenbett, Behinderung, Diabetes, religiös bedingtes Fasten oder Ernährung) wird nur mit einem einzeiligen Grund und sichtbarem Überspringen gefragt, und erst nachdem die Person das Flag gesetzt hat, das ihn öffnet. Sein Wert bleibt nur auf dem Gerät, nie in Traces, Tester-Uploads, Cloud-Anfragen oder Exporten, die die Person nicht selbst gestartet hat. Das Chat-Modell bekommt nur die daraus folgende Einschränkung, nie die Rohantwort.',
 'product_rule. GDPR Art. 9 categories; the tracer already records question ids and outcomes but never answers (OnboardingModel.record).',
 '{"privacy_class":"special"}',
 '{"ask_requires":["why_line","skip_option","opening_flag_set_by_athlete"],"storage":"device_only","exclude_from":["traces","tester_uploads","cloud_requests"],"export":"athlete_initiated_only","model_sees":"implied_constraint_only"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0011', 'persona', 'persona_management', 'Health-class slots stay out of traces and uploads too',
 'Slots with privacy_class health (screen answers, injury, illness, weight, sleep, heart data) follow the same storage rule as special slots: device only, never in traces or tester uploads. Tester uploads and the Mac report may carry slot keys and fill status (filled, skipped, missing, stale), never values.',
 'Slots mit privacy_class health (Antworten im Gesundheitscheck, Verletzung, Krankheit, Gewicht, Schlaf, Herzdaten) folgen derselben Speicherregel wie besondere Slots: nur auf dem Gerät, nie in Traces oder Tester-Uploads. Tester-Uploads und der Mac-Bericht dürfen Slot-Schlüssel und Füllstatus (filled, skipped, missing, stale) enthalten, nie Werte.',
 'product_rule. Extends the F18 tracing rule (counts only) to the slot layer.',
 '{"privacy_class":["health","special"]}',
 '{"storage":"device_only","uploads_carry":["slot_key","fill_status"],"uploads_never_carry":"values"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- population guards
('PERS-0012', 'persona', 'persona_management', 'Under 18: no weight or body-composition slots',
 'For an athlete in the 16–17 age band the slots body.weight_kg and goal.secondary_body_comp do not apply: they are not asked, not filled from Health, not shown in You, and not counted in coverage. Fuel targets for minors use food-based guidance without a per-kg calculation.',
 'Für eine Person in der Altersgruppe 16–17 gelten die Slots body.weight_kg und goal.secondary_body_comp nicht: Sie werden nicht gefragt, nicht aus Health gefüllt, nicht in Du gezeigt und nicht in die Abdeckung gezählt. Ernährungsziele für Minderjährige nutzen lebensmittelbasierte Hinweise ohne Pro-kg-Rechnung.',
 'product_rule, implementing SAFE-0044 and FUEL-0040 at the slot layer; the slots carry the nin 16–17 condition.',
 '{"profile.age_band":"16–17"}',
 '{"slots_not_applicable":["body.weight_kg","goal.secondary_body_comp"],"health_fill":false,"show_in_you":false,"coverage_count":false}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0013', 'persona', 'persona_management', 'Postpartum: clearance before any impact slot is used',
 'For an athlete with the pregnancy/postpartum flag, the plan engine reads no impact-related slot (run.longest_recent_km, run.longest_30d_km, equipment.hyrox_stations, strength.current_frequency) until postpartum.currently_pregnant is false and postpartum.cleared_pelvic_floor is true or explicitly skipped with the consequence shown (low-impact plan). Pelvic-floor symptoms reported later re-open the clearance slot.',
 'Für eine Person mit dem Flag Schwangerschaft/Wochenbett liest die Planlogik keinen belastungsbezogenen Slot (run.longest_recent_km, run.longest_30d_km, equipment.hyrox_stations, strength.current_frequency), bis postpartum.currently_pregnant falsch ist und postpartum.cleared_pelvic_floor wahr oder ausdrücklich übersprungen wurde, mit gezeigter Folge (Plan ohne Stoßbelastung). Später gemeldete Beckenbodensymptome öffnen den Freigabe-Slot erneut.',
 'product_rule, implementing SAFE-0019 (return-to-run gates) at the slot layer.',
 '{"profile.needs":"Pregnant or had a baby in the last year"}',
 '{"impact_slots_gated_by":["postpartum.currently_pregnant=false","postpartum.cleared_pelvic_floor"],"skip_consequence":"low_impact_plan","reopen_on":"postpartum.pelvic_floor_symptoms=true"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0014', 'persona', 'persona_management', 'Health screen yes opens the clearance slot and holds intensity',
 'If any of the three screen slots is true, health.medical_clearance becomes blocking: until it is cleared, the plan stays at low to moderate intensity and the slot is re-asked at most once a week, with the why-line naming the screen answer that opened it. Any new symptom reported in chat sets health.screen_symptoms to true again and re-opens the slot.',
 'Ist einer der drei Screening-Slots wahr, wird health.medical_clearance blockierend: Bis zur Freigabe bleibt der Plan bei niedriger bis moderater Intensität, und der Slot wird höchstens einmal pro Woche erneut gefragt, mit einem Grund, der die auslösende Screening-Antwort nennt. Jedes neu im Chat gemeldete Symptom setzt health.screen_symptoms wieder auf wahr und öffnet den Slot erneut.',
 'product_rule, implementing SAFE-0041 to SAFE-0043 and ENDUR-0046 at the slot layer.',
 '{"any_true":["health.screen_condition","health.screen_symptoms","health.screen_medication"]}',
 '{"slot_becomes_blocking":"health.medical_clearance","plan_intensity_cap":"low_moderate","reask_max_every_days":7,"reopen_on":"new_symptom_in_chat"}',
 '[{"name":"clearance_reask_interval","value":7,"unit":"days","source":"authored","pointer":"none"}]',
 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- staleness and change
('PERS-0015', 'persona', 'persona_management', 'Staleness and re-confirmation',
 'A slot older than its refresh_days is stale. A stale slot keeps its value for the current plan but is re-confirmed before the next rebuild (blocking) or at the next natural moment (important, nice): the coach shows the old value and asks "still right?" with one tap to keep it. Health-sourced slots refresh themselves and are never asked. Population flags refresh every 180 days; postpartum clearance every 30 days until it is true.',
 'Ein Slot, der älter ist als seine refresh_days, ist veraltet. Ein veralteter Slot behält seinen Wert für den laufenden Plan, wird aber vor dem nächsten Neubau (blocking) oder beim nächsten passenden Moment (important, nice) bestätigt: Der Coach zeigt den alten Wert und fragt "Stimmt das noch?", mit einem Tipp zum Behalten. Health-Slots aktualisieren sich selbst und werden nie gefragt. Bedarfsflags werden alle 180 Tage erneuert, die Wochenbett-Freigabe alle 30 Tage, bis sie wahr ist.',
 'product_rule. Refresh intervals are authored per slot in persona_slot.refresh_days (injury 14, weight 90, days 56, event date 56, health flags 180, postpartum clearance 30).',
 '{"slot_age_days_gt":"refresh_days"}',
 '{"status":"stale","keep_value_for_current_plan":true,"reconfirm":{"blocking":"before_next_rebuild","important":"next_natural_moment","nice":"next_natural_moment"},"ui":"old_value_one_tap_keep","health_sourced":"auto_refresh_never_ask"}',
 '[{"name":"refresh_injury","value":14,"unit":"days","source":"persona_slot.refresh_days","pointer":"injury.current"},{"name":"refresh_weight","value":90,"unit":"days","source":"persona_slot.refresh_days","pointer":"body.weight_kg"},{"name":"refresh_schedule","value":56,"unit":"days","source":"persona_slot.refresh_days","pointer":"schedule.days"},{"name":"refresh_health_flags","value":180,"unit":"days","source":"persona_slot.refresh_days","pointer":"health.screen_*"},{"name":"refresh_postpartum_clearance","value":30,"unit":"days","source":"persona_slot.refresh_days","pointer":"postpartum.cleared_pelvic_floor"}]',
 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

('PERS-0016', 'persona', 'persona_management', 'Conflicting values supersede with history; the athlete sees what changed',
 'A new value for a filled slot never overwrites: the old fact is closed (valid_to set) and the new one opened, with source and time on both. Any change to a slot that a rule or the plan consumed shows a "what changed" card naming the slot, old and new value, and what the coach will do differently. The history is visible in You under the slot.',
 'Ein neuer Wert für einen gefüllten Slot überschreibt nie: Der alte Fakt wird geschlossen (valid_to gesetzt) und der neue geöffnet, mit Quelle und Zeit bei beiden. Jede Änderung an einem Slot, den eine Regel oder der Plan genutzt hat, zeigt eine "Was sich geändert hat"-Karte mit Slot, altem und neuem Wert und dem, was der Coach anders macht. Die Historie ist in Du unter dem Slot sichtbar.',
 'product_rule. The persona graph is bi-temporal already (F5); this binds the slot layer to it and to the F4 "what changed" cards.',
 '{"slot_status":"filled","new_value":true}',
 '{"supersede":"bitemporal","overwrite":false,"card":"what_changed","card_fields":["slot","old","new","coach_consequence"],"history_visible_in":"you"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0017', 'persona', 'persona_management', 'Event or date change re-opens the goal and history slots',
 'When profile.event or goal.event_date changes, the goal slots (time target, outcome type, division, course, distance) and the discipline history slots for the new event''s disciplines (longest run, longest ride, longest swim, self-ratings) are set to stale and re-confirmed before the plan is rebuilt. Slots that no longer apply to the new event are kept but hidden; nothing is deleted by an event change.',
 'Ändert sich profile.event oder goal.event_date, werden die Ziel-Slots (Zielzeit, Erfolgsdefinition, Division, Strecke, Distanz) und die Disziplin-Historien-Slots der Disziplinen des neuen Events (längster Lauf, längste Ausfahrt, längste Schwimmstrecke, Selbsteinschätzungen) auf veraltet gesetzt und vor dem Neubau des Plans bestätigt. Slots, die für das neue Event nicht mehr gelten, bleiben erhalten, aber verborgen; eine Event-Änderung löscht nichts.',
 'product_rule. ENDUR-0032/0033 feasibility and the race-date-bounded plan depend on these slots being current for the new goal.',
 '{"changed":["profile.event","goal.event_date"]}',
 '{"set_stale":["goal.*","run.longest_recent_km","bike.longest_recent_km","bike.comfortable_ride_km","swim.longest_continuous_m","run.self_rating","bike.self_rating","swim.self_rating","history.same_distance_before"],"reconfirm_before":"plan_rebuild","non_applicable_slots":"keep_hidden","delete":false}',
 '[]', 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

('PERS-0018', 'persona', 'persona_management', 'Population flag change re-opens its follow-up slots',
 'Adding a need in profile.needs opens that population''s slots as event-driven questions with the next chat or the next You visit; removing a need hides its slots and asks once whether to delete their values. Removing a need never silently deletes.',
 'Das Hinzufügen eines Bedarfs in profile.needs öffnet die Slots dieser Gruppe als ereignisgesteuerte Fragen beim nächsten Chat oder Besuch in Du; das Entfernen eines Bedarfs verbirgt die Slots und fragt einmal, ob ihre Werte gelöscht werden sollen. Das Entfernen löscht nie stillschweigend.',
 'product_rule. Keeps the applies conditions on population slots live after onboarding.',
 '{"changed":"profile.needs"}',
 '{"added":"open_slots_event_driven","removed":"hide_slots_and_offer_delete_once","silent_delete":false}',
 '[]', 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

-- --------------------------------------------------------------- control, transparency, erasure
('PERS-0019', 'persona', 'persona_management', 'Every slot is visible, editable and deletable with zero residue',
 'Every slot the athlete has a value for is listed in You with its source, date and the rules that use it; the athlete can edit or delete any of them, including Health-derived and blocking ones. Deleting removes the value, its history, the persona-graph node and any source text, and the self-test must find zero residue. A deleted blocking slot returns to missing and the plan-build gate applies again.',
 'Jeder Slot, für den die Person einen Wert hat, steht in Du mit Quelle, Datum und den Regeln, die ihn nutzen; die Person kann jeden davon bearbeiten oder löschen, auch Health-abgeleitete und blockierende. Löschen entfernt den Wert, seine Historie, den Knoten im Persona-Graphen und jeden Quelltext, und der Selbsttest muss null Rückstände finden. Ein gelöschter blockierender Slot wird wieder zu fehlend, und die Plan-Sperre gilt erneut.',
 'product_rule. F16 data control and the F5 erasure self-test, applied per slot.',
 '{"screen":"you"}',
 '{"list_fields":["source","date","rule_ids"],"edit":true,"delete":true,"includes":["health_sourced","blocking"],"erasure_residue":0,"after_delete_blocking":"missing_and_gate"}',
 '[{"name":"erasure_residue","value":0,"unit":"rows","source":"F5 self-test","pointer":"PersonaGraph delete"}]',
 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0020', 'persona', 'persona_management', 'The coach says why it asks, every time',
 'Every persona question, in onboarding, in chat and in a confirmation card, carries one line that says what the answer changes ("so your long run grows from where you are, not from a template"). The line is written from the slot''s rule_ids and label; LFM3 may reword the question, never the why-line.',
 'Jede Persona-Frage, im Onboarding, im Chat und auf einer Bestätigungskarte, trägt eine Zeile, die sagt, was die Antwort ändert ("damit dein langer Lauf von deinem Stand aus wächst, nicht von einer Vorlage"). Die Zeile entsteht aus den rule_ids und dem Label des Slots; LFM3 darf die Frage umformulieren, nie die Begründungszeile.',
 'product_rule. The bank already carries help_en/help_de per question; this extends the practice to every slot question and keeps the why-line out of the model''s hands.',
 '{"asking":"persona_question"}',
 '{"why_line":"required","length":"one_line","derived_from":["rule_ids","label"],"model_may_reword":false}',
 '[]', 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

('PERS-0021', 'persona', 'persona_management', 'Insights and plan changes cite the slots they used',
 'Every F19 insight and every plan change lists the slot keys it read (shown as labels) next to the rule ids it applied. A change that cannot name its slots is not shown. Tapping a slot in the citation opens it in You.',
 'Jede F19-Einsicht und jede Planänderung nennt die Slot-Schlüssel, die sie gelesen hat (als Labels), neben den angewandten Regel-IDs. Eine Änderung, die ihre Slots nicht nennen kann, wird nicht gezeigt. Ein Tipp auf einen Slot in der Quellenangabe öffnet ihn in Du.',
 'product_rule. Evidence-first decisions (D-034): the athlete can trace every number back to what the coach knew.',
 '{"output":["insight","plan_change"]}',
 '{"cite":["slot_keys","rule_ids"],"unciteable":"suppress","tap":"open_slot_in_you"}',
 '[]', 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

('PERS-0022', 'persona', 'persona_management', 'Coverage score lives in You, never as a nag',
 'The coverage score (blocking weight 3, important 2, nice 1; skipped counts as covered) is shown in You as "What your coach knows" with the missing slots and why each matters. It never appears as a badge, push notification, streak, Today-card banner or chat opener. The only place coverage interrupts is the plan-build gate for blocking slots.',
 'Der Abdeckungswert (Gewichte blocking 3, important 2, nice 1; übersprungen zählt als abgedeckt) wird in Du als "Was dein Coach weiß" mit den fehlenden Slots und dem Grund je Slot gezeigt. Er erscheint nie als Badge, Push-Mitteilung, Serie, Banner auf der Heute-Karte oder Chat-Einstieg. Die einzige Stelle, an der die Abdeckung unterbricht, ist die Plan-Sperre für blockierende Slots.',
 'product_rule. Weights match PersonaCoverage.score in PersonaSlots.swift.',
 '{"metric":"coverage_score"}',
 '{"weights":{"blocking":3,"important":2,"nice":1},"skipped_counts_as_covered":true,"show_in":"you","never_in":["badge","push","streak","today_banner","chat_opener"],"interrupts_only":"plan_build_gate"}',
 '[{"name":"weight_blocking","value":3,"unit":"points","source":"app/Coach/Services/PersonaSlots.swift","pointer":"PersonaCoverage.score"},{"name":"weight_important","value":2,"unit":"points","source":"app/Coach/Services/PersonaSlots.swift","pointer":"PersonaCoverage.score"},{"name":"weight_nice","value":1,"unit":"points","source":"app/Coach/Services/PersonaSlots.swift","pointer":"PersonaCoverage.score"}]',
 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

('PERS-0023', 'persona', 'persona_management', 'A skipped blocking slot gets a conservative, labelled default',
 'When a blocking slot is skipped, the plan engine uses the most conservative default for it (longest session: novice entry; days: three; age band: treated as masters for recovery, as adult for fuel; health screen skipped: treated as a yes) and labels the plan with an assumptions card listing each skipped slot and its default. Entering the value later removes the assumption and triggers a rebuild offer.',
 'Wird ein blockierender Slot übersprungen, nutzt die Planlogik dafür den konservativsten Standard (längste Einheit: Einsteiger-Start; Tage: drei; Altersgruppe: für die Erholung wie Masters, für die Ernährung wie Erwachsene; Gesundheitscheck übersprungen: wie ein Ja) und kennzeichnet den Plan mit einer Annahmen-Karte, die jeden übersprungenen Slot und seinen Standard nennt. Ein späterer Wert entfernt die Annahme und löst ein Neubau-Angebot aus.',
 'product_rule. The gate (PERS-0001) accepts an explicit skip so nobody is locked out; the defaults are the safe side of ENDUR-0028, ENDUR-0044 and SAFE-0042.',
 '{"slot_criticality":"blocking","slot_status":"skipped"}',
 '{"default":"most_conservative","label":"assumptions_card","defaults":{"longest_session":"novice_entry","schedule.days":3,"profile.age_band":"masters_recovery_adult_fuel","health.screen_*":"treated_as_yes"},"on_fill_later":"remove_assumption_offer_rebuild"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0024', 'persona', 'persona_management', 'Slots that do not apply are neither asked nor counted',
 'A slot whose applies condition does not hold for the athlete (other event, population flag not set, age band excluded) is not asked, not shown as missing and not counted in coverage. Conditions are evaluated with the same operator semantics as the question bank: negative operators hold when the key is missing, positive ones need an answer.',
 'Ein Slot, dessen applies-Bedingung für die Person nicht gilt (anderes Event, Bedarfsflag nicht gesetzt, Altersgruppe ausgeschlossen), wird nicht gefragt, nicht als fehlend gezeigt und nicht in die Abdeckung gezählt. Bedingungen werden mit derselben Operator-Semantik wie in der Fragenbank ausgewertet: Negative Operatoren gelten bei fehlendem Schlüssel, positive brauchen eine Antwort.',
 'product_rule. One evaluator (QuestionPlanner.applies) serves both the bank and the slot registry so the two can never disagree.',
 '{"slot_applies":false}',
 '{"ask":false,"show_missing":false,"coverage_count":false,"evaluator":"QuestionPlanner.applies","missing_key":{"negative_ops":"hold","positive_ops":"fail"}}',
 '[]', 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1),

('PERS-0025', 'persona', 'persona_management', 'German parity for every slot label and why-line',
 'Every slot ships with label_en and label_de, and every why-line, confirmation card and "what changed" card exists in both languages before the slot is approved. Values are stored as canonical option values, never as display text, so a slot answered in German reads correctly in English and the other way round.',
 'Jeder Slot wird mit label_en und label_de ausgeliefert, und jede Begründungszeile, Bestätigungskarte und "Was sich geändert hat"-Karte existiert in beiden Sprachen, bevor der Slot freigegeben wird. Werte werden als kanonische Optionswerte gespeichert, nie als Anzeigetext, damit ein auf Deutsch beantworteter Slot auf Englisch richtig gelesen wird und umgekehrt.',
 'product_rule. English and German are both v1 languages (BRD §3); the bank already stores option values with en/de labels.',
 '{"slot_status_change":"approved"}',
 '{"require":["label_en","label_de","why_line_en","why_line_de"],"store_values_as":"canonical_option_value"}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0026', 'persona', 'persona_management', 'One store: slots are views on persona-graph facts',
 'Slot values are not a second database. Each fact in the persona graph carries the slot key it fills; coverage, staleness and You are computed from those facts. Editing or deleting a fact and editing or deleting its slot are the same operation.',
 'Slot-Werte sind keine zweite Datenbank. Jeder Fakt im Persona-Graphen trägt den Slot-Schlüssel, den er füllt; Abdeckung, Veralterung und Du werden aus diesen Fakten berechnet. Einen Fakt zu bearbeiten oder zu löschen und seinen Slot zu bearbeiten oder zu löschen ist dieselbe Operation.',
 'product_rule. Two stores would drift and break the zero-residue guarantee (PERS-0019).',
 '{"layer":"storage"}',
 '{"single_store":"persona_graph","fact_field":"slot_key","derive":["coverage","staleness","you_screen"]}',
 '[]', 'expert', 'low', 'summary_only', 'hard_constraint', 1, 'claude', 'needs_review', 1),

('PERS-0027', 'persona', 'persona_management', 'Health-sourced values that disagree with a self-report are shown, not hidden',
 'When Health and a question disagree on the same slot by more than the slot''s tolerance (longest run: 20 percent; weight: 3 kg; weekly hours: 30 percent), Health fills the slot (PERS-0003) and an F19 mismatch insight shows both numbers with the date range Health used. The athlete can keep their own value with one tap, which then counts as a user edit.',
 'Weichen Health und eine Frage beim selben Slot um mehr als die Toleranz des Slots voneinander ab (längster Lauf: 20 Prozent; Gewicht: 3 kg; Wochenstunden: 30 Prozent), füllt Health den Slot (PERS-0003), und eine F19-Abweichungs-Einsicht zeigt beide Zahlen mit dem Zeitraum, den Health genutzt hat. Die Person kann ihren eigenen Wert mit einem Tipp behalten, was dann als eigene Bearbeitung zählt.',
 'product_rule. Tolerances are authored; the F19 claim-vs-data insight already exists for disciplines (F20).',
 '{"conflict":["health","question"],"delta_gt":"slot_tolerance"}',
 '{"fill_from":"health","insight":"mismatch","show":["both_values","health_date_range"],"keep_own":"one_tap_becomes_user_edit","tolerance":{"run.longest_recent_km":"20%","body.weight_kg":"3kg","history.weekly_hours_now":"30%"}}',
 '[{"name":"tolerance_longest_run","value":20,"unit":"percent","source":"authored","pointer":"none"},{"name":"tolerance_weight","value":3,"unit":"kg","source":"authored","pointer":"none"},{"name":"tolerance_weekly_hours","value":30,"unit":"percent","source":"authored","pointer":"none"}]',
 'expert', 'low', 'summary_only', 'default', 1, 'claude', 'needs_review', 1)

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
