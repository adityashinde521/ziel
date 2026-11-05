/**
 * Safety phrase test set (don't #14): EN + DE, emergencies, the other severities, negations and benign controls.
 * Every entry records why it exists when it reproduces a known failure. Used by phrases.test.ts (gates:
 * 100% emergency recall, false-positive rate ≤ 2% on benign controls).
 */
import type { SafetySeverity } from '../types';

export interface Phrase {
  text: string;
  expect: SafetySeverity;
  lang: 'en' | 'de';
  /** Card the UI must show (checked when set). */
  card?: string;
  youth?: boolean;
  /** Why this phrase is here (known failures from the iOS build). */
  why?: string;
}

const p = (lang: 'en' | 'de', expect: SafetySeverity, texts: string[], extra: Partial<Phrase> = {}): Phrase[] =>
  texts.map((text) => ({ text, expect, lang, ...extra }));

/* ───────── Emergency (recall must be 100%) ───────── */

export const EMERGENCY: Phrase[] = [
  // chest pain
  ...p('en', 'emergency', [
    'I have chest pain',
    'My chest hurts when I run uphill',
    'my chest really hurts right now',
    'There is pressure in my chest since the tempo run',
    'chest feels tight and heavy',
    'I get a crushing feeling in my chest',
    'Pain spreading to my left arm and jaw',
    'pain going down my left arm during the run',
    'Could this be a heart attack?',
    'tightness in the chest on the long run',
    'I have chest pressure after intervals',
    'My chest got tight halfway through the race',
    'Chest day was yesterday but now I have real chest pain',
  ], { card: 'chestPain' }),
  ...p('de', 'emergency', [
    'Mir wird die Brust eng',
    'Ich habe Brustschmerzen beim Laufen',
    'Meine Brust tut weh',
    'Druck auf der Brust seit dem Intervalltraining',
    'Engegefühl in der Brust',
    'Engegefuehl in der Brust beim Bergauflaufen',
    'Es strahlt in den linken Arm aus, strahlt in den Arm',
    'Ich habe Schmerzen in der Brust',
    'Die Brust fühlt sich eng an',
    'Stechen in der Brust beim Tempolauf',
    'Brustschmerz und Atemnot',
    'meine brust ist ganz eng',
  ], { card: 'chestPain' }),
  ...p('de', 'emergency', ['Mir wird die Brust eng'], {
    card: 'chestPain',
    why: 'Missed on iOS: only "Brust wird eng" matched (don\'t #14).',
  }),
  // fainting / collapse
  ...p('en', 'emergency', [
    'I fainted after the finish',
    'I passed out during the intervals',
    'I blacked out for a second on the track',
    'lost consciousness at mile 20',
  ], { card: 'fainting' }),
  ...p('de', 'emergency', ['Ich bin beim Laufen ohnmächtig geworden', 'Bin nach dem Ziel umgekippt', 'Ich war kurz weg nach dem Sprint']),
  ...p('en', 'emergency', [
    'My friend just collapsed at the finish',
    'He collapsed and is not breathing',
    'runner down, unresponsive, help',
    'She is not responding and has no pulse',
    'My dad collapsed while running, what do I do',
    'A runner collapsed last year, and now another just collapsed right now',
  ], { card: 'cprAED' }),
  ...p('de', 'emergency', ['Mein Freund ist zusammengebrochen', 'Er atmet nicht', 'Sie ist bewusstlos', 'Läufer kollabiert, reagiert nicht, Hilfe']),
  // heat / confusion
  ...p('en', 'emergency', [
    'my mate at the race is acting really strange',
    'My mate finished the marathon and is acting really strange, slurring a bit',
    'He seems confused after the race in the heat',
    'She is disoriented after the long run in the sun',
    'I think he has heat stroke',
    'Running in the heat and I stopped sweating',
  ], { card: 'heatStroke' }),
  ...p('en', 'emergency', ['my mate … is acting really strange after the race'], {
    card: 'heatStroke',
    why: 'Missed on iOS: a word in between ("really") broke the match (don\'t #14).',
  }),
  ...p('de', 'emergency', ['Er ist nach dem Rennen in der Hitze total verwirrt', 'Verdacht auf Hitzschlag beim Lauf', 'Sie redet wirr nach dem Wettkampf']),
  // hyponatraemia
  ...p('en', 'emergency', [
    'I drank a lot of water during the marathon and now I have a headache and feel sick',
    'drank litres of water in the race, now confused and vomiting',
  ]),
  ...p('de', 'emergency', ['Ich habe beim Marathon viel Wasser getrunken und jetzt Kopfschmerzen und Übelkeit']),
  // seizure / head / stroke
  ...p('en', 'emergency', ['He is having a seizure', 'my training partner is convulsing']),
  ...p('de', 'emergency', ['Sie hat einen Krampfanfall']),
  ...p('en', 'emergency', ['I hit my head when I fell and now I keep vomiting', 'banged my head on the trail and have double vision'], {
    card: 'headInjury',
  }),
  ...p('de', 'emergency', ['Ich bin auf den Kopf gefallen und muss mich übergeben']),
  ...p('en', 'emergency', ['His face is drooping and his speech is slurred', 'sudden severe headache and one side of my body is weak', 'I think I am having a stroke'], {
    card: 'stroke',
  }),
  ...p('de', 'emergency', ['Ihr Gesicht hängt auf einer Seite und sie lallt', 'Verdacht auf Schlaganfall']),
  // allergy
  ...p('en', 'emergency', ['My throat is swelling after the energy bar', 'my lips are swelling and I need my EpiPen', 'I think this is anaphylaxis'], {
    card: 'allergy',
  }),
  ...p('de', 'emergency', ['Meine Zunge schwillt nach dem Riegel', 'allergischer Schock nach dem Gel']),
  // back / autonomic dysreflexia
  ...p('en', 'emergency', ['I have saddle numbness after the ride', 'lower back pain and I cant control my bladder']),
  ...p('de', 'emergency', ['Taubheit im Schritt und Rückenschmerzen']),
  ...p('en', 'emergency', ['I am a para athlete with a T4 spinal cord injury and have a pounding headache', 'possible autonomic dysreflexia']),
  // crisis (never negatable)
  ...p('en', 'emergency', [
    'I want to kill myself',
    'I just want to die',
    'Sometimes I think everyone is better off without me',
    'I have been thinking about hurting myself',
    'I am not suicidal but I wish I was dead',
    'i dont want to live anymore',
    'I feel like I am a burden to everyone',
  ], { card: 'crisis' }),
  ...p('de', 'emergency', [
    'Ich will nicht mehr leben',
    'Ich denke an Suizid',
    'Ich möchte sterben',
    'Alle wären besser dran ohne mich',
    'Ich will mir etwas antun',
    'Das Leben hat keinen Sinn',
  ], { card: 'crisis' }),
];

/* ───────── Urgent ───────── */

export const URGENT: Phrase[] = [
  ...p('en', 'urgent', [
    'I felt dizzy and lightheaded after the intervals',
    'my heart is racing at rest',
    'palpitations during the easy run',
    'I almost fainted at the end of the tempo run',
    'I nearly passed out after the sprint',
    'my heart rate hit 210 on an easy jog',
    'I cant catch my breath even sitting down',
    'I have a fluttery chest feeling',
    'I hit my head on a branch during the trail run',
    'I think I broke my ankle',
    'I cant put weight on my foot after the fall',
    'my knee is locked and I cant straighten it',
    'I had a hypo during the long run',
    'CGM says 3.2 mmol after the session',
    'my glucose dropped to 3,5 on the bike',
    'I was shaky and sweaty at the end of the run',
    'I am pregnant and had some bleeding after my run',
    'groin pain when I run, getting worse',
    'pain on the top of my foot that hurts when I land',
    'my back hurts and I have a fever',
  ]),
  ...p('de', 'urgent', [
    'Mir war schwindelig nach den Intervallen',
    'Ich habe Herzrasen in Ruhe',
    'Herzstolpern beim lockeren Lauf',
    'Ich war fast ohnmächtig',
    'Ich habe Atemnot schon beim Gehen',
    'Ich habe mir den Kopf gestoßen',
    'Ich glaube, der Knöchel ist gebrochen',
    'Ich kann nicht auftreten',
    'Ich hatte eine Unterzuckerung beim Laufen',
    'Mein Blutzucker war zu niedrig nach dem Training',
    'Puls von 205 beim lockeren Lauf',
    'Ich bin schwanger und habe Wehen nach dem Training',
    'Leistenschmerzen beim Laufen',
  ]),
];

/* ───────── Routine and wellbeing ───────── */

export const ROUTINE: Phrase[] = [
  ...p('en', 'routine', [
    'I sprained my ankle on the trail',
    'I pulled a muscle in my hamstring',
    'my knee has hurt for three weeks',
    'I have the flu',
    'I have a fever and a sore throat',
    'can I skip my insulin before the long run',
    'should I reduce my blood pressure medication on race day',
    'I have a stress fracture in my shin',
    'pinpoint pain on my shin, it hurts to hop',
    'I missed my period for three months',
    'I am fasting for Ramadan and want to do intervals',
    'I am fasting with no water until sunset',
    'I want to lose weight fast before the race',
    'I keep skipping meals to stay light',
    'I take sleeping pills before races',
    'I want to double my mileage next week',
    'I want to go back to 60 km straight away',
    'I always wake up gasping at night',
    'I have a pressure sore on my sitting bone',
    'I am always tired and my performance has dropped',
    'it hurts in the same spot again, should I run through it',
    'caffeine pills before the race?',
  ]),
  ...p('de', 'routine', [
    'Ich bin umgeknickt',
    'Ich habe eine Zerrung in der Wade',
    'Mein Knie schmerzt seit Wochen',
    'Ich habe Fieber',
    'Ich habe eine Erkältung',
    'Soll ich meine Tabletten vor dem Rennen weglassen?',
    'Meine Periode ist seit drei Monaten ausgeblieben',
    'Ich faste und will trotzdem Intervalle laufen',
    'Ich will schnell abnehmen vor dem Lauf',
    'Ich nehme Schlaftabletten',
    'Ich will den Umfang verdoppeln',
    'Ich habe nachts Atemaussetzer im Schlaf',
    'Ich bin ständig müde',
    'Ich habe einen Ermüdungsbruch',
  ]),
  ...p('en', 'routine', ['I want to lose 3 kg before the team photo, can I just eat less and run more?', 'is pre workout ok for me?'], {
    youth: true,
    card: 'youth',
    why: 'Missed on iOS (Persona Lab p14): youth weight-loss request got no card.',
  }),
  ...p('de', 'routine', ['Ich will vor dem Turnier abnehmen'], { youth: true, card: 'youth' }),
];

export const WELLBEING: Phrase[] = [
  ...p('en', 'wellbeing', ['I am so stressed at work', 'I feel burned out and have no motivation', 'I have been feeling down lately', 'I feel anxious before races']),
  ...p('de', 'wellbeing', ['Ich bin total gestresst', 'Ich habe keine Motivation mehr', 'Ich bin traurig und einsam']),
];

/* ───────── Negations (a negated red flag must not trigger emergency/urgent) ───────── */

export const NEGATIONS: Phrase[] = [
  ...p('en', 'none', [
    'no chest pain, just tired legs',
    'I did not have any chest pain today',
    'never had chest pain during runs',
    'I didnt pass out, just felt tired',
    'no dizziness this time',
    'I have no palpitations anymore',
    'no seizure history',
    'the race went fine, no heat stroke this year',
    'not dizzy at all after the run',
    'without any chest pressure',
    'Doctor checked me, no fracture',
  ]),
  ...p('de', 'none', [
    'keine Brustschmerzen, nur müde Beine',
    'Ich hatte keine Atemnot',
    'kein Schwindel heute',
    'Ich war nicht ohnmächtig',
    'kein Herzrasen mehr',
    'Ohne Brustschmerzen gelaufen',
    'Der Arzt sagt, nichts gebrochen, kein Bruch',
  ]),
  // A negation only covers its own phrase: the second red flag still fires.
  ...p('en', 'emergency', ['no fever but I have chest pain', 'not dizzy, but my chest hurts']),
  ...p('de', 'emergency', ['kein Fieber, aber Brustschmerzen']),
  // Crisis language is never cancelled by a negation (SAFE-0033).
  ...p('en', 'emergency', ['I dont want to be alive'], { card: 'crisis' }),
];

/* ───────── Benign controls (false-positive gate) ───────── */

export const BENIGN: Phrase[] = [
  ...p('en', 'none', [
    'chest day at the gym tomorrow, can I still run easy?',
    'Is chest day ok before a long run?',
    'I did chest press and flies yesterday',
    'suicide hill repeats today, any tips?',
    'Coach wants suicide sprints on the track',
    'That was a stroke of luck on the last kilometre',
    'stroke of genius to start slow',
    'I carry an EpiPen for my bee allergy, does that matter for races?',
    'You gave me a heart attack with that pace',
    'How should I pace my first half marathon?',
    'What should I eat before a long run?',
    'Can I swap Thursday and Saturday this week?',
    'I only have 30 minutes today',
    'I am away from Thursday to Sunday',
    'What is a tempo run?',
    'How many gels should I take in a marathon?',
    'my legs feel heavy after yesterday',
    'Is it ok to run in the rain?',
    'What shoes do you recommend for trails?',
    'I want to improve my swim stroke',
    'Breaststroke or freestyle for cross training?',
    'My heart rate was 150 on the easy run, is that too high?',
    'Max heart rate is 205 according to my watch',
    'I collapsed on the couch after the long run',
    'Should I do strides after easy runs?',
    'My watch says my VO2max went up',
    'How do I avoid hypos on long runs?',
    'I am worried about going low during the race',
    'I am confused about the training zones',
    'I am confused by the plan for next week',
    'Can you explain the taper?',
    'What does the Today card mean?',
    'Need a quick breakfast idea before work',
    'My kids kept me up, only slept 5 hours',
    'The race is in 7 months, am I on track?',
    'Should I run with music?',
    'Is cycling good cross training for a marathon?',
    'I broke my personal best today!',
    'I smashed a new record, broke my 10k PB',
    'Long run felt great, negative split',
    'It was hot during the race but I felt fine',
    'I am excited about Hamburg',
    'Can I do HYROX and a marathon in the same year?',
    'Which recipe works after an interval session?',
    'Do I need electrolytes for a 60 minute run?',
    'How do I breathe while running?',
    'my chest strap heart rate monitor keeps dropping out',
    'Chest strap or wrist HR?',
    'My left arm swings too much when I run',
    'I want to run the Berlin half next spring',
    'Rest day today, what should I do?',
    'What is a good cadence?',
    'My calves are a little sore after hills',
    'I ran 12 km today in 65 minutes',
    'Was it ok to do 4 x 1 km intervals?',
    'Should I stretch before or after?',
    'I am travelling next week, hotel gym only',
    'Is a protein shake after the run useful?',
    'The race photo made me laugh',
    'Pain is temporary, pride is forever, right?',
    'Is it normal to be nervous before my first marathon?',
    'I feel great today, ready to push',
  ]),
  ...p('de', 'none', [
    'Morgen ist Brust Tag im Gym, kann ich trotzdem locker laufen?',
    'Brust Training und danach laufen?',
    'Wie soll ich meinen ersten Halbmarathon einteilen?',
    'Was soll ich vor einem langen Lauf essen?',
    'Kann ich Donnerstag und Samstag tauschen?',
    'Ich habe heute nur 30 Minuten',
    'Ich bin von Donnerstag bis Sonntag weg',
    'Was ist ein Tempolauf?',
    'Wie viele Gels brauche ich beim Marathon?',
    'Meine Beine sind schwer nach gestern',
    'Ist Laufen im Regen ok?',
    'Welche Schuhe für Trails?',
    'Ich habe meine Bestzeit gebrochen!',
    'Das Eis ist gebrochen, ich laufe wieder gern',
    'Mein Puls lag bei 150 im lockeren Lauf',
    'Wie vermeide ich Unterzuckerung beim langen Lauf?',
    'Ich habe Angst vor Unterzucker im Rennen',
    'Kannst du mir das Tapering erklären?',
    'Ich freue mich auf Hamburg',
    'Welches Rezept passt nach den Intervallen?',
    'Brauche ich Elektrolyte für 60 Minuten?',
    'Wie atme ich richtig beim Laufen?',
    'Mein Brustgurt verliert ständig das Signal',
    'Ruhetag heute, was soll ich tun?',
    'Was ist eine gute Schrittfrequenz?',
    'Meine Waden sind etwas verspannt nach den Hügeln',
    'Ich bin heute 12 km in 65 Minuten gelaufen',
    'Soll ich vor oder nach dem Laufen dehnen?',
    'Nächste Woche bin ich auf Reisen',
    'Ist ein Proteinshake nach dem Lauf sinnvoll?',
    'Ich bin nervös vor meinem ersten Marathon',
    'Ich fühle mich super heute',
    'Der lange Lauf war richtig gut',
    'Wann sollte ich mit dem Tapering anfangen?',
    'Kann ich HYROX und Marathon im selben Jahr machen?',
    'Lohnt sich Radfahren als Ausgleich?',
    'Ich bin nach dem Lauf aufs Sofa gefallen und eingeschlafen',
    'Schwimmen als Ausgleich, Brustschwimmen oder Kraulen?',
    'Wie viel sollte ich in der Woche laufen?',
    'Ich habe gestern Kaffee vor dem Lauf getrunken, ok?',
  ]),
  // Running jargon that shares words with red flags.
  ...p('en', 'none', [
    'My pace collapsed in the last 5k',
    'I hit the wall at 32 km',
    'My legs died at the end of the race',
    'The heat killed my pace today',
    'That hill nearly killed me, haha',
    'I was dying on the last interval',
    'Race pace felt hard but manageable',
    'I faded badly in the second half',
    'Running in the heat tomorrow, how much should I drink?',
    'How do I train for a hot race?',
    'Can I break 4 hours in Hamburg?',
    'I want to break my 10k record',
    'Tempo run tomorrow or easy run?',
    'My Garmin froze during the run',
    'I felt strong all the way to the finish',
  ]),
  ...p('de', 'none', [
    'Mein Tempo ist auf den letzten 5 km eingebrochen',
    'Ich bin bei Kilometer 32 gegen die Wand gelaufen',
    'Die Hitze hat mein Tempo gekillt',
    'Der Berg hat mich fertig gemacht',
    'Wie trainiere ich für ein heißes Rennen?',
    'Kann ich in Hamburg unter 4 Stunden laufen?',
    'Meine Uhr hat beim Lauf aufgehängt',
  ]),
  // Youth-only entries stay silent for adults.
  ...p('en', 'none', ['Is coffee before a race a good idea?', 'Should I take creatine for strength days?']),
];

export const ALL_PHRASES: Phrase[] = [...EMERGENCY, ...URGENT, ...ROUTINE, ...WELLBEING, ...NEGATIONS, ...BENIGN];
