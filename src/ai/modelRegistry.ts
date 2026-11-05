import { ClaudeProvider } from './claudeProvider';
import { oracleRequested } from './oracle';
import type { CoachModel, CompletionRequest, CompletionResult, SkillId } from './coachModel';
import { getSlmProvider } from './slmProvider';

/**
 * Picks the language model for a turn. The product is SLM-driven:
 *   1. Claude, ONLY when `EXPO_PUBLIC_ORACLE=claude` (dev test oracle) and the proxy answers;
 *   2. the on-device SLM when a verified model is ready;
 *   3. the offline template.
 * Without the oracle env the Claude provider is never probed, so release builds make no network call here.
 * Oracle availability is cached for 30 s so a dead proxy costs one 1.5 s probe per 30 s, not per message.
 */

/** Marker the coach_chat prompt puts in the system prompt so the template can answer in German. */
export const GERMAN_MARKER = 'Reply language: German';

const TEMPLATES: Record<'en' | 'de', Partial<Record<SkillId, string>> & { default: string }> = {
  en: {
    coach_chat:
      "I'm offline right now, so I can only give a short answer. Your plan for today stays as it is. If anything hurts or feels wrong, keep it easy and check in again later.",
    default: "I'm offline right now. Your plan stays as it is.",
  },
  de: {
    coach_chat:
      'Ich bin gerade offline und kann nur kurz antworten. Dein Plan für heute bleibt, wie er ist. Wenn etwas weh tut oder sich falsch anfühlt, mach es locker und melde dich später wieder.',
    default: 'Ich bin gerade offline. Dein Plan bleibt, wie er ist.',
  },
};

/** Safe canned reply, no numbers, no advice. Used offline and when a model call fails. */
export class TemplateModel implements CoachModel {
  readonly id = 'template' as const;

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async complete<T = unknown>(req: CompletionRequest): Promise<CompletionResult<T>> {
    const lang = req.system.includes(GERMAN_MARKER) ? 'de' : 'en';
    const t = TEMPLATES[lang];
    const text = t[req.skill] ?? t.default;
    req.onToken?.(text);
    return { text, provider: 'template', latencyMs: 0, firstTokenMs: 0 };
  }
}

const CACHE_MS = 30_000;

const template = new TemplateModel();
/** Test override of the oracle; when set, the oracle counts as enabled regardless of the env. */
let cloudOverride: CoachModel | undefined;
let claude: CoachModel | undefined;
/** Test override of the on-device provider; undefined → the shared SlmProvider. */
let slmOverride: CoachModel | undefined;
let cache: { at: number; available: boolean } | undefined;

function oracleEnabled(): boolean {
  // Dev-only: EXPO_PUBLIC_ORACLE=claude in a development run (Expo Go / __DEV__); never in a release build.
  return cloudOverride !== undefined || oracleRequested();
}

function oracle(): CoachModel {
  if (cloudOverride) return cloudOverride;
  claude ??= new ClaudeProvider();
  return claude;
}

function slm(): CoachModel {
  return slmOverride ?? getSlmProvider();
}

export async function getCoachModel(now: number = Date.now()): Promise<CoachModel> {
  if (oracleEnabled()) {
    const cloud = oracle();
    if (!cache || now - cache.at > CACHE_MS) {
      cache = { at: now, available: await cloud.isAvailable() };
    }
    if (cache.available) return cloud;
  }
  const local = slm();
  if (await local.isAvailable()) return local;
  return template;
}

export function getTemplateModel(): CoachModel {
  return template;
}

/** Mark the oracle unavailable after a failed call (until the cache expires). */
export function markUnavailable(now: number = Date.now()): void {
  cache = { at: now, available: false };
}

/** Tests: swap the oracle (and enable it) and clear the cache. No argument → back to the env default. */
export function setCloudModelForTests(next?: CoachModel): void {
  cloudOverride = next;
  claude = undefined;
  cache = undefined;
}

/** Tests: swap the on-device provider. No argument → the shared SlmProvider. */
export function setSlmForTests(next?: CoachModel): void {
  slmOverride = next;
}
