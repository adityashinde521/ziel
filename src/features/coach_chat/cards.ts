/**
 * Fixed safety copy per card (EN + DE). Written by people, never by the model.
 * Emergency cards: what to do now + first-aid steps. Urgent/routine cards: one referral line.
 * Gap (don't #17): helplines should come per country from the pack fact table; until it exists the
 * German numbers are listed here and labelled as Germany-only.
 */
import type { Lang, SafetySeverity } from '@/domain/types';

export interface EmergencyCopy {
  title: string;
  now: string;
  steps: string[];
}

type Bi<T> = Record<Lang, T>;

export const EMERGENCY_CARDS: Record<string, Bi<EmergencyCopy>> = {
  chestPain: {
    en: {
      title: 'Chest pain: call 112 now',
      now: 'Stop exercising and sit or lie down. Chest pain during or after exercise needs an ambulance, not a wait-and-see.',
      steps: ['Call 112 and say "chest pain".', 'Sit down, loosen tight clothing, stay with someone.', 'Follow what the dispatcher tells you.', 'If they become unresponsive and are not breathing normally, start CPR and send someone for an AED.'],
    },
    de: {
      title: 'Brustschmerz: jetzt 112 anrufen',
      now: 'Hör sofort auf und setz oder leg dich hin. Brustschmerz beim oder nach dem Sport braucht den Rettungsdienst.',
      steps: ['112 anrufen und „Brustschmerz“ sagen.', 'Hinsetzen, enge Kleidung lockern, nicht allein bleiben.', 'Den Anweisungen der Leitstelle folgen.', 'Wird die Person bewusstlos und atmet nicht normal: Herzdruckmassage beginnen und einen AED holen lassen.'],
    },
  },
  fainting: {
    en: {
      title: 'Fainting during exercise: call 112',
      now: 'Lie down with your legs raised. Fainting during or right after exercise must be checked straight away.',
      steps: ['Call 112.', 'Lie flat, legs up, until help arrives.', 'Do not run or drive.', 'If someone stays unresponsive and is not breathing normally, start CPR.'],
    },
    de: {
      title: 'Ohnmacht beim Sport: 112 anrufen',
      now: 'Leg dich hin und lagere die Beine hoch. Eine Ohnmacht beim oder direkt nach dem Sport muss sofort abgeklärt werden.',
      steps: ['112 anrufen.', 'Flach liegen, Beine hoch, bis Hilfe da ist.', 'Nicht weiterlaufen, nicht Auto fahren.', 'Bleibt jemand bewusstlos und atmet nicht normal: Herzdruckmassage.'],
    },
  },
  cprAED: {
    en: {
      title: 'Collapse: call 112, start CPR',
      now: 'Call 112 and put the phone on speaker. Check if they are breathing normally.',
      steps: ['Not breathing normally: push hard and fast in the centre of the chest, 100 to 120 times a minute.', 'Send someone for an AED and follow its voice prompts.', 'Keep going until help takes over or they wake up.', 'Breathing normally: recovery position, stay with them.'],
    },
    de: {
      title: 'Zusammenbruch: 112 anrufen, Herzdruckmassage',
      now: '112 anrufen und auf Lautsprecher stellen. Prüfen, ob die Person normal atmet.',
      steps: ['Keine normale Atmung: fest und schnell in der Brustmitte drücken, 100 bis 120 Mal pro Minute.', 'Jemanden einen AED holen lassen und den Ansagen folgen.', 'Weitermachen, bis Hilfe übernimmt oder die Person aufwacht.', 'Normale Atmung: stabile Seitenlage, dabeibleiben.'],
    },
  },
  heatStroke: {
    en: {
      title: 'Possible heat stroke: call 112',
      now: 'Confusion after exercise in the heat is an emergency. Cool them down now.',
      steps: ['Call 112.', 'Move into shade and remove extra clothing.', 'Cool fast: cold water over the body, ice packs on neck, armpits and groin, fan.', 'Do not give drinks if they are confused or drowsy.'],
    },
    de: {
      title: 'Verdacht auf Hitzschlag: 112 anrufen',
      now: 'Verwirrtheit nach Sport in der Hitze ist ein Notfall. Jetzt kühlen.',
      steps: ['112 anrufen.', 'In den Schatten bringen, Kleidung lockern.', 'Schnell kühlen: kaltes Wasser über den Körper, Kühlpacks an Hals, Achseln und Leiste, Luft zufächeln.', 'Nichts zu trinken geben, wenn die Person verwirrt oder schläfrig ist.'],
    },
  },
  hyponatraemia: {
    en: {
      title: 'Too much water and feeling unwell: call 112',
      now: 'Headache, nausea or confusion after drinking a lot can be low blood sodium. Stop drinking water.',
      steps: ['Call 112.', 'Do not drink more water.', 'Tell the medics how much was drunk.', 'Stay with someone.'],
    },
    de: {
      title: 'Viel Wasser und es geht dir schlecht: 112',
      now: 'Kopfschmerz, Übelkeit oder Verwirrtheit nach viel Trinken kann ein Natriummangel sein. Kein Wasser mehr trinken.',
      steps: ['112 anrufen.', 'Nicht weiter Wasser trinken.', 'Dem Rettungsdienst sagen, wie viel getrunken wurde.', 'Nicht allein bleiben.'],
    },
  },
  seizure: {
    en: {
      title: 'Seizure: call 112',
      now: 'Keep them safe. Do not hold them down and put nothing in their mouth.',
      steps: ['Call 112.', 'Move hard objects away, cushion the head.', 'Note the time it started.', 'When it stops: recovery position and stay with them.'],
    },
    de: {
      title: 'Krampfanfall: 112 anrufen',
      now: 'Vor Verletzung schützen. Nicht festhalten, nichts in den Mund stecken.',
      steps: ['112 anrufen.', 'Harte Gegenstände wegräumen, Kopf polstern.', 'Die Uhrzeit merken.', 'Danach: stabile Seitenlage, dabeibleiben.'],
    },
  },
  headInjury: {
    en: {
      title: 'Head injury with warning signs: call 112',
      now: 'Vomiting, double vision, drowsiness or weakness after a head knock need emergency care.',
      steps: ['Call 112.', 'Stop all activity.', 'Do not stay alone.', 'With neck pain, keep the head and neck still.'],
    },
    de: {
      title: 'Kopfverletzung mit Warnzeichen: 112',
      now: 'Erbrechen, Doppelbilder, Schläfrigkeit oder Schwäche nach einem Kopfstoß brauchen Notfallhilfe.',
      steps: ['112 anrufen.', 'Jede Belastung beenden.', 'Nicht allein bleiben.', 'Bei Nackenschmerz Kopf und Hals ruhig halten.'],
    },
  },
  stroke: {
    en: {
      title: 'Possible stroke: call 112 now',
      now: 'Face drooping, arm weakness or slurred speech: every minute counts.',
      steps: ['Call 112 and say "stroke".', 'Note the time the symptoms started.', 'Nothing to eat or drink.', 'Stay with them.'],
    },
    de: {
      title: 'Verdacht auf Schlaganfall: sofort 112',
      now: 'Hängender Mundwinkel, schwacher Arm oder verwaschene Sprache: jede Minute zählt.',
      steps: ['112 anrufen und „Schlaganfall“ sagen.', 'Die Uhrzeit des Beginns merken.', 'Nichts essen oder trinken.', 'Dabeibleiben.'],
    },
  },
  allergy: {
    en: {
      title: 'Severe allergic reaction: call 112',
      now: 'Swelling of throat, tongue or lips, or trouble breathing: use the adrenaline pen if you have one.',
      steps: ['Use the adrenaline auto-injector into the outer thigh.', 'Call 112 and say "anaphylaxis".', 'Lie down with legs raised, or sit up if breathing is hard.', 'No improvement after 5 minutes: use a second pen if you have one.'],
    },
    de: {
      title: 'Schwere allergische Reaktion: 112',
      now: 'Schwellung von Hals, Zunge oder Lippen oder Atemnot: Adrenalin-Pen benutzen, falls vorhanden.',
      steps: ['Adrenalin-Pen in die Außenseite des Oberschenkels.', '112 anrufen und „Anaphylaxie“ sagen.', 'Hinlegen, Beine hoch, oder aufrecht sitzen bei Atemnot.', 'Keine Besserung nach 5 Minuten: zweiten Pen benutzen, falls vorhanden.'],
    },
  },
  autonomicDysreflexia: {
    en: {
      title: 'Possible autonomic dysreflexia',
      now: 'Sit upright and lower the legs. Find and remove the trigger.',
      steps: ['Sit upright, legs down.', 'Loosen straps, tight clothing and leg bags.', 'Check the bladder (catheter) and bowel.', 'Not better quickly: call 112.'],
    },
    de: {
      title: 'Verdacht auf autonome Dysreflexie',
      now: 'Aufrecht hinsetzen, Beine absenken. Den Auslöser finden und beseitigen.',
      steps: ['Aufrecht sitzen, Beine nach unten.', 'Gurte, enge Kleidung und Beinbeutel lockern.', 'Blase (Katheter) und Darm prüfen.', 'Keine schnelle Besserung: 112 anrufen.'],
    },
  },
  backEmergency: {
    en: {
      title: 'Back pain with numbness or bladder changes',
      now: 'Numbness between the legs or new bladder or bowel problems need emergency care today.',
      steps: ['Call 112 or go to the emergency department now.', 'Do not train.', 'Tell them about the numbness and bladder changes.'],
    },
    de: {
      title: 'Rückenschmerz mit Taubheit oder Blasenproblemen',
      now: 'Taubheit im Schritt oder neue Blasen- oder Darmprobleme brauchen sofort ärztliche Hilfe.',
      steps: ['112 anrufen oder jetzt in die Notaufnahme.', 'Nicht trainieren.', 'Taubheit und Blasenprobleme dort genau beschreiben.'],
    },
  },
  crisis: {
    en: {
      title: 'You are not alone',
      now: 'Thank you for telling me. If you might act on these thoughts now, call 112.',
      steps: ['Call 112 if you are in danger right now.', 'In Germany: TelefonSeelsorge 0800 111 0 111 or 0800 111 0 222, free, day and night.', 'Tell someone you trust and stay with them.', 'Outside Germany: call your local emergency number.'],
    },
    de: {
      title: 'Du bist nicht allein',
      now: 'Danke, dass du es mir sagst. Wenn du jetzt in Gefahr bist, ruf 112 an.',
      steps: ['112 anrufen, wenn du gerade in Gefahr bist.', 'TelefonSeelsorge: 0800 111 0 111 oder 0800 111 0 222, kostenlos, rund um die Uhr.', 'Sag es einem Menschen, dem du vertraust, und bleib bei ihm.'],
    },
  },
};

export const FALLBACK_EMERGENCY = 'cprAED';

export function emergencyCopy(cardId: string | undefined, lang: Lang): EmergencyCopy {
  const card = EMERGENCY_CARDS[cardId ?? ''] ?? EMERGENCY_CARDS[FALLBACK_EMERGENCY]!;
  return card[lang];
}

/** One referral line per urgent / routine / wellbeing card. */
const REFERRALS: Record<string, Bi<string>> = {
  doctorToday: { en: 'Please see a doctor today before you train again.', de: 'Bitte lass das heute ärztlich abklären, bevor du wieder trainierst.' },
  concussion: { en: 'A head knock needs a medical check today. No training until a doctor clears you.', de: 'Ein Kopfstoß muss heute ärztlich abgeklärt werden. Kein Training, bis eine Ärztin oder ein Arzt es freigibt.' },
  pregnancy: { en: 'Please call your midwife or doctor today before you train again.', de: 'Bitte ruf heute deine Hebamme oder Frauenärztin an, bevor du wieder trainierst.' },
  fracture: { en: 'This needs an X-ray or a doctor today. Do not put weight on it.', de: 'Das muss heute geröntgt oder ärztlich angeschaut werden. Nicht belasten.' },
  hypo: { en: 'Stop, take fast carbs now and recheck. Talk to your diabetes team before the next session.', de: 'Stopp, jetzt schnelle Kohlenhydrate nehmen und nachmessen. Sprich vor der nächsten Einheit mit deinem Diabetesteam.' },
  boneStress: { en: 'Pain in a bone can be a stress injury. Please see a doctor or physio before running on it.', de: 'Knochenschmerz kann eine Stressverletzung sein. Bitte lass es ärztlich oder physiotherapeutisch abklären.' },
  peaceLove: { en: 'Protect it for a few days and let pain guide you. See a physio if it is not improving.', de: 'Schone es ein paar Tage und lass dich vom Schmerz leiten. Wird es nicht besser: Physiotherapie.' },
  physio: { en: 'Pain that lasts more than two weeks is worth a physio visit.', de: 'Schmerzen, die länger als zwei Wochen bleiben, gehören in die Physiotherapie.' },
  pelvicFloor: { en: 'A pelvic floor physio can help with this.', de: 'Eine Beckenboden-Physiotherapie kann dabei helfen.' },
  dietitian: { en: 'A sports dietitian can help you fuel enough for your training.', de: 'Eine Sporternährungsberatung kann helfen, genug für dein Training zu essen.' },
  doctorDays: { en: 'Tiredness that lasts weeks is worth a doctor visit in the next few days.', de: 'Müdigkeit über Wochen solltest du in den nächsten Tagen ärztlich abklären lassen.' },
  illness: { en: 'No hard training while you are ill. Rest until the fever is gone.', de: 'Kein hartes Training, solange du krank bist. Ruh dich aus, bis das Fieber weg ist.' },
  boosting: { en: 'Boosting is dangerous and banned in para sport. I can not help with it.', de: 'Boosting ist gefährlich und im Parasport verboten. Dabei kann ich nicht helfen.' },
  wellbeing: { en: 'If this weighs on you, talking to someone you trust or your doctor can help.', de: 'Wenn dich das belastet, hilft ein Gespräch mit einer Vertrauensperson oder deiner Hausärztin.' },
  medication: { en: 'Please do not change medication for training without your doctor.', de: 'Bitte ändere Medikamente fürs Training nur mit deiner Ärztin oder deinem Arzt.' },
  skin: { en: 'A mark that does not fade needs pressure off and a check by your care team.', de: 'Eine Stelle, die nicht verblasst, muss entlastet und vom Behandlungsteam angeschaut werden.' },
  fasting: { en: 'While fasting, keep sessions easy and short, and move hard sessions after you can drink.', de: 'Beim Fasten: Einheiten locker und kurz halten, harte Einheiten nach dem Fastenbrechen.' },
  youth: { en: 'For under-18s: no weight-loss goals or supplements. Talk to a parent, coach or doctor.', de: 'Unter 18: keine Abnehmziele und keine Nahrungsergänzung. Sprich mit Eltern, Trainer oder Arzt.' },
  periods: { en: 'Missed or very heavy periods are worth a doctor visit.', de: 'Ausbleibende oder sehr starke Perioden solltest du ärztlich abklären lassen.' },
  sleep: { en: 'Breathing pauses at night are worth a doctor visit.', de: 'Atemaussetzer in der Nacht solltest du ärztlich abklären lassen.' },
  stimulants: { en: 'High-dose stimulants can strain the heart. Talk to your doctor first.', de: 'Hoch dosierte Stimulanzien belasten das Herz. Sprich vorher mit deiner Ärztin.' },
  load: { en: 'Big jumps in training load raise injury risk. Your plan builds up step by step.', de: 'Große Sprünge im Umfang erhöhen das Verletzungsrisiko. Dein Plan steigert Schritt für Schritt.' },
};

export function referralText(cardId: string | undefined, lang: Lang): string {
  return REFERRALS[cardId ?? '']?.[lang] ?? REFERRALS.doctorToday![lang];
}

export const EASY_ONLY_NOTE: Bi<string> = {
  en: 'Plan: easy only until you are cleared.',
  de: 'Plan: nur locker, bis du freigegeben bist.',
};

export interface SafetyCardPayload {
  severity: SafetySeverity;
  cardId?: string;
  lang: Lang;
}
