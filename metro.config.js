// Learn more: https://docs.expo.dev/guides/customizing-metro
const http = require('node:http');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/**
 * DEV ONLY — Claude test oracle for the iPhone in Expo Go (src/ai/oracle.ts).
 * The phone already reaches this dev server (LAN or the Expo tunnel), so requests to /__oracle/* are forwarded to
 * the local proxy (`npm run proxy`, default 127.0.0.1:8787). This never ships: release builds have no dev server.
 */
const ORACLE_ROUTE = '/__oracle';
const PROXY_PORT = Number(process.env.ZIEL_PROXY_PORT ?? process.env.PORT_PROXY ?? 8787);

function forwardToProxy(req, res) {
  const path = req.url.slice(ORACLE_ROUTE.length) || '/';
  const upstream = http.request(
    { host: '127.0.0.1', port: PROXY_PORT, method: req.method, path, headers: { ...req.headers, host: `127.0.0.1:${PROXY_PORT}` } },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on('error', () => {
    res.writeHead(503, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'proxy_not_running' }));
  });
  req.pipe(upstream);
}

const previousEnhance = config.server?.enhanceMiddleware;
config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware, server) => {
    const base = previousEnhance ? previousEnhance(metroMiddleware, server) : metroMiddleware;
    return (req, res, next) => {
      if (req.url && (req.url === ORACLE_ROUTE || req.url.startsWith(`${ORACLE_ROUTE}/`))) return forwardToProxy(req, res);
      return base(req, res, next);
    };
  },
};

module.exports = config;
