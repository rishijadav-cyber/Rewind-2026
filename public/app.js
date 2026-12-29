const $ = (sel) => document.querySelector(sel);

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function render(m) {
  $('#total').textContent = m.totalRequests.toLocaleString('en-US');
  $('#errors').textContent = `${(m.errorRate * 100).toFixed(2)}%`;
  $('#p95').textContent = `${m.p95LatencyMs} ms`;
  $('#anomaly-count').textContent = m.anomalies.length;

  const max = Math.max(1, ...m.hourly.map((h) => h.requests));
  const flagged = new Set(m.anomalies);
  $('#chart').replaceChildren(...m.hourly.map((h) => {
    const bar = el('div', undefined, `bar${flagged.has(h.hour) ? ' hot' : ''}`);
    bar.style.height = `${(h.requests / max) * 100}%`;
    bar.title = `${h.hour}: ${h.requests} requests, ${h.errors} errors, p95 ${h.p95LatencyMs} ms`;
    return bar;
  }));

  $('#routes').replaceChildren(...m.topRoutes.map((r) => {
    const tr = el('tr');
    tr.append(el('td', r.route, 'mono'), el('td', r.count.toLocaleString('en-US'), 'num'));
    return tr;
  }));

  $('#anomalies').replaceChildren(...(m.anomalies.length ? m.anomalies.map((h) => el('li', h, 'mono')) : [el('li', 'No anomalies detected', 'muted')]));
  $('#ingest-info').textContent = `${m.rejectedLines} unparseable lines, ${m.botRequests} bot requests excluded.`;
}

async function refresh() {
  const res = await fetch('/api/metrics');
  render(await res.json());
}

$('#upload').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const file = form.log.files[0];
  if (!file) return;
  $('#msg').textContent = 'Ingesting...';
  try {
    const res = await fetch(`/api/ingest${form.replace.checked ? '?replace=1' : ''}`, { method: 'POST', body: file, headers: { 'Content-Type': 'text/plain' } });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Upload failed');
    $('#msg').textContent = `Ingested ${result.accepted.toLocaleString('en-US')} requests from ${file.name}.`;
    await refresh();
  } catch (err) {
    $('#msg').textContent = err.message;
  }
});

refresh();
