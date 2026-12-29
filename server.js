const fs = require('fs');
const path = require('path');
const express = require('express');
const ingest = require('./src/ingest');
const { compute } = require('./src/metrics');

const app = express();
const PORT = Number(process.env.PORT) || 4104;
const SAMPLE = process.env.SAMPLE_LOG || path.join(__dirname, 'data', 'sample.log');

app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/metrics', (req, res) => {
  res.json({ ...compute(ingest.store.requests), rejectedLines: ingest.store.rejected, botRequests: ingest.store.bots });
});

app.post('/api/ingest', async (req, res, next) => {
  try {
    if (req.query.replace === '1') ingest.reset();
    res.json(await ingest.ingestStream(req));
  } catch (err) { next(err); }
});

app.post('/api/reset', (req, res) => {
  ingest.reset();
  res.json({ ok: true });
});

app.use((err, req, res, next) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'Internal error' });
});

async function start() {
  if (process.env.SKIP_SAMPLE !== '1' && fs.existsSync(SAMPLE)) {
    const result = await ingest.ingestStream(fs.createReadStream(SAMPLE));
    console.log(`Loaded sample log: ${result.accepted} requests`);
  }
  app.listen(PORT, () => console.log(`OpsPulse listening on http://localhost:${PORT}`));
}

start();
