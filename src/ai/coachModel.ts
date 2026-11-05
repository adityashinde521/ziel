/**
 * The model is configuration behind one interface (handoff §8.3).
 * Implementations: FakeModel (tests, offline), ClaudeProvider (dev/pilot, behind the sanitizer),
 * SlmProvider (llama.rn on device; after the challenge).
 *
 * Rules every provider obeys:
 * - Inputs are sanitized facts and code-computed numbers only (src/domain/sanitizer.ts).
 * - Structured outputs use a JSON schema (Claude) or a GBNF grammar (SLM); free text only for the final reply.
 * - The output guard runs on every reply before it reaches the UI.
 */

export type SkillId = 'today_decision' | 'life_happened' | 'session_fuel' | 'coach_chat';
export type ProviderId = 'fake' | 'claude' | 'slm' | 'template';

export interface ModelMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CompletionRequest {
  skill: SkillId;
  system: string;
  messages: ModelMessage[];
  /** JSON schema for structured output. When set, `json` is returned. */
  schema?: Record<string, unknown>;
  maxTokens?: number;
  /** Called with each streamed text delta (free-text replies only). */
  onToken?: (delta: string) => void;
}

export interface CompletionResult<T = unknown> {
  text: string;
  json?: T;
  provider: ProviderId;
  latencyMs: number;
  firstTokenMs?: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface CoachModel {
  readonly id: ProviderId;
  isAvailable(): Promise<boolean>;
  complete<T = unknown>(req: CompletionRequest): Promise<CompletionResult<T>>;
}
