/**
 * System prompt and context pack for one coach_chat turn. Context is deliberately small and categorical:
 * today's planned session as title / minutes / intensity only (handoff §8.3; sanitizer runs after this).
 */
import type { ChatMessage, Lang, Plan, PlannedSession } from '@/domain/types';
import { GERMAN_MARKER } from '@/ai/modelRegistry';
import type { ModelMessage } from '@/ai/coachModel';

export const HISTORY_TURNS = 6;

export interface TodayContext {
  title: string;
  minutes: number;
  intensity: PlannedSession['intensity'];
}

export interface PromptInput {
  lang: Lang;
  today?: TodayContext;
  redFlagOpen: boolean;
  /** Card shown next to this reply (routine / wellbeing), categorical id only. */
  safetyCardId?: string;
}

export function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function todayFromPlan(plan: Plan | null | undefined, now: Date): TodayContext | undefined {
  const s = plan?.sessions.find((x) => x.date === localDate(now) && x.status !== 'skipped');
  return s ? { title: s.title, minutes: s.minutes, intensity: s.intensity } : undefined;
}

const DE_HINTS = /\b(ich|mir|mich|mein|meine|nicht|und|ist|bin|habe|heute|kann|soll|wie|was|der|die|das|beim|nach|kein|keine)\b|[äöüß]/i;
const EN_HINTS = /\b(i|my|me|the|and|is|am|have|today|can|should|how|what|not|after)\b/i;

/** Language of the athlete's message; profile language breaks ties. */
export function detectLang(text: string, fallback: Lang = 'en'): Lang {
  const de = (text.match(new RegExp(DE_HINTS.source, 'gi')) ?? []).length;
  const en = (text.match(new RegExp(EN_HINTS.source, 'gi')) ?? []).length;
  if (de > en) return 'de';
  if (en > de) return 'en';
  return fallback;
}

export function buildSystemPrompt(input: PromptInput): string {
  const lines = [
    'You are Ziel, a calm, encouraging endurance coach for amateur runners.',
    'Rules:',
    '- Never diagnose an injury or illness. Suggest a doctor or physio when something hurts.',
    '- Never give calories, kcal or body-weight targets.',
    '- Never suggest changing medication.',
    '- Do not invent numbers. Use only numbers that appear in the context or the athlete\'s message.',
    '- At most 4 short sentences. Plain text, no lists, no markdown.',
    "- Answer in the athlete's language.",
    input.lang === 'de' ? GERMAN_MARKER : 'Reply language: English',
    '',
    'Context:',
    input.today
      ? `- Today's planned session: ${input.today.title}, ${input.today.minutes} min, intensity ${input.today.intensity}.`
      : '- No session planned today.',
  ];
  if (input.redFlagOpen) lines.push('- A health red flag is open: the plan is easy only until a doctor clears the athlete. Do not suggest hard sessions.');
  if (input.safetyCardId) lines.push(`- The app shows a safety note (${input.safetyCardId}) next to your reply. Do not give medical advice; support the referral.`);
  return lines.join('\n');
}

/**
 * Last HISTORY_TURNS text turns for the model. Messages flagged by `excluded` (red-flag messages that
 * were handled by code) never go out. The first message must be from the user.
 */
export function historyForModel(messages: ChatMessage[], excluded: (m: ChatMessage) => boolean): ModelMessage[] {
  const turns = messages
    .filter((m) => (m.role === 'user' || m.role === 'coach') && m.text.trim() && !m.card && !excluded(m))
    .slice(-HISTORY_TURNS)
    .map<ModelMessage>((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }));
  while (turns.length && turns[0]!.role !== 'user') turns.shift();
  return turns;
}
