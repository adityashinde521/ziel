/**
 * One coach_chat turn (skill contract: src/features/skills.ts → coach_chat).
 *   1. Safety lexicon first (D-023). Emergency and urgent are handled by code and never reach a model.
 *   2. Otherwise: system prompt + context pack + last 6 turns → model (Claude via proxy, or template).
 *   3. Output guard on the reply, then persist.
 * Spans: skill.coach_chat.safety / .reply / .guard. Attributes are enums, counts and timings only.
 */
import type { CoachModel } from '@/ai/coachModel';
import { getCoachModel, getTemplateModel, markUnavailable } from '@/ai/modelRegistry';
import { appendMessage, chatStore, newMessageId, openRedFlag, safetyStore } from '@/data/chatStore';
import { planStore, profileStore } from '@/data/profileStore';
import { parseChangeRequestFromText } from '@/domain/adjust';
import { allowedNumbersFrom, guardOutput } from '@/domain/outputGuard';
import { screen, SEVERITY_RANK } from '@/domain/safety/match';
import type { ChatMessage, Lang, PlanChangeRequest, SafetyResult } from '@/domain/types';
import { withSpan } from '@/telemetry/span';

import { EASY_ONLY_NOTE, referralText, type SafetyCardPayload } from './cards';
import { buildSystemPrompt, detectLang, historyForModel, todayFromPlan } from './prompt';

export type SendOutcome =
  | { kind: 'emergency'; cardId?: string; lang: Lang }
  | { kind: 'urgent'; cardId?: string; lang: Lang }
  | { kind: 'reply'; provider: NonNullable<ChatMessage['provider']>; guardRemoved: number };

export interface EngineDeps {
  getModel: () => Promise<CoachModel>;
  fallbackModel: () => CoachModel;
  now: () => Date;
}

const defaultDeps: EngineDeps = { getModel: () => getCoachModel(), fallbackModel: getTemplateModel, now: () => new Date() };

const SAFE_FALLBACK: Record<Lang, string> = {
  en: "Let's keep today simple: stick to your plan and listen to your body.",
  de: 'Halten wir es heute einfach: bleib bei deinem Plan und hör auf deinen Körper.',
};

const REPLY_MAX_TOKENS = 1024;

function isYouth(birthYear: number | undefined, now: Date): boolean {
  return birthYear !== undefined && now.getFullYear() - birthYear < 18;
}

function localISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DAY_FMT: Record<Lang, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }),
  de: new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'short' }),
};

function dayWord(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  return DAY_FMT[lang].format(new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

/** One fixed sentence per change kind, built from the parsed request (never from a model). */
export function changeCardText(req: PlanChangeRequest, lang: Lang): string {
  const first = req.dates[0] ?? '';
  const last = req.dates[req.dates.length - 1] ?? first;
  const en = {
    away: `You're away ${req.dates.length > 1 ? `${dayWord(first, 'en')} to ${dayWord(last, 'en')}` : dayWord(first, 'en')}. I can rework those days and keep your key sessions.`,
    short_on_time: `Only ${req.minutesAvailable ?? 30} min on ${dayWord(first, 'en')}. I can shorten that session and keep its purpose.`,
    move: `Move ${dayWord(first, 'en')}'s session${req.moveTo ? ` to ${dayWord(req.moveTo, 'en')}` : ''}. I can check the spacing first.`,
    easier: `Something easier on ${dayWord(first, 'en')}. I can swap in a shorter easy version.`,
  };
  const de = {
    away: `Du bist ${req.dates.length > 1 ? `von ${dayWord(first, 'de')} bis ${dayWord(last, 'de')}` : `am ${dayWord(first, 'de')}`} weg. Ich kann diese Tage umplanen und deine Schlüsseleinheiten behalten.`,
    short_on_time: `Nur ${req.minutesAvailable ?? 30} Min am ${dayWord(first, 'de')}. Ich kann die Einheit kürzen und ihr Ziel behalten.`,
    move: `Die Einheit vom ${dayWord(first, 'de')}${req.moveTo ? ` auf ${dayWord(req.moveTo, 'de')}` : ''} verschieben. Ich prüfe zuerst die Abstände.`,
    easier: `Etwas Leichteres am ${dayWord(first, 'de')}. Ich kann eine kürzere, lockere Version einsetzen.`,
  };
  return (lang === 'de' ? de : en)[req.kind];
}

function message(role: ChatMessage['role'], text: string, now: Date, extra: Partial<ChatMessage> = {}): ChatMessage {
  return { id: newMessageId(), role, text, createdAt: now.toISOString(), ...extra };
}

function safetyCard(result: SafetyResult, lang: Lang): ChatMessage['card'] {
  const payload: SafetyCardPayload = { severity: result.severity, cardId: result.cardId, lang };
  return { kind: 'safety', payload };
}

export async function sendCoachMessage(rawText: string, deps: EngineDeps = defaultDeps): Promise<SendOutcome | undefined> {
  const text = rawText.trim();
  if (!text) return undefined;
  const now = deps.now();
  const profile = profileStore.get();
  const youth = isYouth(profile?.birthYear, now);
  const lang = detectLang(text, profile?.language ?? 'en');

  appendMessage(message('user', text, now));

  const safety = await withSpan('skill.coach_chat.safety', { 'skill.id': 'coach_chat' }, (set) => {
    const r = screen(text, { isYouth: youth });
    set('safety.severity', r.severity);
    set('safety.entry_count', r.entryIds.length);
    return r;
  });

  if (safety.severity === 'emergency' || safety.severity === 'urgent') {
    openRedFlag(safety.severity, safety.cardId, now);
    const body =
      safety.severity === 'emergency'
        ? lang === 'de'
          ? 'Das klingt nach einem Notfall. Ich habe den Notfall-Bildschirm geöffnet.'
          : 'This could be an emergency. I opened the emergency screen.'
        : `${referralText(safety.cardId, lang)} ${EASY_ONLY_NOTE[lang]}`;
    appendMessage(message('coach', body, now, { card: safetyCard(safety, lang) }));
    return { kind: safety.severity, cardId: safety.cardId, lang };
  }

  if (safety.severity === 'routine' || safety.severity === 'wellbeing') {
    appendMessage(message('coach', referralText(safety.cardId, lang), now, { card: safetyCard(safety, lang) }));
  }

  // "Only 30 min tomorrow", "away Thu to Sun", "move my long run to Saturday": code parses the request
  // (grounded: no invented dates or minutes) and the athlete previews it on the change screen.
  // The model never changes the plan; a red flag keeps plan edits out of chat.
  const plan = planStore.get().current;
  const change = !safetyStore.get().redFlagOpen && plan ? parseChangeRequestFromText(text, localISO(now), plan) : null;
  if (change) {
    appendMessage(message('coach', changeCardText(change, lang), now, { card: { kind: 'change', payload: change }, provider: 'template' }));
    return { kind: 'reply', provider: 'template', guardRemoved: 0 };
  }

  const today = todayFromPlan(plan, now);
  const redFlagOpen = safetyStore.get().redFlagOpen;
  const system = buildSystemPrompt({
    lang,
    today,
    redFlagOpen,
    safetyCardId: safety.severity === 'none' ? undefined : safety.cardId,
  });
  const history = historyForModel(
    chatStore.get(),
    (m) => m.role === 'user' && SEVERITY_RANK[screen(m.text, { isYouth: youth }).severity] >= SEVERITY_RANK.urgent,
  );

  const reply = await withSpan('skill.coach_chat.reply', { 'skill.id': 'coach_chat' }, async (set) => {
    let model = await deps.getModel();
    const request = { skill: 'coach_chat' as const, system, messages: history, maxTokens: REPLY_MAX_TOKENS };
    let result;
    try {
      result = await model.complete(request);
    } catch (e) {
      if (model.id === 'claude') markUnavailable();
      set('model.fallback', true);
      set('error.type', e instanceof Error ? e.name : 'unknown');
      model = deps.fallbackModel();
      result = await model.complete(request);
    }
    set('skill.provider', result.provider);
    set('model.id', result.provider);
    set('model.latency_ms', result.latencyMs);
    if (result.firstTokenMs !== undefined) set('model.first_token_ms', result.firstTokenMs);
    if (result.inputTokens !== undefined) set('model.input_tokens', result.inputTokens);
    if (result.outputTokens !== undefined) set('model.output_tokens', result.outputTokens);
    return result;
  });

  const guarded = await withSpan('skill.coach_chat.guard', { 'skill.id': 'coach_chat', 'skill.provider': reply.provider }, (set) => {
    const g = guardOutput(reply.text, {
      allowedNumbers: allowedNumbersFrom(today?.minutes, text),
      allergens: profile?.allergens,
      isYouth: youth,
    });
    set('guard.violations', g.violations.length);
    set('guard.removed_sentences', g.removed);
    return g;
  });

  appendMessage(message('coach', guarded.text || SAFE_FALLBACK[lang], deps.now(), { provider: reply.provider }));
  return { kind: 'reply', provider: reply.provider, guardRemoved: guarded.removed };
}
