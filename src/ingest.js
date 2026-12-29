const { StringDecoder } = require('string_decoder');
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
// A line can span two chunks, so keep the unfinished tail and decode UTF-8 safely.
function ingestStream(stream) {
  return new Promise((resolve, reject) => {
    const before = store.requests.length;
    const decoder = new StringDecoder('utf8');
    let carry = '';
    stream.on('data', (chunk) => {
      const lines = (carry + decoder.write(chunk)).split('\n');
      carry = lines.pop();
      for (const line of lines) ingestLine(line);
    });
    stream.on('end', () => {
      ingestLine(carry + decoder.end());
      resolve({ accepted: store.requests.length - before, rejected: store.rejected, bots: store.bots });
    });
    stream.on('error', reject);
  });
}

module.exports = { store, reset, ingestStream, ingestLine };
