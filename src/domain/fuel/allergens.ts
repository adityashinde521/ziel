/**
 * Ingredient matching for allergens, diets and dislikes (handoff §5.6, FUEL-0035/0036). Pure.
 *
 * - German: substring match, because German builds compounds ("Rinderhackfleisch", "Weichweizengrieß").
 * - English: whole-word match, because substrings lie ("goat" contains "oat").
 * - Both matchers run on every ingredient, whatever the recipe's declared language
 *   (lists mix languages; see recipe 930005).
 * - Never recipe titles: only ingredient descriptions (+ prefix/suffix).
 * - Conservative: a false positive hides a recipe, a false negative can hurt someone.
 *   Composite products whose recipe is unknown (curry paste, gnocchi, soy sauce) count as containing
 *   the allergens they usually contain.
 */
import type { Allergen, Diet } from '../types';

interface Terms {
  /** German stems matched as substrings. */
  de: string[];
  /** Short German words matched as whole words only (e.g. "Ei", which is inside "Reis"). */
  deWord?: string[];
  /** English words matched as whole words (plural s/es allowed). */
  en: string[];
  /** Phrases removed before matching ("Kokosmilch" is not dairy). */
  except?: string[];
  /** If the ingredient contains one of these, it is free of this allergen ("glutenfreies Mehl"). */
  freeOf?: string[];
}

export const ALLERGEN_TERMS: Record<Allergen, Terms> = {
  gluten: {
    de: [
      'weizen', 'mehl', 'dinkel', 'roggen', 'gerste', 'hafer', 'grieß', 'griess', 'couscous', 'bulgur', 'seitan',
      'paniermehl', 'panko', 'semmelbrösel', 'spaghetti', 'penne', 'nudel', 'pasta', 'lasagne', 'ditalini',
      'spätzle', 'gnocchi', 'brot', 'brötchen', 'toast', 'biskuit', 'keks', 'sojasauce', 'sojasoße', 'backpulver',
      'malz', 'grünkern', 'emmer', 'kamut', 'tortilla', 'wrap', 'teig',
    ],
    en: [
      'wheat', 'flour', 'spelt', 'rye', 'barley', 'oat', 'oats', 'couscous', 'bulgur', 'semolina', 'seitan',
      'breadcrumbs', 'panko', 'pasta', 'spaghetti', 'penne', 'noodle', 'bread', 'toast', 'biscuit', 'cracker',
      'malt', 'soy sauce', 'baking powder', 'tortilla', 'wrap', 'dough',
    ],
    freeOf: ['glutenfrei', 'gluten-free', 'gluten free'],
    except: [
      'reismehl', 'rice flour', 'rice noodle', 'reisnudel',
      'maismehl', 'cornflour', 'corn flour', 'kichererbsenmehl', 'mandelmehl', 'speisestärke', 'kartoffelmehl',
    ],
  },
  dairy: {
    de: [
      'milch', 'sahne', 'butter', 'käse', 'kaese', 'quark', 'joghurt', 'jogurt', 'parmesan', 'mozzarella', 'ricotta',
      'feta', 'mascarpone', 'schmand', 'crème fraîche', 'creme fraiche', 'molke', 'kefir', 'buttermilch', 'skyr',
      'pecorino', 'gouda', 'frischkäse', 'tzatziki', 'ghee', 'paneer', 'rahm', 'laktose',
    ],
    en: [
      'milk', 'cream', 'butter', 'cheese', 'yogurt', 'yoghurt', 'parmesan', 'mozzarella', 'ricotta', 'feta',
      'mascarpone', 'whey', 'kefir', 'ghee', 'paneer', 'curd', 'quark', 'lactose', 'casein',
    ],
    except: [
      'kokosmilch', 'coconut milk', 'milchreis', 'hafermilch', 'oat milk', 'sojamilch', 'soy milk', 'mandelmilch',
      'almond milk', 'reismilch', 'rice milk', 'erdnussbutter', 'peanut butter', 'nussbutter', 'nut butter',
      'almond butter', 'mandelbutter', 'kakaobutter', 'cocoa butter',
    ],
  },
  egg: {
    de: [
      'eier', 'eigelb', 'eiweiß', 'eiweiss', 'eiklar', 'hühnerei', 'rührei', 'spiegelei', 'mayonnaise', 'mayo',
      'spätzle', 'löffelbiskuit', 'biskuit', 'lasagneplatten', 'gnocchi', 'baiser', 'eiernudel',
    ],
    deWord: ['ei'],
    en: ['egg', 'eggs', 'yolk', 'mayonnaise', 'mayo', 'meringue', 'gnocchi', 'ladyfinger', 'albumen'],
    freeOf: ['eifrei', 'egg-free', 'egg free'],
  },
  nuts: {
    de: [
      'mandel', 'haselnuss', 'walnuss', 'cashew', 'pistazie', 'pekannuss', 'paranuss', 'macadamia', 'nussmus',
      'nüsse', 'nuss', 'marzipan', 'nougat', 'amaretto', 'amarettini', 'pinienkern',
    ],
    en: [
      'almond', 'hazelnut', 'walnut', 'cashew', 'pistachio', 'pecan', 'brazil nut', 'macadamia', 'nut', 'nuts',
      'marzipan', 'nougat', 'praline', 'amaretto', 'pine nut',
    ],
    except: ['muskatnuss', 'nutmeg', 'kokosnuss', 'coconut', 'erdnuss', 'peanut', 'nussfrei', 'nut-free', 'nut free'],
  },
  peanuts: {
    de: ['erdnuss', 'erdnüsse', 'erdnussmus', 'erdnussbutter', 'erdnussöl'],
    en: ['peanut', 'peanuts', 'groundnut'],
  },
  soy: {
    de: ['soja', 'tofu', 'tempeh', 'edamame', 'miso', 'tamari', 'shoyu'],
    en: ['soy', 'soya', 'tofu', 'tempeh', 'edamame', 'miso', 'tamari', 'shoyu', 'soybean'],
  },
  fish: {
    de: [
      'fisch', 'lachs', 'thunfisch', 'kabeljau', 'seelachs', 'forelle', 'hering', 'makrele', 'sardine', 'sardelle',
      'anchovi', 'dorade', 'zander', 'scholle', 'fischsauce', 'currypaste', 'worcester',
    ],
    en: [
      'fish', 'salmon', 'tuna', 'cod', 'pollock', 'trout', 'herring', 'mackerel', 'sardine', 'anchovy', 'anchovies',
      'sea bass', 'haddock', 'fish sauce', 'curry paste', 'worcestershire',
    ],
  },
  shellfish: {
    de: ['garnele', 'krabbe', 'shrimp', 'scampi', 'hummer', 'languste', 'muschel', 'tintenfisch', 'calamari', 'krebs', 'currypaste', 'austern'],
    en: ['shrimp', 'prawn', 'crab', 'lobster', 'mussel', 'clam', 'oyster', 'scallop', 'squid', 'calamari', 'crayfish', 'curry paste', 'shrimp paste'],
  },
};

const MEAT: Terms = {
  de: [
    'fleisch', 'hackfleisch', 'gehacktes', 'hähnchen', 'haehnchen', 'huhn', 'hühner', 'pute', 'rind', 'schwein',
    'kalb', 'lamm', 'schinken', 'speck', 'pancetta', 'wurst', 'salami', 'chorizo', 'gelatine', 'entenbrust', 'bacon',
    'prosciutto', 'leber', 'hirsch', 'wildschwein',
  ],
  deWord: ['ente', 'hack'],
  en: ['chicken', 'beef', 'pork', 'ham', 'bacon', 'turkey', 'lamb', 'veal', 'meat', 'mince', 'sausage', 'gelatin', 'gelatine', 'duck', 'chorizo', 'prosciutto', 'stock'],
  except: ['gemüsebrühe', 'vegetable stock', 'hühnereier', 'hühnerei'],
};

const ANIMAL_EXTRA: Terms = { de: ['honig', 'gelatine'], en: ['honey', 'gelatin', 'gelatine'] };

function norm(s: string): string {
  return s.toLowerCase().normalize('NFC');
}

function words(s: string): string[] {
  return norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/** Whole-word (or multi-word phrase) match with simple English plural tolerance. */
function hasWord(text: string, term: string): boolean {
  const tw = words(term);
  const w = words(text);
  if (tw.length === 0) return false;
  for (let i = 0; i + tw.length <= w.length; i++) {
    let ok = true;
    for (let j = 0; j < tw.length; j++) {
      const a = w[i + j]!;
      const b = tw[j]!;
      if (!(a === b || a === `${b}s` || a === `${b}es` || (b.endsWith('y') && a === `${b.slice(0, -1)}ies`))) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

export function matchesTerms(ingredient: string, terms: Terms): boolean {
  let text = norm(ingredient);
  if ((terms.freeOf ?? []).some((f) => text.includes(norm(f)))) return false;
  for (const ex of terms.except ?? []) text = text.split(norm(ex)).join(' ');
  if (terms.de.some((t) => text.includes(norm(t)))) return true;
  if ((terms.deWord ?? []).some((t) => hasWord(text, t))) return true;
  return terms.en.some((t) => hasWord(text, t));
}

export function ingredientHasAllergen(ingredient: string, allergen: Allergen): boolean {
  return matchesTerms(ingredient, ALLERGEN_TERMS[allergen]);
}

export function allergensIn(ingredients: readonly string[]): Allergen[] {
  return (Object.keys(ALLERGEN_TERMS) as Allergen[]).filter((a) => ingredients.some((i) => ingredientHasAllergen(i, a)));
}

export function hasMeat(ingredients: readonly string[]): boolean {
  return ingredients.some((i) => matchesTerms(i, MEAT));
}

export function hasFishOrShellfish(ingredients: readonly string[]): boolean {
  return ingredients.some((i) => ingredientHasAllergen(i, 'fish') || ingredientHasAllergen(i, 'shellfish'));
}

/**
 * Diet check from the recipe's own tags AND its ingredients (tags alone can be wrong).
 * The tag list uses falkemedia's values: 'vegan', 'vegetarian', ...
 */
export function fitsDiet(diet: Diet, tags: readonly string[], ingredients: readonly string[]): boolean {
  if (diet === 'omnivore') return true;
  const veg = tags.includes('vegetarian') || tags.includes('vegan');
  if (diet === 'pescatarian') return !hasMeat(ingredients);
  if (diet === 'vegetarian') return veg && !hasMeat(ingredients) && !hasFishOrShellfish(ingredients);
  // vegan
  return (
    tags.includes('vegan') &&
    !hasMeat(ingredients) &&
    !hasFishOrShellfish(ingredients) &&
    !ingredients.some((i) => ingredientHasAllergen(i, 'dairy') || ingredientHasAllergen(i, 'egg') || matchesTerms(i, ANIMAL_EXTRA))
  );
}

/**
 * Dislikes are free text from the athlete. Long words (≥ 5 letters) match as German substrings
 * ("zwiebel" hits "Frühlingszwiebeln"); short ones only as whole words ("oat" never hits "goat").
 */
export function hitsDislike(ingredients: readonly string[], dislikes: readonly string[]): boolean {
  const ds = dislikes.map((d) => norm(d).trim()).filter((d) => d.length >= 2);
  return ingredients.some((i) => {
    const text = norm(i);
    return ds.some((d) => (d.length >= 5 && text.includes(d)) || hasWord(text, d));
  });
}
