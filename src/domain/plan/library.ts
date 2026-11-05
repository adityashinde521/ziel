/**
 * Session library (assets/pack/session_library.json, D-047). The engine names a template per slot; title,
 * intensity and rule ids come from the template so every session carries its sources (APP-SOURCED).
 */
import libraryJson from '../../../assets/pack/session_library.json';
import type { Discipline, Intensity } from '../types';

interface RawTemplate {
  id: string;
  sport: string;
  title_en: string;
  title_de: string;
  intensity: string;
  role: string;
  key: boolean;
  rule_ids: string[];
  duration_min: number;
}

export interface Template {
  id: string;
  discipline: Discipline;
  title: string;
  intensity: Intensity;
  key: boolean;
  /** Library role: easy, recovery, long, quality, strength, race, … (ENDUR-0005 checks role "long"). */
  role: string;
  ruleIds: string[];
}

const SPORT_TO_DISCIPLINE: Record<string, Discipline> = {
  run: 'run',
  push: 'run',
  bike: 'ride',
  swim: 'swim',
  strength: 'strength',
  hyrox: 'hyrox',
  mobility: 'mobility',
  walk: 'mobility',
  multi: 'ride',
};

const byId = new Map<string, Template>();
for (const t of (libraryJson as { templates: RawTemplate[] }).templates) {
  byId.set(t.id, {
    id: t.id,
    discipline: SPORT_TO_DISCIPLINE[t.sport] ?? 'run',
    title: t.title_en,
    intensity: t.intensity === 'hard' ? 'hard' : t.intensity === 'moderate' ? 'moderate' : 'easy',
    key: t.key,
    role: t.role,
    ruleIds: t.rule_ids,
  });
}

/** Rule id used when a template carries no rule ids of its own (population templates). */
const FALLBACK_RULE = 'ENDUR-0014';

export function template(id: string): Template {
  const t = byId.get(id);
  if (!t) throw new Error(`Unknown session template ${id}`);
  return t.ruleIds.length > 0 ? t : { ...t, ruleIds: [FALLBACK_RULE] };
}

export function hasTemplate(id: string): boolean {
  return byId.has(id);
}
