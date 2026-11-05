/**
 * The one call the Claude provider makes before any request leaves the phone:
 * registers the athlete's free-text profile values, sanitises, and writes the transparency-log row.
 * If `blocked` is true the caller must not send and should fall back to the template reply.
 */
import type { CompletionRequest } from '@/ai/coachModel';
import { profileStore } from '@/data/profileStore';
import { logOutbound } from '@/data/transparencyLog';
import { personalValuesOf, registerPersonalValues, sanitizeWithReport, type SanitizeReport } from '@/domain/sanitizer';

export function sanitizeAndLog(request: CompletionRequest, purpose: string = request.skill): SanitizeReport {
  const profile = profileStore.get();
  if (profile) registerPersonalValues(personalValuesOf(profile));
  const report = sanitizeWithReport(request);
  logOutbound({
    endpoint: 'claude_proxy',
    purpose,
    fieldsOut: report.fieldsOut,
    personalFieldsOut: report.personalFieldsOut,
    blocked: report.blocked,
  });
  return report;
}

/** Span attributes for the caller's `withSpan` (both keys are allowlisted). */
export function sanitizerSpanAttributes(report: SanitizeReport): Record<string, number> {
  return { 'sanitizer.fields_out': report.fieldsOut.length, 'sanitizer.personal_fields_out': report.personalFieldsOut };
}
