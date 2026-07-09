import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getNextRunAt, readSnapshot, refreshSnapshot } from './refreshEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const port = Number(process.env.PORT || 4007);
const refreshTime = process.env.REFRESH_TIME || '08:00';
const basePath = (() => {
  const raw = process.env.BASE_PATH || process.env.VITE_BASE_PATH || '/properties.POC/';
  if (!raw || raw === '/') return '/';
  return raw.startsWith('/') ? (raw.endsWith('/') ? raw : `${raw}/`) : `/${raw.replace(/^\/+/, '').replace(/\/+$/, '')}/`;
})();

let refreshInFlight = null;
let timer = null;

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function contentTypeFor(filePath) {
  switch (path.extname(filePath)) {
    case '.html':
      return 'text/html; charset=utf-8';
    case '.css':
      return 'text/css; charset=utf-8';
    case '.js':
      return 'text/javascript; charset=utf-8';
    case '.json':
      return 'application/json; charset=utf-8';
    case '.svg':
      return 'image/svg+xml';
    case '.png':
      return 'image/png';
    default:
      return 'application/octet-stream';
  }
}

async function sendFile(res, filePath) {
  const data = await fs.readFile(filePath);
  res.writeHead(200, { 'content-type': contentTypeFor(filePath) });
  res.end(data);
}

function safeJoin(baseDir, requestPath) {
  const normalized = path.normalize(requestPath).replace(/^([/\\])+/, '');
  return path.join(baseDir, normalized);
}

function stripBasePath(pathname) {
  if (basePath === '/' || pathname === basePath.slice(0, -1)) {
    return pathname === basePath.slice(0, -1) ? '/' : pathname;
  }
  return pathname.startsWith(basePath) ? pathname.slice(basePath.length - 1) : pathname;
}

async function runRefresh(reason) {
  if (!refreshInFlight) {
    refreshInFlight = refreshSnapshot({ reason }).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

function scheduleNextRefresh() {
  if (timer) clearTimeout(timer);
  const nextRun = getNextRunAt(refreshTime);
  const delay = Math.max(nextRun.getTime() - Date.now(), 1000);
  timer = setTimeout(async () => {
    try {
      await runRefresh('scheduled');
    } catch (error) {
      console.error('[scheduler] refresh failed:', error);
    } finally {
      scheduleNextRefresh();
    }
  }, delay);
  timer.unref?.();
  return nextRun;
}

async function handleRequest(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = stripBasePath(url.pathname);

  if (pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      nextRunAt: getNextRunAt(refreshTime).toISOString(),
      refreshTime,
      timezone: 'Asia/Dubai'
    });
    return;
  }

  if (pathname === '/api/snapshot' && req.method === 'GET') {
    try {
      const snapshot = await readSnapshot();
      sendJson(res, 200, snapshot);
    } catch (error) {
      sendJson(res, 500, { error: error.message });
    }
    return;
  }

  if (pathname === '/api/refresh' && req.method === 'POST') {
    try {
      const snapshot = await runRefresh('manual');
      sendJson(res, 200, snapshot);
    } catch (error) {
      sendJson(res, 500, { error: error.message });
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD, POST' });
    res.end('Method Not Allowed');
    return;
  }

  const requestPath = pathname === '/' ? '/index.html' : pathname;
  const serveRoot = distDir;
  const filePath = safeJoin(serveRoot, requestPath);

  try {
    const stat = await fs.stat(filePath);
    if (stat.isDirectory()) {
      await sendFile(res, path.join(filePath, 'index.html'));
      return;
    }
    await sendFile(res, filePath);
  } catch {
    try {
      await sendFile(res, path.join(distDir, 'index.html'));
      return;
    } catch {
      // fall through to 404
    }
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }
}

console.log('[uae-yield-dashboard] scheduling next refresh');
scheduleNextRefresh();
console.log('[uae-yield-dashboard] refresh schedule initialized');
console.log(
  `[uae-yield-dashboard] starting API on ${port}; daily refresh ${refreshTime} Asia/Dubai`
);

const httpServer = http.createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error('[server] request failed:', error);
    sendJson(res, 500, { error: error.message || 'Server error' });
  });
});

httpServer.listen(port, '0.0.0.0', () => {
  console.log(
    `[uae-yield-dashboard] API running at http://0.0.0.0:${port}; daily refresh ${refreshTime} Asia/Dubai`
  );
});

globalThis.uaeYieldDashboardServer = httpServer;
