# OpsPulse metrics spec (source of truth)

The SRE team relies on these definitions for paging decisions. Where the code and this document disagree, **this document wins**.

## Log format

```
<timestamp> <requestId> "<METHOD> <path> HTTP/1.1" <status> "<user agent>" <latencyMs>
```

- `timestamp` is ISO-8601. Most edge nodes write UTC (`...Z`), but the Mumbai edge writes a numeric offset (`2026-12-20T19:33:10+0530`). Both must be converted to the correct UTC instant.
- The user agent is quoted and **may contain spaces**.
- A line that cannot be parsed is counted in `rejectedLines` and otherwise ignored.

## Filtering

1. Requests whose user agent contains `bot`, `crawler`, or `spider` (case-insensitive) are excluded from **every** metric and counted in `botRequests`.

## Metrics

2. **Hours are UTC.** Hour keys look like `2026-12-20T14:00Z`, no matter which timezone the server runs in.
3. `hourly` must contain **every hour** from the first to the last hour with traffic. Hours with no requests appear with `requests: 0, errors: 0, p95LatencyMs: 0`.
4. An **error** is any status `>= 500`. `errorRate = errors / totalRequests`, rounded to 4 decimals.
5. `p95LatencyMs` uses the **nearest-rank** method: sort ascending, take the value at rank `ceil(0.95 x n)` (1-based).
6. **Routes** group requests by method and route template: drop the query string and replace every purely numeric path segment with `:id`. `GET /api/orders/918?expand=items` becomes `GET /api/orders/:id`. `topRoutes` is the 8 busiest routes, ties broken alphabetically.
7. **Anomalies.** For each hour with at least 6 earlier hours in `hourly`, the baseline is the **previous 6 hours only** (never the hour itself). Use the population standard deviation. The hour is an anomaly when `std > 0` and `(requests - mean) / std > 3`.

## Ingestion

8. `POST /api/ingest` accepts a plain-text log of any size and must produce exactly the same metrics as if the whole file were parsed in one piece. `?replace=1` clears previously loaded data first.
