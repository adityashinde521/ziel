# Telemetry: local collector

Ziel records spans through `src/telemetry/span.ts`. Attributes are enums, counts and timings only,
filtered by `src/telemetry/allowlist.ts` (a unit test enforces it). Export is **off** unless
`EXPO_PUBLIC_OTLP_URL` is set at bundle time, so release builds without it send nothing.

The exporter (`src/telemetry/otel.ts`) is a small fetch-based OTLP/HTTP JSON client: batches of up to
32 spans, sent every 5 s or when full. Each POST adds one row to the transparency log (endpoint `otlp`),
so it shows on the You screen next to the Claude requests.

## 1. Start Jaeger

```bash
docker compose -f docs/telemetry/docker-compose.yml up -d
```

UI: http://localhost:16686 (service `ziel-android`). Stop with `docker compose -f docs/telemetry/docker-compose.yml down`.

## 2. Point the app at it

Either over USB (simplest, works on any network):

```bash
adb reverse tcp:4318 tcp:4318
EXPO_PUBLIC_OTLP_URL=http://localhost:4318/v1/traces npx expo start
```

or over Wi-Fi with your computer's LAN IP:

```bash
EXPO_PUBLIC_OTLP_URL=http://<LAN-IP>:4318/v1/traces npx expo start
```

On Windows PowerShell: `$env:EXPO_PUBLIC_OTLP_URL="http://localhost:4318/v1/traces"; npx expo start`.
You can also put the line in `.env.local` (not committed). `EXPO_PUBLIC_*` values are inlined at
bundle time: restart Metro with `--clear` after changing it.

Plain `http://` to a LAN IP needs cleartext traffic, which Android allows in debug builds. `localhost`
via `adb reverse` is the safer default.

## 3. Check

Use the app (check-in, chat), wait ~5 s, then search service `ziel-android` in Jaeger. Every span's
tags must be keys from `ATTRIBUTE_ALLOWLIST`; the resource carries only `service.name` and `app.version`.
The You screen's Telemetry section shows the same spans from the on-phone ring buffer.

## Notes

- Spans are flat (no parent/child): `SpanRecord` carries no context. One trace id per span.
- If the collector is unreachable the batch is dropped; telemetry never blocks or retries.
- Production collector (SigNoz / Grafana Tempo, EU) is a later step; only the URL changes.
