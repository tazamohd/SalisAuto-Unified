# Performance run — recorded result (P7 readiness, V5-25)

**Outcome: PASS** against the proposed thresholds (p95 ≤ 500 ms, error rate
≤ 1% per endpoint). Full record with every percentile:
[`LOAD_TEST.json`](LOAD_TEST.json).

## What was run

```
cd server
# live-lane API, rebuilt database, demo passwords set, limiters raised for the run
E2E_DATABASE=salis_drill_scale E2E_API_PORT=4101 \
  LOGIN_RATE_LIMIT_PER_MINUTE=100000 LOGIN_IP_MAX_ATTEMPTS=100000 \
  npx tsx scripts/e2e-live-server.ts &
NODE_ENV=test DRILL_SCALE_URL=postgresql://…/salis_drill_scale \
  npx tsx scripts/scale-drill-dataset.ts --factor 1     # 1.27 GB dataset
npx tsx scripts/load-test.ts --base http://127.0.0.1:4101 \
  --concurrency 20 --duration 20 --out ../docs/salis/LOAD_TEST.json
```

Date 2026-10-19; local PostgreSQL 16; API, database and the closed-loop load
generator on **one host** — a regression baseline, not a production capacity
figure. Dataset: `scale-drill-dataset.ts --factor 1` (50k customers, 75k
vehicles, 150k estimates/invoices/appointments, 1.5M audit rows; 1268 MB).
Same concurrency (20) and per-endpoint duration (20 s) as the committed
baseline `project-control/LOAD_TEST.json` (2026-10-05).

## Results

| Endpoint | Requests | Throughput | p95 | Errors | Verdict |
| --- | ---: | ---: | ---: | ---: | --- |
| login | 2,214 | 110.2/s | 217.8 ms | 0.00% | PASS |
| me | 22,751 | 1,137/s | 25.7 ms | 0.00% | PASS |
| customers | 5,758 | 286.9/s | 84.3 ms | 0.00% | PASS |
| vehicles | 3,238 | 161/s | 144.7 ms | 0.00% | PASS |
| jobs | 17,959 | 897/s | 30.8 ms | 0.00% | PASS |
| estimates | 1,603 | 79.3/s | 287.6 ms | 0.00% | PASS |
| invoices | 1,662 | 82.2/s | 277.6 ms | 0.00% | PASS |
| invoices-summary | 1,139 | 56/s | 419.8 ms | 0.00% | PASS |
| appointments | 1,458 | 72/s | 321.9 ms | 0.00% | PASS |
| inventory | 19,870 | 992.6/s | 26.9 ms | 0.00% | PASS |

## Reading the numbers

- Every endpoint is inside the proposed p95 budget; `invoices-summary` is the
  closest to it (419.8 of 500 ms) and is the one to watch on the next run.
- The thresholds remain **[D] proposed** until the owner ratifies SLOs
  (`ON_CALL.md` §5 retunes the alert thresholds against this baseline).
- Hosts differ between runs; compare trends per endpoint against the
  `environment` block recorded inside each `LOAD_TEST.json`, not absolute
  numbers across machines.
