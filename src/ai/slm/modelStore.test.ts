import { modelById } from './catalog';
import {
  __resetForTests,
  __setRetryDelaysForTests,
  cancelDownload,
  chooseTemplateOnly,
  deleteAllModels,
  deleteModel,
  modelPath,
  pauseDownload,
  resumeDownload,
  startDownload,
  verifyInstalled,
} from './modelStore';
import { INITIAL_SLM_STATE, slmStore } from './state';
import { recentSpans } from '@/telemetry/span';
import { Platform } from 'react-native';

const OS = Platform.OS;
function asAndroid() {
  Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
}
afterEach(() => Object.defineProperty(Platform, 'OS', { value: OS, configurable: true }));

/** In-memory expo-file-system: files are { size, sha }; download tasks are driven by `fsCtl`. */
jest.mock('expo-file-system', () => {
  const files = new Map<string, { size: number; sha: string }>();
  const dirs = new Set<string>();
  const ctl = {
    files,
    dirs,
    /** What the next download produces; `hang` keeps it pending until pause/cancel. */
    next: { sha: '', fail: false, hang: false, failTimes: 0 },
    created: 0,
    restored: 0,
  };
  const join = (parts: unknown[]) =>
    parts.map((p) => (typeof p === 'string' ? p : (p as { uri: string }).uri)).join('/').replace(/\/+/g, '/').replace('file:/', 'file:///');

  class Directory {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return dirs.has(this.uri);
    }
    create() {
      dirs.add(this.uri);
    }
    delete() {
      dirs.delete(this.uri);
      for (const k of [...files.keys()]) if (k.startsWith(this.uri + '/')) files.delete(k);
    }
  }

  class File {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return files.has(this.uri);
    }
    get size() {
      return files.get(this.uri)?.size ?? 0;
    }
    delete() {
      if (!files.has(this.uri)) throw new Error('missing');
      files.delete(this.uri);
    }
    async digest() {
      return files.get(this.uri)!.sha.toUpperCase();
    }
    static createDownloadTask(url: string, dest: File, options?: { onProgress?: (p: unknown) => void }) {
      ctl.created++;
      return new DownloadTask(url, dest.uri, options);
    }
  }

  class DownloadTask {
    state = 'idle';
    private pending?: { resolve: (v: unknown) => void; reject: (e: Error) => void };
    private url: string;
    private fileUri: string;
    private options?: { onProgress?: (p: unknown) => void };
    constructor(url: string, fileUri: string, options?: { onProgress?: (p: unknown) => void }) {
      this.url = url;
      this.fileUri = fileUri;
      this.options = options;
    }
    private go(): Promise<unknown> {
      this.state = 'active';
      const { sha, fail, hang } = ctl.next;
      return new Promise((resolve, reject) => {
        this.pending = { resolve, reject };
        if (hang) return;
        if (ctl.next.failTimes > 0) {
          // Connection drops part-way: a partial file stays on disk.
          ctl.next.failTimes--;
          files.set(this.fileUri, { size: 100, sha: 'partial' });
          this.state = 'error';
          reject(new Error('timeout'));
          return;
        }
        if (fail) {
          this.state = 'error';
          reject(new Error('network down'));
          return;
        }
        const total = 1000;
        this.options?.onProgress?.({ bytesWritten: 500, totalBytes: total });
        this.options?.onProgress?.({ bytesWritten: total, totalBytes: total });
        const size = Number(this.url.split('#size=')[1] ?? total);
        files.set(this.fileUri, { size, sha });
        this.state = 'completed';
        resolve(new File(this.fileUri));
      });
    }
    downloadAsync() {
      return this.go();
    }
    resumeAsync() {
      return this.go();
    }
    async pauseAsync() {
      this.state = 'paused';
      this.pending?.resolve(null);
    }
    cancel() {
      this.state = 'cancelled';
      this.pending?.reject(new Error('cancelled'));
    }
    release() {}
    savable() {
      return { url: this.url, fileUri: this.fileUri, isDirectory: false, resumeData: 'opaque' };
    }
    static fromSavable(state: { url: string; fileUri: string }, options?: { onProgress?: (p: unknown) => void }) {
      ctl.restored++;
      const t = new DownloadTask(state.url, state.fileUri, options);
      t.state = 'paused';
      return t;
    }
  }

  const Paths = { document: new Directory('file:///docs') };
  return { File, Directory, DownloadTask, Paths, __ctl: ctl };
});

type Ctl = {
  files: Map<string, { size: number; sha: string }>;
  dirs: Set<string>;
  next: { sha: string; fail: boolean; hang: boolean; failTimes: number };
  created: number;
  restored: number;
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ctl = (require('expo-file-system') as { __ctl: Ctl }).__ctl;

const MODEL = modelById('qwen3.5-0.8b-q4_0')!;
const PATH = `file:///docs/models/${MODEL.fileName}`;

beforeEach(() => {
  __resetForTests();
  ctl.files.clear();
  ctl.dirs.clear();
  ctl.next = { sha: MODEL.sha256, fail: false, hang: false, failTimes: 0 };
  __setRetryDelaysForTests([0, 0]);
  ctl.created = 0;
  ctl.restored = 0;
  slmStore.set(INITIAL_SLM_STATE);
});

describe('modelStore', () => {
  it('downloads, verifies and becomes ready', async () => {
    await startDownload(MODEL.id);
    const s = slmStore.get();
    expect(s).toMatchObject({ selectedId: MODEL.id, status: 'ready', bytesDone: MODEL.bytes, bytesTotal: MODEL.bytes });
    expect(s.verifiedAt).toEqual(expect.any(String));
    expect(modelPath()).toBe(PATH);
    const span = recentSpans().filter((x) => x.name === 'slm.download').at(-1)!;
    expect(span.ok).toBe(true);
    expect(span.attributes).toEqual({ 'model.id': MODEL.id });
  });

  it('checksum mismatch → failed and file deleted', async () => {
    ctl.next.sha = 'deadbeef';
    await startDownload(MODEL.id);
    expect(slmStore.get()).toMatchObject({ status: 'failed', error: 'checksum' });
    expect(ctl.files.has(PATH)).toBe(false);
    expect(modelPath()).toBeNull();
    const span = recentSpans().filter((x) => x.name === 'slm.download').at(-1)!;
    expect(span.ok).toBe(false);
    expect(Object.keys(span.attributes).sort()).toEqual(['error.type', 'model.id']);
  });

  it('network error → failed with a short code', async () => {
    ctl.next.fail = true;
    await startDownload(MODEL.id);
    expect(slmStore.get()).toMatchObject({ status: 'failed', error: 'network' });
  });

  it('pause saves resume state; after an app restart resume continues from it', async () => {
    ctl.next.hang = true;
    const started = startDownload(MODEL.id);
    await Promise.resolve();
    expect(slmStore.get().status).toBe('downloading');
    await pauseDownload();
    await started;
    const paused = slmStore.get();
    expect(paused.status).toBe('paused');
    expect(JSON.parse(paused.resumeState!)).toMatchObject({ fileUri: PATH, resumeData: 'opaque' });

    // App killed: the live task is gone, only the persisted state remains.
    __resetForTests();
    verifyInstalled();
    expect(slmStore.get().status).toBe('paused');
    ctl.next.hang = false;
    await resumeDownload();
    expect(ctl.restored).toBe(1);
    expect(ctl.created).toBe(1);
    expect(slmStore.get()).toMatchObject({ status: 'ready', resumeState: undefined });
  });

  it('a download killed without pause shows as paused and restarts on resume', async () => {
    slmStore.set({ ...INITIAL_SLM_STATE, selectedId: MODEL.id, status: 'downloading', bytesTotal: MODEL.bytes });
    verifyInstalled();
    expect(slmStore.get().status).toBe('paused');
    await resumeDownload();
    expect(ctl.created).toBe(1);
    expect(slmStore.get().status).toBe('ready');
  });

  it('a complete file already on disk skips the download', async () => {
    ctl.dirs.add('file:///docs/models');
    ctl.files.set(PATH, { size: MODEL.bytes, sha: MODEL.sha256 });
    await startDownload(MODEL.id);
    expect(ctl.created).toBe(0);
    expect(slmStore.get().status).toBe('ready');
  });

  it('a partial file on disk is replaced by a fresh download', async () => {
    ctl.dirs.add('file:///docs/models');
    ctl.files.set(PATH, { size: 10, sha: 'x' });
    await startDownload(MODEL.id);
    expect(ctl.created).toBe(1);
    expect(slmStore.get().status).toBe('ready');
  });

  it('delete removes the file and resets the state', async () => {
    await startDownload(MODEL.id);
    chooseTemplateOnly();
    deleteModel();
    expect(ctl.files.has(PATH)).toBe(false);
    expect(slmStore.get()).toEqual({ ...INITIAL_SLM_STATE, templateOnly: false });
  });

  it('cancel stops the download, removes the partial file and resets', async () => {
    ctl.next.hang = true;
    chooseTemplateOnly();
    const started = startDownload(MODEL.id);
    ctl.files.set(PATH, { size: 10, sha: 'x' });
    cancelDownload();
    await started;
    expect(ctl.files.has(PATH)).toBe(false);
    expect(slmStore.get()).toEqual({ ...INITIAL_SLM_STATE, templateOnly: false });
  });

  it('chooseTemplateOnly sets the flag', () => {
    chooseTemplateOnly();
    expect(slmStore.get().templateOnly).toBe(true);
  });

  it('verifyInstalled resets a ready model whose file is missing', async () => {
    await startDownload(MODEL.id);
    ctl.files.delete(PATH);
    verifyInstalled();
    expect(slmStore.get().status).toBe('none');
    expect(slmStore.get().selectedId).toBeNull();
  });

  it('deleteAllModels removes every model file', async () => {
    await startDownload(MODEL.id);
    ctl.files.set('file:///docs/models/other.gguf', { size: 1, sha: 'y' });
    deleteAllModels();
    expect([...ctl.files.keys()].filter((k) => k.includes('/models/'))).toEqual([]);
  });

  describe('Android: a dropped connection resumes from the partial file', () => {
    it('retries with a Range resume and still becomes ready', async () => {
      asAndroid();
      ctl.next.failTimes = 2;
      await startDownload(MODEL.id);
      expect(ctl.created).toBe(1);
      expect(ctl.restored).toBe(2);
      expect(slmStore.get()).toMatchObject({ status: 'ready', errorDetail: undefined });
    });

    it('after the last retry it fails with resume data, and Retry continues instead of restarting', async () => {
      asAndroid();
      ctl.next.failTimes = 3; // 1 try + 2 retries
      await startDownload(MODEL.id);
      const failed = slmStore.get();
      expect(failed).toMatchObject({ status: 'failed', error: 'network', errorDetail: 'timeout' });
      expect(JSON.parse(failed.resumeState!)).toMatchObject({ fileUri: PATH, resumeData: '100' });

      await resumeDownload();
      expect(ctl.created).toBe(1);
      expect(slmStore.get().status).toBe('ready');
    });

    it('Download with a partial file on disk continues it', async () => {
      asAndroid();
      ctl.dirs.add('file:///docs/models');
      ctl.files.set(PATH, { size: 10, sha: 'x' });
      await startDownload(MODEL.id);
      expect(ctl.created).toBe(0);
      expect(ctl.restored).toBe(1);
      expect(slmStore.get().status).toBe('ready');
    });
  });
});
