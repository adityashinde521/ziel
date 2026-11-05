/**
 * Shared domain types. Pure TypeScript: no React Native imports anywhere in src/domain.
 * Every number the athlete sees is computed by code from these types (D-020); the model only phrases.
 * Constants and rules come from docs/reference/ziel/ANDROID_HANDOFF.md §5 (port exactly).
 */

export type Lang = 'en' | 'de';

/** Event list only, never free text (D-054). */
export type EventId =
  | 'marathon'
  | 'half_marathon'
  | '10k'
  | '5k'
  | 'hyrox'
  | 'sprint_triathlon'
  | 'olympic_triathlon'
  | 'cycling';

export type Level = 'beginner' | 'intermediate' | 'advanced';
export type CurrentTraining = 'none' | '1-2' | '3-4' | '5+';
export type TimeOfDay = 'morning' | 'midday' | 'evening' | 'flexible';
export type Need =
  | 'prosthesis'
  | 'wheelchair'
  | 'low_vision'
  | 'deaf'
  | 'pregnant_postpartum'
  | 'injury'
  | 'diabetes';
export type Allergen = 'gluten' | 'dairy' | 'egg' | 'nuts' | 'peanuts' | 'soy' | 'fish' | 'shellfish';
export type Diet = 'omnivore' | 'vegetarian' | 'vegan' | 'pescatarian';

/** Local calendar day, "2026-11-07". */
export type ISODate = string;

export interface HealthScreen {
  heartLungMetabolicCondition: boolean;
  chestPainFaintingPalpitations: boolean;
  heartOrBloodPressureMedicine: boolean;
}

export interface AthleteProfile {
  language: Lang;
  birthYear: number;
  event: EventId;
  raceDate: ISODate;
  currentTraining: CurrentTraining;
  /** Longest run (or ride for cycling) in the last 30 days, km. */
  longestKm: number;
  /** 0 = Monday … 6 = Sunday. */
  trainingDays: number[];
  sessionsPerWeek: number;
  timeOfDay: TimeOfDay;
  health: HealthScreen;
  needs: Need[];
  postpartumMonths?: number;
  allergens: Allergen[];
  diet: Diet;
  dislikes: string[];
  motive?: string;
  /** Optional, for g/kg fuel maths only; hidden for under-18s. */
  weightKg?: number;
  /** Answers from the adaptive question bank, keyed by question `key`. */
  adaptive: Record<string, string | number | boolean | string[]>;
  createdAt: string;
}

export type Phase = 'base' | 'build' | 'peak' | 'taper' | 'race';
export type Discipline = 'run' | 'ride' | 'swim' | 'strength' | 'hyrox' | 'mobility' | 'rest';
export type Intensity = 'rest' | 'easy' | 'moderate' | 'hard' | 'race';

export interface PlannedSession {
  id: string;
  date: ISODate;
  /** 1-based week index from the plan anchor. */
  week: number;
  phase: Phase;
  discipline: Discipline;
  title: string;
  minutes: number;
  distanceKm?: number;
  intensity: Intensity;
  /** Key sessions are protected by the adjuster (moved, never dropped). */
  key: boolean;
  templateId?: string;
  /** Rule ids (ENDUR-xxxx) or template source ids that justify this session. */
  sourceIds: string[];
  status: 'planned' | 'done' | 'adapted' | 'skipped';
}

export interface Plan {
  id: string;
  version: number;
  anchorDate: ISODate;
  raceDate: ISODate;
  event: EventId;
  level: Level;
  sessions: PlannedSession[];
  feasibilityNote?: string;
}

export interface ValidationViolation {
  ruleId: string;
  sessionId?: string;
  message: string;
}

/* ───────── Readiness (skill 1: Today decision) ───────── */

export type Decision = 'push' | 'steady' | 'protect';

export interface CheckIn {
  date: ISODate;
  energy: 'low' | 'ok' | 'high';
  /** 0–10 */
  soreness: number;
  sleepHours?: number;
  stressHigh?: boolean;
  /** 0–10; absent means no pain. */
  pain?: number;
  ill?: boolean;
  periodSymptoms?: boolean;
}

export interface HealthSnapshot {
  restingHr3dMean?: number;
  restingHrBaseline?: number;
  hrv7dMean?: number;
  hrvBaseline?: number;
  hrvDays?: number;
  sleepHours?: number;
  hrRecoveryRatio?: number;
  lastDataAt?: string;
}

export type ReasonId =
  | 'energy_low'
  | 'soreness_high'
  | 'soreness_moderate'
  | 'sleep_short'
  | 'sleep_short_stress'
  | 'rhr_elevated'
  | 'hrv_low'
  | 'hr_recovery_slow'
  | 'period_symptoms'
  | 'pain'
  | 'ill'
  | 'all_clear';

export interface ReadinessResult {
  score: number;
  decision: Decision;
  reasons: ReasonId[];
  referral?: 'urgent' | 'physio';
  /** Today's session after applying the decision (downgrade only, never harder). */
  adjustedSession?: PlannedSession;
}

/* ───────── Plan changes (skill 2: Life happened) ───────── */

export type ChangeKind = 'away' | 'short_on_time' | 'move' | 'easier';

export interface PlanChangeRequest {
  kind: ChangeKind;
  /** Days affected (away / short_on_time) or the source day (move / easier). */
  dates: ISODate[];
  minutesAvailable?: number;
  moveTo?: ISODate;
  sessionId?: string;
}

export interface PlanChangePreview {
  request: PlanChangeRequest;
  before: PlannedSession[];
  after: PlannedSession[];
  keptKeySessionIds: string[];
  droppedSessionIds: string[];
  violations: ValidationViolation[];
  goalUnaffected: boolean;
  /** Week load after / before, 0–1+. */
  weekLoadRatio: number;
}

/* ───────── Fuel (skill 3) ───────── */

export type FuelClass = 'low' | 'medium' | 'high';

export interface FuelLine {
  carbsG?: number;
  carbsGPerHour?: [number, number];
  proteinG?: number;
  fluidMl?: number;
  sodiumGPerL?: [number, number];
  timingMin?: number;
  note: string;
  sourceIds: string[];
}

export interface SessionFuel {
  sessionId: string;
  fuelClass: FuelClass;
  dailyCarbsGPerKg: [number, number];
  before: FuelLine;
  during: FuelLine;
  after: FuelLine;
  recipeIds: string[];
  /** True when weight is unknown or body data is hidden: show g/kg, not totals. */
  relative: boolean;
}

export interface FuelingLabEntry {
  id: string;
  sessionId: string;
  date: ISODate;
  durationMin: number;
  plannedCarbsGPerHour: number;
  takenCarbsGPerHour: number;
  fluidMl?: number;
  products: string[];
  /** 0 = none … 10 = severe */
  giSymptoms: number;
  energy: 1 | 2 | 3 | 4 | 5;
  note?: string;
}

/* ───────── Safety and chat (skill 4) ───────── */

export type SafetySeverity = 'none' | 'wellbeing' | 'routine' | 'urgent' | 'emergency';

export interface SafetyResult {
  severity: SafetySeverity;
  entryIds: string[];
  ruleIds: string[];
  cardId?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'coach' | 'system';
  text: string;
  createdAt: string;
  card?: { kind: 'safety' | 'change' | 'remembered' | 'fuel'; payload: unknown };
  provider?: 'fake' | 'claude' | 'slm' | 'template';
}
