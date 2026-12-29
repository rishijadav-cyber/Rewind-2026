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
  const parts = line.trim().split(' ');
  if (parts.length < 8) return null;
  const time = parseTimestamp(parts[0]);
  const method = parts[2].replace('"', '');
  const path = parts[3];
  const status = Number(parts[5]);
  const userAgent = line.slice(line.indexOf('"', line.indexOf(parts[5])) + 1, line.lastIndexOf('"'));
  const latencyMs = Number(parts[7]);
  if (!time || !Number.isInteger(status) || Number.isNaN(latencyMs)) return null;
  return { time, requestId: parts[1], method, path, status, userAgent, latencyMs };
}

function isBot(userAgent) {
  return BOT.test(userAgent);
}

module.exports = { parseLine, isBot, parseTimestamp };
