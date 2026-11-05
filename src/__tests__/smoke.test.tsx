/**
 * App smoke test: drives the real route tree (src/app) the way a person does, with taps and typing.
 * Unit tests prove the engines; this proves the screens are wired to them and no control is dead.
 * Run: npx jest src/__tests__/smoke.test.tsx
 */
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { getTemplateModel, setCloudModelForTests } from '@/ai/modelRegistry';
import { chatStore } from '@/data/chatStore';
import { checkinStore } from '@/data/checkinStore';
import { wipeAll } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import { transparencyLog } from '@/data/transparencyLog';

// On-device SQLite is native; the persisted stores fall back to memory in tests.
jest.mock('@/data/storage', () => ({ initStorage: () => undefined }));

const APP = './src/app';
jest.setTimeout(30_000);

beforeEach(() => {
  wipeAll();
  // No network in tests: the coach answers through the offline template, as in flight mode.
  setCloudModelForTests(getTemplateModel());
});

async function onboardAsLena() {
  await renderRouter(APP, { initialUrl: '/onboarding' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Demo: Lena' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Build my plan' }));
  await screen.findByText(/weeks to race day/i);
}

function firstSession(predicate: (s: { minutes: number; discipline: string; date: string }) => boolean) {
  const plan = planStore.get().current;
  if (!plan) throw new Error('no plan');
  const s = plan.sessions.find(predicate);
  if (!s) throw new Error('no matching session');
  return s;
}

describe('smoke: the app works end to end, offline', () => {
  it('onboarding builds a profile and a plan, then opens Today', async () => {
    await onboardAsLena();
    expect(profileStore.get()?.event).toBe('marathon');
    expect(planStore.get().current?.sessions.length).toBeGreaterThan(20);
  });

  it('a tired check-in produces a downgrade decision with reasons', async () => {
    await onboardAsLena();
    await fireEvent.press(await screen.findByRole('button', { name: 'Tired' }));
    await fireEvent.press(await screen.findByRole('button', { name: '7' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Under 5 h' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Done' }));
    expect((await screen.findAllByText(/Protect|Steady/)).length).toBeGreaterThan(0);
    expect(Object.keys(checkinStore.get())).toHaveLength(1);
  });

  it('plan change: away on a session day previews, applies and undoes', async () => {
    await onboardAsLena();
    const s = firstSession((x) => x.discipline !== 'rest' && x.date > new Date().toISOString().slice(0, 10));
    const before = JSON.stringify(planStore.get().current);
    await renderRouter(APP, { initialUrl: `/change?date=${s.date}` });
    await fireEvent.press(await screen.findByRole('button', { name: /away/i }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Apply' }));
    await screen.findByRole('button', { name: 'Undo' });
    expect(JSON.stringify(planStore.get().current)).not.toBe(before);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(JSON.stringify(planStore.get().current)).toBe(before));
  });

  it('coach chat: a typed message gets an answer and nothing leaves the phone', async () => {
    await onboardAsLena();
    await renderRouter(APP, { initialUrl: '/coach' });
    await fireEvent.changeText(await screen.findByLabelText('Message'), 'I slept badly, should I still run?');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(chatStore.get().filter((m) => m.role === 'coach')).toHaveLength(1));
    expect(chatStore.get().some((m) => m.role === 'user' && m.text.includes('slept badly'))).toBe(true);
    expect(transparencyLog.get().filter((r) => !r.blocked)).toHaveLength(0);
  });

  it('chat: "only 30 min tomorrow" offers a plan change that opens the preview', async () => {
    await onboardAsLena();
    await renderRouter(APP, { initialUrl: '/coach' });
    await fireEvent.changeText(await screen.findByLabelText('Message'), 'only 30 min tomorrow');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(chatStore.get().some((m) => m.card?.kind === 'change')).toBe(true));
    await fireEvent.press(await screen.findByRole('button', { name: 'Preview change' }));
    // Pre-filled from chat: the preview shows straight away, with Apply.
    await screen.findByRole('button', { name: 'Apply' });
  });

  it('Today: accepting a downgrade writes the easier session into the plan', async () => {
    await onboardAsLena();
    // Make today a hard 75-minute run so the check-in has something to downgrade.
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    planStore.set((st) => {
      const plan = st.current!;
      const others = plan.sessions.filter((s) => s.date !== iso);
      const hard = { ...plan.sessions[0]!, id: `s-${iso}`, date: iso, discipline: 'run' as const, title: 'Intervals', minutes: 75, intensity: 'hard' as const, key: true, status: 'planned' as const };
      return { ...st, current: { ...plan, sessions: [...others, hard] } };
    });
    await renderRouter(APP, { initialUrl: '/' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Tired' }));
    await fireEvent.press(await screen.findByRole('button', { name: '7' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Under 5 h' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Done' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Use this' }));
    const after = planStore.get().current!.sessions.find((s) => s.date === iso)!;
    expect(after.status).toBe('adapted');
    expect(after.minutes < 75 || after.intensity !== 'hard').toBe(true);
    expect(planStore.get().previous).not.toBeNull();
  });

  it('safety: a red-flag message never gets a model reply', async () => {
    await onboardAsLena();
    await renderRouter(APP, { initialUrl: '/coach' });
    await fireEvent.changeText(await screen.findByLabelText('Message'), 'my chest feels tight and my left arm hurts');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(chatStore.get().some((m) => m.role === 'user')).toBe(true));
    expect(chatStore.get().some((m) => m.role === 'coach' && m.provider !== undefined && !m.card)).toBe(false);
  });

  it('session screen shows fuel from code for a real session', async () => {
    await onboardAsLena();
    const s = firstSession((x) => x.discipline === 'run');
    await renderRouter(APP, { initialUrl: `/session/${s.id}` });
    expect((await screen.findAllByText(/carbohydrate/i)).length).toBeGreaterThan(0);
    // "never calories" is allowed copy; an actual calorie number is not.
    expect(screen.queryByText(/\d+\s*(kcal|calories)/i)).toBeNull();
  });

  it('You shows the privacy headline with zero personal fields', async () => {
    await onboardAsLena();
    await renderRouter(APP, { initialUrl: '/you' });
    await screen.findByText(/0 personal fields/);
  });
});
