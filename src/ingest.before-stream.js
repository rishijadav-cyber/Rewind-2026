const { parseLine, isBot } = require('./parse');

const store = { requests: [], rejected: 0, bots: 0 };

function reset() {
  store.requests = [];
  store.rejected = 0;
  store.bots = 0;
}

function ingestLine(line) {
  if (!line.trim()) return;
  const parsed = parseLine(line);
  if (!parsed) {
    store.rejected += 1;
    return;
  }
  if (isBot(parsed.userAgent)) {
    store.bots += 1;
    return;
  }
  store.requests.push(parsed);
}

// Streams can be hundreds of MB, so process them chunk by chunk.
function ingestStream(stream) {
  return new Promise((resolve, reject) => {
    const before = store.requests.length;
    stream.on('data', (chunk) => {
      for (const line of chunk.toString('utf8').split('\n')) ingestLine(line);
    });
    stream.on('end', () => resolve({ accepted: store.requests.length - before, rejected: store.rejected, bots: store.bots }));
    stream.on('error', reject);
  });
}

module.exports = { store, reset, ingestStream, ingestLine };
