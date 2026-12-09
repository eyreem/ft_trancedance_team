import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const probe = 'probe_success{job="bookit-probe"}';
const postgres = 'pg_up{job="postgres"}';
const query = [probe, postgres].map((metric) =>
  `(${metric} and (time() - timestamp(${metric}) < 45))`,
).join(' or ');

const assets = new Map([
  ['/status', ['text/html; charset=utf-8', readFileSync('index.html')]],
  ['/status/status.css', ['text/css; charset=utf-8', readFileSync('status.css')]],
  ['/status/status.js', ['text/javascript; charset=utf-8', readFileSync('status.js')]],
]);
assets.set('/status/', assets.get('/status'));

async function status() {
  const url = new URL('http://prometheus:9090/api/v1/query');
  url.searchParams.set('query', query);
  const values = new Map();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2500) });
    if (response.ok) {
      const body = await response.json();
      for (const item of body.data.result) {
        const key = item.metric.service ?? item.metric.job;
        values.set(key, Number(item.value[1]));
      }
    }
  } catch {
    // Missing, stale and unreachable measurements are displayed as Unknown.
  }
  const state = (key) => {
    const value = values.get(key);
    return value === 1 ? 'operational' : value === 0 ? 'unavailable' : 'unknown';
  };
  const api = state('backend-ready');
  const services = {
    frontend: state('website'),
    backend: api === 'unavailable' && state('backend-live') === 'operational' ? 'degraded' : api,
    database: state('postgres'),
    reservations: state('reservations'),
  };
  const core = [services.frontend, services.backend, services.database];
  let overall = 'operational';
  if (core.includes('unavailable')) overall = 'unavailable';
  else if (core.includes('degraded') || services.reservations === 'unavailable') overall = 'degraded';
  else if (Object.values(services).includes('unknown')) overall = 'unknown';

  return {
    overall,
    services,
    updatedAt: values.size ? new Date().toISOString() : null,
  };
}

// Share a short-lived snapshot between concurrent public requests.
let nextRefresh = 0;
let snapshot;
function currentStatus() {
  const now = Date.now();
  if (now >= nextRefresh) {
    nextRefresh = now + 5000;
    snapshot = status();
  }
  return snapshot;
}

createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  response.setHeader('Cache-Control', 'no-cache');
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' }).end();
    return;
  }
  const path = request.url.split('?')[0];
  if (path === '/status/health') {
    response.writeHead(200).end('ok');
  } else if (path === '/status/data') {
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(await currentStatus()));
  } else if (assets.has(path)) {
    const [type, body] = assets.get(path);
    response.writeHead(200, { 'Content-Type': type }).end(body);
  } else {
    response.writeHead(404).end();
  }
}).listen(8080, '0.0.0.0');

// Private webhook listener. Docker logs are the notification inbox.
createServer(async (request, response) => {
  if (request.method !== 'POST' || request.url !== '/alerts') {
    response.writeHead(404).end();
    return;
  }
  let body = '';
  try {
    request.setEncoding('utf8');
    for await (const chunk of request) {
      body += chunk;
      if (body.length > 131072) {
        response.writeHead(413).end();
        return;
      }
    }

    const { alerts } = JSON.parse(body);
    if (!Array.isArray(alerts)) {
      response.writeHead(400).end();
      return;
    }
    for (const { status, labels, annotations } of alerts) {
      console.log(JSON.stringify({
        time: new Date().toISOString(),
        status,
        alert: labels?.alertname,
        severity: labels?.severity,
        summary: annotations?.summary,
      }));
    }
    response.writeHead(204).end();
  } catch {
    response.writeHead(400).end();
  }
}).listen(8081, '0.0.0.0');
