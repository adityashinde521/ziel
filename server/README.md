# Claude proxy (dev and pilot only)

`claude-proxy.mjs` is a dependency-free Node server (Node 18+) that holds the Anthropic API key so it never ships in the app. The app calls it through `src/ai/claudeProvider.ts`, and only after `sanitizeForCloud` has run. Every request is also written to the transparency log on the phone.

## Run

```bash
# macOS / Linux / Git Bash
ANTHROPIC_API_KEY=sk-ant-... npm run proxy

# PowerShell
$env:ANTHROPIC_API_KEY = "sk-ant-..."; npm run proxy
```

It listens on `0.0.0.0:8787`.

| Env | Default | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | required | Without it, `/health` returns 503 and the app falls back to the offline template |
| `ZIEL_CLAUDE_MODEL` | `claude-sonnet-5-5` | Model id |
| `ZIEL_CLAUDE_EFFORT` | `low` | `output_config.effort` (chat replies are short) |
| `ZIEL_CLAUDE_FALLBACKS` | on | `off` removes `fallbacks: "default"` and the `server-side-fallback-2026-07-01` beta header |
| `PORT` | `8787` | |
| `ANTHROPIC_BASE_URL` | `https://api.anthropic.com` | For tests against a mock upstream |

Endpoints:

- `GET /health` returns `200 {ok:true, model}` when a key is set, `503` otherwise.
- `POST /v1/complete {skill, system, messages, schema?, maxTokens?}` returns `{text, json?, inputTokens, outputTokens, model}`. When `schema` is set, the proxy sends `output_config.format = {type: "json_schema", schema}` and parses the JSON. A refusal (`stop_reason: "refusal"`) or an upstream error comes back as `502`. Bodies over 32 KB get `413`.

The proxy logs only route, skill, status, timings and token counts. It never logs message text, system prompts or schemas. CORS is open for dev.

## How the phone reaches it

Set `EXPO_PUBLIC_CLAUDE_PROXY_URL` in `.env` (copy `.env.example`), then restart Metro, because Expo inlines `EXPO_PUBLIC_*` values at bundle time.

- **USB (recommended):** `adb reverse tcp:8787 tcp:8787`, then keep `EXPO_PUBLIC_CLAUDE_PROXY_URL=http://localhost:8787`. Run it again after you reconnect the phone.
- **Same Wi-Fi:** use the laptop's LAN IP, for example `EXPO_PUBLIC_CLAUDE_PROXY_URL=http://192.168.1.20:8787`. Allow port 8787 through the firewall. Android blocks cleartext HTTP in release builds; dev builds allow it.
- **Android emulator:** `http://10.0.2.2:8787`.

If the proxy can't be reached (no key, flight mode, wrong URL), the chat shows "Offline template" replies. The safety screen does not depend on the proxy.

**Security:** anyone who can reach port 8787 can spend your key. Run it only on a trusted network, and stop it after the demo.

## Lexicon port

`port-lexicon.mjs` regenerates `assets/pack/safety_lexicon.json` from `docs/reference/ziel/SafetyLexicon.swift`:

```bash
node server/port-lexicon.mjs          # write
node server/port-lexicon.mjs --check  # CI: fail if the JSON is stale
```

The `PATCHES` table in the script lists every deviation from the Swift source and the reason for it.
