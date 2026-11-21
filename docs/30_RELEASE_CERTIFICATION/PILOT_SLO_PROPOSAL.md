# Pilot SLOs — proposed for owner ratification

**Status: [D] PROPOSED — not ratified. Not signed.** · **Decision owner:** the
repository owner (`tazamohd`, the only person the repository names as owner —
see `project-control/SEVERITY_MAPPING.json`, `project-control/DEFECTS.json`,
`docs/30_RELEASE_CERTIFICATION/CERTIFICATION_REPORT_2026-10-05.md` §6) ·
**Machine-readable form:** [`project-control/PILOT_SLO_BUDGETS.json`](../../project-control/PILOT_SLO_BUDGETS.json)
· **Evidence:** [`project-control/completion/evidence/MVP-23.md`](../../project-control/completion/evidence/MVP-23.md)
· **Measurement run:** [`project-control/LOAD_TEST.json`](../../project-control/LOAD_TEST.json)

Markers used across the repository: **[H]** a human action, **[D]** an owner
decision, **[D] proposed** a value not yet ratified.

Nothing in this document is a signature, an approval or a commitment to
publish. It is a set of numbers, a measurement method and a test, prepared so
the owner can ratify or replace them in one sitting.

---

## 1. What is being decided

The pilot is the first production tenant(s). Three questions have to be
answered before the pilot is cut over, and only the first can be answered
from inside the repository:

| # | Question | Who answers it | Status |
| --- | --- | --- | --- |
| 1 | What latency and error objectives does the pilot hold the service to? | **Owner** | This document — a proposal, unsigned |
| 2 | Does the system meet the objectives at the modelled pilot size? | Engineering, by measurement | Measured at the release SHA — [MVP-23](../../project-control/completion/evidence/MVP-23.md) §3 |
| 3 | What capacity does the pilot's own host have? | Owner's operator, on the pilot's host | **Not answered here** — §6 |

## 2. The pilot profile the objectives are written against

**[D] proposed.** The tenant model is itself a proposal (it is the sizing
`server/scripts/scale-drill-dataset.ts` grows to, and it is recorded as such in
`project-control/DEFECTS.json` DEF-012 and `docs/30_RELEASE_CERTIFICATION/V1_1_REPORT_2026-10-05.md`).

| Property | Value | Where it comes from |
| --- | --- | --- |
| Tenant shape | One group, 10 branches, ~3 years of operation | `scale-drill-dataset.ts` target sizes |
| Rows | 50k customers, 75k vehicles, 150k estimates, 150k invoices, 150k appointments, 450k invoice lines, 1.5M audit rows (1.35 GB) | Measured on the drill database |
| Staff | ~150 users across 10 branches (15 per branch) | **[D] proposed** |
| **Peak concurrent staff** | **25** (about 17 % of staff active at the same moment) | **[D] proposed** — the number the objectives are measured at |
| Sign-ins | A sign-in per session, not per request | The API's own session model |

If the owner's first tenant is **larger** than this profile — more branches,
more staff, more history — the objectives below do not automatically apply, and
§6 says what has to be re-measured.

## 3. The proposed objectives

Three classes, because the three kinds of request are not the same kind of
request. A flat threshold for all of them either fails a sign-in for the wrong
reason or lets a slow page through.

| Class | Endpoints | Objective (p95) | Error rate | Availability |
| --- | --- | --- | --- | --- |
| **Interactive read** — a page the workshop's day runs on | `me`, `customers`, `vehicles`, `jobs`, `estimates`, `invoices`, `appointments`, `inventory` | **≤ 300 ms** | ≤ 1 % | see §4 |
| **Sign-in** — one password verification | `login` | **≤ 800 ms** | ≤ 1 % | see §4 |
| **Aggregate read** — a dashboard tile over the whole tenant | `invoices/summary` | **≤ 500 ms** | ≤ 1 % | see §4 |
| **Availability** | the API as a whole | **≥ 99.5 %** of requests answered (5xx ≤ 0.5 %) over the pilot window | — | — |

Three things justify the shape:

- **The 300 ms read budget is roughly ten times what the queries actually
  cost** (0.35–1.2 ms of database time per page at the modelled size, §3 of
  the evidence file). The headroom is deliberate: the objective is a promise
  about the *request*, which carries HTTP, JSON, the network and the client,
  not about the query.
- **Sign-in gets its own budget because its floor is a password hash.** One
  argon2id verification at the repository's configured parameters
  (19 MiB, t = 2, p = 1) measured **24.8 ms of CPU on the measurement host**
  and **133 verifies/second** with four workers. A budget below the hash's own
  cost would be a budget no implementation can meet.
- **The aggregate keeps the looser 500 ms** it has always been measured
  against, even though the rollup now answers it in **0.34 ms** of database
  time (§3 of the evidence file): an aggregate is the one read whose cost
  grows with the tenant, so its objective is the one most worth keeping loose
  rather than tightening on a single measurement.

The proposed objectives are also encoded for the load-test tool in
[`project-control/PILOT_SLO_BUDGETS.json`](../../project-control/PILOT_SLO_BUDGETS.json),
so a ratified set is applied by the tool rather than by prose:

```
cd server
npx tsx scripts/load-test.ts --base <pilot host> --concurrency 25 --duration 20 \
  --budgets ../project-control/PILOT_SLO_BUDGETS.json --out ../project-control/LOAD_TEST.json
```

## 4. How each objective is measured in production

The measurement path exists today; it needs an operator, not new code.

| Objective | Measurement | Source |
| --- | --- | --- |
| p95 per class | `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{route=~"…"}[5m])))` | `GET /metrics` (token-gated), `server/src/observability/metrics.ts` |
| Error rate | `1 − rate(http_requests_total{status_class="2xx"}[5m]) / rate(http_requests_total[5m])` | same |
| Availability | the `/health` and `/ready` probe results over the window | same; `/ready` tests connectivity and readiness, **not** capacity |

The histogram's bucket boundaries now include **0.3 s and 0.8 s**
(`server/src/observability/metrics.ts`), so the p95 of the read budget and of
the sign-in budget is read off a bucket edge rather than interpolated
between 0.25 s and 0.5 s. Without that, "p95 ≤ 300 ms" and "p95 ≤ 500 ms"
were the same measurement.

**What the repository does not have:** a paging and alerting stack.
`docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §1 says so plainly, and its §5 alert
definitions are inputs for an operator's Prometheus and Alertmanager.
Choosing, paying for and running that stack is an **[H] human action**
(GO_LIVE P-23). **Until it exists, objectives 1–3 cannot be observed in
production at all** — they can only be *re-measured* with the load-test tool
against the pilot host, which is a different thing and is called that below.

## 5. What the local measurement does and does not show

The measurement behind these objectives was run at the release SHA on a local
workstation (full detail in the evidence file):

- **What it shows:** that at the modelled pilot size, on the release SHA, all
  ten measured endpoints answered inside the proposed objectives at 25
  concurrent clients with **zero errors**, and that `/invoices/summary` — the
  endpoint DEF-012 was opened for — now answers from the trigger-maintained
  rollup in **43.9–90.9 ms p95** at concurrency 20–25, against **588.9 ms**
  when the defect was opened and **589 ms** at the last re-run.
- **What it does not show:** **production capacity.** The API, PostgreSQL and
  the load generator all ran on one 22-logical-CPU workstation that other work
  was using at the same time (the run records the machine's own load beside
  every latency). It is a **regression baseline and a release-SHA indication**,
  not a statement about how many users the pilot's host can serve. The
  committed `LOAD_TEST.json` says the same about itself, and
  `docs/salis/PERFORMANCE.md` §"Reading the numbers" says to compare trends
  per endpoint against the recorded host, never absolute numbers across
  machines.

## 6. What is still needed before the pilot is cut over

| # | Gap | Why it blocks a capacity claim | Owner action |
| --- | --- | --- | --- |
| 1 | **The SLOs are not ratified.** | Every number above is a proposal; nothing is a commitment the operator can be held to. | **[H]** Ratify, amend or reject §3 and sign the block below. |
| 2 | **No capacity figure for the pilot's own host.** | The measurement in §5 is a local indication on a shared workstation. A capacity figure needs the pilot host, its size, and the pilot profile running against it. | **[H]** Provide the pilot host (or the staging host) and the connection details; `server/scripts/load-test.ts` runs against it unchanged. |
| 3 | **The staging lane cannot run yet.** | `staging-db-setup.yml`, `staging-uat-tenant.yml` and `staging-backup-drill.yml` all need `STAGING_DATABASE_ADMIN_URL` / `STAGING_DATABASE_URL`, which are malformed, and `STAGING_UAT_PASSWORD`, which is unset. This is DEF-092, and it is why the staging lane is not an available measurement environment today. | **[H]** Re-set the two connection strings as complete, URL-encoded `postgresql://` URLs, and set `STAGING_UAT_PASSWORD`. DEF-092 records the exact failure. |
| 4 | **No alerting stack.** | §4's objectives are unobservable in production until one exists. | **[H]** Choose and run a Prometheus/Alertmanager stack, or accept a monthly manual load-test run as the compliance evidence and say so. |
| 5 | **The tenant model is a proposal.** | If the first tenant is bigger than §2, the objectives were measured against the wrong size. | **[D]** Confirm the first tenant's real size, or say that §2 is the agreed planning model. |
| 6 | **The pilot's own data distribution is unknown.** | The drill dataset is uniform; a real tenant's invoices, appointments and audit rows are not. This shows the query *shapes* are sound, not that a real tenant's rows will be as evenly spread. | **[D]** Accept, or provide an anonymised shape sample. |

## 7. Ratification

To be completed by the owner. This document is unsigned until they do.

- [ ] §3's three classes and their p95 / error-rate objectives are **ratified** as the pilot's objectives.
- [ ] or **amended** to: interactive read ______ ms · sign-in ______ ms · aggregate read ______ ms · availability ______ %.
- [ ] The pilot profile in §2 is **confirmed** as the planning model, or replaced by: ____________________.
- [ ] The gaps in §6 are **accepted with the residual risks named**, or **assigned** as blocking work.

| | |
| --- | --- |
| Ratified by | ________________________ (the repository owner) |
| Date | ________________________ |
| Objectives effective from | ________________________ |
| Review on | ________________________ |

Until this block is filled in, every number in this document is **[D]
proposed**, the load test's budgets are a proposal, and
`project-control/LOAD_TEST.json` remains a regression baseline rather than a
compliance record.
