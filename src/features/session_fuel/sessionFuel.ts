/**
 * Skill `session_fuel` glue: code computes everything (planner + RecipeService), then one span.
 * No model call here: the language step (one sentence of advice) is optional and comes later.
 */
import { recipeService, type RecipeMatch } from '@/data/recipes';
import { giBand } from '@/domain/fuel/lab';
import { planSessionFuel, type PlannedSessionFuel } from '@/domain/fuel/planner';
import type { AthleteProfile, FuelingLabEntry, Plan, PlannedSession } from '@/domain/types';
import { withSpan } from '@/telemetry/span';

export interface SessionFuelView {
  fuel: PlannedSessionFuel;
  before: RecipeMatch[];
  after: RecipeMatch[];
}

export function totalDayMinutes(session: PlannedSession, plan: Plan | null | undefined): number {
  const same = plan?.sessions.filter((s) => s.date === session.date && s.status !== 'skipped') ?? [];
  const sum = same.reduce((acc, s) => acc + s.minutes, 0);
  return Math.max(sum, session.minutes);
}

export function computeSessionFuel(
  session: PlannedSession,
  profile: AthleteProfile,
  plan?: Plan | null,
  recipesPerSlot = 2,
): SessionFuelView {
  const base = planSessionFuel(session, profile, { totalDayMinutes: totalDayMinutes(session, plan) });
  const svc = recipeService();
  const before = svc.matchRecipes(base, profile, 'before', recipesPerSlot);
  const after = svc.matchRecipes(base, profile, 'after', recipesPerSlot);
  const fuel = { ...base, recipeIds: [...before, ...after].map((m) => m.recipe.id) };
  return { fuel, before, after };
}

/** skill.session_fuel.core: enums and counts only. */
export function emitCoreSpan(view: SessionFuelView): Promise<void> {
  return withSpan(
    'skill.session_fuel.core',
    {
      'skill.id': 'session_fuel',
      'skill.provider': 'template',
      'fuel.class': view.fuel.fuelClass,
      'fuel.recipe_count': view.fuel.recipeIds.length,
      'fuel.relative': view.fuel.relative,
    },
    () => undefined,
  );
}

/** skill.session_fuel.lab_log: whether a log was saved and its GI band, never the raw values. */
export function emitLabLogSpan(entry: FuelingLabEntry): Promise<void> {
  return withSpan(
    'skill.session_fuel.lab_log',
    { 'skill.id': 'session_fuel', 'lab.logged': true, 'lab.gi_band': giBand(entry.giSymptoms) },
    () => undefined,
  );
}
