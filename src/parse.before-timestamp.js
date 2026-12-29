// Line format (one request per line):
// <timestamp> <requestId> "<METHOD> <path> HTTP/1.1" <status> "<user agent>" <latencyMs>
const BOT = /bot|crawler|spider/gi;

function parseTimestamp(raw) {
  // Edge proxies write UTC.
  const iso = raw.endsWith('Z') ? raw : `${raw.slice(0, 19)}Z`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseLine(line) {
  const m = line.trim().match(/^(\S+) (\S+) "(\S+) (\S+) HTTP\/1\.1" (\d{3}) "([^"]*)" (\d+)$/);
  if (!m) return null;
  const [, rawTime, requestId, method, path, status, userAgent, latency] = m;
  const time = parseTimestamp(rawTime);
  if (!time) return null;
  return { time, requestId, method, path, status: Number(status), userAgent, latencyMs: Number(latency) };
}

function isBot(userAgent) {
  return BOT.test(userAgent);
}

module.exports = { parseLine, isBot, parseTimestamp };
