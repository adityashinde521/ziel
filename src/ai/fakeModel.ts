import type { CoachModel, CompletionRequest, CompletionResult, SkillId } from './coachModel';

/** Deterministic stand-in: a fixed phrase per skill. Used in tests and when no provider is reachable. */
export class FakeModel implements CoachModel {
  readonly id = 'fake' as const;

  constructor(private readonly replies: Partial<Record<SkillId, string>> = {}) {}

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async complete<T = unknown>(req: CompletionRequest): Promise<CompletionResult<T>> {
    const text = this.replies[req.skill] ?? `[${req.skill}] ok`;
    req.onToken?.(text);
    return { text, provider: 'fake', latencyMs: 0, firstTokenMs: 0 };
  }
}
