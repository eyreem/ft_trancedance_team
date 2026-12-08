import { createServer, get } from 'node:http';

const project = process.env.BOOKIT_MONITORING_PROJECT;
if (!project) throw new Error('BOOKIT_MONITORING_PROJECT is required');

const projectLabel = 'com.docker.compose.project';
const serviceLabel = 'com.docker.compose.service';
const list = new URLSearchParams({ all: '1', filters: JSON.stringify({ label: [`${projectLabel}=${project}`] }) });

// Only these fixed, read-only requests are made. Incoming HTTP requests never reach Docker.
function dockerGet(path, signal) {
  return new Promise((resolve, reject) => {
    const request = get({
      socketPath: '/run/docker.sock', path, signal,
    }, async (response) => {
      try {
        if (response.statusCode !== 200) throw new Error(`Docker API returned ${response.statusCode}`);
        const chunks = [];
        for await (const chunk of response) chunks.push(chunk);
        resolve(JSON.parse(Buffer.concat(chunks)));
      } catch (error) {
        response.destroy();
        reject(error);
      }
    });
    request.on('error', reject);
  });
}

const metricTypes = {
  running: 'gauge',
  last_seen_timestamp_seconds: 'gauge',
  stats_available: 'gauge',
  cpu_usage_seconds_total: 'counter',
  memory_usage_bytes: 'gauge',
  memory_limit_bytes: 'gauge',
  network_receive_bytes_total: 'counter',
  network_transmit_bytes_total: 'counter',
  io_read_bytes_total: 'counter',
  io_write_bytes_total: 'counter',
};

const prefix = 'bookit_container_';
const header = Object.entries(metricTypes).map(([name, type]) => `# TYPE ${prefix}${name} ${type}`);

function escapeLabel(value) {
  return value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll('"', '\\"');
}

async function containerMetrics(container, observedAt, signal) {
  const labels = {
    project,
    service: container.Labels[serviceLabel],
    container: container.Names[0]?.replace(/^\//, '') || container.Id.slice(0, 12),
    container_id: container.Id.slice(0, 12),
  };
  const labelText = Object.entries(labels).map(([key, value]) => `${key}="${escapeLabel(value)}"`).join(',');
  const values = { running: Number(container.State === 'running') };
  if (values.running) {
    values.last_seen_timestamp_seconds = observedAt;
    const stats = await dockerGet(`/containers/${container.Id}/stats?stream=false&one-shot=true`, signal).catch(() => null);
    values.stats_available = Number(Boolean(stats?.read && Date.parse(stats.read) > 0));
    if (values.stats_available) {
      const cpu = stats.cpu_stats?.cpu_usage?.total_usage;
      if (cpu > 0) values.cpu_usage_seconds_total = cpu / 1e9;

      const memory = stats.memory_stats;
      if (memory?.usage > 0) {
        values.memory_usage_bytes = memory.usage;
        // The stats limit falls back to host RAM for uncapped containers. Inspect the configured cap.
        const info = await dockerGet(`/containers/${container.Id}/json`, signal).catch(() => null);
        if (info?.HostConfig?.Memory > 0 && memory.limit > 0) {
          values.memory_limit_bytes = info.HostConfig.Memory;
        }
      }

      const interfaces = Object.values(stats.networks ?? {});
      if (interfaces.length && interfaces.every(({ rx_bytes }) => Number.isFinite(rx_bytes))) {
        values.network_receive_bytes_total = interfaces.reduce((sum, item) => sum + item.rx_bytes, 0);
      }
      if (interfaces.length && interfaces.every(({ tx_bytes }) => Number.isFinite(tx_bytes))) {
        values.network_transmit_bytes_total = interfaces.reduce((sum, item) => sum + item.tx_bytes, 0);
      }

      const io = stats.blkio_stats?.io_service_bytes_recursive ?? [];
      for (const direction of ['read', 'write']) {
        const counters = io.filter(({ op, value }) => op?.toLowerCase() === direction && Number.isFinite(value));
        if (counters.length) values[`io_${direction}_bytes_total`] = counters.reduce((sum, item) => sum + item.value, 0);
      }
    }
  }
  return Object.entries(values).map(([name, value]) => `${prefix}${name}{${labelText}} ${value}`);
}

async function collect() {
  const signal = AbortSignal.timeout(8000);
  const containers = await dockerGet(`/containers/json?${list}`, signal);
  const observedAt = Math.floor(Date.now() / 1000);
  const included = containers.filter(({ Id, Labels }) => /^[a-f0-9]{64}$/.test(Id)
    && Labels?.[projectLabel] === project && Labels[serviceLabel]
    && Labels['com.docker.compose.oneoff']?.toLowerCase() !== 'true'
    && Labels['bookit.monitoring.exclude'] !== 'true');
  const samples = await Promise.all(included.map((container) => containerMetrics(container, observedAt, signal)));
  return [...header, ...samples.flat(), ''].join('\n');
}

let scrape;
createServer(async (request, response) => {
  if (request.method !== 'GET' || request.url !== '/metrics') {
    response.writeHead(404).end();
    return;
  }
  scrape ??= collect().finally(() => { scrape = undefined; });
  try {
    const metrics = await scrape;
    response.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' }).end(metrics);
  } catch (error) {
    console.error(`Docker metrics collection failed: ${error.message}`);
    response.writeHead(503).end('Docker metrics unavailable\n');
  }
}).listen(9400, '0.0.0.0');
