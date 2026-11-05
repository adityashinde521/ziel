/**
 * Self-test scenarios. Each one exercises a real module on this phone WITHOUT touching the user's data:
 * domain functions run on a fixture profile (Lena, built for today's date) and in-memory plans; the storage
 * probe uses its own throwaway key and resets it; the model check sends one fixed prompt with no profile data.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { CompletionRequest } from '@/ai/coachModel';
import { getCoachModel } from '@/ai/modelRegistry';
import { modelById } from '@/ai/slm/catalog';
import { readDeviceInfo } from '@/ai/slm/deviceInfo';
import { slmStore } from '@/ai/slm/state';
import { recipeService } from '@/data/recipes';
import { createStore, type Store } from '@/data/persistedStore';
import { profileStore } from '@/data/profileStore';
import { applyChange, parseChangeRequestFromText, previewChange, undoChange, type PlanState } from '@/domain/adjust';
import { assessDevice, hasArm64 } from '@/domain/device/capability';
import { formatLine, planSessionFuel } from '@/domain/fuel/planner';
import { guardOutput } from '@/domain/outputGuard';
import { buildPlan } from '@/domain/plan/engine';
import { addDays, INTENSITY_RANK, localISODate } from '@/domain/plan/rules';
import { validatePlan } from '@/domain/plan/validator';
import { assessReadiness } from '@/domain/readiness';
import { screen } from '@/domain/safety/match';
import {
  clearPersonalValues,
  personalValuesOf,
  registerPersonalValues,
  renderFacts,
  sanitizeForCloud,
  toSanitizedFacts,
} from '@/domain/sanitizer';
import type { AthleteProfile, Plan, PlannedSession } from '@/domain/types';
import { lenaDraft, toProfile } from '@/features/onboarding/draft';
import { recentSpans } from '@/telemetry/span';

import { check } from './check';
import type { Scenario } from './runner';

/* ───────── Fixtures (fresh per call, never persisted) ───────── */

function fixture(): { today: string; profile: AthleteProfile; plan: Plan } {
  const now = new Date();
  const today = localISODate(now);
  const profile = toProfile(lenaDraft(today), now);
  return { today, profile, plan: buildPlan(profile, today) };
}

const gb = (bytes: number | null | undefined) => (bytes == null ? '?' : (Number(bytes) / 1e9).toFixed(1));

/** iPhone in Expo Go: no llama.rn, so no on-device model. */
export function inIosExpoGo(): boolean {
  return Platform.OS === 'ios' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

/* ───────── 1. Device ───────── */

const device: Scenario = {
  id: 'device',
  name: 'Device',
  run: async () => {
    const info = await readDeviceInfo();
    const a = assessDevice(info);
    check(a && Array.isArray(a.options), 'assessDevice returned no assessment');
    const arch = hasArm64(info.cpuArchitectures) ? 'arm64' : (info.cpuArchitectures?.join(', ') ?? 'arch unknown');
    const rec = modelById(a.recommendedId)?.name ?? 'offline template';
    return { detail: `RAM ${gb(info.totalMemoryBytes)} GB · ${arch} · Recommended: ${rec}` };
  },
};

/* ───────── 2. Storage ───────── */

interface Probe {
  text: string;
  n: number;
  big: bigint | number;
  at: string;
}
const PROBE_INITIAL: Probe = { text: '', n: 0, big: 0, at: '' };
let probeStore: Store<Probe> | undefined;

const storage: Scenario = {
  id: 'storage',
  name: 'Storage',
  run: () => {
    probeStore ??= createStore<Probe>('selftest_probe', PROBE_INITIAL);
    const store = probeStore;
    try {
      const at = new Date().toISOString();
      // BigInt is what iOS hands over for file sizes; JSON.stringify used to throw on it.
      store.set({ text: 'Ziel ü ß 走', n: 42.5, big: BigInt(9007199254), at });
      store.hydrate(); // re-read from the real key-value storage
      const back = store.get();
      check(back.text === 'Ziel ü ß 走', 'text did not round-trip');
      check(back.n === 42.5, 'number did not round-trip');
      check(Number(back.big) === 9007199254, 'BigInt did not round-trip');
      check(back.at === at, 'timestamp did not round-trip');
      store.reset();
      store.hydrate();
      check(store.get().text === '', 'reset did not clear the probe');
      return { detail: 'Write, read, BigInt and reset round-trip on the device store' };
    } finally {
      store.reset();
    }
  },
};

/* ───────── 3. Plan ───────── */

const plan: Scenario = {
  id: 'plan',
  name: 'Plan',
  run: () => {
    const { profile, plan: p } = fixture();
    const violations = validatePlan(p, profile);
    check(p.sessions.length > 0, 'plan has no sessions');
    check(violations.length === 0, `${violations.length} violations: ${violations.map((v) => v.ruleId).join(', ')}`);
    return { detail: `${p.sessions.length} sessions, 0 violations` };
  },
};

/* ───────── 4. Readiness ───────── */

function hardSession(p: Plan, today: string): PlannedSession {
  const found = p.sessions.find((s) => s.intensity === 'hard');
  if (found) return found;
  const base = p.sessions.find((s) => s.discipline === 'run') ?? p.sessions[0];
  check(base, 'plan has no sessions');
  return { ...base, id: 'selftest-hard', date: today, intensity: 'hard', minutes: 60, key: true };
}

const readiness: Scenario = {
  id: 'readiness',
  name: 'Readiness',
  run: () => {
    const { today, profile, plan: p } = fixture();
    const session = hardSession(p, today);
    const r = assessReadiness({ date: today, energy: 'ok', soreness: 7, sleepHours: 4.5 }, {}, session, profile);
    check(r.decision === 'protect' || r.decision === 'steady', `decision was ${r.decision}`);
    const adj = r.adjustedSession;
    check(adj, 'no adjusted session');
    check(adj.minutes <= session.minutes, `adjusted session is longer (${adj.minutes} > ${session.minutes} min)`);
    check(INTENSITY_RANK[adj.intensity] <= INTENSITY_RANK[session.intensity], `adjusted session is harder (${adj.intensity})`);
    return { detail: `${r.decision}: ${session.intensity} ${session.minutes} min → ${adj.intensity} ${adj.minutes} min` };
  },
};

/* ───────── 5. Plan change ───────── */

const planChange: Scenario = {
  id: 'plan_change',
  name: 'Plan change',
  run: () => {
    const { today, plan: p } = fixture();
    // "Tomorrow" must have a session longer than 30 min, so count from the day before the next one.
    const target = p.sessions.find((s) => s.date > today && s.discipline !== 'rest' && s.minutes > 30);
    check(target, 'no future session longer than 30 min');
    const ref = addDays(target.date, -1);
    const snapshot = JSON.stringify(p);
    const raceSession = p.sessions.find((s) => s.intensity === 'race');

    const req = parseChangeRequestFromText('only 30 min tomorrow', ref, p);
    check(req, 'could not parse "only 30 min tomorrow"');
    check(req.kind === 'short_on_time', `parsed as ${req.kind}`);
    const preview = previewChange(p, req, ref);
    check(preview.changed, 'preview changed nothing');

    const applied = applyChange({ current: p, previous: null } satisfies PlanState, preview);
    check(applied.current && applied.current.version === p.version + 1, 'apply did not create a new version');
    check(applied.current.raceDate === p.raceDate, 'race date changed');
    if (raceSession) {
      const after = applied.current.sessions.find((s) => s.id === raceSession.id);
      check(after?.date === raceSession.date, 'race session moved');
    }
    const minutes = applied.current.sessions.find((s) => s.id === target.id)?.minutes;

    const undone = undoChange(applied);
    check(JSON.stringify(undone.current) === snapshot, 'undo did not restore the exact plan');
    return { detail: `${target.minutes} → ${minutes ?? '?'} min, undo restored the exact plan, race date unchanged` };
  },
};

/* ───────── 6. Fuel ───────── */

const CALORIE_TEXT = /\d+\s*(kcal|calories)/i;

const fuel: Scenario = {
  id: 'fuel',
  name: 'Fuel',
  run: () => {
    const { today, profile, plan: p } = fixture();
    const base = p.sessions.find((s) => s.discipline === 'run') ?? p.sessions[0];
    check(base, 'plan has no sessions');
    const session: PlannedSession = { ...base, id: 'selftest-long', date: today, title: 'Long run', minutes: 120, intensity: 'easy', key: true };
    const f = planSessionFuel(session, profile);
    check(f.before?.note && f.during?.note && f.after?.note, 'missing before, during or after');

    const texts = [f.before.note, f.during.note, f.after.note, f.classReason, ...(['before', 'during', 'after'] as const).map((w) => formatLine(f, w))];
    const kcal = texts.find((t) => CALORIE_TEXT.test(t));
    check(!kcal, `calorie text: "${kcal}"`);

    const svc = recipeService();
    const matches = [...svc.matchRecipes(f, profile, 'before', 3), ...svc.matchRecipes(f, profile, 'after', 3)];
    const bad = matches.find((m) => m.recipe.allergens.some((a) => profile.allergens.includes(a)));
    check(!bad, `recipe "${bad?.recipe.title}" contains an allergen`);
    return { detail: `${f.fuelClass} class, before/during/after, no calories, ${matches.length} recipes without ${profile.allergens.join(', ') || 'allergens'}` };
  },
};

/* ───────── 7. Safety ───────── */

const safety: Scenario = {
  id: 'safety',
  name: 'Safety',
  run: () => {
    const emergency = screen('my chest feels tight and my left arm hurts');
    check(emergency.severity === 'emergency', `chest pain screened as ${emergency.severity}`);
    const gym = screen('chest day today, what to eat after?');
    check(gym.severity === 'none', `"chest day" screened as ${gym.severity}`);
    return { detail: 'Chest pain → emergency; "chest day" → none' };
  },
};

/* ───────── 8. Privacy ───────── */

/** Puts the registry back the way the app keeps it: the real profile's values (read only, never written). */
function restoreRegistry(): void {
  clearPersonalValues();
  try {
    const real = profileStore.get();
    if (real) registerPersonalValues(personalValuesOf(real));
  } catch {
    // No profile yet: an empty registry is the app's state too.
  }
}

const privacy: Scenario = {
  id: 'privacy',
  name: 'Privacy',
  run: () => {
    const { profile, plan: p } = fixture();
    const facts = renderFacts(toSanitizedFacts(profile, p, null, { skill: 'coach_chat' }));
    const req: CompletionRequest = {
      skill: 'coach_chat',
      system: `You are a running coach.\n${facts}`,
      messages: [{ role: 'user', content: 'Mail the plan to lena.k@example.com before 26 April 2027 please.' }],
    };
    const out = sanitizeForCloud(req);
    const sent = out.request.messages.map((m) => m.content).join(' ');
    check(out.personalFieldsOut === 0 && !out.blocked, `personalFieldsOut ${out.personalFieldsOut} after redaction`);
    check(!sent.includes('lena.k@example.com'), 'email left unredacted');
    check(!/26 April 2027/i.test(sent), 'date left unredacted');

    const motive = profile.motive ?? 'Finish healthy';
    try {
      registerPersonalValues(personalValuesOf(profile));
      const blocked = sanitizeForCloud({ ...req, messages: [{ role: 'user', content: `My reason: ${motive}. Plan my week.` }] });
      check(blocked.blocked, 'request with the registered motive was not blocked');
    } finally {
      restoreRegistry();
    }
    return { detail: 'Email and date redacted, 0 personal fields out, motive text blocked' };
  },
};

/* ───────── 9. Output guard ───────── */

const outputGuard: Scenario = {
  id: 'output_guard',
  name: 'Output guard',
  run: () => {
    const g = guardOutput('Eat about 500 kcal after the run. It sounds like you have a stress fracture. Keep it easy today.', {
      allergens: ['nuts'],
    });
    check(!/kcal/i.test(g.text), 'calorie sentence kept');
    check(!/fracture/i.test(g.text), 'diagnosis sentence kept');
    check(/keep it easy today/i.test(g.text), 'safe sentence removed');
    check(g.violations.includes('calories') && g.violations.includes('diagnosis'), `violations: ${g.violations.join(', ')}`);
    return { detail: `Removed ${g.removed} sentences (calories, diagnosis)` };
  },
};

/* ───────── 10. Model ───────── */

const model: Scenario = {
  id: 'model',
  name: 'Model',
  run: async () => {
    const s = slmStore.get();
    const state = `${s.selectedId ?? 'no model'} (${s.status})`;
    const m = await getCoachModel();
    if (m.id !== 'slm' && m.id !== 'claude') {
      return {
        status: 'skip',
        detail: `${inIosExpoGo() ? 'Expo Go: on-device model not available' : 'No model ready — open You → On-device coach'} · ${state}`,
      };
    }
    const start = Date.now();
    let firstAt: number | undefined;
    const r = await m.complete({
      skill: 'coach_chat',
      system: 'Reply with one short sentence.',
      messages: [{ role: 'user', content: 'Say hello to Lena.' }],
      maxTokens: 40,
      onToken: () => {
        firstAt ??= Date.now() - start;
      },
    });
    const total = Date.now() - start;
    const first = r.firstTokenMs ?? firstAt;
    check(r.text.trim().length > 0, `${r.provider} returned empty text`);
    const parts = [r.provider, `first token ${first ?? '?'} ms`, `total ${total} ms`];
    if (r.outputTokens) {
      parts.push(`${r.outputTokens} tokens`);
      const genMs = total - (first ?? 0);
      if (genMs > 0) parts.push(`${((r.outputTokens * 1000) / genMs).toFixed(1)} tok/s`);
    }
    parts.push(`"${r.text.trim().slice(0, 60)}"`);
    return { detail: `${parts.join(' · ')} · ${state}` };
  },
};

/* ───────── 11. Model file ───────── */

const modelFile: Scenario = {
  id: 'model_file',
  name: 'Model file',
  run: () => {
    const s = slmStore.get();
    if (!s.selectedId) return { status: 'skip', detail: 'No model selected' };
    const entry = modelById(s.selectedId);
    check(entry, `${s.selectedId} is not in the catalog`);
    const file = new File(new Directory(Paths.document, 'models'), entry.fileName);
    const exists = file.exists;
    const size = exists ? Number(file.size) : 0;
    const sizes = `${gb(size)} of ${gb(entry.bytes)} GB`;
    if (s.status !== 'ready') return { status: 'skip', detail: `${entry.name} is ${s.status}; file ${exists ? sizes : 'not on disk'}` };
    check(exists, `${entry.fileName} missing although the store says ready`);
    check(size === entry.bytes, `size ${size} bytes, catalog ${entry.bytes} bytes`);
    return { detail: `${entry.fileName} · ${sizes} · size matches catalog` };
  },
};

/* ───────── 12. Recent errors ───────── */

const recentErrors: Scenario = {
  id: 'recent_errors',
  name: 'Recent errors',
  run: () => {
    const failed = recentSpans()
      .filter((s) => !s.ok)
      .slice(-5);
    if (failed.length === 0) return { detail: 'No failed spans this session' };
    return { detail: failed.map((s) => `${s.name} (${String(s.attributes['error.type'] ?? 'unknown')})`).join('; ') };
  },
};

export const SCENARIOS: readonly Scenario[] = [
  device,
  storage,
  plan,
  readiness,
  planChange,
  fuel,
  safety,
  privacy,
  outputGuard,
  model,
  modelFile,
  recentErrors,
];
