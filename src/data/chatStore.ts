import type { ChatMessage } from '@/domain/types';

import { createStore } from './persistedStore';

/**
 * Coach chat history (persisted, survives restarts; personal data, never leaves the phone except the
 * last turns through the sanitizer). Capped so the store stays small.
 */
export const CHAT_MAX_MESSAGES = 200;
export const chatStore = createStore<ChatMessage[]>('chat', []);

export function appendMessage(message: ChatMessage): void {
  chatStore.set((prev) => [...prev, message].slice(-CHAT_MAX_MESSAGES));
}

export function newMessageId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Open red flag (don't #15): set by urgent and emergency verdicts, cleared only by the athlete
 * ("I've been cleared"). While open, the plan must be easy-only (no Z2/Z3 work, nothing over 90 min);
 * plan streams read `safetyStore.get().redFlagOpen`.
 */
export interface SafetyState {
  redFlagOpen: boolean;
  severity?: 'urgent' | 'emergency';
  cardId?: string;
  since?: string;
  clearedAt?: string;
}

export const safetyStore = createStore<SafetyState>('safety', { redFlagOpen: false });

export function openRedFlag(severity: 'urgent' | 'emergency', cardId: string | undefined, now = new Date()): void {
  safetyStore.set((prev) => ({
    redFlagOpen: true,
    // An emergency never gets downgraded by a later urgent message.
    severity: prev.redFlagOpen && prev.severity === 'emergency' ? 'emergency' : severity,
    cardId: prev.redFlagOpen && prev.severity === 'emergency' && severity === 'urgent' ? prev.cardId : cardId,
    since: prev.redFlagOpen ? prev.since : now.toISOString(),
  }));
}

export function clearRedFlag(now = new Date()): void {
  safetyStore.set({ redFlagOpen: false, clearedAt: now.toISOString() });
}
