/**
 * The privacy boundary (plan Part 3, SLM doc §4). The ONLY path from personal data to any network call.
 * Contract owned by the privacy stream; the Claude provider calls `sanitizeForCloud` before every request.
 *
 * Two layers:
 * 1. Structural: callers never put the profile in a prompt. They call `toSanitizedFacts(profile, plan, readiness)`
 *    and embed `renderFacts(facts)`. Only categorical facts exist there (age band, "race in N weeks", reason
 *    categories). Names, birth year, race date, weight, raw health values, motive and dislikes have no key.
 * 2. Final scan: every outbound string (system + messages) is scanned for personal patterns (emails, phones,
 *    full dates EN/DE, birth years, ages, weights, raw health values, postcodes, street addresses, IBANs,
 *    self-introduced names) and redacted. Exact profile values registered via `registerPersonalValues`
 *    (motive, dislikes) BLOCK the request: they must never leave, not even partially redacted.
 *
 * Pure TypeScript: no React Native imports.
 */
import type { CompletionRequest, SkillId } from '@/ai/coachModel';

import type { AthleteProfile, HealthSnapshot, Plan, ReadinessResult, ReasonId } from './types';

export interface SanitizeResult {
  request: CompletionRequest;
  /** Field names that left the phone (for the transparency log). */
  fieldsOut: string[];
  /** Must be 0. Any personal field detected after sanitising blocks the request. */
  personalFieldsOut: number;
  blocked: boolean;
}

/* ───────────────────────── 1. Structural facts ───────────────────────── */

/** Every key that may appear in a facts block. Anything else inside `<facts>` is dropped. */
export const FACT_KEYS = [
  'language',
  'event',
  'age_band',
  'race_in',
  'current_training',
  'longest_recent',
  'sessions_per_week',
  'time_of_day',
  'health_screen',
  'adaptations',
  'diet',
  'allergens',
  'plan_phase',
  'plan_week',
  'today_session',
  'readiness',
  'readiness_reasons',
  'sleep',
  'resting_hr',
  'hrv',
] as const;

export type FactKey = (typeof FACT_KEYS)[number];
export type SanitizedFacts = Partial<Record<FactKey, string | string[]>>;

const FACT_KEY_SET = new Set<string>(FACT_KEYS);

export interface FactOptions {
  /** The skill the facts are for. Allergens leave only for session_fuel and coach_chat. */
  skill?: SkillId;
  /** Health Connect snapshot; only categories leave. */
  health?: HealthSnapshot;
  /** Injected clock for tests. */
  today?: Date;
}

const DAY_MS = 86_400_000;

export function ageBand(birthYear: number, today: Date = new Date()): string {
  const age = today.getFullYear() - birthYear;
  if (age < 18) return 'youth';
  if (age >= 50) return 'masters 50+';
  if (age < 30) return 'adult 18–29';
  if (age < 40) return 'adult 30–39';
  return 'adult 40–49';
}

function parseISODate(d: string): number {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, day ?? 1);
}

function utcDay(d: Date): number {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

export function raceInWeeks(raceDate: string, today: Date = new Date()): string {
  const days = Math.round((parseISODate(raceDate) - utcDay(today)) / DAY_MS);
  if (days < 0) return 'race passed';
  if (days < 7) return 'race this week';
  const weeks = Math.floor(days / 7);
  return `race in ${weeks} week${weeks === 1 ? '' : 's'}`;
}

function longestBand(km: number): string {
  if (km < 5) return 'under 5 km';
  if (km < 10) return '5–10 km';
  if (km < 21) return '10–21 km';
  if (km < 30) return '21–30 km';
  return '30+ km';
}

/** Reason ids → categories. Cycle data never leaves as such (don't #36): period symptoms become "symptoms today". */
const REASON_CATEGORY: Record<ReasonId, string> = {
  energy_low: 'low energy today',
  soreness_high: 'very sore',
  soreness_moderate: 'a bit sore',
  sleep_short: 'short sleep week',
  sleep_short_stress: 'short sleep and high stress',
  rhr_elevated: 'resting HR above usual',
  hrv_low: 'HRV below usual',
  hr_recovery_slow: 'slow HR recovery',
  period_symptoms: 'symptoms today',
  pain: 'pain reported',
  ill: 'feeling ill',
  all_clear: 'all clear',
};

function healthCategories(h: HealthSnapshot | undefined): Pick<SanitizedFacts, 'sleep' | 'resting_hr' | 'hrv'> {
  const out: Pick<SanitizedFacts, 'sleep' | 'resting_hr' | 'hrv'> = {};
  if (!h) return out;
  if (h.sleepHours != null) out.sleep = h.sleepHours < 6.5 ? 'short sleep week' : 'normal sleep';
  if (h.restingHr3dMean != null && h.restingHrBaseline != null) {
    out.resting_hr = h.restingHr3dMean - h.restingHrBaseline >= 5 ? 'resting HR above usual' : 'resting HR usual';
  }
  if (h.hrv7dMean != null && h.hrvBaseline != null && (h.hrvDays ?? 7) >= 7) {
    out.hrv = h.hrv7dMean < h.hrvBaseline * 0.9 ? 'HRV below usual' : 'HRV usual';
  }
  return out;
}

/**
 * ContextPack → SanitizedFacts. The only way profile data may enter a cloud prompt.
 * Dropped by construction: birth year, race date, weight, motive, dislikes, postpartum months, createdAt,
 * adaptive free-text answers, any name or location.
 */
export function toSanitizedFacts(
  profile: AthleteProfile,
  plan?: Plan | null,
  readiness?: ReadinessResult | null,
  opts: FactOptions = {},
): SanitizedFacts {
  const today = opts.today ?? new Date();
  const h = profile.health;
  const facts: SanitizedFacts = {
    language: profile.language,
    event: profile.event,
    age_band: ageBand(profile.birthYear, today),
    race_in: raceInWeeks(plan?.raceDate ?? profile.raceDate, today),
    current_training: `${profile.currentTraining} sessions/week`,
    longest_recent: longestBand(profile.longestKm),
    sessions_per_week: String(profile.sessionsPerWeek),
    time_of_day: profile.timeOfDay,
    health_screen:
      h.heartLungMetabolicCondition || h.chestPainFaintingPalpitations || h.heartOrBloodPressureMedicine
        ? 'doctor check advised'
        : 'clear',
    diet: profile.diet,
  };
  if (profile.needs.length) facts.adaptations = [...profile.needs];
  if ((opts.skill === 'session_fuel' || opts.skill === 'coach_chat') && profile.allergens.length) {
    facts.allergens = [...profile.allergens];
  }
  if (plan) {
    const todayISO = new Date(utcDay(today)).toISOString().slice(0, 10);
    const todays = plan.sessions.find((s) => s.date === todayISO);
    const current = todays ?? plan.sessions.find((s) => s.date >= todayISO);
    const lastWeek = plan.sessions.reduce((m, s) => Math.max(m, s.week), 0);
    if (current) {
      facts.plan_phase = current.phase;
      facts.plan_week = `week ${current.week} of ${lastWeek}`;
    }
    if (todays) facts.today_session = `${todays.discipline}, ${todays.intensity}, ${todays.minutes} min${todays.key ? ', key session' : ''}`;
  }
  if (readiness) {
    facts.readiness = readiness.decision;
    facts.readiness_reasons = readiness.reasons.map((r) => REASON_CATEGORY[r]);
  }
  Object.assign(facts, healthCategories(opts.health));
  return facts;
}

/** Renders facts as a delimited block the sanitizer can parse back (fieldsOut = these keys). */
export function renderFacts(facts: SanitizedFacts): string {
  const lines = (Object.entries(facts) as [FactKey, string | string[] | undefined][])
    .filter(([, v]) => v !== undefined && (!Array.isArray(v) || v.length > 0))
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
  return `<facts>\n${lines.join('\n')}\n</facts>`;
}

/* ───────────────────────── 2. Registry of exact personal values ───────────────────────── */

const registry = new Set<string>();

/** Exact profile values that must never leave (motive text, dislikes, …). Values under 3 chars are ignored. */
export function registerPersonalValues(values: string[]): void {
  for (const v of values) {
    const t = v.trim();
    if (t.length >= 3) registry.add(t);
  }
}

export function clearPersonalValues(): void {
  registry.clear();
}

/** The free-text profile fields that belong in the registry. */
export function personalValuesOf(profile: AthleteProfile): string[] {
  const out = [...profile.dislikes];
  if (profile.motive) out.push(profile.motive);
  for (const v of Object.values(profile.adaptive)) {
    if (typeof v === 'string' && /\s/.test(v.trim())) out.push(v); // free-text answers only, not enum codes
  }
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function registryHits(text: string): number {
  let hits = 0;
  for (const value of registry) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(value)}(?![\\p{L}\\p{N}])`, 'giu');
    hits += text.match(re)?.length ?? 0;
  }
  return hits;
}

/* ───────────────────────── 3. Pattern scan ───────────────────────── */

const MONTHS_EN = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const MONTHS_DE = 'januar|jänner|februar|märz|mär|maerz|mai|juni|juli|oktober|okt|dezember|dez';
const MONTH = `(?:${MONTHS_EN}|${MONTHS_DE})\\.?`;
const DAY = '(?:0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th|\\.)?';
const NOT_UNIT = '(?![.,]?\\d|\\s?(?:k|km|x|min|h|mi)\\b)';

export type PersonalKind =
  | 'email'
  | 'iban'
  | 'phone'
  | 'date'
  | 'birth_year'
  | 'age'
  | 'weight'
  | 'health_value'
  | 'address'
  | 'postcode'
  | 'name';

/** Order matters: IBAN before phone, address before postcode, dates before birth years. */
const PATTERNS: { kind: PersonalKind; re: RegExp }[] = [
  { kind: 'email', re: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[a-z]{2,}/giu },
  { kind: 'iban', re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,4})?\b/g },
  // ISO, DE (26.04.2027, 26.4.27), slash (26/04/2027, 04/26/2027)
  { kind: 'date', re: /\b(?:19|20)\d{2}-(?:0?[1-9]|1[0-2])-(?:0?[1-9]|[12]\d|3[01])\b/g },
  { kind: 'date', re: /\b(?:0?[1-9]|[12]\d|3[01])[./](?:0?[1-9]|1[0-2])[./](?:(?:19|20)\d{2}|\d{2})\b/g },
  { kind: 'date', re: /\b(?:0?[1-9]|1[0-2])\/(?:0?[1-9]|[12]\d|3[01])\/(?:(?:19|20)\d{2}|\d{2})\b/g },
  // "26 April 2027", "26. April", "April 26th, 2027", "Apr 26"
  { kind: 'date', re: new RegExp(`\\b${DAY}\\s*${MONTH}(?:\\s*,?\\s*(?:19|20)\\d{2})?(?![\\p{L}])`, 'giu') },
  { kind: 'date', re: new RegExp(`(?<![\\p{L}])${MONTH}\\s+${DAY}${NOT_UNIT}(?:\\s*,?\\s*(?:19|20)\\d{2})?\\b`, 'giu') },
  {
    kind: 'birth_year',
    re: /\b(?:born(?: in)?|birth ?year|year of birth|b\.|geboren(?: am| im| in)?|geb\.|jahrgang|jg\.|baujahr)\s*:?\s*(?:19|20)\d{2}\b/giu,
  },
  { kind: 'birth_year', re: /\b(?:19|20)\d{2}\s*(?:born|geboren)\b/giu },
  {
    kind: 'age',
    re: /\b\d{1,2}\s*(?:years? old|yrs? old|y\/o|jahre alt|jährige[rn]?|jaehrige[rn]?)\b|\b(?:i am|i'm|im|ich bin|age|alter)\s*:?\s*\d{1,2}\b(?!\s*(?:k|km|min|x|h|%|kg|weeks?|wochen|days?|tage)\b)/giu,
  },
  { kind: 'weight', re: /\b\d{2,3}(?:[.,]\d)?\s?(?:kg|kilos?|kilogramm?|lbs?|pounds)\b/giu },
  {
    kind: 'health_value',
    re: /\b(?:resting (?:hr|heart ?rate)|rhr|ruhepuls|puls|hrv|heart ?rate|herzfrequenz|blood pressure|blutdruck|bpm)\s*(?:is|was|of|ist|war|von|=|:)?\s*(?:around |about |ca\. |bei )?\d{2,3}(?:\s*\/\s*\d{2,3})?(?:\s*(?:bpm|ms|mmhg))?/giu,
  },
  { kind: 'health_value', re: /\b\d{2,3}\s*(?:bpm|mmhg)\b/giu },
  // Street addresses: "Hauptstraße 12", "Am Wiesenweg 5a", "221B Baker Street"
  {
    kind: 'address',
    re: /[\p{Lu}][\p{L}-]*(?:straße|strasse|str\.|weg|allee|platz|gasse|ring|damm|ufer|chaussee)\s+\d{1,4}\s?[a-z]?\b/gu,
  },
  {
    kind: 'address',
    re: /\b\d{1,5}[A-Za-z]?\s+(?:[\p{Lu}][\p{L}]+\s+){1,3}(?:Street|St\.?|Road|Rd\.?|Avenue|Ave\.?|Lane|Ln\.?|Drive|Dr\.?|Boulevard|Blvd\.?|Way|Court|Ct\.?|Place|Pl\.?)(?![\p{L}])/gu,
  },
  // Postcodes: German 5-digit before a capitalised place name or after a postcode word; UK format.
  { kind: 'postcode', re: /\b(?:plz|postcode|post code|postleitzahl|zip(?: code)?)\s*:?\s*[A-Z0-9 ]{4,8}\b/giu },
  { kind: 'postcode', re: /\b\d{5}\s+[\p{Lu}][\p{Ll}]{2,}(?:[ -][\p{Lu}][\p{Ll}]+)?/gu },
  { kind: 'postcode', re: /\b(?!19|20)[1-9]\d{3}\s+[\p{Lu}][\p{Ll}]{2,}(?:[ -][\p{Lu}][\p{Ll}]+)?/gu }, // AT/CH
  { kind: 'postcode', re: /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/g }, // UK
  // Phones: international or a leading 0, at least 7 digits overall.
  { kind: 'phone', re: /(?<![\w+])(?:\+|00)[1-9][\d\s\-/().]{6,}\d/g },
  { kind: 'phone', re: /(?<![\w.,])\(?0\d{2,5}\)?[\s\-/]?\d{3,}(?:[\s-]?\d{2,})*/g },
  {
    kind: 'name',
    re: /(?:^|(?<=[.!?,]\s*))[\p{Lu}][\p{Ll}]+(?=\s+(?:here|hier)\b)/gmu,
  },
  {
    kind: 'name',
    re: /\b(?:[Mm]y name(?: is|'s)|[Cc]all me|[Ii]'?m called|[Ii]'m|[Ii] am|[Mm]ein [Nn]ame ist|[Ii]ch hei(?:ß|ss)e|[Ii]ch bin (?:die|der))\s+[\p{Lu}][\p{L}'-]+(?:\s+[\p{Lu}][\p{L}'-]+)?/gu,
  },
];

const REDACTED = (kind: PersonalKind) => `[${kind}]`;

function digitCount(s: string): number {
  return s.replace(/\D/g, '').length;
}

export interface ScanResult {
  text: string;
  redactions: number;
  byKind: Partial<Record<PersonalKind, number>>;
}

/** Redacts personal patterns in one string. Pure; exported for tests and the "What we would send" preview. */
export function redactPersonal(text: string): ScanResult {
  let out = text;
  let redactions = 0;
  const byKind: Partial<Record<PersonalKind, number>> = {};
  for (const { kind, re } of PATTERNS) {
    out = out.replace(re, (m) => {
      if (kind === 'phone' && digitCount(m) < 7) return m;
      if (kind === 'iban' && digitCount(m) < 10) return m;
      redactions++;
      byKind[kind] = (byKind[kind] ?? 0) + 1;
      return REDACTED(kind);
    });
  }
  return { text: out, redactions, byKind };
}

/** Counts personal patterns + registry values still present in a string (0 is the release gate). */
export function countPersonal(text: string): number {
  return redactPersonal(text).redactions + registryHits(text);
}

/* ───────────────────────── 4. Facts block filtering ───────────────────────── */

const FACTS_BLOCK = /<facts>([\s\S]*?)<\/facts>/g;

function filterFactsBlocks(text: string, keys: Set<string>): { text: string; dropped: number } {
  let dropped = 0;
  const out = text.replace(FACTS_BLOCK, (_m, body: string) => {
    const kept = body
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .filter((l) => {
        const key = /^([a-z_]+):/.exec(l)?.[1];
        if (key && FACT_KEY_SET.has(key)) {
          keys.add(key);
          return true;
        }
        dropped++;
        return false;
      });
    return `<facts>\n${kept.join('\n')}\n</facts>`;
  });
  return { text: out, dropped };
}

/* ───────────────────────── 5. The boundary ───────────────────────── */

export interface SanitizeReport extends SanitizeResult {
  /** Personal items found and redacted before the request left (not counted as "out"). */
  redactions: number;
  byKind: Partial<Record<PersonalKind, number>>;
  /** Registered exact values found; any hit blocks the request. */
  registryHits: number;
}

/** Same as `sanitizeForCloud` with the redaction details (for tests, telemetry and the privacy screen). */
export function sanitizeWithReport(request: CompletionRequest): SanitizeReport {
  const keys = new Set<string>();
  let redactions = 0;
  let hits = 0;
  const byKind: Partial<Record<PersonalKind, number>> = {};

  const clean = (raw: string): string => {
    hits += registryHits(raw);
    const filtered = filterFactsBlocks(raw, keys);
    redactions += filtered.dropped;
    const scanned = redactPersonal(filtered.text);
    redactions += scanned.redactions;
    for (const [k, n] of Object.entries(scanned.byKind) as [PersonalKind, number][]) byKind[k] = (byKind[k] ?? 0) + n;
    return scanned.text;
  };

  const system = clean(request.system);
  const messages = request.messages.map((m) => ({ role: m.role, content: clean(m.content) }));
  const sanitized: CompletionRequest = { ...request, system, messages };

  // Residual check on what would actually leave: must be 0.
  const residual = countPersonal(system) + messages.reduce((n, m) => n + countPersonal(m.content), 0);
  const personalFieldsOut = hits > 0 ? hits : residual;

  const fieldsOut = [...keys].sort();
  if (messages.some((m) => m.role === 'user' && m.content.trim().length > 0)) fieldsOut.push('chat_text');

  return {
    request: sanitized,
    fieldsOut,
    personalFieldsOut,
    blocked: personalFieldsOut > 0,
    redactions,
    byKind,
    registryHits: hits,
  };
}

export function sanitizeForCloud(request: CompletionRequest): SanitizeResult {
  const { request: out, fieldsOut, personalFieldsOut, blocked } = sanitizeWithReport(request);
  return { request: out, fieldsOut, personalFieldsOut, blocked };
}
