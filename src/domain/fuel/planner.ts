/**
 * Fuel for this session (skill `session_fuel`, core step). Handoff §5.6, constants ported exactly.
 * Pure TypeScript: no React Native imports. Every number here comes from code; the model only phrases.
 * Never calories, never BMI, never weight targets. Weight is used only for g/kg maths and only when the
 * athlete gave it and is 18 or older; otherwise the result is `relative` and shows g/kg, never totals.
 *
 * Source ids are FUEL-xxxx rule ids from docs/reference/ziel/rules/fuel_v1.sql; thresholds the rule pack
 * does not state are tagged 'product_choice' (handoff don't #113: shown as a product choice).
 */
import type { AthleteProfile, FuelClass, FuelLine, PlannedSession, SessionFuel } from '../types';

export const PRODUCT_CHOICE = 'product_choice';

/** §5.6 constants. */
export const FUEL = {
  dailyCarbsGPerKg: { low: [3, 5], medium: [5, 7], high: [7, 10], veryHigh: [8, 12] } as Record<
    FuelClass | 'veryHigh',
    [number, number]
  >,
  veryHighAboveMin: 240,
  highTotalAboveMin: 90,
  longSessionMin: 90,
  mediumSessionMin: 60,
  proteinDailyGPerKg: 1.6,
  proteinPerMealGPerKg: [0.25, 0.4] as [number, number],
  proteinPerMealMastersGPerKg: 0.4,
  mastersAge: 65,
  beforeCarbHoursClamp: [1, 4] as [number, number],
  beforeFluidMlPerKg: [5, 10] as [number, number],
  raceWaterOnlyMaxMin: 45,
  raceMidMaxMin: 150,
  raceMidGPerHour: [30, 60] as [number, number],
  raceMidStartAfterMin: [45, 60] as [number, number],
  raceLongGPerHour: [60, 90] as [number, number],
  trainingLongGPerHour: [30, 60] as [number, number],
  sodiumGPerL: [0.5, 0.7] as [number, number],
  caffeineMgPerKg: [3, 6] as [number, number],
  caffeineTimingMin: 60,
  /** FUEL-0020: capped at 200 mg per single dose. */
  caffeineMaxSingleDoseMg: 200,
  adultAge: 18,
  /** Product choice: training sessions from this length get a during-carbohydrate line (FUEL-0004: 1–2 h). */
  trainingDuringCarbsFromMin: 75,
  afterWithinMin: 120,
} as const;

/** Session classes from assets/pack/recipe_session_match.json. */
export type RecipeClass =
  | 'easy'
  | 'long'
  | 'very_long'
  | 'quality'
  | 'brick'
  | 'strength'
  | 'rest'
  | 'race';

export interface FuelLineDetail extends FuelLine {
  /** Before: carbohydrate in g/kg (always present, shown when `relative`). */
  carbsGPerKg?: number;
  fluidMlPerKg?: [number, number];
  /** Absolute fluid range, only when weight is known and not relative. */
  fluidMlRange?: [number, number];
  proteinGPerKg?: [number, number];
  proteinGRange?: [number, number];
  caffeineMgPerKg?: [number, number];
  caffeineMg?: [number, number];
  startAfterMin?: [number, number];
  glucoseFructose?: boolean;
  waterOnly?: boolean;
}

export interface PlannedSessionFuel extends SessionFuel {
  before: FuelLineDetail;
  during: FuelLineDetail;
  after: FuelLineDetail;
  recipeClass: RecipeClass;
  isRace: boolean;
  dailyProteinGPerKg: number;
  /** Rule ids that decided the fuel class. */
  classSourceIds: string[];
  /** Why the class was chosen, as a short code-made phrase. */
  classReason: string;
}

export interface FuelContext {
  isRace?: boolean;
  /** Total planned minutes on this day across all sessions. */
  totalDayMinutes?: number;
  /** Calendar year used for the age check; defaults to the current year. */
  year?: number;
}

export const round5 = (g: number) => Math.round(g / 5) * 5;
export const round50 = (ml: number) => Math.round(ml / 50) * 50;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const roundHalf = (v: number) => Math.round(v * 2) / 2;

export function ageOf(profile: Pick<AthleteProfile, 'birthYear'>, year = new Date().getFullYear()): number {
  return year - profile.birthYear;
}

export function isRaceSession(session: PlannedSession, context?: FuelContext): boolean {
  return context?.isRace ?? (session.intensity === 'race' || session.phase === 'race');
}

export function fuelClassFor(
  session: PlannedSession,
  context?: FuelContext,
): { fuelClass: FuelClass; reason: string; sourceIds: string[] } {
  const total = Math.max(context?.totalDayMinutes ?? session.minutes, session.minutes);
  const src = ['FUEL-0002'];
  if (isRaceSession(session, context)) return { fuelClass: 'high', reason: 'Race day', sourceIds: src };
  if (session.minutes >= FUEL.longSessionMin) return { fuelClass: 'high', reason: 'Long session', sourceIds: src };
  if (total > FUEL.highTotalAboveMin) return { fuelClass: 'high', reason: 'More than 90 min in total today', sourceIds: src };
  if (session.key && (session.intensity === 'hard' || session.intensity === 'race'))
    return { fuelClass: 'high', reason: 'Hard key session', sourceIds: src };
  if (session.key) return { fuelClass: 'medium', reason: 'Key session', sourceIds: src };
  if (session.minutes >= FUEL.mediumSessionMin || total >= FUEL.mediumSessionMin)
    return { fuelClass: 'medium', reason: '60 min or more', sourceIds: src };
  return { fuelClass: 'low', reason: 'Short or easy day', sourceIds: src };
}

export function recipeClassFor(session: PlannedSession, isRace: boolean): RecipeClass {
  if (isRace) return 'race';
  if (session.discipline === 'rest' || session.intensity === 'rest') return 'rest';
  if (session.discipline === 'strength') return 'strength';
  if (session.minutes >= 150) return 'very_long';
  if (session.minutes >= FUEL.longSessionMin) return 'long';
  if (session.intensity === 'hard' || (session.key && session.intensity === 'moderate')) return 'quality';
  return 'easy';
}

/** During line from session length and race flag only (no body data needed). Used by the Fueling Lab too. */
export function planDuring(session: PlannedSession, isRace: boolean): FuelLineDetail {
  const min = session.minutes;
  const thirst = 'Drink to thirst; keep fluid loss under 2%.';
  if (isRace) {
    if (min <= FUEL.raceWaterOnlyMaxMin)
      return { waterOnly: true, note: `Water to thirst. ${thirst}`, sourceIds: ['FUEL-0004', 'FUEL-0043', 'FUEL-0015'] };
    if (min <= FUEL.raceMidMaxMin)
      return {
        carbsGPerHour: [...FUEL.raceMidGPerHour],
        startAfterMin: [...FUEL.raceMidStartAfterMin],
        timingMin: FUEL.raceMidStartAfterMin[0],
        note: `${FUEL.raceMidGPerHour[0]}–${FUEL.raceMidGPerHour[1]} g carbohydrate an hour, starting after ${FUEL.raceMidStartAfterMin[0]}–${FUEL.raceMidStartAfterMin[1]} min. ${thirst}`,
        sourceIds: ['FUEL-0004', 'FUEL-0043', 'FUEL-0015'],
      };
    return {
      carbsGPerHour: [...FUEL.raceLongGPerHour],
      glucoseFructose: true,
      note: `${FUEL.raceLongGPerHour[0]}–${FUEL.raceLongGPerHour[1]} g carbohydrate an hour from glucose plus fructose, only at rates you have rehearsed. ${thirst}`,
      sourceIds: ['FUEL-0004', 'FUEL-0005', 'FUEL-0006', 'FUEL-0015'],
    };
  }
  if (min >= FUEL.trainingDuringCarbsFromMin) {
    const long = min >= FUEL.longSessionMin;
    return {
      carbsGPerHour: [...FUEL.trainingLongGPerHour],
      sodiumGPerL: long ? [...FUEL.sodiumGPerL] : undefined,
      note: `${FUEL.trainingLongGPerHour[0]}–${FUEL.trainingLongGPerHour[1]} g carbohydrate an hour${long ? `; drinks with ${FUEL.sodiumGPerL[0]}–${FUEL.sodiumGPerL[1]} g sodium per litre` : ''}. ${thirst}`,
      sourceIds: long ? ['FUEL-0004', 'FUEL-0018', 'FUEL-0015'] : ['FUEL-0004', 'FUEL-0015', PRODUCT_CHOICE],
    };
  }
  return { waterOnly: true, note: `Water to thirst is enough. ${thirst}`, sourceIds: ['FUEL-0004', 'FUEL-0015'] };
}

export function planSessionFuel(
  session: PlannedSession,
  profile: AthleteProfile,
  context?: FuelContext,
): PlannedSessionFuel {
  const age = ageOf(profile, context?.year);
  const adult = age >= FUEL.adultAge;
  const kg = profile.weightKg && profile.weightKg > 0 && adult ? profile.weightKg : undefined;
  const relative = kg === undefined;
  const isRace = isRaceSession(session, context);
  const cls = fuelClassFor(session, context);
  const total = Math.max(context?.totalDayMinutes ?? session.minutes, session.minutes);
  const veryHigh = cls.fuelClass === 'high' && total > FUEL.veryHighAboveMin;
  const dailyCarbsGPerKg: [number, number] = [...(veryHigh ? FUEL.dailyCarbsGPerKg.veryHigh : FUEL.dailyCarbsGPerKg[cls.fuelClass])];
  const abs = (gPerKg: number) => (kg === undefined ? undefined : round5(gPerKg * kg));

  // Before: carbs clamp(hours, 1..4) g/kg, eaten that many hours before.
  const hours = roundHalf(clamp(session.minutes / 60, FUEL.beforeCarbHoursClamp[0], FUEL.beforeCarbHoursClamp[1]));
  const withFluid = cls.fuelClass !== 'low';
  const pregnant = profile.needs.includes('pregnant_postpartum');
  const caffeineOk = adult && !pregnant && (isRace || session.key);
  const before: FuelLineDetail = {
    carbsGPerKg: hours,
    carbsG: abs(hours),
    timingMin: hours * 60,
    note:
      cls.fuelClass === 'low'
        ? `A normal meal is enough; if you eat before, about ${hours} g carbohydrate per kg ${hours} h before.`
        : `A familiar meal with about ${hours} g carbohydrate per kg, ${hours} h before. Keep fat and fibre low.`,
    sourceIds: ['FUEL-0008'],
  };
  if (withFluid) {
    before.fluidMlPerKg = [...FUEL.beforeFluidMlPerKg];
    if (kg !== undefined) {
      before.fluidMlRange = [round50(FUEL.beforeFluidMlPerKg[0] * kg), round50(FUEL.beforeFluidMlPerKg[1] * kg)];
      before.fluidMl = before.fluidMlRange[0];
    }
    before.sourceIds.push('FUEL-0018');
  }
  if (caffeineOk) {
    before.caffeineMgPerKg = [...FUEL.caffeineMgPerKg];
    if (kg !== undefined) {
      const lo = Math.min(round5(FUEL.caffeineMgPerKg[0] * kg), FUEL.caffeineMaxSingleDoseMg);
      const hi = Math.min(round5(FUEL.caffeineMgPerKg[1] * kg), FUEL.caffeineMaxSingleDoseMg);
      before.caffeineMg = [lo, hi];
    }
    before.sourceIds.push('FUEL-0020');
  } else if (!adult || pregnant) {
    before.sourceIds.push('FUEL-0021');
  }

  const during = planDuring(session, isRace);

  // After: protein 0.25–0.4 g/kg per meal (0.4 at 65+); carbohydrate in line with the day's class.
  const masters = age >= FUEL.mastersAge;
  const perMeal: [number, number] = masters
    ? [FUEL.proteinPerMealMastersGPerKg, FUEL.proteinPerMealMastersGPerKg]
    : [...FUEL.proteinPerMealGPerKg];
  const recovery = cls.fuelClass !== 'low' || session.key;
  const after: FuelLineDetail = {
    proteinGPerKg: perMeal,
    proteinGRange: kg === undefined ? undefined : [round5(perMeal[0] * kg), round5(perMeal[1] * kg)],
    proteinG: abs(perMeal[0]),
    timingMin: recovery ? FUEL.afterWithinMin : undefined,
    note: recovery
      ? 'Carbohydrate and protein within about 2 h.'
      : 'Your next normal meal is enough; include protein.',
    sourceIds: recovery ? ['FUEL-0009', 'FUEL-0012'] : ['FUEL-0012'],
  };
  if (masters) after.sourceIds.push('FUEL-0013');

  return {
    sessionId: session.id,
    fuelClass: cls.fuelClass,
    dailyCarbsGPerKg,
    dailyProteinGPerKg: FUEL.proteinDailyGPerKg,
    before,
    during,
    after,
    recipeIds: [],
    relative,
    recipeClass: recipeClassFor(session, isRace),
    isRace,
    classSourceIds: veryHigh ? ['FUEL-0001', 'FUEL-0002'] : ['FUEL-0001', ...cls.sourceIds],
    classReason: cls.reason,
  };
}

/** One-line plain text for each line. Grams when weight is known; g/kg when `relative`. Never calories. */
export function formatLine(fuel: PlannedSessionFuel, which: 'before' | 'during' | 'after'): string {
  if (which === 'before') {
    const b = fuel.before;
    const carbs = fuel.relative || b.carbsG === undefined ? `${b.carbsGPerKg} g/kg carbohydrate` : `${b.carbsG} g carbohydrate`;
    const fluid = b.fluidMlRange
      ? `, ${b.fluidMlRange[0]}–${b.fluidMlRange[1]} ml fluid`
      : b.fluidMlPerKg
        ? `, ${b.fluidMlPerKg[0]}–${b.fluidMlPerKg[1]} ml/kg fluid`
        : '';
    return `${carbs}${fluid}, ${(b.timingMin ?? 0) / 60} h before`;
  }
  if (which === 'during') {
    const d = fuel.during;
    if (d.waterOnly || !d.carbsGPerHour) return 'Water to thirst';
    const sodium = d.sodiumGPerL ? `, ${d.sodiumGPerL[0]}–${d.sodiumGPerL[1]} g/L sodium` : '';
    const mix = d.glucoseFructose ? ' glucose + fructose' : '';
    return `${d.carbsGPerHour[0]}–${d.carbsGPerHour[1]} g/h carbohydrate${mix}${sodium}`;
  }
  const a = fuel.after;
  const protein =
    fuel.relative || !a.proteinGRange
      ? a.proteinGPerKg && a.proteinGPerKg[0] !== a.proteinGPerKg[1]
        ? `${a.proteinGPerKg[0]}–${a.proteinGPerKg[1]} g/kg protein`
        : `${a.proteinGPerKg?.[0]} g/kg protein`
      : a.proteinGRange[0] === a.proteinGRange[1]
        ? `${a.proteinGRange[0]} g protein`
        : `${a.proteinGRange[0]}–${a.proteinGRange[1]} g protein`;
  return a.timingMin ? `Carbohydrate + ${protein} within 2 h` : `Next meal with ${protein}`;
}

/** All source ids used in a plan, deduplicated, for the "Why" block. */
export function fuelSourceIds(fuel: PlannedSessionFuel): string[] {
  return [...new Set([...fuel.classSourceIds, ...fuel.before.sourceIds, ...fuel.during.sourceIds, ...fuel.after.sourceIds])];
}
