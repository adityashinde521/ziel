#!/usr/bin/env node
/**
 * Claude proxy for dev and pilot (plan Part 3/4). Dependency-free: node:http + global fetch (Node ≥ 18).
 * Holds ANTHROPIC_API_KEY so the key never ships in the app. The app sends only sanitized payloads
 * (src/domain/sanitizer.ts); this server logs counts and timings only, never bodies.
 *
 *   GET  /health          → 200 {ok:true, model} when a key is configured, 503 otherwise
 *   POST /v1/complete     {skill, system, messages, schema?, maxTokens?}
 *                         → {text, json?, inputTokens, outputTokens, model}
 *
 * Env: ANTHROPIC_API_KEY (required), ZIEL_CLAUDE_MODEL (default claude-sonnet-5-5), PORT (8787),
 *      ZIEL_CLAUDE_EFFORT (default low), ZIEL_CLAUDE_FALLBACKS ("off" disables server-side refusal fallbacks),
 *      ANTHROPIC_BASE_URL (default https://api.anthropic.com; for tests).
 */
import { Buffer } from 'node:buffer';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/*
 * Backends:
 *   api  Messages API with ANTHROPIC_API_KEY (pilot with real users needs this).
 *   cli  Claude Code headless (`claude -p`) on the developer's own login (Pro/Max subscription).
 *        For the developer's personal smoke tests only, never for other people's traffic.
 *        Runs in an empty temp dir with tools, MCP and project settings off, no session saved.
 * ZIEL_CLAUDE_BACKEND=api|cli; default: api when ANTHROPIC_API_KEY is set, else cli.
 */
const BACKEND = process.env.ZIEL_CLAUDE_BACKEND ?? (process.env.ANTHROPIC_API_KEY ? 'api' : 'cli');
const CLAUDE_BIN = process.env.ZIEL_CLAUDE_BIN ?? 'claude';
const CLI_MODEL = process.env.ZIEL_CLAUDE_CLI_MODEL ?? 'sonnet';
let cliOk;
let cliCwd;

const PORT = Number(process.env.PORT ?? 8787);
const MODEL = process.env.ZIEL_CLAUDE_MODEL ?? 'claude-sonnet-5-5';
const EFFORT = process.env.ZIEL_CLAUDE_EFFORT ?? 'low';
const FALLBACKS = process.env.ZIEL_CLAUDE_FALLBACKS !== 'off';
const BASE_URL = (process.env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com').replace(/\/$/, '');
const API_VERSION = '2026-10-21';
const MAX_BODY = 32 * 1024;
const UPSTREAM_TIMEOUT_MS = 14_000;
const SKILLS = new Set(['today_decision', 'life_happened', 'session_fuel', 'coach_chat']);

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', ...CORS });
  res.end(JSON.stringify(body));
}

/** Counts and timings only. Never message text, system prompts or schemas. */
function log(fields) {
  const line = Object.entries(fields)
    .map(([k, v]) => `${k}=${v}`)
    .join(' ');
  console.log(`[proxy] ${new Date().toISOString()} ${line}`);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] ?? 0);
    if (declared > MAX_BODY) return reject(Object.assign(new Error('too_large'), { status: 413 }));
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('too_large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function validate(body) {
  if (!body || typeof body !== 'object') return 'body';
  if (!SKILLS.has(body.skill)) return 'skill';
  if (typeof body.system !== 'string') return 'system';
  if (!Array.isArray(body.messages) || body.messages.length === 0) return 'messages';
  for (const m of body.messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') return 'messages';
  }
  if (body.messages[0].role !== 'user') return 'messages';
  if (body.schema !== undefined && (typeof body.schema !== 'object' || body.schema === null)) return 'schema';
  if (body.maxTokens !== undefined && !Number.isFinite(body.maxTokens)) return 'maxTokens';
  return null;
}

async function complete(body) {
  const maxTokens = Math.min(Math.max(Math.round(body.maxTokens ?? 1024), 256), 4096);
  const outputConfig = { effort: EFFORT };
  if (body.schema) outputConfig.format = { type: 'json_schema', schema: body.schema };

  const payload = {
    model: MODEL,
    max_tokens: maxTokens,
    system: body.system,
    messages: body.messages.map((m) => ({ role: m.role, content: m.content })),
    output_config: outputConfig,
  };
  const headers = {
    'content-type': 'application/json',
    'x-api-key': process.env.ANTHROPIC_API_KEY,
    'anthropic-version': API_VERSION,
  };
  if (FALLBACKS) {
    payload.fallbacks = 'default';
    headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(`${BASE_URL}/v1/messages`, { method: 'POST', headers, body: JSON.stringify(payload), signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error('upstream'), { status: 502, upstreamStatus: res.status, errorType: data?.error?.type ?? 'unknown' });
  }
  if (data.stop_reason === 'refusal') {
    throw Object.assign(new Error('refusal'), { status: 502, errorType: 'refusal' });
  }
  const text = (data.content ?? [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
  const out = {
    text,
    inputTokens: data.usage?.input_tokens ?? 0,
    outputTokens: data.usage?.output_tokens ?? 0,
    model: data.model ?? MODEL,
    stopReason: data.stop_reason,
  };
  if (body.schema) {
    try {
      out.json = JSON.parse(text);
    } catch {
      throw Object.assign(new Error('bad_json'), { status: 502, errorType: 'bad_json' });
    }
  }
  return out;
}

function cliAvailable() {
  if (cliOk === undefined) {
    const r = spawnSync(CLAUDE_BIN, ['--version'], { encoding: 'utf8', timeout: 10_000 });
    cliOk = r.status === 0;
  }
  return cliOk;
}

function backendReady() {
  return BACKEND === 'api' ? Boolean(process.env.ANTHROPIC_API_KEY) : cliAvailable();
}

/** The CLI takes one prompt: earlier turns become a short transcript, the last user turn is answered. */
export function renderTranscript(messages) {
  if (messages.length === 1) return messages[0].content;
  const turns = messages.map((m) => `${m.role === 'user' ? 'Athlete' : 'Coach'}: ${m.content}`).join('\n\n');
  return `Conversation so far, oldest first:\n\n${turns}\n\nReply to the athlete's last message only.`;
}

async function completeViaCli(body) {
  cliCwd ??= mkdtempSync(join(tmpdir(), 'ziel-cli-'));
  const args = [
    '-p',
    '--output-format', 'json',
    '--model', CLI_MODEL,
    '--tools', '',
    '--setting-sources', 'local',
    '--strict-mcp-config',
    '--no-session-persistence',
    '--system-prompt', body.system,
  ];
  if (body.schema) args.push('--json-schema', JSON.stringify(body.schema));
  // Never hand an API key to the CLI: this backend must run on the developer's own login.
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;

  const raw = await new Promise((resolve, reject) => {
    const child = spawn(CLAUDE_BIN, args, { cwd: cliCwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(Object.assign(new Error('timeout'), { status: 504, errorType: 'timeout' }));
    }, UPSTREAM_TIMEOUT_MS + 26_000);
    child.stdout.on('data', (d) => (out += d));
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(Object.assign(e, { status: 502, errorType: 'cli_spawn' }));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0 && !out) return reject(Object.assign(new Error('cli'), { status: 502, errorType: `cli_exit_${code}` }));
      resolve(out);
    });
    child.stdin.end(renderTranscript(body.messages));
  });

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Object.assign(new Error('bad_cli_output'), { status: 502, errorType: 'bad_cli_output' });
  }
  if (data.is_error) throw Object.assign(new Error('cli_error'), { status: 502, errorType: data.subtype ?? 'cli_error' });
  const u = data.usage ?? {};
  const model = Object.keys(data.modelUsage ?? {})[0] ?? CLI_MODEL;
  const out = {
    text: String(data.result ?? '').trim(),
    inputTokens: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    outputTokens: u.output_tokens ?? 0,
    model,
    stopReason: data.stop_reason,
  };
  if (body.schema) {
    out.json = data.structured_output;
    if (out.json === undefined) {
      try {
        out.json = JSON.parse(out.text);
      } catch {
        throw Object.assign(new Error('bad_json'), { status: 502, errorType: 'bad_json' });
      }
    }
  }
  return out;
}

export function createProxy() {
  return createServer(async (req, res) => {
    const started = Date.now();
    const url = (req.url ?? '/').split('?')[0];
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, CORS);
        return res.end();
      }
      if (req.method === 'GET' && url === '/health') {
        const ok = backendReady();
        return send(res, ok ? 200 : 503, { ok, backend: BACKEND, model: BACKEND === 'api' ? MODEL : CLI_MODEL });
      }
      if (req.method === 'POST' && url === '/v1/complete') {
        if (!backendReady()) return send(res, 503, { error: BACKEND === 'api' ? 'no_api_key' : 'no_claude_cli' });
        let body;
        try {
          body = JSON.parse(await readBody(req));
        } catch (e) {
          if (e.status === 413) {
            log({ route: 'complete', status: 413, ms: Date.now() - started });
            return send(res, 413, { error: 'too_large', limitBytes: MAX_BODY });
          }
          return send(res, 400, { error: 'invalid_json' });
        }
        const invalid = validate(body);
        if (invalid) {
          log({ route: 'complete', status: 400, invalid, ms: Date.now() - started });
          return send(res, 400, { error: 'invalid_request', field: invalid });
        }
        const out = BACKEND === 'api' ? await complete(body) : await completeViaCli(body);
        log({
          route: 'complete',
          skill: body.skill,
          status: 200,
          ms: Date.now() - started,
          turns: body.messages.length,
          schema: Boolean(body.schema),
          in: out.inputTokens,
          out: out.outputTokens,
          model: out.model,
        });
        return send(res, 200, out);
      }
      return send(res, 404, { error: 'not_found' });
    } catch (e) {
      const status = e.status ?? (e.name === 'AbortError' ? 504 : 500);
      log({ route: url, status, error: e.errorType ?? e.name ?? 'error', upstream: e.upstreamStatus ?? '-', ms: Date.now() - started });
      if (!res.headersSent) send(res, status, { error: e.errorType ?? (status === 504 ? 'timeout' : 'proxy_error') });
    }
  });
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  createProxy().listen(PORT, '0.0.0.0', () => {
    const detail =
      BACKEND === 'api'
        ? `model=${MODEL} effort=${EFFORT} fallbacks=${FALLBACKS} key=${process.env.ANTHROPIC_API_KEY ? 'set' : 'MISSING'}`
        : `model=${CLI_MODEL} claude_cli=${cliAvailable() ? 'ok' : 'MISSING'} (your Claude login; personal testing only)`;
    console.log(`[proxy] listening on :${PORT} backend=${BACKEND} ${detail}`);
  });
}
