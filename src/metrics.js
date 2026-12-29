const BASELINE_HOURS = 6;
const Z_THRESHOLD = 3;

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil(Math.round(p * 100) * sorted.length / 100);
  return sorted[Math.max(0, rank - 1)];
}

function hourKey(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:00Z`;
}


function routeOf(path) {
  return path
    .split('?')[0]
    .split('/')
    .map(segment => /^\d+$/.test(segment) ? ':id' : segment)
    .join('/');
}


function isError(status) {
  return status >= 500;
}

function mean(values) {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values) {
  const m = mean(values);
  return Math.sqrt(values.reduce((acc, v) => acc + (v - m) ** 2, 0) / values.length);
}

function compute(requests) {
  const byHour = new Map();
  const routes = new Map();
  const latencies = [];
  let errors = 0;

  for (const r of requests) {
    const key = hourKey(r.time);
    if (!byHour.has(key)) byHour.set(key, { hour: key, requests: 0, errors: 0, latencies: [] });
    const bucket = byHour.get(key);
    bucket.requests += 1;
    bucket.latencies.push(r.latencyMs);
    latencies.push(r.latencyMs);
    if (isError(r.status)) {
      bucket.errors += 1;
      errors += 1;
    }
    const route = `${r.method} ${routeOf(r.path)}`;
    routes.set(route, (routes.get(route) || 0) + 1);
  }

  // Fill every hour between the first and last hour with traffic (spec section 3).
  const hourly = [];
  const keys = [...byHour.keys()].sort();
  if (keys.length) {
    const cursor = new Date(keys[0]);
    const last = new Date(keys[keys.length - 1]);
    for (; cursor <= last; cursor.setUTCHours(cursor.getUTCHours() + 1)) {
      const key = hourKey(cursor);
      const bucket = byHour.get(key) || { hour: key, requests: 0, errors: 0, latencies: [] };
      const { latencies: values, ...rest } = bucket;
      hourly.push({ ...rest, p95LatencyMs: percentile(values, 0.95) });
    }
  }

  const anomalies = [];
  for (let i = BASELINE_HOURS; i < hourly.length; i += 1) {
    const window = hourly.slice(i - BASELINE_HOURS, i).map((h) => h.requests);
    const sd = stdDev(window);
    if (sd > 0 && (hourly[i].requests - mean(window)) / sd > Z_THRESHOLD) anomalies.push(hourly[i].hour);
  }

  const topRoutes = [...routes.entries()]
    .map(([route, count]) => ({ route, count }))
    .sort((a, b) => b.count - a.count || a.route.localeCompare(b.route))
    .slice(0, 8);

  return {
    totalRequests: requests.length,
    errorRate: requests.length ? Number((errors / requests.length).toFixed(4)) : 0,
    p95LatencyMs: percentile(latencies, 0.95),
    hourly,
    topRoutes,
    anomalies,
  };
}

module.exports = { compute, percentile, hourKey, routeOf, isError };
