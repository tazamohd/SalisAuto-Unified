# Performance runs — recorded results

**Outcome of the 2026-10-19 run: PASS** against the proposed thresholds (p95
≤ 500 ms, error rate ≤ 1% per endpoint). Full record with every percentile:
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

---

# Performance run — release-SHA run at the modelled pilot size (MVP-23)

**Outcome: PASS** against the proposed per-class budgets, **0 errors** in
every run. Record: [`project-control/LOAD_TEST.json`](../../project-control/LOAD_TEST.json)
· proposal the budgets come from:
[`PILOT_SLO_PROPOSAL.md`](../30_RELEASE_CERTIFICATION/PILOT_SLO_PROPOSAL.md)
· evidence:
[`MVP-23.md`](../../project-control/completion/evidence/MVP-23.md).

Date 2026-10-27. **System under test:** a clean checkout of release SHA
`3bb443530` (server sources and `server/drizzle` tip `0139`), serving a
drill-scale database built from that SHA's own migrations and seed and then
scaled with `scale-drill-dataset.ts --factor 1` (50k customers, 75k vehicles,
150k estimates/invoices/appointments, 450k invoice lines, 150k payments, 300k
journal entries, 1.5M audit rows; **1347 MB**; `invoice_summary_rollup`
rebuilt from the invoices).

## Results (p95 ms, 20 s per endpoint, closed loop, 0 errors throughout)

| Endpoint | c1 | c20 (run 1) | c20 (run 2) | c25 | published run (c20, class budgets) |
| --- | ---: | ---: | ---: | ---: | ---: |
| login | 63.0 | 362.8 | **532.1** | 323.5 | 574.8 |
| me | 7.5 | 74.0 | 52.8 | 63.3 | 106.1 |
| customers | 11.0 | 77.3 | 92.6 | 85.4 | 138.6 |
| vehicles | 11.2 | 71.9 | 82.1 | 83.6 | 135.0 |
| jobs | 9.1 | 64.3 | 62.7 | 79.4 | 116.6 |
| estimates | 11.4 | 65.8 | 78.0 | 89.0 | 140.2 |
| invoices | 12.4 | 78.0 | 80.8 | 116.4 | 163.0 |
| **invoices-summary** | **6.8** | **43.9** | **45.8** | **60.9** | **90.9** |
| appointments | 11.5 | 73.7 | 69.4 | 110.7 | 150.6 |
| inventory | 7.4 | 55.7 | 56.3 | 88.7 | 118.2 |

All five runs are archived under
[`docs/30_RELEASE_CERTIFICATION/evidence/2026-10-27/`](../../docs/30_RELEASE_CERTIFICATION/evidence/2026-10-27/).

## What changed since the 2026-10-19 run

`/invoices/summary` — the endpoint DEF-012 was opened for — no longer
aggregates 150k invoices per request. It reads `invoice_summary_rollup`
(`server/drizzle/0129`), a row per (org, branch, status) kept by triggers on
`invoices` in the same transaction as every invoice write, so the answer is
never stale and the read is through the same row-level security. As the
application role under an org-scope context on this database
([`EXPLAIN.analyze.txt`](../../docs/30_RELEASE_CERTIFICATION/evidence/2026-10-27/EXPLAIN.analyze.txt)):

| Read | Plan | Time |
| --- | --- | ---: |
| `/invoices/summary` (rollup) | Seq Scan over 3 rollup rows | **0.342 ms** |
| `/invoices/summary` (ranged, live aggregate) | Parallel Seq Scan over 150,003 invoices | 75.7 ms |
| customers page (limit 50) | Index Scan `customers_list_created_idx` | 0.354 ms |
| appointments page (limit 50) | Index Only Scan `appointments_list_start_idx` | 1.216 ms |
| capped list count (limit 5001) | Seq Scan, 5001 rows | 2.905 ms |

## Reading these numbers

- **The sign-in is the only endpoint that moves with the host.** Its floor is
  one argon2id verification: 24.8 ms of CPU per verification and 133
  verifies/s with four workers, measured on this host. The one FAIL above
  (run 2, login 532.1 ms) was recorded while the machine was **60.9 % busy**
  with other work; the same endpoint passed at 362.8 ms and 323.5 ms in the
  other runs. The load test now records the machine's own load beside every
  latency (`hostBusyPercent`), so a contended run says so instead of being
  quoted as a capacity figure.
- **These are local indications, not production capacity.** The API,
  PostgreSQL and the load generator all ran on one 22-logical-CPU workstation
  that other work was using at the same time (28–61 % busy). A capacity
  figure needs the pilot's own host; §6 of the SLO proposal lists what is
  still needed and who has to provide it.
- **The budgets are still [D] proposed.** They are written per class in
  [`PILOT_SLO_PROPOSAL.md`](../30_RELEASE_CERTIFICATION/PILOT_SLO_PROPOSAL.md)
  and encoded in [`project-control/PILOT_SLO_BUDGETS.json`](../../project-control/PILOT_SLO_BUDGETS.json);
  the owner has not ratified them, and the ratification block is unsigned.
