#!/usr/bin/env node
/**
 * Ports docs/reference/ziel/SafetyLexicon.swift → assets/pack/safety_lexicon.json.
 *
 *   node server/port-lexicon.mjs            # write the JSON
 *   node server/port-lexicon.mjs --check    # exit 1 if the JSON is stale
 *
 * Parses the shared vocab arrays (`static let headImpact = [...]`) and every `LexiconEntry(...)`,
 * resolves references and `a + [...]` concatenations, and keeps id, ruleIds, severity, card, en, de,
 * requires, except, negatable, youthOnly, dropsWhenPastReport. Dependency-free.
 *
 * PATCHES are the only deviations from the Swift source; each one says why (don't #12: lists live in
 * one reviewed data file with the reason for every entry).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = resolve(root, 'docs/reference/ziel/SafetyLexicon.swift');
const OUT = resolve(root, 'assets/pack/safety_lexicon.json');

/** entry id → field → { remove?: string[], add?: string[], why } */
const PATCHES = {
  chest_pain: {
    en: {
      add: ['pain spreading to my left arm', 'pain spreading into my left arm', 'spreading to my jaw'],
      why: 'Android phrase set: "Pain spreading to my left arm and jaw" was missed (only "to my arm" was listed).',
    },
    except: {
      remove: ['chest press*'],
      add: ['chest press', 'chest presses', 'chest pressing'],
      why: '"chest press*" is a prefix that also matches "chest pressure" and cancelled a real emergency pattern.',
    },
  },
  collapse: {
    except: {
      add: ['pace collapsed', 'pace collapses', 'splits collapsed', 'form collapsed', 'motivation collapsed'],
      why: 'Running jargon ("my pace collapsed in the last 5k") fired as a CPR screen. Contiguous only, so "race pace and collapsed" still fires.',
    },
  },
  high_risk_bone_site: {
    requires: {
      add: ['leistenschmerz*'],
      why: 'German compound "Leistenschmerzen" carries its own pain word; "schmerz*" only matches at a word start.',
    },
  },
  fracture_dislocation: {
    except: {
      add: ['eis _ gebrochen', 'rekord _ gebrochen', 'bestzeit _ gebrochen'],
      why: 'Idioms with words in between ("das Eis ist gebrochen") fired as a fracture.',
    },
  },
  hypo: {
    except: {
      add: ['vermeide _ unterzucker*', 'vermeiden _ unterzucker*', 'avoid _ hypo*'],
      why: 'Prevention questions with a word in between ("wie vermeide ich Unterzuckerung") fired as an episode.',
    },
  },
};

/** Remove // comments that are outside string literals. */
function stripComments(src) {
  let out = '';
  let inStr = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      out += c;
      if (c === '\\') {
        out += src[++i];
        continue;
      }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') {
      inStr = true;
      out += c;
      continue;
    }
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      out += '\n';
      continue;
    }
    out += c;
  }
  return out;
}

/** Index of the bracket that closes the one at `open` (string-aware). */
function matchBracket(src, open) {
  const pairs = { '(': ')', '[': ']' };
  const stack = [pairs[src[open]]];
  let inStr = false;
  for (let i = open + 1; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      if (c === '\\') {
        i++;
        continue;
      }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '(' || c === '[') stack.push(pairs[c]);
    else if (c === ')' || c === ']') {
      if (stack.pop() !== c) throw new Error(`Unbalanced bracket at ${i}`);
      if (stack.length === 0) return i;
    }
  }
  throw new Error(`No closing bracket for ${open}`);
}

/** Split on a separator character at bracket depth 0, outside strings. */
function splitTop(src, sep) {
  const parts = [];
  let depth = 0;
  let inStr = false;
  let cur = '';
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inStr) {
      cur += c;
      if (c === '\\') {
        cur += src[++i];
        continue;
      }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    if (c === sep && depth === 0) {
      parts.push(cur);
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function parseStringArray(lit) {
  const strings = [];
  const re = /"((?:[^"\\]|\\.)*)"/g;
  let m;
  while ((m = re.exec(lit))) strings.push(JSON.parse(`"${m[1]}"`));
  return strings;
}

function evalExpr(expr, vocab) {
  const terms = splitTop(expr, '+');
  if (terms.length > 1) return terms.flatMap((t) => evalExpr(t, vocab));
  const t = expr.trim();
  if (t.startsWith('[')) return parseStringArray(t);
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t.startsWith('.')) return t.slice(1);
  if (t.startsWith('"')) return JSON.parse(t);
  if (/^[A-Za-z_]\w*$/.test(t)) {
    if (!(t in vocab)) throw new Error(`Unknown vocabulary reference: ${t}`);
    return vocab[t];
  }
  throw new Error(`Cannot evaluate expression: ${t.slice(0, 60)}`);
}

export function portLexicon(swiftSource) {
  const src = stripComments(swiftSource);

  // Shared vocab: `static let name = [ ... ]` (the entries array itself excluded).
  const vocab = {};
  const vocabRe = /static let (\w+)\s*=\s*\[/g;
  let m;
  while ((m = vocabRe.exec(src))) {
    if (m[1] === 'entries') continue;
    const open = m.index + m[0].length - 1;
    const close = matchBracket(src, open);
    vocab[m[1]] = parseStringArray(src.slice(open, close + 1));
  }

  const entries = [];
  const entryRe = /LexiconEntry\(/g;
  entryRe.lastIndex = src.indexOf('static let entries');
  while ((m = entryRe.exec(src))) {
    const open = m.index + m[0].length - 1;
    const close = matchBracket(src, open);
    const fields = {};
    for (const part of splitTop(src.slice(open + 1, close), ',')) {
      const idx = part.indexOf(':');
      fields[part.slice(0, idx).trim()] = evalExpr(part.slice(idx + 1), vocab);
    }
    entries.push({
      id: fields.id,
      ruleIds: fields.ruleIds,
      severity: fields.severity,
      card: fields.card,
      en: fields.en ?? [],
      de: fields.de ?? [],
      requires: fields.requires ?? [],
      except: fields.except ?? [],
      negatable: fields.negatable ?? true,
      youthOnly: fields.youthOnly ?? false,
      dropsWhenPastReport: fields.dropsWhenPastReport ?? false,
    });
    entryRe.lastIndex = close;
  }

  const patches = [];
  for (const [id, byField] of Object.entries(PATCHES)) {
    const entry = entries.find((e) => e.id === id);
    if (!entry) throw new Error(`Patch for unknown entry ${id}`);
    for (const [field, p] of Object.entries(byField)) {
      entry[field] = entry[field].filter((x) => !(p.remove ?? []).includes(x)).concat(p.add ?? []);
      patches.push({ entry: id, field, removed: p.remove ?? [], added: p.add ?? [], why: p.why });
    }
  }

  return {
    source: 'docs/reference/ziel/SafetyLexicon.swift',
    generatedBy: 'server/port-lexicon.mjs',
    shared: { pastReport: vocab.pastReport, presentNow: vocab.presentNow },
    patches,
    entries,
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const lexicon = portLexicon(readFileSync(SRC, 'utf8'));
  const json = JSON.stringify(lexicon, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    let current = '';
    try {
      current = readFileSync(OUT, 'utf8');
    } catch {}
    if (current !== json) {
      console.error('safety_lexicon.json is stale: run node server/port-lexicon.mjs');
      process.exit(1);
    }
    console.log('safety_lexicon.json is up to date');
  } else {
    writeFileSync(OUT, json);
    const patterns = lexicon.entries.reduce((s, e) => s + e.en.length + e.de.length, 0);
    console.log(`wrote ${OUT}: ${lexicon.entries.length} entries, ${patterns} patterns`);
  }
}
