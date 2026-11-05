/**
 * The privacy boundary (plan Part 3, SLM doc §4). The ONLY path from personal data to any network call.
 * Contract owned by the privacy stream; the Claude provider calls `sanitizeForCloud` before every request.
 *
 * Input: the request the feature wants to send. Output: a payload with categorical facts only
 * (no names, dates of birth, race dates, raw health values, free-text profile fields), plus counts
 * that go to telemetry and the transparency log.
 */
import type { CompletionRequest } from '@/ai/coachModel';

export interface SanitizeResult {
  request: CompletionRequest;
  /** Field names that left the phone (for the transparency log). */
  fieldsOut: string[];
  /** Must be 0. Any personal field detected after sanitising blocks the request. */
  personalFieldsOut: number;
  blocked: boolean;
}

/** Placeholder: passes through unchanged. The privacy stream replaces the body; the signature is fixed. */
export function sanitizeForCloud(request: CompletionRequest): SanitizeResult {
  return { request, fieldsOut: [], personalFieldsOut: 0, blocked: false };
}
