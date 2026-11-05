import { AppState, type NativeEventSubscription } from 'react-native';
import type { CompletionParams, ContextParams, LlamaContext, NativeCompletionResult, TokenData } from 'llama.rn';

import type { CoachModel, CompletionRequest, CompletionResult } from './coachModel';
import { modelById, type CatalogModel } from './slm/catalog';
import { modelPath } from './slm/modelStore';
import { slmStore } from './slm/state';

/**
 * The on-device language model (llama.rn, GGUF). No network on this path: nothing to sanitize, nothing in the
 * transparency log. One llama context at a time; calls are serialized; the context is released when the app
 * goes to the background and re-created on the next call.
 *
 * llama.rn is required lazily: Expo Go and web lack the native module, so `isAvailable()` reports false there.
 */

/** The parts of llama.rn this provider uses (injectable for tests). */
export interface LlamaModule {
  initLlama(params: ContextParams): Promise<LlamaContext>;
}

/** Thrown when a schema request returns text that is not valid JSON. */
export class SlmJsonParseError extends Error {
  name = 'SlmJsonParseError';
}

/** Thrown when `complete` runs without a ready model file. */
export class SlmUnavailableError extends Error {
  name = 'SlmUnavailableError';
}

export interface InitInfo {
  modelId: string;
  gpu: boolean;
  reasonNoGPU: string;
}

export interface SlmProviderOptions {
  /** The selected catalog model (default: slmStore.selectedId). */
  getModel?: () => CatalogModel | undefined;
  /** `file://` path of the verified model file, or null (default: see `defaultModelPath`). */
  getModelPath?: () => string | null;
  /** Loads llama.rn; returns null when the native module is missing. */
  loadLlama?: () => LlamaModule | null;
  /** Release on AppState 'background' (default true). */
  watchAppState?: boolean;
}

function defaultModel(): CatalogModel | undefined {
  return modelById(slmStore.get().selectedId);
}

/**
 * Default model path: `<document dir>/models/<fileName>` as a `file://` URI, only when the store says
 * 'ready' and the file exists. modelStore (A4) writes the file there; the integrator may swap in
 * `modelStore.modelPath()` through the constructor.
 */
export function defaultModelPath(): string | null {
  const model = defaultModel();
  if (!model || slmStore.get().status !== 'ready') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const file = new File(Paths.document, 'models', model.fileName);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

function defaultLoadLlama(): LlamaModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('llama.rn') as Partial<LlamaModule>;
    return typeof mod.initLlama === 'function' ? (mod as LlamaModule) : null;
  } catch {
    return null;
  }
}

/** Removes `<think>…</think>` blocks (and a dangling unclosed one) from model output. */
export function stripThink(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/<think>[\s\S]*$/, '')
    .trim();
}

/** Parses JSON from model text: strips think blocks and code fences, then takes the outermost object/array. */
export function parseJsonText(text: string): unknown {
  let t = stripThink(text);
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  if (fence?.[1] !== undefined) t = fence[1].trim();
  try {
    return JSON.parse(t);
  } catch {
    const start = t.search(/[{[]/);
    const end = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(t.slice(start, end + 1));
      } catch {
        // fall through
      }
    }
    throw new SlmJsonParseError('model output is not valid JSON');
  }
}

export class SlmProvider implements CoachModel {
  readonly id = 'slm' as const;
  private readonly getModel: () => CatalogModel | undefined;
  private readonly getModelPath: () => string | null;
  private readonly loadLlama: () => LlamaModule | null;
  private ctx: LlamaContext | null = null;
  private loaded: { path: string; info: InitInfo } | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private busy = false;
  private sub: NativeEventSubscription | undefined;

  constructor(opts: SlmProviderOptions = {}) {
    this.getModel = opts.getModel ?? defaultModel;
    this.getModelPath = opts.getModelPath ?? defaultModelPath;
    this.loadLlama = opts.loadLlama ?? defaultLoadLlama;
    if (opts.watchAppState ?? true) {
      try {
        this.sub = AppState.addEventListener('change', (s) => {
          if (s === 'background') void this.release();
        });
      } catch {
        this.sub = undefined;
      }
    }
  }

  /** GPU state of the loaded context (undefined until the first call). */
  get initInfo(): InitInfo | undefined {
    return this.loaded?.info;
  }

  async isAvailable(): Promise<boolean> {
    if (slmStore.get().status !== 'ready') return false;
    if (!this.getModel() || !this.getModelPath()) return false;
    return this.loadLlama() !== null;
  }

  complete<T = unknown>(req: CompletionRequest): Promise<CompletionResult<T>> {
    return this.enqueue(() => this.run<T>(req));
  }

  /** Stops a running completion, then frees the context. The next call re-creates it. */
  async release(): Promise<void> {
    if (this.busy && this.ctx) await this.ctx.stopCompletion().catch(() => undefined);
    await this.enqueue(() => this.freeContext());
  }

  /** Removes the AppState listener (tests, hot reload). */
  dispose(): void {
    this.sub?.remove();
    this.sub = undefined;
  }

  private enqueue<R>(fn: () => Promise<R>): Promise<R> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async freeContext(): Promise<void> {
    const ctx = this.ctx;
    this.ctx = null;
    this.loaded = null;
    if (ctx) await ctx.release().catch(() => undefined);
  }

  private async context(model: CatalogModel, path: string): Promise<LlamaContext> {
    if (this.ctx && this.loaded?.path === path) return this.ctx;
    await this.freeContext();
    const llama = this.loadLlama();
    if (!llama) throw new SlmUnavailableError('llama.rn native module missing');
    const base: ContextParams = { model: path, n_ctx: model.ctx, n_batch: 256, n_gpu_layers: 99, use_mlock: false };
    let ctx: LlamaContext;
    try {
      ctx = await llama.initLlama(base);
    } catch {
      // GPU backend failed (driver, unsupported quant): run on the CPU.
      ctx = await llama.initLlama({ ...base, n_gpu_layers: 0 });
    }
    this.ctx = ctx;
    this.loaded = { path, info: { modelId: model.id, gpu: !!ctx.gpu, reasonNoGPU: ctx.reasonNoGPU ?? '' } };
    return ctx;
  }

  private async run<T>(req: CompletionRequest): Promise<CompletionResult<T>> {
    const model = this.getModel();
    const path = this.getModelPath();
    if (!model || !path) throw new SlmUnavailableError('no verified model');
    const started = Date.now();
    this.busy = true;
    try {
      const ctx = await this.context(model, path);
      const params: CompletionParams = {
        messages: [{ role: 'system', content: req.system }, ...req.messages],
        n_predict: req.maxTokens ?? 160,
        temperature: req.schema ? 0 : 0.2,
        stop: model.stop,
        enable_thinking: false,
        reasoning_format: 'none',
      };
      if (req.schema) params.response_format = { type: 'json_schema', json_schema: { schema: req.schema } };

      let firstTokenMs: number | undefined;
      let inThink = false;
      const onData = (data: TokenData) => {
        if (firstTokenMs === undefined) firstTokenMs = Date.now() - started;
        const token = data.token ?? '';
        // Never stream a thinking block to the UI.
        if (token.includes('<think>')) inThink = true;
        if (inThink) {
          if (token.includes('</think>')) inThink = false;
          return;
        }
        if (token) req.onToken?.(token);
      };
      const res: NativeCompletionResult = await ctx.completion(params, onData);
      const raw = res.text ?? res.content ?? '';
      const text = stripThink(raw);
      const json = req.schema ? (parseJsonText(raw) as T) : undefined;
      const latencyMs = Date.now() - started;
      return {
        text,
        json,
        provider: 'slm',
        latencyMs,
        firstTokenMs: firstTokenMs ?? latencyMs,
        inputTokens: res.tokens_evaluated,
        outputTokens: res.tokens_predicted,
      };
    } finally {
      this.busy = false;
    }
  }
}

let shared: SlmProvider | undefined;

/** The app-wide provider (one llama context for the whole app). */
export function getSlmProvider(): SlmProvider {
  // The model store owns the file location and the verified state; the provider only reads it.
  shared ??= new SlmProvider({ getModelPath: modelPath });
  return shared;
}

/** Frees the on-device model context (e.g. before deleting the model file). */
export async function releaseSlm(): Promise<void> {
  await shared?.release();
}
