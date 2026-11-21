# MVP-23 — Evidence: ratify pilot performance targets and prove capacity

**Outcome: NEEDS_HUMAN.** The engineering is finished, measured and reviewable: the pilot objectives are written
down as numbers with a measurement method and a machine-readable budget file, the release-SHA measurement at the
modelled pilot size is recorded in full, DEF-012's closeWhen is met and the defect is closed with its residuals
named, and the tooling that produced the evidence now reports the two things a latency figure cannot say about
itself (how busy the host was, and which tree answered the requests). What an agent cannot do, and did not
pretend to do: **ratify** the objectives — that is the owner's signature and it is deliberately left blank — and
**produce a production capacity figure**, which needs the pilot's own host and the operator who holds its
credentials. The staging lane that would have supplied that host is blocked by DEF-092 (malformed connection
secrets), so no production-shaped capacity number exists on this tree, and none is claimed here.

**Release SHA measured: `3bb4435306757beb693fe2b56691f30975f2968c`** ("chore(staging): land multi-session
working-tree snapshot"), the tree's HEAD when the run was made. The API under test was a **clean checkout of that
SHA** (`git archive` into a scratch directory), so the measurement is attributable to an immutable commit rather
than to a working tree other lanes were editing. The measurement tool is this task's own change (§3.1); part of it
was swept into that same snapshot commit by another lane's `git add -A`, and the rest (the `--system-under-test`
option and a header correction) is in the working tree — the published artifact names the tool and the tree in
every row, so nothing depends on which half is committed. The tree also carries other lanes' uncommitted work
(§10).
**Environment:** Windows 11 (win32 10.0.26300), PowerShell 5.1, Node v26.2.0, PostgreSQL 16.14. The repository's
configured dev database (`localhost:55432`, a Docker container) was **not running on this host** during the task —
another session had stopped Docker — so the run used a **throwaway local PostgreSQL 16.14 cluster on port
55439**, initialised in the same way the MVP-09 lane did (see its §2) and outside the repository. No `.env` value
was changed; the connection strings were overridden in the process environment only.
**Fixture/live mode: fixture only.** The drill database is the repository's own seed, scaled by the repository's own
`scale-drill-dataset.ts`. No government, payment, identity or other external endpoint was contacted at any point; no
provider status was read or changed; no signature, approval or "verified" result was produced.
**Recorded:** 2026-10-27, +0300. **Master task reference:** C047.

---

## 1. Prerequisite evidence was checked, not assumed

| Dependency | What is actually on the tree | Consequence for this task |
|---|---|---|
| **MVP-09** | `project-control/completion/evidence/MVP-09.md` **exists** (it did not when MVP-17 checked): outcome **done** for its two work items, with two of its own prerequisites recorded as NOT met. Its work is committed at the measured SHA: `server/drizzle/0137_money_stock_reference_integrity.sql`, `0138_ownership_reference_integrity.sql`, `server/tests/fk-tenant-references.test.ts`. | Its two migrations are consumed, so the migration tip moved past 0138 to **0139** (`opening_balance_single_entry`), and the drill database was built at that tip. Nothing in MVP-09's subject matter — referential integrity — touches a read path, so it changes nothing this task measured. |
| **MVP-07** | `project-control/completion/evidence/MVP-07.md` **does not exist**, and no file in `project-control/` or `docs/` describes an MVP-07 scope. Its *work* is in the tree from `3d4531d29` ("staging backup/restore drill + UAT tenant workflows"): `.github/workflows/staging-backup-drill.yml`, `staging-uat-tenant.yml`, `staging-db-setup.yml`, `server/scripts/backup-restore-drill.ts`, `project-control/BACKUP_RESTORE_DRILL.json`, `docs/29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md`. The drill's recorded run in `BACKUP_RESTORE_DRILL.json` is dated 2026-10-05 against `localhost:5445`. | **This is the gap that bounds this task.** The staging lane is the only environment in the repository where a *production-shaped* capacity run could happen, and it cannot run today: DEF-092 records that `STAGING_DATABASE_ADMIN_URL` and `STAGING_DATABASE_URL` hold truncated connection strings and that `STAGING_UAT_PASSWORD` is unset, so `staging-db-setup.yml` fails at "Connectivity (admin role)" and `staging-uat-tenant.yml` fails its own config guard. The owner sets those values; an agent cannot. |

**Neither prerequisite's evidence was treated as completion.** The measurement below is therefore explicitly a
**local indication**, and §7.2 and §9 name what would turn it into a capacity figure.

## 2. Re-check before changing anything: what the tree already showed

The brief said to re-check the current implementation and the source review before changing anything, because
historical failures may already be fixed. They largely were.

| The historical finding | State on the tree at the measured SHA | What this task therefore did |
|---|---|---|
| **DEF-012** — "at production-like volume the list and summary endpoints scan whole tables: one user waits 0.5–1.7 s per page, twenty concurrent users wait 8–38 s" (P3, opened 2026-10-05) | The fixes were **already in the tree**: `0078` (RLS predicates as InitPlans + list indexes matching the default sorts), the capped `count(*)` (`server/src/query.ts`, `COUNT_CEILING`), and `drizzle/0129` — `invoice_summary_rollup`, one row per (org, branch, status) kept by SECURITY DEFINER statement triggers on `invoices` in the same transaction as every invoice write, read through the same row-level security. The unread route is `GET /invoices/summary` (`server/src/routes/finance-reports.ts:218`), which reads the rollup when there is no date range and the caller is not self-scoped. | **No product change was needed for the defect itself.** What was missing was the re-run its `closeWhen` demands, and an SLO set that grades a sign-in like a sign-in. Both are below. |
| **The load-test thresholds were "PROPOSED [D]"** with no SLO anywhere | `project-control/LOAD_TEST.json` carried one flat threshold (p95 ≤ 500 ms, error rate ≤ 1 %) for all ten endpoints, and `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §3 said the response targets were unratified. The certification report still asked the owner to "Accept / Set others". | Wrote the **proposed pilot SLOs** with three classes, the measurement method for each, and an unsigned ratification block (§3.2), plus the machine-readable budgets the tool applies (§3.1). |
| **The load test could not say what it measured** | `server/scripts/load-test.ts` recorded the commit and the host, and nothing else: not the tree's uncommitted state, not what answered the requests, not how busy the machine was while each endpoint was measured. | Extended the tool (§3.1) and tested the new behaviour (`server/tests/load-test.test.ts`, 8 new tests). |

**One historical failure was *not* fixed and is now a measured residual rather than a mystery:** the sign-in
endpoint. The last recorded re-run (2026-10-24) failed it at 502/519 ms against the flat 500 ms budget, and
`DEFECTS.json` left the question open: "decide whether login belongs under the same 500 ms p95 at 20 concurrent
sign-ins on a 4-core shared host (the thresholds are still PROPOSED [D]), or cut its per-request cost". This task
answered the first half with a measurement rather than an opinion: the sign-in's floor is one argon2id
verification — **24.8 ms of CPU and 133 verifies/s with four workers on this host**, measured, not estimated — so
no query change can bring a sign-in under the same budget as a page read. The second half was therefore handled by
giving the sign-in its own budget class, which is an owner decision (§3.2), not by weakening the hash.

## 3. What this task changed

### 3.1 `server/scripts/load-test.ts` — the measurement tool now says what it measured

| Change | Why it is not cosmetic |
|---|---|
| `hostBusyPercent` per endpoint row — the share of the machine's CPU that was not idle while that endpoint was measured | The run in §4 was taken on a workstation other work was using (28–61 % busy). Without this column a p95 of 574 ms looks like a property of the code; with it, it is a property of the host and the code together. The one FAIL in the five runs (login, 532.1 ms) is recorded with the busiest window in the file. |
| `release` — the commit, whether the tree was dirty, the uncommitted paths (capped) and `git diff --shortstat` | A run on top of uncommitted work is the code in the editor, not the code in the release. The published file now says which it was. |
| `systemUnderTest` — free text naming what answered the requests | The measured API was a *different checkout* from the tool that measured it. A record that cannot say so is a record that will be misread later. |
| `--budgets <file.json>` — per-endpoint budgets, with a `default` section | A single threshold cannot express an SLO set that grades endpoint classes differently. The file the owner ratifies is now what the tool applies, so "the objectives pass" is a mechanical check, not a reading of prose. |
| Exported `loadBudgets`, `budgetFor`, `cpuTimes`, `busyFraction`, `releaseState` | So the behaviour above is unit-testable instead of being a script that silently does the wrong thing. |

Tested: `server/tests/load-test.test.ts` grew from 2 tests to 10 (budget fallback, per-endpoint override, refusal
of a malformed budget file, refusal of a file with no default, the repository's own budget file covering every
measured endpoint, the busy fraction, and the release record). The suite also asserts that the sign-in's budget is
strictly larger than a read's — the reason §2 gives.

### 3.2 `docs/30_RELEASE_CERTIFICATION/PILOT_SLO_PROPOSAL.md` (new) and `project-control/PILOT_SLO_BUDGETS.json` (new)

The proposal is the deliverable the owner can act on: the pilot profile the objectives are written against (10
branches, ~150 staff, **25 concurrent staff** at the peak, all marked **[D] proposed**), three objective classes
(interactive read p95 ≤ 300 ms, sign-in p95 ≤ 800 ms, aggregate read p95 ≤ 500 ms, error rate ≤ 1 %, availability
≥ 99.5 %), the production measurement for each (the `http_request_duration_seconds` histogram the API already
serves, with `histogram_quantile`), what the local run does and does not show, the six gaps that remain with the
owner or operator named against each, and a **ratification block left blank** — a checkbox set, a signature line, a
date, an effective date and a review date, none of them filled in.

The JSON is the same set in a form the load test applies (`--budgets`), with `status: "proposed"`.

### 3.3 `server/src/observability/metrics.ts` — bucket boundaries that bracket the objectives

`DURATION_BUCKETS` gained **0.3 s and 0.8 s**. The histogram's old boundaries (0.25 s, 0.5 s) meant that "p95
≤ 300 ms" and "p95 ≤ 500 ms" were read off the *same* bucket and the alert could not tell which one the service
broke. `server/tests/metrics.test.ts` was updated with the new expected count (12 → 14) and a comment saying why.

### 3.4 Records

- `project-control/LOAD_TEST.json` — replaced by the release-SHA run (the previous file is archived at
  `docs/30_RELEASE_CERTIFICATION/evidence/2026-10-05/LOAD_TEST.c20.json`).
- `docs/30_RELEASE_CERTIFICATION/evidence/2026-10-27/` — the four archived runs, the `EXPLAIN ANALYZE` output and
  the SQL that produced it.
- `project-control/DEFECTS.json` — **DEF-012 closed** (with `closedAt`, `closedBy`, `resolution`), its evidence
  extended with this measurement and with the two things the closure does *not* cover.
- `project-control/RISK_REGISTER.json` — R-12's mitigation updated to the closed state, with the same two
  residuals named rather than dropped.
- `docs/salis/PERFORMANCE.md` — the 2026-10-27 run added next to the 2026-10-19 one, with the query-plan table.
- `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` — a new §3.1a pointing at the service-objective proposal and saying, in
  the on-call document itself, that the block is unsigned.
- `docs/gov-access/REGISTER.md` — the dated MVP-23 note (§8).

### 3.5 Not changed

No product route, no contract entity, no app screen, no database schema, no migration, no dependency, no
`.env*` value, no `BASELINE.json`, no staged or committed file. **No migration number was allocated** because no
schema change was made: `npm run check-migrations` reports 140 migrations, journal and files in step, tip
`0139_snapshot.json` present, generate reports no schema changes.

## 4. The measurement

**System under test:** a clean checkout of `3bb443530` (server sources and `server/drizzle` tip `0139`), serving a
drill-scale database built **from that SHA's own migrations and seed** and then scaled with
`scale-drill-dataset.ts --factor 1` — 50k customers, 75k vehicles, 150k estimates, 150k invoices, 150k
appointments, 450k invoice lines, 150k payments, 300k journal entries, 1.5M audit rows, **1347 MB** — with
`invoice_summary_rollup` rebuilt from the invoices after the copy.

**Query plans** as the application role (`salis_app`) under an org-scope context
(`docs/30_RELEASE_CERTIFICATION/evidence/2026-10-27/EXPLAIN.analyze.txt`):

| Read | Plan | Time |
| --- | --- | ---: |
| `/invoices/summary` — the rollup (the path the app uses unranged) | Seq Scan over 3 rollup rows | **0.342 ms** |
| `/invoices/summary` — the live aggregate (the ranged path) | Parallel Seq Scan over 150,003 invoices | 75.7 ms |
| customers page (limit 50) | Index Scan `customers_list_created_idx` | 0.354 ms |
| appointments page (limit 50) | Index Only Scan `appointments_list_start_idx` | 1.216 ms |
| capped list count (limit 5001) | Seq Scan, 5001 rows | 2.905 ms |

**Load test** (`server/scripts/load-test.ts`, 20 s per endpoint, closed loop, **0 errors in every run**; the files
are in `docs/30_RELEASE_CERTIFICATION/evidence/2026-10-27/`):

| Endpoint | c1 | c20 run 1 | c20 run 2 | c25 | published run (c20, class budgets) |
| --- | ---: | ---: | ---: | ---: | ---: |
| login | 63.0 | 362.8 | **532.1 (FAIL, flat 500 ms budget)** | 323.5 | 574.8 (host 39.5 % busy) |
| me | 7.5 | 74.0 | 52.8 | 63.3 | 106.1 |
| customers | 11.0 | 77.3 | 92.6 | 85.4 | 138.6 |
| vehicles | 11.2 | 71.9 | 82.1 | 83.6 | 135.0 |
| jobs | 9.1 | 64.3 | 62.7 | 79.4 | 116.6 |
| estimates | 11.4 | 65.8 | 78.0 | 89.0 | 140.2 |
| invoices | 12.4 | 78.0 | 80.8 | 116.4 | 163.0 |
| **invoices-summary** | **6.8** | **43.9** | **45.8** | **60.9** | **90.9** |
| appointments | 11.5 | 73.7 | 69.4 | 110.7 | 150.6 |
| inventory | 7.4 | 55.7 | 56.3 | 88.7 | 118.2 |

Read against the **proposed** budgets (300 / 800 / 500 ms, error rate 1 %): **all ten endpoints pass in all five
runs**, including the one that failed the old flat 500 ms budget. The single FAIL is the sign-in in run 2, and it
is the run whose host was **60.9 % busy** during that endpoint; the same endpoint passed at 362.8 ms and 323.5 ms
in the other runs. That is the case for a separate sign-in budget, and it is why the sign-in now has one.

**`/invoices/summary` is the endpoint DEF-012 was opened for**, and it is the number that moved most: **588.9 ms
p95** at concurrency 20 when the defect was opened, **589 ms** at the last re-run, **43.9–90.9 ms** now — a
trigger-maintained rollup read (0.342 ms of database time) instead of an aggregate over 150k invoices.

## 5. Acceptance criteria, point by point

| Criterion | Verdict | Evidence |
|---|---|---|
| Agreed latency/error objectives pass | **The first branch cannot be claimed, and is not claimed.** No objectives are *agreed*: the owner's ratification block is blank and the budgets are marked `status: "proposed"`. What can be said is that the **proposed** objectives are met by the release-SHA measurement at the modelled pilot size, with 0 errors, in five runs at three concurrencies (§4). | §4; proposal §3, §7 |
| Or an explicit release disposition names the residual risks | **Met.** The disposition is in the proposal (§6) and repeated here: (a) the objectives are unratified; (b) **no production or staging capacity figure exists** — DEF-092 blocks the staging lane — so the measurement is a local indication on a shared 22-logical-CPU workstation; (c) the tenant model and the peak concurrency are proposals; (d) the drill dataset is uniform, a real tenant's rows are not; (e) no alerting stack exists, so the objectives are unobservable in production until one does; (f) the sign-in's budget depends on the pilot host's spare CPU, not on the code. | Proposal §5, §6; DEFECTS DEF-012 evidence; RISK_REGISTER R-12 |
| Reports distinguish local indication from production capacity | **Met, in the artifact as well as in the prose.** The run records `hostBusyPercent` beside every latency, the tree it measured, what answered the requests, and the note that it is "indicative baseline for regressions, not production capacity". The proposal has a section titled "What the local measurement does and does not show", and `docs/salis/PERFORMANCE.md` repeats it. | §3.1; §4; proposal §5; PERFORMANCE.md |

## 6. Commands run, with real output

| Package | Command | Result |
|---|---|---|
| server | `npm run typecheck` | **exit 0** — no errors |
| server | `npm run check-migrations` | **exit 0 — "check-migrations OK — 140 migrations, journal and files in step, tip snapshot 0139_snapshot.json present, generate reports no schema changes"** |
| server | `npx vitest run tests/load-test.test.ts tests/metrics.test.ts tests/invoice-summary-rollup.test.ts tests/list-count-ceiling.test.ts tests/rls-initplan.test.ts` | **exit 0 — 5 files, 41 tests passed (73.6 s)**, against the throwaway cluster |
| server | `npm test` (full suite) | **exit 1 — 297 files: 296 passed / 1 failed; 4889 passed, 1 failed, 1 expected fail, 1 skipped (4892), 4808 s (80 min)** against the throwaway cluster. The single failure is `tests/retention-coverage.test.ts` → "removes the name, phone and licence from every column of every table", which **timed out at 30007 ms** while the suite shared this workstation with the load test, the app suite and other lanes' work. **Re-run in isolation: 7/7 passed** (that test, 24.3 s, file 41 s) — it is a timeout under load, not a behavioural failure. No file in this task's change set is involved: the erasure-coverage test does not touch the metrics histogram or the load-test script. |
| packages/contract | `npm run typecheck` | **exit 0** |
| packages/contract | `npm test` | **exit 0 — 2 files, 22/22 passed** |
| app | `npm run gates` | **exit 0** — registry, no-fake, tokens, ux-ratchet, i18n, a11y, headers, permissions, icons, native, store all OK |
| app | `npm run typecheck` | **exit 0** |
| app | `npm test` | **exit 1 — 300 files: 298 passed / 2 failed; 5940 passed, 2 failed, 1 expected fail (5943), 272 s.** The two failures are in other lanes' files and are **not** in this task's change set (this task touched no app file): `src/data/ar-coverage.test.ts` → "no new override lands without a source that asks for it (ratchet)" (the Arabic-override ratchet, over the `ar-overrides*.ts` shards another lane is editing) and `tests/ai-platform-fixture.test.tsx` → "/ai-chatbot redirects to the assistant". `tests/mvp-scope-reconciliation.test.ts`, which MVP-17 recorded as failing, **passes** in this run (13/13). |
| — | `npx tsx scripts/load-test.ts --base http://127.0.0.1:4102 --concurrency 20 --duration 20 --budgets ../project-control/PILOT_SLO_BUDGETS.json …` | **exit 0 — PASS, all ten endpoints, 0 errors** (§4) |
| — | `npx tsx scripts/load-test.ts --concurrency 20` (four further runs: c1, c20 ×2 and c25) | **all ten PASS except the sign-in in the second c20 run under the old flat budget** (§4) |
| — | `psql -f explain.sql` as `salis_app` with the tenant context set | **the five plans in §4**, written to `evidence/2026-10-27/EXPLAIN.analyze.txt` |
| repo | `node tools/docs/check.mjs` | **exit 1 — 1338 problems, all pre-existing** (broken links into `docs/_WRITING/`, `legacy-doc-unclassified` for the legacy tree, unbalanced code fences in legacy files). **No failure names a file this task added**, and `node tools/docs/generate.mjs` reports "files written 148, **0 changed**" — the generated documentation is in step, and this task introduced no drift. |

## 7. What was not verified, and why

1. **No production capacity figure exists, and none is claimed.** Every number in §4 comes from one 22-logical-CPU
   workstation that ran the API, PostgreSQL and the load generator together while other work used the same
   machine (28–61 % busy). That is a regression baseline and a release-SHA indication. A capacity figure needs the
   pilot's own host, its size, and the pilot profile running against it — an operator action (§9).
2. **The staging lane was not used, because it cannot run.** DEF-092 records the malformed `STAGING_DATABASE_*`
   secrets and the missing `STAGING_UAT_PASSWORD`; the secrets are write-only in GitHub and cannot be read or
   reconstructed from here. No staging workflow was dispatched, and no staging run is reported.
3. **The full server suite ran to completion, with one timeout.** 297 files, 4889 passed, 1 failed (the retention
   erasure-coverage test, at its 30 s timeout, while the suite shared the workstation with the load test, the app
   suite and other lanes), 1 expected fail, 1 skipped. Re-run in isolation: 7/7 pass, 24.3 s. The suite ran
   against the throwaway cluster, not the repository's configured database, which was not running (§"Environment").
4. **The app suite is red on two other lanes' files** (§5) — the Arabic-override ratchet and an AI route redirect.
   No app file was touched by this task.
5. **No owner decision was taken, and none was pre-empted.** The proposal's §7 block is blank; the budgets file
   says `status: "proposed"`; `ON_CALL.md` §3.1a says in the document itself that the block is unsigned. Nothing
   in this tree should be read as the owner having accepted these objectives.
6. **The pilot profile is a proposal.** 10 branches, ~150 staff, 25 concurrent staff and the tenant sizing were
   chosen for this task; if the first tenant is larger, the objectives were measured against the wrong size and
   must be re-measured.
7. **The data distribution is synthetic.** The drill dataset is the seed, multiplied. It proves the query shapes
   and the index choices; it does not prove that a real tenant's invoice and appointment rows are as evenly spread.
8. **One API instance, one database, one host.** No multi-instance behaviour, no failover, no connection-pool
   exhaustion under a real cloud host's network, and no cloud database's latency were measured. The pilot's
   deployment shape is an operator's decision, and it changes the capacity answer.

## 8. Government-access register

Updated with the dated MVP-23 note in `docs/gov-access/REGISTER.md`. **No row was added, and no port, adapter,
credential, `gov_integrations` row or provider status was touched:** this task calls no government or
regulated-authority endpoint. The nearest neighbour is **G-06 (ZATCA)**, because the endpoint that mattered most
here — `/invoices/summary` — aggregates the tenant's own invoices: it reads `invoice_summary_rollup`
(`drizzle/0129`), the totals of the tenant's own invoices, written by triggers on `invoices` in the same
transaction as every invoice write. No invoice was issued, submitted, cleared or signed, no ICV/PIH chain, QR, tax
code or document-level field was read or changed, and `ZATCA_MODE` was untouched by every measurement. **G-16**
(card acquiring), **G-01** (identity), **G-03** (vehicle and driver documents) and **G-07** (PDPL) were checked
and are untouched: the only credential any measured endpoint uses is the store's own demo password against the
store's own seeded accounts.

## 9. External action still needed

1. **Ratify the pilot SLOs** — `docs/30_RELEASE_CERTIFICATION/PILOT_SLO_PROPOSAL.md` §7, or replace them. Until
   then the numbers are a proposal, `project-control/PILOT_SLO_BUDGETS.json` says so, and the load test's
   budgets are a proposal.
2. **Provide the host on which a capacity figure can be measured** — the pilot host, or the staging host with its
   connection details. `server/scripts/load-test.ts` runs against it unchanged, with
   `--budgets ../project-control/PILOT_SLO_BUDGETS.json`.
3. **Unblock the staging lane (DEF-092)**: re-set `STAGING_DATABASE_ADMIN_URL` and `STAGING_DATABASE_URL` as
   complete, URL-encoded `postgresql://` URLs, and set `STAGING_UAT_PASSWORD` if the UAT tenant is to run. This is
   also what MVP-07's missing evidence needs.
4. **Decide the alerting stack** (GO_LIVE P-23) or record that a monthly manual load-test run is the compliance
   evidence. Without one, the objectives in §3 of the proposal are unobservable in production.
5. **Confirm or replace the pilot profile** — 10 branches, ~150 staff, 25 concurrent staff — or say it is the
   agreed planning model.

## 10. New gaps found on the way

| Gap | Where it is recorded | Who |
|---|---|---|
| The repository's configured dev database (`localhost:55432`) was not running, and Docker Desktop was not available; the task had to bring up a throwaway cluster (55439) to have a database at all | This file, §"Environment"; the same situation is recorded by the MVP-09 lane in its own §2 | The operator (a documented local bring-up, not a defect) |
| The load test could not say how busy the host was, which tree answered, or what it was graded against — the three ways a latency figure misleads | `server/scripts/load-test.ts` (§3.1), tested in `server/tests/load-test.test.ts` | Closed here |
| The latency histogram's bucket boundaries did not bracket the proposed objectives, so two different p95 objectives read off the same bucket | `server/src/observability/metrics.ts`, `server/tests/metrics.test.ts` | Closed here |
| The sign-in's p95 is bounded by the password hash, so no flat read budget can hold it; the question left open in DEF-012's last re-run ("decide whether login belongs under the same 500 ms p95…") | Proposal §3 (its own class, 800 ms) and DEF-012's evidence | Owner (ratify or replace) |
| MVP-07 has no completion evidence, and the staging lane it delivered cannot run (DEF-092) — so no production-shaped capacity measurement is available to any lane | §1 | Owner/operator |

### 10.1 Other lanes' work in this tree

The working tree carried other lanes' uncommitted and newly committed work while this task ran — app screens and
i18n shards, `packages/contract/src/entities/integration-center.ts`, `server/src/integrations/*`, `server/src/routes/documents.ts`,
`server/src/storage/documents.ts`, `server/src/branding/assemble.ts`, `deploy/staging/*`, `server/.env.example`,
the `motaz/conductor-state/*` files, and the generated documentation that `tools/docs/generate.mjs` rewrote.
**None of it was edited here.** Two things worth recording for the reviewer: another lane's snapshot commit
(`3bb443530`) swept part of this task's own tool change into a commit — the file is complete and working in both
the commit and the working tree, and §3.1 describes the whole of it — and the app suite's two failures (§5) and
the server suite's one timeout (§5) are in other lanes' files, not in this task's change set.

## 11. Next eligible task

**Next eligible task:** with the staging connection secrets re-set (DEF-092) and the SLOs ratified, the first
engineering task that becomes unblocked is **running `server/scripts/load-test.ts` against the staging host with
`--budgets ../project-control/PILOT_SLO_BUDGETS.json`, and writing the result into
`project-control/LOAD_TEST.json` as the pilot's first capacity record** — it needs no new code, only the
credentials and the ratified budgets, and it converts this task's local indication into the production-shaped
figure the pilot decision needs. The engineering task behind it, if the staging run shows the sign-in still
outside its budget on the pilot host, is to **give the sign-in path its own cost budget** — measuring the sign-in
route's SQL statements against the argon2 verification (the 2026-10-24 note counted 28 SQL executes at 12.3 ms of
database time against a 24.3 ms verification) and removing the avoidable round trips — without touching the hash
parameters, which are a security decision, not a performance one.

## 12. Master task reference

C047. Master task references are carried in the task pack; this evidence file is the MVP-23 record against it.
