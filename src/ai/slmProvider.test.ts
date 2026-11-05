import type { ContextParams, LlamaContext } from 'llama.rn';

import type { CompletionRequest } from './coachModel';
import { CATALOG } from './slm/catalog';
import { INITIAL_SLM_STATE, slmStore } from './slm/state';
import { SlmJsonParseError, SlmProvider, parseJsonText, stripThink, type LlamaModule } from './slmProvider';

const MODEL = CATALOG[1]!;
const PATH = 'file:///docs/models/model.gguf';

const req: CompletionRequest = {
  skill: 'coach_chat',
  system: 'You are a calm coach.',
  messages: [{ role: 'user', content: 'How is today?' }],
};

interface FakeOpts {
  tokens?: string[];
  text?: string;
  failGpu?: boolean;
  delayMs?: number;
}

function fakeLlama(opts: FakeOpts = {}) {
  const tokens = opts.tokens ?? ['Easy ', 'day ', 'today.'];
  const text = opts.text ?? tokens.join('');
  const log: string[] = [];
  const ctx = {
    gpu: !opts.failGpu,
    reasonNoGPU: opts.failGpu ? 'cpu only' : '',
    completion: jest.fn(async (_params: unknown, cb?: (d: { token: string }) => void) => {
      log.push('start');
      for (const token of tokens) cb?.({ token });
      if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
      log.push('end');
      return { text, content: text, tokens_evaluated: 42, tokens_predicted: tokens.length, timings: { predicted_per_second: 10, prompt_ms: 5 } };
    }),
    stopCompletion: jest.fn(async () => undefined),
    release: jest.fn(async () => undefined),
  };
  const initLlama = jest.fn(async (params: ContextParams) => {
    if (opts.failGpu && (params.n_gpu_layers ?? 0) > 0) throw new Error('opencl init failed');
    return ctx as unknown as LlamaContext;
  });
  const mod: LlamaModule = { initLlama };
  return { mod, ctx, initLlama, log };
}

function provider(mod: LlamaModule | null, path: string | null = PATH) {
  return new SlmProvider({ getModel: () => MODEL, getModelPath: () => path, loadLlama: () => mod, watchAppState: false });
}

beforeEach(() => slmStore.set({ ...INITIAL_SLM_STATE, selectedId: MODEL.id, status: 'ready' }));
afterEach(() => slmStore.reset());

describe('SlmProvider', () => {
  it('streams tokens to onToken and returns provider, timings and token counts', async () => {
    const { mod, ctx, initLlama } = fakeLlama();
    const seen: string[] = [];
    const res = await provider(mod).complete({ ...req, onToken: (t) => seen.push(t) });
    expect(seen).toEqual(['Easy ', 'day ', 'today.']);
    expect(res.text).toBe('Easy day today.');
    expect(res.provider).toBe('slm');
    expect(res.inputTokens).toBe(42);
    expect(res.outputTokens).toBe(3);
    expect(res.firstTokenMs).toBeGreaterThanOrEqual(0);
    expect(res.latencyMs).toBeGreaterThanOrEqual(0);
    expect(initLlama).toHaveBeenCalledWith({ model: PATH, n_ctx: MODEL.ctx, n_batch: 256, n_gpu_layers: 99, use_mlock: false });
    const params = ctx.completion.mock.calls[0]![0] as Record<string, unknown>;
    expect(params).toMatchObject({
      messages: [{ role: 'system', content: req.system }, ...req.messages],
      n_predict: 160,
      temperature: 0.2,
      stop: MODEL.stop,
      enable_thinking: false,
      reasoning_format: 'none',
    });
    expect(params.response_format).toBeUndefined();
  });

  it('returns parsed json for a schema request at temperature 0', async () => {
    const { mod, ctx } = fakeLlama({ tokens: [], text: '```json\n{"kind":"skip","days":1}\n```' });
    const schema = { type: 'object' };
    const res = await provider(mod).complete<{ kind: string }>({ ...req, schema, maxTokens: 60 });
    expect(res.json).toEqual({ kind: 'skip', days: 1 });
    const params = ctx.completion.mock.calls[0]![0] as Record<string, unknown>;
    expect(params).toMatchObject({ temperature: 0, n_predict: 60, response_format: { type: 'json_schema', json_schema: { schema } } });
  });

  it('throws a typed error when schema output is not JSON', async () => {
    const { mod } = fakeLlama({ tokens: [], text: 'sorry, no' });
    await expect(provider(mod).complete({ ...req, schema: { type: 'object' } })).rejects.toBeInstanceOf(SlmJsonParseError);
  });

  it('strips <think> blocks from the text and from the stream', async () => {
    const { mod } = fakeLlama({ tokens: ['<think>', 'hmm', '</think>', 'Rest well.'], text: '<think>hmm</think>Rest well.' });
    const seen: string[] = [];
    const res = await provider(mod).complete({ ...req, onToken: (t) => seen.push(t) });
    expect(res.text).toBe('Rest well.');
    expect(seen).toEqual(['Rest well.']);
    expect(stripThink('<think>a</think> b <think>unclosed')).toBe('b');
    expect(parseJsonText('<think>x</think> {"a":1}')).toEqual({ a: 1 });
  });

  it('falls back to the CPU when GPU init fails and records why', async () => {
    const { mod, initLlama } = fakeLlama({ failGpu: true });
    const p = provider(mod);
    await p.complete(req);
    expect(initLlama).toHaveBeenCalledTimes(2);
    expect(initLlama.mock.calls[1]![0]).toMatchObject({ n_gpu_layers: 0 });
    expect(p.initInfo).toEqual({ modelId: MODEL.id, gpu: false, reasonNoGPU: 'cpu only' });
  });

  it('keeps one context, releases it, and re-creates it on the next call', async () => {
    const { mod, ctx, initLlama } = fakeLlama();
    const p = provider(mod);
    await p.complete(req);
    await p.complete(req);
    expect(initLlama).toHaveBeenCalledTimes(1);
    await p.release();
    expect(ctx.release).toHaveBeenCalledTimes(1);
    await p.complete(req);
    expect(initLlama).toHaveBeenCalledTimes(2);
  });

  it('is available only when ready, with a model file and llama.rn present', async () => {
    const { mod } = fakeLlama();
    expect(await provider(mod).isAvailable()).toBe(true);
    expect(await provider(null).isAvailable()).toBe(false);
    expect(await provider(mod, null).isAvailable()).toBe(false);
    slmStore.set((s) => ({ ...s, status: 'downloading' }));
    expect(await provider(mod).isAvailable()).toBe(false);
  });

  it('reports unavailable with the default loader when the llama.rn native module is missing', async () => {
    let Provider: typeof SlmProvider | undefined;
    jest.isolateModules(() => {
      jest.doMock('llama.rn', () => {
        throw new Error('Native module RNLlama not found');
      });
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      Provider = (require('./slmProvider') as typeof import('./slmProvider')).SlmProvider;
    });
    const p = new Provider!({ getModel: () => MODEL, getModelPath: () => PATH, watchAppState: false });
    expect(await p.isAvailable()).toBe(false);
    jest.dontMock('llama.rn');
  });

  it('serializes calls so two skills never run the context at once', async () => {
    const { mod, log } = fakeLlama({ delayMs: 10 });
    const p = provider(mod);
    await Promise.all([p.complete(req), p.complete(req), p.complete({ ...req, schema: undefined })]);
    expect(log).toEqual(['start', 'end', 'start', 'end', 'start', 'end']);
  });

  it('keeps the queue alive after a failed call', async () => {
    const { mod } = fakeLlama({ tokens: [], text: 'not json' });
    const p = provider(mod);
    await expect(p.complete({ ...req, schema: {} })).rejects.toThrow(SlmJsonParseError);
    await expect(p.complete(req)).resolves.toMatchObject({ provider: 'slm' });
  });
});
