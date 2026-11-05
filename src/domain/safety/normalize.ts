/**
 * Text normalisation shared by the safety matcher and its patterns (port of the Swift `SafetyText` contract):
 * lower case, umlaut/ß folding (ä/ae → a, ö/oe → o, ü/ue → u, ß → ss), apostrophes dropped ("don't" → "dont"),
 * clauses split on sentence punctuation, numbers kept as numeric tokens ("2,9" and "2.9" → 2.9, "205+" → 205,
 * "40k" → 40 k, "15%" → 15 %). Pure TypeScript.
 */

const ACCENTS: Record<string, string> = {
  ä: 'a', á: 'a', à: 'a', â: 'a', ã: 'a', å: 'a',
  ö: 'o', ó: 'o', ò: 'o', ô: 'o', õ: 'o', ø: 'o',
  ü: 'u', ú: 'u', ù: 'u', û: 'u',
  é: 'e', è: 'e', ê: 'e', ë: 'e',
  í: 'i', ì: 'i', î: 'i', ï: 'i',
  ç: 'c', ñ: 'n', ß: 'ss',
};

/** Fold one word or a whole text. Applied identically to messages and patterns. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[̀-ͯ]/g, '') // combining marks from decomposed input
    .replace(/[äáàâãåöóòôõøüúùûéèêëíìîïçñß]/g, (c) => ACCENTS[c] ?? c)
    .replace(/['’‘`´]/g, '')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u');
}

/** Words that stop a negation's scope: "no fever but chest pain" keeps the chest pain. */
const SCOPE_BREAKERS = new Set([
  'but', 'and', 'though', 'although', 'however', 'yet', 'so', 'because', 'now',
  'aber', 'und', 'doch', 'sondern', 'jedoch', 'weil', 'jetzt',
]);

export interface Clause {
  tokens: string[];
  /** barrier[i] is true when a comma or a scope-breaking word sits directly before token i. */
  barrier: boolean[];
}

const TOKEN_RE = /[a-z][a-z0-9]*|\d+(?:§\d+)?|%|,/g;

export function tokenizeWords(folded: string): string[] {
  return (folded.match(TOKEN_RE) ?? []).filter((t) => t !== ',').map((t) => t.replace('§', '.'));
}

/** Split a message into clauses of tokens. */
export function toClauses(text: string): Clause[] {
  const folded = fold(text).replace(/(\d)[.,](\d)/g, '$1§$2');
  const clauses: Clause[] = [];
  for (const raw of folded.split(/[.!?;:\n\r…]+/)) {
    const tokens: string[] = [];
    const barrier: boolean[] = [];
    let pendingBarrier = false;
    for (const t of raw.match(TOKEN_RE) ?? []) {
      if (t === ',') {
        pendingBarrier = true;
        continue;
      }
      tokens.push(t.replace('§', '.'));
      barrier.push(pendingBarrier);
      pendingBarrier = SCOPE_BREAKERS.has(t);
    }
    if (tokens.length) clauses.push({ tokens, barrier });
  }
  return clauses;
}
