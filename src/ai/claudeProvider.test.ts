import { transparencyLog } from '@/data/transparencyLog';
import * as sanitizer from '@/domain/sanitizer';

import { ClaudeProvider, ProxyError, SanitizerBlockedError } from './claudeProvider';
import type { CompletionRequest } from './coachModel';
import { getCoachModel, setCloudModelForTests, TemplateModel, GERMAN_MARKER } from './modelRegistry';

const req: CompletionRequest = {
  skill: 'coach_chat',
  system: 'sys',
  messages: [{ role: 'user', content: 'hi' }],
  maxTokens: 1024,
};

const json = (status: number, body: unknown) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);

beforeEach(() => {
  transparencyLog.reset();
  jest.restoreAllMocks();
});

describe('ClaudeProvider', () => {
  it('sanitizes, logs the outbound row, posts and delivers the reply once through onToken', async () => {
    const fetchMock = jest.fn((_url: string, _init?: RequestInit) =>
      json(200, { text: 'Keep it easy.', inputTokens: 10, outputTokens: 4 }),
    );
    const p = new ClaudeProvider('http://proxy:8787/', fetchMock as unknown as typeof fetch);
    const onToken = jest.fn();
    const out = await p.complete({ ...req, onToken });

    expect(out).toMatchObject({ text: 'Keep it easy.', provider: 'claude', inputTokens: 10, outputTokens: 4 });
    expect(onToken).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://proxy:8787/v1/complete');
    const sent = JSON.parse(String(init?.body));
    expect(sent).toEqual({ skill: 'coach_chat', system: 'sys', messages: req.messages, maxTokens: 1024 });
    expect(sent.onToken).toBeUndefined();

    const rows = transparencyLog.get();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ endpoint: 'claude_proxy', purpose: 'coach_chat', personalFieldsOut: 0, blocked: false });
  });

  it('throws without a network call when the sanitizer blocks, and still logs the blocked row', async () => {
    jest.spyOn(sanitizer, 'sanitizeForCloud').mockReturnValue({ request: req, fieldsOut: ['name'], personalFieldsOut: 1, blocked: true });
    const fetchMock = jest.fn();
    const p = new ClaudeProvider('http://proxy:8787', fetchMock as unknown as typeof fetch);
    await expect(p.complete(req)).rejects.toBeInstanceOf(SanitizerBlockedError);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(transparencyLog.get()[0]).toMatchObject({ blocked: true, personalFieldsOut: 1 });
  });

  it('throws ProxyError on a non-2xx response', async () => {
    const p = new ClaudeProvider('http://proxy:8787', (() => json(502, { error: 'refusal' })) as unknown as typeof fetch);
    await expect(p.complete(req)).rejects.toBeInstanceOf(ProxyError);
  });

  it('isAvailable: true only for a healthy proxy, false without a URL or on error', async () => {
    expect(await new ClaudeProvider('http://p', (() => json(200, { ok: true })) as unknown as typeof fetch).isAvailable()).toBe(true);
    expect(await new ClaudeProvider('http://p', (() => json(503, { ok: false })) as unknown as typeof fetch).isAvailable()).toBe(false);
    expect(await new ClaudeProvider('http://p', (() => Promise.reject(new Error('net'))) as unknown as typeof fetch).isAvailable()).toBe(false);
    expect(await new ClaudeProvider('', jest.fn() as unknown as typeof fetch).isAvailable()).toBe(false);
  });
});

describe('modelRegistry', () => {
  afterEach(() => setCloudModelForTests());

  it('returns Claude when available, the template otherwise, and caches availability for 30 s', async () => {
    let up = true;
    const isAvailable = jest.fn(async () => up);
    const cloud = { id: 'claude' as const, isAvailable, complete: jest.fn() };
    setCloudModelForTests(cloud);

    expect((await getCoachModel(1_000)).id).toBe('claude');
    up = false;
    expect((await getCoachModel(20_000)).id).toBe('claude'); // cached
    expect((await getCoachModel(32_000)).id).toBe('template'); // re-probed
    expect(isAvailable).toHaveBeenCalledTimes(2);
  });

  it('TemplateModel answers in German when the prompt says so, with no numbers', async () => {
    const t = new TemplateModel();
    const de = await t.complete({ ...req, system: `x\n${GERMAN_MARKER}` });
    expect(de.text).toMatch(/offline/);
    expect(de.text).toMatch(/Dein Plan/);
    expect(de.text).not.toMatch(/\d/);
    expect((await t.complete(req)).provider).toBe('template');
  });
});
