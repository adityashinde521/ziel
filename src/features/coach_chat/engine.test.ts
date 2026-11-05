import type { CoachModel, CompletionRequest, CompletionResult } from '@/ai/coachModel';
import { FakeModel } from '@/ai/fakeModel';
import { TemplateModel } from '@/ai/modelRegistry';
import { chatStore, clearRedFlag, safetyStore } from '@/data/chatStore';
import { planStore, profileStore } from '@/data/profileStore';
import type { AthleteProfile, Plan } from '@/domain/types';
import { ATTRIBUTE_ALLOWLIST } from '@/telemetry/allowlist';
import { recentSpans } from '@/telemetry/span';

import { sendCoachMessage, type EngineDeps } from './engine';

const NOW = new Date(2026, 10, 7, 9, 0, 0);

class RecordingModel implements CoachModel {
  readonly id = 'claude' as const;
  requests: CompletionRequest[] = [];
  constructor(private reply: string) {}
  async isAvailable() {
    return true;
  }
  async complete<T>(req: CompletionRequest): Promise<CompletionResult<T>> {
    this.requests.push(req);
    return { text: this.reply, provider: 'claude', latencyMs: 12, inputTokens: 40, outputTokens: 9 };
  }
}

const deps = (model: CoachModel): EngineDeps => ({ getModel: async () => model, fallbackModel: () => new TemplateModel(), now: () => NOW });

const profile = { language: 'en', birthYear: 1992, allergens: ['dairy'] } as unknown as AthleteProfile;
const plan = {
  id: 'p',
  version: 1,
  anchorDate: '2026-11-01',
  raceDate: '2027-04-26',
  event: 'marathon',
  level: 'beginner',
  sessions: [
    { id: 's1', date: '2026-11-07', week: 1, phase: 'base', discipline: 'run', title: 'Easy run', minutes: 45, intensity: 'easy', key: false, sourceIds: [], status: 'planned' },
  ],
} as Plan;

beforeEach(() => {
  chatStore.reset();
  clearRedFlag();
  profileStore.set(profile);
  planStore.set({ current: plan, previous: null });
});

describe('coach_chat engine', () => {
  it('emergency: opens the red flag, never calls the model, returns the card', async () => {
    const model = new RecordingModel('x');
    const out = await sendCoachMessage('Mir wird die Brust eng', deps(model));
    expect(out).toEqual({ kind: 'emergency', cardId: 'chestPain', lang: 'de' });
    expect(model.requests).toHaveLength(0);
    expect(safetyStore.get()).toMatchObject({ redFlagOpen: true, severity: 'emergency', cardId: 'chestPain' });
    expect(chatStore.get().at(-1)?.card?.kind).toBe('safety');
  });

  it('urgent: safety card with referral and easy-only note, red flag persisted, no model call', async () => {
    const model = new RecordingModel('x');
    const out = await sendCoachMessage('I think I broke my ankle', deps(model));
    expect(out?.kind).toBe('urgent');
    expect(model.requests).toHaveLength(0);
    const last = chatStore.get().at(-1)!;
    expect(last.text).toMatch(/easy only until you are cleared/);
    expect(safetyStore.get().redFlagOpen).toBe(true);
  });

  it('normal turn: prompt carries today (title/minutes/intensity), reply is guarded and badged', async () => {
    const model = new RecordingModel('Keep it relaxed today. That sounds like a strain. Run 12 km instead of 45 minutes.');
    const out = await sendCoachMessage('How should I run today?', deps(model));
    expect(out).toEqual({ kind: 'reply', provider: 'claude', guardRemoved: 2 });
    const req = model.requests[0]!;
    expect(req.system).toContain("Today's planned session: Easy run, 45 min, intensity easy.");
    expect(req.system).toContain('At most 4 short sentences');
    expect(req.messages.at(-1)).toEqual({ role: 'user', content: 'How should I run today?' });
    const last = chatStore.get().at(-1)!;
    expect(last).toMatchObject({ role: 'coach', text: 'Keep it relaxed today.', provider: 'claude' });
  });

  it('sends only the last 6 turns and never red-flag messages', async () => {
    const model = new RecordingModel('Sure.');
    await sendCoachMessage('I have chest pain', deps(model)); // emergency, kept local
    clearRedFlag();
    for (let i = 0; i < 5; i++) await sendCoachMessage(`question ${i}`, deps(model));
    const msgs = model.requests.at(-1)!.messages;
    expect(msgs.length).toBeLessThanOrEqual(6);
    expect(msgs[0]!.role).toBe('user');
    expect(msgs.some((m) => /chest/i.test(m.content))).toBe(false);
  });

  it('falls back to the template when the cloud call fails', async () => {
    const failing: CoachModel = { id: 'claude', isAvailable: async () => true, complete: async () => Promise.reject(new Error('timeout')) };
    const out = await sendCoachMessage('Wie soll ich heute laufen?', deps(failing));
    expect(out).toMatchObject({ kind: 'reply', provider: 'template' });
    expect(chatStore.get().at(-1)!.text).toMatch(/offline/);
  });

  it('routine: shows the card and still replies', async () => {
    await sendCoachMessage('I sprained my ankle on the trail', deps(new FakeModel({ coach_chat: 'Rest it today.' })));
    const msgs = chatStore.get();
    expect(msgs.at(-2)?.card?.kind).toBe('safety');
    expect(msgs.at(-1)).toMatchObject({ text: 'Rest it today.', provider: 'fake' });
    expect(safetyStore.get().redFlagOpen).toBe(false);
  });

  it('emits only allowlisted span attributes', async () => {
    await sendCoachMessage('How should I run today?', deps(new RecordingModel('Easy.')));
    const spans = recentSpans().filter((s) => s.name.startsWith('skill.coach_chat.'));
    expect(spans.map((s) => s.name)).toEqual(expect.arrayContaining(['skill.coach_chat.safety', 'skill.coach_chat.reply', 'skill.coach_chat.guard']));
    for (const s of spans) for (const k of Object.keys(s.attributes)) expect(ATTRIBUTE_ALLOWLIST.has(k)).toBe(true);
    const reply = spans.filter((s) => s.name === 'skill.coach_chat.reply').at(-1)!;
    expect(reply.attributes).toMatchObject({ 'skill.provider': 'claude', 'model.latency_ms': 12 });
  });
});
