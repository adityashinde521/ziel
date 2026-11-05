import { oracleBaseUrl } from './oracle';
import { profileStore } from '@/data/profileStore';
import { logOutbound } from '@/data/transparencyLog';
import { personalValuesOf, registerPersonalValues, sanitizeForCloud } from '@/domain/sanitizer';

import type { CoachModel, CompletionRequest, CompletionResult } from './coachModel';

/**
 * Claude through the dev/pilot proxy (server/claude-proxy.mjs). Never holds an API key.
 * Order per request: sanitizer → transparency log → (blocked? throw) → POST. Non-streaming:
 * the whole reply is delivered through one onToken call.
 */
export class SanitizerBlockedError extends Error {
  name = 'SanitizerBlockedError';
}

export class ProxyError extends Error {
  name = 'ProxyError';
  constructor(readonly status: number) {
    super(`proxy ${status}`);
  }
}

// The CLI backend (claude -p on the Max login) can take 10–30 s per turn; it is a dev-only test path.
const COMPLETE_TIMEOUT_MS = 45_000;
const HEALTH_TIMEOUT_MS = 1_500;

type Fetch = typeof fetch;

async function fetchWithTimeout(fetchImpl: Fetch, url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetchImpl(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface ProxyResponse {
  text: string;
  json?: unknown;
  inputTokens?: number;
  outputTokens?: number;
}

export class ClaudeProvider implements CoachModel {
  readonly id = 'claude' as const;
  private readonly baseUrl: string | undefined;

  constructor(
    baseUrl: string | undefined = oracleBaseUrl(),
    private readonly fetchImpl: Fetch = (...args) => fetch(...args),
  ) {
    this.baseUrl = baseUrl?.replace(/\/$/, '');
  }

  async isAvailable(): Promise<boolean> {
    if (!this.baseUrl) return false;
    try {
      const res = await fetchWithTimeout(this.fetchImpl, `${this.baseUrl}/health`, { method: 'GET' }, HEALTH_TIMEOUT_MS);
      if (!res.ok) return false;
      const body = (await res.json()) as { ok?: boolean };
      return body.ok === true;
    } catch {
      return false;
    }
  }

  async complete<T = unknown>(req: CompletionRequest): Promise<CompletionResult<T>> {
    // Register the athlete's free-text values (motive, dislikes) so any request containing them is blocked.
    const profile = profileStore.get();
    if (profile) registerPersonalValues(personalValuesOf(profile));
    const sanitized = sanitizeForCloud(req);
    logOutbound({
      endpoint: 'claude_proxy',
      purpose: req.skill,
      fieldsOut: sanitized.fieldsOut,
      personalFieldsOut: sanitized.personalFieldsOut,
      blocked: sanitized.blocked,
    });
    if (sanitized.blocked) throw new SanitizerBlockedError('sanitizer blocked the request');
    if (!this.baseUrl) throw new ProxyError(0);

    const { skill, system, messages, schema, maxTokens } = sanitized.request;
    const started = Date.now();
    const res = await fetchWithTimeout(
      this.fetchImpl,
      `${this.baseUrl}/v1/complete`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ skill, system, messages, schema, maxTokens }),
      },
      COMPLETE_TIMEOUT_MS,
    );
    if (!res.ok) throw new ProxyError(res.status);
    const body = (await res.json()) as ProxyResponse;
    const latencyMs = Date.now() - started;
    req.onToken?.(body.text);
    return {
      text: body.text,
      json: body.json as T | undefined,
      provider: 'claude',
      latencyMs,
      firstTokenMs: latencyMs,
      inputTokens: body.inputTokens,
      outputTokens: body.outputTokens,
    };
  }
}
