/**
 * Download, verify and delete the on-device model file. State lives in `slmStore` (persisted), so a killed app
 * can resume a paused download from the saved `resumeState` and a verified model survives restarts.
 */
import { Directory, DownloadTask, File, Paths, type DownloadPauseState, type DownloadProgress } from 'expo-file-system';

import { withSpan } from '@/telemetry/span';

import { modelById, type CatalogModel } from './catalog';
import { INITIAL_SLM_STATE, slmStore, type SlmState } from './state';

const MODELS_DIR = 'models';
/** At most ~4 progress writes per second (each write persists the store). */
const PROGRESS_INTERVAL_MS = 250;

export type ModelErrorCode = 'checksum' | 'network' | 'unknown_model' | 'no_resume' | 'io';

export class ModelError extends Error {
  constructor(readonly code: ModelErrorCode) {
    super(code);
    this.name = `ModelError_${code}`;
  }
}

let task: DownloadTask | null = null;
/** Bumped by cancel/delete so a pending download promise knows its result is stale. */
let generation = 0;

function modelsDir(): Directory {
  return new Directory(Paths.document, MODELS_DIR);
}

/** The model file in the app's document directory (never backed up as a cache, never in shared storage). */
export function modelFile(model: CatalogModel): File {
  const dir = modelsDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return new File(dir, model.fileName);
}

function patch(next: Partial<SlmState>): void {
  slmStore.set((prev) => ({ ...prev, ...next }));
}

function progressHandler(): (p: DownloadProgress) => void {
  let last = 0;
  return (p) => {
    // iOS reports progress as BigInt; JSON (and the persisted store) cannot hold BigInt, so convert first.
    const bytesWritten = Number(p.bytesWritten);
    const totalBytes = Number(p.totalBytes);
    const now = Date.now();
    const done = totalBytes > 0 && bytesWritten >= totalBytes;
    if (!done && now - last < PROGRESS_INTERVAL_MS) return;
    last = now;
    const s = slmStore.get();
    if (s.status !== 'downloading') return;
    patch({ bytesDone: bytesWritten, ...(totalBytes > 0 ? { bytesTotal: totalBytes } : {}) });
  };
}

function errorCode(e: unknown): ModelErrorCode {
  return e instanceof ModelError ? e.code : 'network';
}

function safeDelete(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // Nothing to clean up, or the OS already removed it.
  }
}

async function verify(model: CatalogModel, file: File): Promise<void> {
  patch({ status: 'verifying', bytesDone: model.bytes, bytesTotal: model.bytes, resumeState: undefined });
  const digest = (await file.digest('SHA-256')).toLowerCase();
  if (digest !== model.sha256.toLowerCase()) {
    safeDelete(file);
    throw new ModelError('checksum');
  }
  patch({ status: 'ready', verifiedAt: new Date().toISOString(), error: undefined, resumeState: undefined });
}

/**
 * Runs one download step (start or resume) inside the `slm.download` span. `null` from the task means it was
 * paused: `pauseDownload` owns that state change. Errors end in 'failed' with a short code, never thrown.
 */
async function run(model: CatalogModel, step: () => Promise<File | null>, existing?: File): Promise<void> {
  const gen = generation;
  try {
    await withSpan('slm.download', { 'model.id': model.id }, async () => {
      const file = existing ?? (await step());
      if (gen !== generation) return;
      if (file == null) return;
      task?.release();
      task = null;
      await verify(model, existing ?? modelFile(model));
    });
  } catch (e) {
    if (gen !== generation) return;
    task = null;
    patch({ status: 'failed', error: errorCode(e) });
  }
}

/** Starts (or restarts) the download of a catalog model. A complete file already on disk goes straight to verify. */
export async function startDownload(modelId: string): Promise<void> {
  const model = modelById(modelId);
  if (!model) {
    patch({ status: 'failed', error: 'unknown_model' });
    return;
  }
  if (task) {
    generation++;
    task.cancel();
    task = null;
  }
  slmStore.set((prev) => ({
    ...prev,
    selectedId: model.id,
    status: 'downloading',
    bytesDone: 0,
    bytesTotal: model.bytes,
    verifiedAt: undefined,
    error: undefined,
    resumeState: undefined,
    templateOnly: false,
  }));

  const file = modelFile(model);
  if (file.exists && Number(file.size) === model.bytes) {
    await run(model, async () => file, file);
    return;
  }
  safeDelete(file);
  const t = File.createDownloadTask(model.url, file, { onProgress: progressHandler() });
  task = t;
  await run(model, () => t.downloadAsync());
}

/** Pauses the running download and saves its resume data so a later launch can continue. */
export async function pauseDownload(): Promise<void> {
  const t = task;
  if (!t || slmStore.get().status !== 'downloading') return;
  await t.pauseAsync();
  let resumeState: string | undefined;
  try {
    resumeState = JSON.stringify(t.savable());
  } catch {
    resumeState = undefined;
  }
  patch({ status: 'paused', resumeState });
}

/** Resumes a paused download: the live task if the app kept running, else the saved state, else a fresh start. */
export async function resumeDownload(): Promise<void> {
  const s = slmStore.get();
  const model = modelById(s.selectedId);
  if (!model) return;
  if (s.status !== 'paused' && s.status !== 'failed') return;

  if (task && task.state === 'paused') {
    const t = task;
    patch({ status: 'downloading', error: undefined });
    await run(model, () => t.resumeAsync());
    return;
  }

  if (s.resumeState) {
    let saved: DownloadPauseState | null = null;
    try {
      saved = JSON.parse(s.resumeState) as DownloadPauseState;
    } catch {
      saved = null;
    }
    if (saved) {
      const t = DownloadTask.fromSavable(saved, { onProgress: progressHandler() });
      task = t;
      patch({ status: 'downloading', error: undefined });
      await run(model, () => t.resumeAsync());
      return;
    }
  }

  await startDownload(model.id);
}

/** Stops the download, removes the partial file and forgets the choice. */
export function cancelDownload(): void {
  const s = slmStore.get();
  generation++;
  task?.cancel();
  task = null;
  const model = modelById(s.selectedId);
  if (model && s.status !== 'ready') safeDelete(modelFile(model));
  slmStore.set({ ...INITIAL_SLM_STATE, templateOnly: s.templateOnly });
}

/** Deletes the model file and resets the model state. */
export function deleteModel(): void {
  const s = slmStore.get();
  generation++;
  task?.cancel();
  task = null;
  const model = modelById(s.selectedId);
  if (model) safeDelete(modelFile(model));
  slmStore.set({ ...INITIAL_SLM_STATE, templateOnly: false });
}

/** The user wants the offline template and no model. */
export function chooseTemplateOnly(): void {
  patch({ templateOnly: true });
}

/** `file://` URI of the verified model, or null when no model is ready. */
export function modelPath(): string | null {
  const s = slmStore.get();
  if (s.status !== 'ready') return null;
  const model = modelById(s.selectedId);
  if (!model) return null;
  const file = modelFile(model);
  return file.exists ? file.uri : null;
}

/**
 * Call once at startup after the store hydrates. A 'ready' model whose file is gone resets the state;
 * a download interrupted by an app kill (no live task) shows as 'paused' so the user can resume.
 */
export function verifyInstalled(): void {
  const s = slmStore.get();
  const model = modelById(s.selectedId);
  if (s.status === 'ready') {
    if (!model || !modelFile(model).exists) slmStore.set({ ...INITIAL_SLM_STATE, templateOnly: s.templateOnly });
    return;
  }
  if ((s.status === 'downloading' || s.status === 'verifying') && !task) {
    patch({ status: 'paused' });
  }
}

/** "Delete everything": removes every model file. The store itself is cleared by wipeAll. */
export function deleteAllModels(): void {
  generation++;
  task?.cancel();
  task = null;
  try {
    const dir = modelsDir();
    if (dir.exists) dir.delete();
  } catch {
    // Already gone.
  }
}

/** Test hook: drop the in-memory task between tests. */
export function __resetForTests(): void {
  task = null;
  generation++;
}
