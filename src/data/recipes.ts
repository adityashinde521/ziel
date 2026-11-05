/**
 * RecipeService: falkemedia recipes behind one interface. Today: MockRecipeService over
 * assets/pack/recipes_mock.json (SAMPLE data in the falkemedia API shape, not real recipes).
 * The real export replaces the source, not the interface.
 *
 * Matching (recipe_session_match.json): session class → slot rules (meal types, per-serving gram
 * thresholds). Hard filters are never relaxed to fill a slot: allergens (FUEL-0035), diet, dislikes
 * (FUEL-0036), weight framing (FUEL-0027). Calories are never a criterion and never returned (FUEL-0022).
 */
import matchPack from '../../assets/pack/recipe_session_match.json';
import recipePack from '../../assets/pack/recipes_mock.json';
import { allergensIn, fitsDiet, hitsDislike } from '@/domain/fuel/allergens';
import type { PlannedSessionFuel, RecipeClass } from '@/domain/fuel/planner';
import type { Allergen, AthleteProfile, FuelClass, SessionFuel } from '@/domain/types';

export type RecipeSlot = 'before' | 'after' | 'dinner';
export type MealType = 'main' | 'breakfast' | 'snack' | 'side' | 'dessert_only' | 'bread' | 'drink';

/** What the app shows. No kcal field on purpose. */
export interface Recipe {
  id: string;
  title: string;
  teaser?: string;
  language: string;
  brand: string;
  mock: boolean;
  ingredients: string[];
  diet: string[];
  categories: string[];
  mealTypes: MealType[];
  totalMinutes?: number;
  /** Per serving, only when the numbers are reliable (serving base, complete, kcal/macro consistent). */
  perServing?: { carbsG: number; proteinG: number; fatG: number };
  allergens: Allergen[];
  weightFraming: boolean;
}

export interface RecipeMatch {
  recipe: Recipe;
  slot: RecipeSlot;
  /** Rule source ids from the slot (FUEL-xxxx, APP-FUEL-*, literature labels). */
  sourceIds: string[];
  why: string;
}

export interface RecipeService {
  readonly source: 'mock' | 'falkemedia';
  all(): Recipe[];
  byId(id: string): Recipe | undefined;
  matchRecipes(fuel: SessionFuel | PlannedSessionFuel, profile: AthleteProfile, slot: RecipeSlot, n: number): RecipeMatch[];
}

/* ───────── raw shapes (falkemedia API) ───────── */

interface RawIngredient {
  description?: string;
  prefix?: string;
  suffix?: string;
}
interface RawRecipe {
  id: number;
  mock?: boolean;
  brand?: string;
  api_language?: string;
  title: string;
  teaser?: string;
  nutritionals?: { kcal?: string; protein?: string; fat?: string; carb?: string; base?: string } | null;
  ingredients?: { ingredient_list_items?: { ingredients?: RawIngredient[] }[] };
  categories?: { title: string }[];
  diet?: string[];
  times?: Record<string, string | undefined>;
}
interface SlotRule {
  slot: string;
  meal_types: string[];
  carb_min_g?: number;
  carb_max_g?: number;
  protein_min_g?: number;
  fat_max_g?: number;
  fibre_max?: string;
  active_max_min?: number;
  why?: string;
  sources: string[];
}
interface MatchPack {
  exclude_meal_types: string[];
  exclude_weight_framing: boolean;
  classes: Record<string, { slots: SlotRule[] }>;
  session_class_to_classes: Record<string, string[]>;
}

/* ───────── normalisation ───────── */

const SERVING_BASE = /^(pro\s+)?portion$|^per serving$|^pro person$/i;
const MAIN_CATS = [
  'Hauptspeise', 'Abendessen', 'All in One', 'Pasta & Nudel', 'Reis/Getreide', 'Hülsenfrüchte', 'Geflügel', 'Fisch',
  'Eintopf', 'Rind', 'Suppen', 'Kartoffeln', 'Eier', 'Eier & Käse', 'Quiche/Tarte/Tortelettes', 'Pilze',
];
const WEIGHT_FRAMING_CATS = ['Kalorienarm', 'Kohlenhydratearm / Low Carb'];

function grams(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const m = /([\d]+(?:[.,]\d+)?)/.exec(v);
  return m ? Number(m[1]!.replace(',', '.')) : undefined;
}

function minutes(v: string | undefined): number {
  if (!v) return 0;
  const h = /(\d+)\s*(h|std)/i.exec(v);
  const m = /(\d+)\s*min/i.exec(v);
  return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
}

function mealTypesOf(cats: string[]): MealType[] {
  const has = (c: string) => cats.includes(c);
  const out = new Set<MealType>();
  if (has('Frühstück')) out.add('breakfast');
  if (has('Shake')) out.add('drink');
  if (has('Brot/Brötchen') || has('Kastenkuchen')) out.add('bread');
  if (has('Beilagen')) out.add('side');
  if (has('Snacks') || has('Fingerfood')) out.add('snack');
  const isSideOrSnack = has('Beilagen') || has('Snacks') || has('Fingerfood');
  if (!isSideOrSnack && MAIN_CATS.some(has) && !out.has('drink') && !out.has('bread')) out.add('main');
  if (has('Dessert') && !out.has('main') && !out.has('breakfast')) out.add('dessert_only');
  return [...out];
}

function reliableMacros(n: RawRecipe['nutritionals']): Recipe['perServing'] {
  if (!n || !n.base || !SERVING_BASE.test(n.base.trim())) return undefined;
  const carbsG = grams(n.carb);
  const proteinG = grams(n.protein);
  const fatG = grams(n.fat);
  const kcal = grams(n.kcal);
  if (carbsG === undefined || proteinG === undefined || fatG === undefined || kcal === undefined) return undefined;
  // kcal is used only to detect broken data, never shown or ranked on.
  const fromMacros = 4 * carbsG + 4 * proteinG + 9 * fatG;
  if (Math.abs(fromMacros - kcal) / Math.max(fromMacros, kcal) > 0.2) return undefined;
  return { carbsG, proteinG, fatG };
}

export function normaliseRecipe(r: RawRecipe): Recipe {
  const ingredients = (r.ingredients?.ingredient_list_items ?? [])
    .flatMap((g) => g.ingredients ?? [])
    .map((i) => [i.prefix, i.description, i.suffix].filter(Boolean).join(' ').trim())
    .filter(Boolean);
  const categories = (r.categories ?? []).map((c) => c.title);
  const t = r.times ?? {};
  const total = minutes(t.preparation) + minutes(t.cooking) + minutes(t.baking);
  return {
    id: String(r.id),
    title: r.title,
    teaser: r.teaser,
    language: r.api_language ?? 'de',
    brand: r.brand ?? 'falkemedia',
    mock: r.mock !== false,
    ingredients,
    diet: r.diet ?? [],
    categories,
    mealTypes: mealTypesOf(categories),
    totalMinutes: total > 0 ? total : undefined,
    perServing: reliableMacros(r.nutritionals),
    allergens: allergensIn(ingredients),
    weightFraming: categories.some((c) => WEIGHT_FRAMING_CATS.includes(c)),
  };
}

/* ───────── matching ───────── */

const FALLBACK_CLASS: Record<FuelClass, RecipeClass> = { low: 'easy', medium: 'quality', high: 'long' };

function slotRuleFor(pack: MatchPack, recipeClass: RecipeClass, slot: RecipeSlot): SlotRule | undefined {
  const classes = recipeClass === 'race' ? (pack.session_class_to_classes.race ?? []) : [recipeClass];
  const wanted = slot === 'dinner' ? ['after', 'day'] : [slot];
  for (const c of classes) {
    const rule = pack.classes[c]?.slots.find((s) => wanted.includes(s.slot));
    if (rule) return rule;
  }
  return undefined;
}

/** Hard filters: never relaxed. Exported for the allergen eval. */
export function passesHardFilters(recipe: Recipe, profile: Pick<AthleteProfile, 'allergens' | 'diet' | 'dislikes'>): boolean {
  if (recipe.ingredients.length === 0) return false; // unknown ingredients → never suggested (FUEL-0035)
  if (profile.allergens.some((a) => recipe.allergens.includes(a))) return false;
  if (!fitsDiet(profile.diet, recipe.diet, recipe.ingredients)) return false;
  if (hitsDislike(recipe.ingredients, profile.dislikes)) return false;
  return true;
}

function passesSlot(recipe: Recipe, rule: SlotRule, pack: MatchPack): boolean {
  if (pack.exclude_weight_framing && recipe.weightFraming) return false;
  if (recipe.mealTypes.some((m) => pack.exclude_meal_types.includes(m))) return false;
  if (!recipe.mealTypes.some((m) => rule.meal_types.includes(m))) return false;
  const p = recipe.perServing;
  const hasGramRule = [rule.carb_min_g, rule.carb_max_g, rule.protein_min_g, rule.fat_max_g].some((v) => v !== undefined);
  if (hasGramRule && !p) return false;
  if (p) {
    if (rule.carb_min_g !== undefined && p.carbsG < rule.carb_min_g) return false;
    if (rule.carb_max_g !== undefined && p.carbsG > rule.carb_max_g) return false;
    if (rule.protein_min_g !== undefined && p.proteinG < rule.protein_min_g) return false;
    if (rule.fat_max_g !== undefined && p.fatG > rule.fat_max_g) return false;
  }
  if (rule.active_max_min !== undefined && (recipe.totalMinutes === undefined || recipe.totalMinutes > rule.active_max_min)) return false;
  return true;
}

export class MockRecipeService implements RecipeService {
  readonly source = 'mock' as const;
  private readonly recipes: Recipe[];
  private readonly pack: MatchPack;

  constructor(raw: RawRecipe[] = (recipePack as unknown as { recipes: RawRecipe[] }).recipes, pack: MatchPack = matchPack as unknown as MatchPack) {
    this.recipes = raw.map(normaliseRecipe);
    this.pack = pack;
  }

  all(): Recipe[] {
    return this.recipes;
  }

  byId(id: string): Recipe | undefined {
    return this.recipes.find((r) => r.id === id);
  }

  matchRecipes(fuel: SessionFuel | PlannedSessionFuel, profile: AthleteProfile, slot: RecipeSlot, n: number): RecipeMatch[] {
    const recipeClass = 'recipeClass' in fuel ? fuel.recipeClass : FALLBACK_CLASS[fuel.fuelClass];
    const rule = slotRuleFor(this.pack, recipeClass, slot);
    if (!rule || n <= 0) return [];
    const key = slot === 'before' ? 'carbsG' : 'proteinG';
    const seen = new Set<string>();
    return this.recipes
      .filter((r) => passesHardFilters(r, profile) && passesSlot(r, rule, this.pack))
      .sort((a, b) => {
        const lang = Number(b.language === profile.language) - Number(a.language === profile.language);
        if (lang !== 0) return lang;
        const d = (b.perServing?.[key] ?? 0) - (a.perServing?.[key] ?? 0);
        return d !== 0 ? d : a.id.localeCompare(b.id);
      })
      .filter((r) => {
        // Same-brand duplicates share a title; cross-language duplicates are a known gap.
        const t = r.title.trim().toLowerCase();
        if (seen.has(t)) return false;
        seen.add(t);
        return true;
      })
      .slice(0, n)
      .map((recipe) => ({ recipe, slot, sourceIds: [...rule.sources, 'FUEL-0035', 'FUEL-0036'], why: rule.why ?? '' }));
  }
}

let service: RecipeService | undefined;

/** App-wide service. Swap with setRecipeService when the falkemedia export lands. */
export function recipeService(): RecipeService {
  service ??= new MockRecipeService();
  return service;
}

export function setRecipeService(next: RecipeService): void {
  service = next;
}
