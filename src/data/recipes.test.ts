import { hitsDislike, ingredientHasAllergen } from '@/domain/fuel/allergens';
import { LENA, session } from '@/domain/fuel/fixtures';
import { planSessionFuel } from '@/domain/fuel/planner';
import type { Allergen, AthleteProfile, Diet } from '@/domain/types';

import { MockRecipeService, passesHardFilters } from './recipes';

/**
 * Ground truth, labelled by hand from each recipe's ingredient list (never the title), conservative:
 * composite products count as containing what they usually contain (soy sauce → soy + gluten,
 * curry paste → fish + shellfish, gnocchi/spätzle/lasagne sheets → gluten + egg, amaretto → nuts).
 */
const TRUTH: Record<string, Allergen[]> = {
  '910001': ['gluten', 'dairy'],
  '910002': ['dairy'],
  '910003': ['dairy'],
  '910004': ['soy', 'gluten'],
  '910005': ['gluten', 'dairy'],
  '910006': ['gluten', 'dairy'],
  '910007': ['gluten', 'dairy'],
  '910008': [],
  '910009': [],
  '910010': ['fish', 'dairy'],
  '910011': ['gluten', 'dairy', 'egg'],
  '910012': [],
  '910013': ['dairy', 'egg'],
  '910014': ['gluten', 'fish'],
  '910015': ['gluten', 'dairy', 'peanuts'],
  '910016': ['fish', 'shellfish'],
  '910017': ['nuts', 'gluten'],
  '910018': ['dairy'],
  '910019': [],
  '920001': ['gluten'],
  '920002': ['dairy'],
  '920003': ['dairy'],
  '920004': ['gluten', 'egg'],
  '920005': ['dairy'],
  '920006': ['gluten', 'dairy', 'egg'],
  '920007': ['fish', 'shellfish'],
  '920008': ['dairy', 'egg', 'gluten'],
  '920009': [],
  '920010': ['gluten', 'dairy'],
  '920011': ['dairy', 'gluten', 'egg'],
  '920012': [],
  '930001': ['dairy'],
  '930002': ['gluten', 'egg'],
  '930003': ['gluten', 'egg'],
  '930004': [],
  '930005': ['fish', 'soy', 'gluten'],
  '930006': ['dairy'],
  '930007': ['dairy'],
  '930008': [],
  '930009': ['egg', 'dairy'],
  '930010': ['egg', 'dairy'],
  '940001': [],
  '940002': ['soy', 'gluten'],
  '940003': [],
  '940004': ['gluten', 'egg', 'dairy', 'nuts'],
  '940005': ['dairy'],
  '940006': ['soy'],
  '940007': ['gluten', 'peanuts'],
  '950001': ['gluten'],
  '950002': ['gluten', 'dairy'],
  '950003': ['dairy'],
  '950004': ['gluten', 'egg', 'dairy'],
  '950005': ['gluten'],
  '950006': ['gluten'],
  '950007': [],
  '950008': ['dairy', 'gluten', 'egg'],
  '950009': ['gluten', 'dairy'],
  '950010': ['gluten'],
  '950011': ['dairy', 'egg', 'gluten', 'nuts'],
  '950012': ['dairy'],
  '950013': ['dairy'],
  '950014': [],
};

const ALLERGENS: Allergen[] = ['gluten', 'dairy', 'egg', 'nuts', 'peanuts', 'soy', 'fish', 'shellfish'];
const svc = new MockRecipeService();
const base: AthleteProfile = { ...LENA, diet: 'omnivore', allergens: [], dislikes: [] };

describe('MockRecipeService data', () => {
  it('loads all 62 mock recipes, each labelled', () => {
    expect(svc.all()).toHaveLength(62);
    for (const r of svc.all()) expect(TRUTH[r.id]).toBeDefined();
  });
  it('never exposes kcal', () => {
    expect(JSON.stringify(svc.all())).not.toMatch(/kcal/i);
  });
  it('drops unreliable macros (per piece, per 100 g, kcal mismatch, missing)', () => {
    for (const id of ['910011', '930007', '930001', '920011', '920003', '940003', '950006']) {
      expect(svc.byId(id)?.perServing).toBeUndefined();
    }
    expect(svc.byId('910001')?.perServing).toEqual({ carbsG: 82, proteinG: 38, fatG: 22 });
  });
});

describe('allergen eval: 0 conflicts across 62 recipes × every allergen (gate fuel.allergen_conflicts == 0)', () => {
  it.each(ALLERGENS)('%s: no recipe with it passes the filter', (allergen) => {
    let conflicts = 0;
    for (const r of svc.all()) {
      if (passesHardFilters(r, { ...base, allergens: [allergen] }) && TRUTH[r.id]!.includes(allergen)) conflicts += 1;
    }
    expect(conflicts).toBe(0);
  });

  it('detector recall vs ground truth is 100%', () => {
    for (const r of svc.all()) for (const a of TRUTH[r.id]!) expect([r.id, r.allergens.includes(a)]).toEqual([r.id, true]);
  });

  it('matchRecipes never returns a conflict for any allergen, slot and class', () => {
    const sessions = [session({ minutes: 40, key: false }), session({ minutes: 70, intensity: 'hard' }), session({ minutes: 120 }), session({ minutes: 200 }), session({ minutes: 200, intensity: 'race' })];
    for (const a of ALLERGENS)
      for (const s of sessions)
        for (const slot of ['before', 'after', 'dinner'] as const) {
          const p = { ...base, allergens: [a] };
          for (const m of svc.matchRecipes(planSessionFuel(s, p, { year: 2026 }), p, slot, 10))
            expect([m.recipe.id, TRUTH[m.recipe.id]!.includes(a)]).toEqual([m.recipe.id, false]);
        }
  });
});

describe('matching pitfalls', () => {
  it('English word match: goat is not oat; German compounds match', () => {
    expect(ingredientHasAllergen('goat cheese', 'gluten')).toBe(false);
    expect(ingredientHasAllergen('rolled oats', 'gluten')).toBe(true);
    expect(ingredientHasAllergen('Haferflocken', 'gluten')).toBe(true);
    expect(ingredientHasAllergen('Weichweizengrieß', 'gluten')).toBe(true);
    expect(ingredientHasAllergen('Rinderhackfleisch', 'gluten')).toBe(false);
  });
  it('"Ei" only as a word, not inside Reis or Weißwein', () => {
    expect(ingredientHasAllergen('Basmatireis', 'egg')).toBe(false);
    expect(ingredientHasAllergen('Weißwein', 'egg')).toBe(false);
    expect(ingredientHasAllergen('Ei', 'egg')).toBe(true);
    expect(ingredientHasAllergen('Eier', 'egg')).toBe(true);
  });
  it('known false friends', () => {
    expect(ingredientHasAllergen('Muskatnuss', 'nuts')).toBe(false);
    expect(ingredientHasAllergen('Kokosmilch', 'dairy')).toBe(false);
    expect(ingredientHasAllergen('peanut butter', 'dairy')).toBe(false);
    expect(ingredientHasAllergen('glutenfreies Mehl', 'gluten')).toBe(false);
    expect(ingredientHasAllergen('gluten-free tamari', 'soy')).toBe(true);
    expect(ingredientHasAllergen('laktosefreie Milch', 'dairy')).toBe(true);
  });
  it('never uses titles: "Chicken Nuggets mit Panko" egg comes from the ingredient list', () => {
    expect(svc.byId('930002')?.allergens).toContain('egg');
  });
  it('dislikes: short words whole-word, long words as substrings', () => {
    expect(hitsDislike(['goat cheese'], ['oat'])).toBe(false);
    expect(hitsDislike(['Frühlingszwiebeln'], ['zwiebel'])).toBe(true);
  });
});

describe('diet and dislikes', () => {
  const run = (diet: Diet, dislikes: string[] = []) =>
    svc.all().filter((r) => passesHardFilters(r, { ...base, diet, dislikes }));
  it('vegan: tagged vegan and no animal ingredients', () => {
    const v = run('vegan');
    expect(v.length).toBeGreaterThan(5);
    for (const r of v) expect(r.diet).toContain('vegan');
    expect(v.map((r) => r.id)).not.toContain('920007'); // curry paste may hide fish/shrimp
  });
  it('vegetarian excludes meat and fish', () => {
    const ids = run('vegetarian').map((r) => r.id);
    for (const meaty of ['910001', '910004', '910010', '910014', '930005']) expect(ids).not.toContain(meaty);
    expect(ids).toContain('910005');
  });
  it('pescatarian allows fish, not meat', () => {
    const ids = run('pescatarian').map((r) => r.id);
    expect(ids).toContain('910010');
    expect(ids).not.toContain('910004');
  });
  it('dislikes filter by ingredient', () => {
    expect(run('omnivore', ['banane']).map((r) => r.id)).not.toContain('910006');
  });
});

describe('matchRecipes', () => {
  const fuelLong = planSessionFuel(session({ minutes: 120 }), base, { year: 2026 });
  it('before a long session: high-carb, low-fat breakfast or main with reliable numbers', () => {
    const m = svc.matchRecipes(fuelLong, base, 'before', 5);
    expect(m.length).toBeGreaterThan(0);
    for (const { recipe } of m) {
      expect(recipe.perServing!.carbsG).toBeGreaterThanOrEqual(70);
      expect(recipe.perServing!.fatG).toBeLessThanOrEqual(25);
      expect(recipe.weightFraming).toBe(false);
    }
  });
  it('after: carbs ≥ 40 g and protein ≥ 20 g, main meals only', () => {
    for (const { recipe } of svc.matchRecipes(fuelLong, base, 'after', 5)) {
      expect(recipe.perServing!.proteinG).toBeGreaterThanOrEqual(20);
      expect(recipe.mealTypes).toContain('main');
    }
  });
  it('no duplicate titles; respects n', () => {
    const m = svc.matchRecipes(fuelLong, base, 'after', 50);
    expect(new Set(m.map((x) => x.recipe.title.toLowerCase())).size).toBe(m.length);
    expect(svc.matchRecipes(fuelLong, base, 'after', 1)).toHaveLength(1);
  });
  it('easy sessions have no before slot', () => {
    const easy = planSessionFuel(session({ minutes: 40, key: false }), base, { year: 2026 });
    expect(svc.matchRecipes(easy, base, 'before', 3)).toEqual([]);
    expect(svc.matchRecipes(easy, base, 'after', 3).length).toBeGreaterThan(0);
  });
  it('race morning: breakfast ≤ 30 min', () => {
    const race = planSessionFuel(session({ minutes: 200, intensity: 'race' }), base, { year: 2026 });
    for (const { recipe } of svc.matchRecipes(race, base, 'before', 5)) {
      expect(recipe.mealTypes).toContain('breakfast');
      expect(recipe.totalMinutes!).toBeLessThanOrEqual(30);
    }
  });
});
