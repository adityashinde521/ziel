import { ClaudeProvider } from './claudeProvider';
import type { CoachModel, CompletionRequest, CompletionResult, SkillId } from './coachModel';

/**
 * Picks the language model for a turn: Claude (through the proxy) when reachable, otherwise the offline
 * template. Availability is cached for 30 s so a dead proxy costs one 1.5 s probe per 30 s, not per message.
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

/** Safe canned reply, no numbers, no advice. Used offline and when the cloud call fails. */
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

let claude: CoachModel = new ClaudeProvider();
const template = new TemplateModel();
let cache: { at: number; available: boolean } | undefined;

export async function getCoachModel(now: number = Date.now()): Promise<CoachModel> {
  if (!cache || now - cache.at > CACHE_MS) {
    cache = { at: now, available: await claude.isAvailable() };
  }
  return cache.available ? claude : template;
}

export function getTemplateModel(): CoachModel {
  return template;
}

/** Mark the cloud provider unavailable after a failed call (until the cache expires). */
export function markUnavailable(now: number = Date.now()): void {
  cache = { at: now, available: false };
}

/** Tests: swap the cloud provider and clear the cache. */
export function setCloudModelForTests(next?: CoachModel): void {
  claude = next ?? new ClaudeProvider();
  cache = undefined;
}
