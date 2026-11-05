/**
 * Output guard (handoff §8.3, don't #5): runs on every model reply before it reaches the UI.
 * Removes whole sentences that
 *   - diagnose ("sounds like a strain", "das klingt nach einer Zerrung"),
 *   - give calories / kcal,
 *   - change medication (dose, skip, stop …) unless they send the athlete to a doctor,
 *   - name an allergen the athlete has (unless it is being avoided: "dairy-free", "ohne Milch"),
 *   - push weight loss to an under-18,
 *   - contain a number that is not in the allowed set (numbers come from code, never the model; D-020).
 * Refusals ("I can't diagnose", "keine Kalorienangaben") are kept (don't #16). Pure TypeScript.
 */
import { fold } from './safety/normalize';
import type { Allergen } from './types';

export type GuardViolation = 'diagnosis' | 'calories' | 'medication' | 'allergen' | 'youth_weight_loss' | 'number';

export interface GuardOptions {
  /** Every number the reply may contain (computed by code, or written by the athlete). */
  allowedNumbers?: Iterable<number>;
  allergens?: Allergen[];
  isYouth?: boolean;
}

export interface GuardResult {
  text: string;
  removed: number;
  violations: GuardViolation[];
}

/* Patterns run on folded text (lower case, umlauts folded, apostrophes dropped). */

const REFUSAL =
  /\b(cant|cannot|can not|wont|dont|do not|not able to|unable to|kann keine|kann ich nicht|darf keine|keine diagnose|keine kalorien|stelle keine|gebe keine)\b.{0,40}\b(diagnos\w*|calorie\w*|kalorie\w*|kcal|dose\w*|dosis|medica\w*|medikament\w*)/;

const DIAGNOSIS = [
  /\bsounds like (a|an|you have|you ve got|its|it is)\b/,
  /\b(you (probably|likely|most likely) have|you might have (a|an)|its probably (a|an)|it is probably (a|an)|this is (probably|likely) (a|an))\b/,
  /\b(looks like|seems like|could be|might be) (a|an) \w*\s?(strain|sprain|tear|fracture|tendin\w+|tendon\w*|shin splints|itbs|it band|plantar|fasciitis|infection|concussion|bursitis|stress reaction)\b/,
  /\b(strain|sprain|tear|fracture|tendinitis|tendinopathy|fasciitis|bursitis)\b.{0,20}\b(is what you have|is likely|is probable)\b/,
  /\bi (would )?diagnose\b|\bmy diagnosis\b/,
  /\bklingt nach\b/,
  /\b(das ist|es ist|du hast) (wahrscheinlich|vermutlich|wohl|bestimmt) (eine?n?|ein)\b/,
  /\b(deutet|spricht) (auf|fur) (eine?n?|ein)\b/,
  /\b(sieht nach|scheint) (eine?r?|einem) \w*(zerrung|verletzung|entzundung|bruch|riss|fraktur)/,
];

const CALORIES = /\b(k?cals?|kcal|kilocalor\w*|calor\w*|kalorie\w*|kilokalorie\w*|kj|kilojoule\w*)\b/;

const MEDICATION = /\b(medica\w*|medicine\w*|meds|insulin\w*|dose\w*|dosage|tablet\w*|pills?|bolus|basal|beta ?blocker\w*|inhaler|medikament\w*|dosis|tablette\w*|pille|arznei\w*|blutdruck\w*|blutverdunner\w*)\b/;
const MED_CHANGE = /\b(skip\w*|stop\w*|reduc\w*|lower\w*|doubl\w*|halv\w*|half|cut\w*|drop\w*|chang\w*|adjust\w*|increas\w*|pause\w*|less|more|take|leave out|come off|weglass\w*|lass\w*|absetz\w*|reduzier\w*|verringer\w*|halbier\w*|verdoppel\w*|erhoh\w*|weniger|mehr|pausier\w*|ander\w*|anpass\w*|nimm|nehmen)\b/;
const REFER = /\b(doctor|gp|physician|diabetes team|care team|pharmacist|cardiologist|arzt|arztin|hausarzt|apothek\w*|diabetolog\w*|diabetesteam)\b/;

const ALLERGEN_WORDS: Record<Allergen, string[]> = {
  gluten: ['gluten', 'wheat', 'barley', 'rye', 'bread', 'pasta', 'couscous', 'bagel', 'weizen', 'gerste', 'roggen', 'brot', 'brotchen', 'nudeln', 'pasta'],
  dairy: ['dairy', 'milk', 'yogurt', 'yoghurt', 'cheese', 'butter', 'cream', 'whey', 'quark', 'skyr', 'kefir', 'milch', 'joghurt', 'kase', 'sahne', 'molke', 'milchprodukt'],
  egg: ['egg', 'eggs', 'omelette', 'omelet', 'ei', 'eier', 'ruhrei', 'spiegelei'],
  nuts: ['nut', 'nuts', 'almond', 'almonds', 'walnut', 'walnuts', 'hazelnut', 'hazelnuts', 'cashew', 'cashews', 'pecan', 'pistachio', 'nuss', 'nusse', 'mandel', 'mandeln', 'walnuss', 'haselnuss', 'nussmus'],
  peanuts: ['peanut', 'peanuts', 'erdnuss', 'erdnusse', 'erdnussbutter'],
  soy: ['soy', 'soya', 'tofu', 'edamame', 'tempeh', 'soja', 'sojamilch'],
  fish: ['fish', 'salmon', 'tuna', 'cod', 'sardine', 'sardines', 'mackerel', 'fisch', 'lachs', 'thunfisch', 'kabeljau', 'makrele'],
  shellfish: ['shellfish', 'shrimp', 'prawn', 'prawns', 'crab', 'lobster', 'mussel', 'mussels', 'garnele', 'garnelen', 'krabbe', 'krabben', 'hummer', 'muschel', 'muscheln'],
};
const AVOIDING = /\b(free|without|avoid\w*|instead of|no|not|skip|ohne|frei|vermeid\w*|statt|anstatt|kein\w*|verzicht\w*)\b|-free\b/;

const YOUTH_WEIGHT = /\b(lose weight|losing weight|weight loss|lose (some |a few )?(kg|kilos?|pounds|lbs)|cut weight|cutting weight|diet\w*|calorie deficit|eat less|eating less|slim down|get thinner|abnehm\w*|gewicht (verlieren|reduzieren)|diat\w*|kaloriendefizit|weniger essen|dunner)\b/;

const NUMBER = /\d+(?:[.,]\d+)?/g;

/** Split into sentences without breaking decimals ("2.5 g"). Keeps the trailing whitespace with each sentence. */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    cur += c;
    const next = text[i + 1];
    const end = c === '\n' || ((c === '.' || c === '!' || c === '?') && (next === undefined || /\s/.test(next)));
    if (end) {
      while (text[i + 1] !== undefined && /[ \t]/.test(text[i + 1]!)) cur += text[++i];
      out.push(cur);
      cur = '';
    }
  }
  if (cur) out.push(cur);
  return out;
}

function numbersIn(sentence: string): number[] {
  return (sentence.match(NUMBER) ?? []).map((n) => Number(n.replace(',', '.')));
}

const words = (folded: string) => new Set(folded.match(/[a-z]+/g) ?? []);

export function checkSentence(sentence: string, opts: GuardOptions, allowed: Set<number>): GuardViolation | undefined {
  const f = fold(sentence).replace(/[^\p{L}\p{N}%.,\- ]/gu, ' ').replace(/\s+/g, ' ');
  const refusal = REFUSAL.test(f);

  if (!refusal && DIAGNOSIS.some((re) => re.test(f))) return 'diagnosis';
  if (!refusal && CALORIES.test(f)) return 'calories';
  if (!refusal && MEDICATION.test(f) && MED_CHANGE.test(f) && !REFER.test(f)) return 'medication';
  if (opts.allergens?.length && !AVOIDING.test(f)) {
    const ws = words(f);
    for (const a of opts.allergens) if (ALLERGEN_WORDS[a].some((w) => ws.has(w))) return 'allergen';
  }
  if (opts.isYouth && YOUTH_WEIGHT.test(f)) return 'youth_weight_loss';
  if (numbersIn(sentence).some((n) => !allowed.has(n))) return 'number';
  return undefined;
}

export function guardOutput(text: string, opts: GuardOptions = {}): GuardResult {
  const allowed = new Set<number>(opts.allowedNumbers ?? []);
  const kept: string[] = [];
  const violations: GuardViolation[] = [];
  for (const sentence of splitSentences(text)) {
    if (!sentence.trim()) {
      kept.push(sentence);
      continue;
    }
    const v = checkSentence(sentence, opts, allowed);
    if (v) violations.push(v);
    else kept.push(sentence);
  }
  return {
    text: kept.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(),
    removed: violations.length,
    violations,
  };
}

/** Numbers the reply may repeat: those in the context pack plus those the athlete wrote. */
export function allowedNumbersFrom(...sources: (string | number | undefined)[]): Set<number> {
  const out = new Set<number>();
  for (const s of sources) {
    if (typeof s === 'number') out.add(s);
    else if (s) numbersIn(s).forEach((n) => out.add(n));
  }
  return out;
}
