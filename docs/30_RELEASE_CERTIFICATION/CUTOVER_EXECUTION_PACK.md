**Status:** EXECUTION PACK — UNEXECUTED · **Prepared:** 2026-10-25 · **Task:** MVP-30 (master C055) · **Release authority:** tazamohd (repository owner) · **Procedure it executes:** [`GO_LIVE_RUNBOOK.md`](../29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md)

# Production cutover and hyper-care execution pack

This is the record an operator fills **while** running the go-live runbook, plus the evidence
definition for the four things MVP-30 is judged on: real API/data mode, supported journeys, alerts and
backup ownership.

**It is not an authorization.** No production environment exists on this tree
(`GO_LIVE_RUNBOOK.md` §1; `OA-14` is `OPEN`), no owner release authorization has been given (§6 is
blank), and nothing in this pack has been executed or observed. An agent prepared it; an agent must
not sign it, must not run the cutover, and must not fill in a pass for a check that did not run. The
hyper-care exit record (§7.5) is blank for the same reason.

Where this pack and a file disagree, the file wins. Where this pack and the runbook disagree, the
runbook wins: it carries the commands, and §4 below only says which ones to run and where to write the
result.

---

## 1. What MVP-30 asks for, and who can produce each part

| Brief item | An agent can prepare | Only a human can do |
|---|---|---|
| 1. "Prepare the concrete production cutover and verification checklist" | This pack: the go/no-go snapshot (§2), the execution record (§4), the evidence definition for each acceptance criterion (§5), the hyper-care forms (§7) | — |
| 2. "Obtain actual owner release authorization" | The authorization record, with every field the owner must fill (§6) | The owner's decision, name and date **[H]** |
| 3. "Then authorized operators execute it" | Nothing further; the runbook is executable and the record is ready | An authorised operator runs §4 on a real host **[H]**, with a real database and real credentials |
| 4. "Observe agreed hyper-care and record incidents and exit decision" | The daily note, incident record and exit record (§7) | The on-call rota, the incident calls, and the owner's exit signature **[H]** |
| Acceptance: "production evidence proves real API/data mode, supported journeys, alerts and backup ownership" | The definition of the evidence and where it lands (§5) | The evidence itself, produced in production during and after the cutover |

The dependency named in the brief (MVP-29) **now exists**: `project-control/completion/evidence/MVP-29.md`
was written on 2026-10-27 and records the assembled go/no-go pack, the fourteen gates and the nine
criteria against this tree. When this pack was first prepared, neither the file nor any mention of
MVP-29 existed; that is no longer true. The pack still checks the runbook's inputs directly rather
than relying on the dependency's conclusions, and the refresh block at the end of §2 records what
changed after 2026-10-25.

---

## 2. Go/no-go snapshot, read on 2026-10-25

**Basis.** Branch `mvp-06/staging-config`, commit `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4`. The
working tree also carries other lanes' uncommitted work — 439 paths at the time of writing (367 tracked
modifications, 72 untracked), and the count changed while this task ran (426 → 439). **No SHA on this
tree is a release candidate yet**: a releasable artefact is a commit chosen after that work is either
merged or set aside, and every row below must be re-read at that SHA.

Verdict vocabulary is the runbook's: a criterion is **MET** only when the artefact proves it *for this
release*, not when nobody has contradicted it.

### 2.1 The nine go/no-go criteria (runbook §4.1)

| # | Criterion | What is actually on the tree | Verdict |
|---|---|---|---|
| **G-1** | Release gates 14/14 PASS, from a run at the go-live commit | `project-control/RELEASE_GATES.json` is the **2026-10-13** run: its `schemaScan.migrations` is **79** and its RB-12 evidence says "8 days ago", while `npm run check-migrations` today reports **139 migrations, tip snapshot 0138** (exit 0). The record therefore predates the schema it would certify. `docs/30_RELEASE_CERTIFICATION/RELEASE_GATES.md` prints "Sources as of 2026-10-25" but its body is that same older run — a regenerated header does not freshen a run. CI cannot produce a fresh one: **DEF-091** (every workflow `startup_failure` since 2026-10-19). | **NOT MET** — needs a local `node project-control/release-gates.mjs` at the release SHA (E-04) |
| **G-2** | RB-12 PASS with a production or production-restored `source`, within 30 days | `project-control/BACKUP_RESTORE_DRILL.json`: `ranAt` **2026-10-05T14:25:47.447Z** (20 days), `source` **`salis@localhost:5445/salis_drill_scale`**, `passed: true`, 221 tables, row counts equal, RLS forced and enforced, journal 79/79/79, `durationMs` 35,692. It proves the tooling on a local scaled dataset, not restorability of production. | **NOT MET** — the runbook says so itself (§2 scope caveat) |
| **G-3** | Latest certification report says the scope is certifiable and its owner decisions are signed | `project-control/REQUIREMENTS_BASELINE.json` → `signoff.countersignature: "PENDING"`, `decision: "PENDING"` with the options `ACCEPT_RC_SCOPE_WITH_NAMED_GAPS / REQUEST_CHANGES / REJECT`. | **NOT MET** |
| **G-4** | No open P0 or P1 in `DEFECTS.json` | Two P3 (DEF-012 performance, DEF-013 Arabic review) and three P2: DEF-091 (CI dead), DEF-092 (staging secrets truncated), DEF-093 (zod advisory, allowlisted to 2027-01-25). No P0, no P1. | **MET** (and see §3.4: DEF-091 still removes automated verification) |
| **G-5** | Load test met its target, or the owner accepted the shortfall in writing | `project-control/LOAD_TEST.json`: `verdict: **FAIL**`, `commit 5d0534857`, **2026-10-05**, 20 concurrent, 10 endpoints, thresholds **PROPOSED [D]** (p95 500 ms, 1 % errors). DEF-012 records the remainder: after the fixes, nine of ten pass and **login** measured 502.5 / 519.1 ms against the 500 ms budget, twice. No waiver exists. | **NOT MET** |
| **G-6** | Every row of runbook §3.1 closed or explicitly waived | **0 of 23 closed.** Named owners' items still open: OA-10 (CI runners), OA-11 (branch protection), OA-14 (production host — the runbook's P-01), OA-15 (real-environment drill, `BLOCKED` on OA-14), OA-21/OA-22 (sub-processors and vendors), OA-30 (counsel). | **NOT MET** |
| **G-7** | The T-2d rehearsal completed every step of §6 and §8 on the production stack, including a rollback | No rehearsal log exists anywhere in the tree (searched `project-control/`, `docs/29_OPERATIONS_DEVOPS/`, `docs/30_RELEASE_CERTIFICATION/`). There is no production stack to rehearse on. | **NOT MET** |
| **G-8** | Alert routes loaded, and one test alert reached the on-call phone | `docs/29_OPERATIONS_DEVOPS/OBSERVABILITY.md` §4 "What is NOT instrumented" → "The consequence": "Most of the trigger conditions in the existing runbooks cannot currently fire… there is no replication and no alerting." The notification target is **[H]** (`ON_CALL.md` §5, GO_LIVE P-23). | **NOT MET** |
| **G-9** | On-call rota and incident commander named for T-0 → T+7d | `ON_CALL.md` header (line 11): "**No rotation exists, and none is named here.** Roles only." §4 names the roles in the ladder, not the people. P-22 is undecided. | **NOT MET** |

### 2.2 The five engineering prerequisites (runbook §3.2)

| # | Item | What is on the tree | Verdict |
|---|---|---|---|
| **E-01** | API origin added to `connect-src`, `gen:headers` re-run, `check-headers` green | `app/security-headers.mjs:77` still emits `connect-src 'self'`, and `vercel.json` carries the same CSP for the deployed app. No API origin is permitted, so a browser refuses every call to a separately hosted API regardless of CORS. | **NOT DONE** |
| **E-02** | `VITE_API_URL` set for the production build | `app/.env.example` documents it as the only variable the app reads and keeps it **commented out**; no build configuration in the tree sets it. The deployed bundle is therefore a fixture-mode build (`GO_LIVE_RUNBOOK.md` §1). | **NOT DONE** |
| **E-03** | The red tests in the certification report triaged: fixed, or recorded as DEF with a severity | Server `npm run typecheck` today: **exit 2, three errors** — two in the uncommitted `server/src/ops/backup/offhost.ts` (another lane's in-flight file) and one in the orphaned untracked `server/tests/obd-live-bridge.test.ts` (`liveObdBridge` is not exported). App and server suite results are quoted in `MVP-30.md` §5 with whatever they produced. DEF-091 means nothing verifies this automatically. | **NOT DONE** |
| **E-04** | A fresh `node project-control/release-gates.mjs` at the go-live commit, server suite as a non-superuser role | Cannot be produced until the release SHA exists; the last run is 12 days older than the migration tip. | **NOT DONE** |
| **E-05** | Off-host backup copy and a scheduled backup or PITR on the database host | `BACKUP_RESTORE_DRILL.md` §7: nothing in the repository ships backups off-host, encrypts them at rest or schedules them. The backup subsystem now exists and is runnable — `server/src/ops/backup/{run,offhost,archive,crypto,policy,status}.ts`, `server/scripts/backup-scheduled.ts`, the `npm run ops:backup` entry in `server/package.json`, and its suites — but **no host runs it**, no `BACKUP_*` variable is set anywhere, and no off-host bucket or lifecycle is configured. (The 2026-10-25 text here said "no npm script, no test"; both are now false.) | **NOT DONE** — code and command exist; scheduling, credentials and an off-host destination do not |

### 2.3 The environment the cutover targets

| Fact | Evidence |
|---|---|
| No production API or database exists; the host and region are OA-14, still `OPEN` | `GO_LIVE_RUNBOOK.md` §1; `docs/03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md` OA-14 |
| No workflow deploys the API to production. The 11 workflows are `ci`, `mobile`, `pr-report`, `deploy-hostinger` and `site` (the static company site), `deploy-pages` (builds and publishes `app/dist`), `deploy-api-staging` (the staging VPS), three `staging-*` jobs and `restore-drill-quarterly` | `.github/workflows/` |
| The deployed app runs on fixtures; a live build would need E-01 + E-02 | `GO_LIVE_RUNBOOK.md` §1, §6 step 17 |
| CI cannot run any workflow, so every check in this pack is a local run | DEF-091 (P2, open) |
| Staging cannot reach its database either: both staging URLs are truncated, `STAGING_UAT_PASSWORD` does not exist | DEF-092 (P2, open) |

---

## 3. Drift found while preparing this pack

An operator who trusts a stale input will certify the wrong thing. These five were found by reading the
artefacts against each other at the pack's preparation date, and none was fixed in the pack itself (each
belongs to the lane that owns the file). A reconciliation pass on 2026-11-18 re-checked each item; its
outcome is recorded under it as **[reconciled 2026-11-18]**, against the checkout of that date
(`docs/launch-evidence-recon-20261118`).

1. **The gates record is older than the schema it would certify.** `RELEASE_GATES.json` (2026-10-13,
   79 migrations) versus `check-migrations` on the preparation date (139 migrations, tip 0138). Also visible inside the
   generated page: RB-12's evidence still says "ran 2026-10-05 … (8 days ago)", which dates the run to
   2026-10-13 even though the page's header reads "Sources as of 2026-10-25".
   **[reconciled 2026-11-18]** Still open in kind: the checked-in gate record is dated 2026-10-27 and the
   tree now holds 165 forward-only migrations (tip 0164). A fresh gate run at the release commit remains
   the closing action (runbook P-04 / §8).
2. **Two generated release pages contradict their own tables.** `KNOWN_LIMITATIONS.md` L-02 read
   "**0 of 441** product screens are not connected to the API (0 no backend collection, 0 design
   fixtures)" while `PRODUCTION_READINESS.md` PR-04 said "**312 of 441** wired". Read literally, L-02
   said nothing is unconnected *and* nothing is missing a backend, which was the opposite of the table
   above it. Both are generated by `tools/docs/generators/release.mjs`; neither may be hand-edited.
   Raised as Q4.
   **[reconciled 2026-11-18]** Fixed at the generator: `release.mjs` (and the capability page) now state
   the wiring numbers gap-aware — when the no-backend and design-fixture classes are empty the prose
   says explicitly that PR-04 decides only that, and that `wired of total` (352 of 471 at this checkout)
   is the data-backed count. Regenerated pages agree with their tables; Q4 is answerable from them.
3. **The runbook's own inventory sentence is stale.** §1 says `server/drizzle/` holds "64 forward-only
   migrations at the 2026-10-03 drill"; the drill record it cites (2026-10-05) already counted **79**,
   and the tip on the preparation date was **139**. **[reconciled 2026-11-18]** The tip is now **0164**
   (165 files); §1 below carries the current count and the drill record it cites.
4. **CI is the reason "a gate run at the go-live commit" is a local job now.** DEF-091 records that no
   workflow has started since 2026-10-19, that this is GitHub-side, and that branch protection is
   unavailable on the repository's plan (the API answers 403) — so runbook **P-04 cannot be closed as
   written**; it needs an owner decision on what protects `main` instead (Q2).
5. **The staging rehearsal path is closed too.** The T-2d rehearsal expects a production-shaped stack;
   staging's two database secrets are malformed (DEF-092), so neither staging nor a production host can
   serve as the rehearsal target until the owner re-sets them or OA-14 is decided.

---

## 4. Cutover execution record

The commands are in `GO_LIVE_RUNBOOK.md` §6 (steps 1–21), the smoke checks in §8 (S-01…S-14), rollback
in §9. This section is the **form**. Each row is filled by the operator at the time of the step: start,
end, operator, output reference (log path, screenshot name, curl body), and PASS/FAIL. A row left blank
is not a pass.

**Rule for every row:** if the output does not match the expected result the runbook states, stop and
go to §9. Do not "fix forward" during the window.

### 4.1 Before the window (T-1d)

| # | Item | Owner | Recorded value | Status |
|---|---|---|---|---|
| 1 | Release SHA chosen, committed, and the artefact built from it | | SHA: | |
| 2 | G-1 local gates run **at that SHA** (`node project-control/release-gates.mjs`) | | run timestamp, 14/14: | |
| 3 | G-2 drill record with a production `source` | | `ranAt`, `source`, `passed`: | |
| 4 | Owner release authorization signed (§6) | **[H]** | signed at: | |
| 5 | Rota, incident commander, alert target and rollback authority named | **[D]** | names/phones in the secret store, not here: | |
| 6 | Rollback anchors captured: previous app deployment id, previous API SHA (none on first go-live), `DEPLOY_BACKUP_DIR`, DNS zone export | | ids/paths: | |

### 4.2 The window (T-0)

| Phase | Runbook steps | Expected result | Evidence recorded | PASS/FAIL |
|---|---|---|---|---|
| Freeze and pre-flight | §6.1 steps 1–5 | `db:seed` and `db:seed:passwords` **both refuse** under `NODE_ENV=production`; `pg_dump --version` and `show server_version` both 16.x | exits and versions in the log | |
| Install | §6.2 step 6 | `npm ci` in `packages/contract` then `server`; `typecheck` exit 0; `check-migrations` reports the expected tip | command tails | |
| Stop writers (re-deploy only) | §6.3 steps 7–8 | `/ready` no longer answers; no app-role sessions left | counts | |
| Migrate | §6.4 step 9 | `backup … (N bytes, mode 0600)`, `verified <n> migrations recorded, <m> tenant tables forced, app role <role> saw 0 cross-tenant rows`, `deploy-migrate: done` | full tail; on a first deploy the isolation probe warns "unobserved (expected on a first deploy)" | |
| Backup off-host | §6.4 step 10 | The dump named in step 9 is copied off the host; `sha256sum` recorded | checksum + destination | |
| Boot | §6.5 steps 11–13 | Boot succeeds with no refusal message; `/health` 200; `/ready` 200 `{"status":"ready"}` | both bodies | |
| Lead organization (first go-live only) | §6.5 step 12 | `PUBLIC_LEAD_ORG_ID` is a real organization id, not the demo id | id (not a secret) | |
| Providers | §6.6 step 14 | `GET /diagnostics/integrations` and `GET /auth/providers` match the intended state; every provider set live reports configured; **nothing reports `mock`** | both JSON bodies | |
| ZATCA | §6.6 steps 15–16 | Mode as authorised; `GET /zatca/status` shows it with nothing missing; if not `off`, the drain cron exists and one run exits 0 | status body + cron log | |
| App | §6.7 step 17 | Production deployment Ready; response headers carry the regenerated CSP; the built bundle references the API origin | deployment id + header + grep of the bundle | |
| DNS and TLS | §6.8 step 18 | `dig` from two outside resolvers; `curl https://<api>/ready` 200 | dig output, curl body | |
| Smoke | §6.9 step 19 | S-01…S-14 below | one row each | |
| Declare live | §6.9 steps 20–21 | Incident commander declares live in the log; owner confirms; hyper-care starts | timestamp + notice 4 | |

### 4.3 Smoke checks (runbook §8) — record one row each

| # | Check | Pass condition | Observed | PASS/FAIL |
|---|---|---|---|---|
| S-01 | Liveness | 200 `{"status":"ok",…}` | | |
| S-02 | Readiness | 200 `{"status":"ready"}` | | |
| S-03 | Arabic by default | `<html lang="ar" dir="rtl">`, login screen in Arabic | | |
| S-04 | Live mode, no CSP block | Requests to the API origin; **zero** CSP violations in the console | | |
| S-05 | Login as owner | 200; dashboard from the API; session survives reload | | |
| S-06 | Customer → estimate → invoice (draft) | Each 2xx; each record reads back after reload | | |
| S-07 | Issue and pay (only if authorised, §6 field "S-07 in production") | `unpaid` → `paid`; credit note issues | | |
| S-08 | CORS preflight | `access-control-allow-origin: https://salisauto.app` | | |
| S-09 | ZATCA in its mode | `off`: Phase-1 QR only. `production`: nothing missing, queue counts present | | |
| S-10 | Integrations | Matches step 14; nothing unexpectedly unconfigured; nothing `mock` | | |
| S-11 | Metrics scrape | `http_requests_total` > 0; Prometheus `up == 1` | | |
| S-12 | Metrics not public | 404 without a token, with a wrong token, and with a user token | | |
| S-13 | Cross-tenant 404 | 404 for the other organization's customer id (never 403, never 200) | | |
| S-14 | No demo data | Platform-scoped count of the demo organization id = 0 | | |

### 4.4 Rollback decision (record even when not taken)

| Field | Value |
|---|---|
| Symptom first seen (time, check id) | |
| Component rolled back (§9.1 app / §9.2 API / §9.3 database / §9.4 DNS) | |
| Approver (owner is required for a database restore that loses writes) **[H]** | |
| Writes lost / ZATCA documents rewound (state the number) | |
| Restore drill re-run after the restore (`passed`, `rlsForced`, `rlsEnforced`) | |
| Customer communication sent (notice 5, AR + EN) | |

---

## 5. What "production evidence" has to be, per acceptance criterion

MVP-30's acceptance sentence names four proofs. Each is defined here as an artefact that a reviewer can
check without being told what happened. **None of them exists today**; the "what exists" column says
what is on this tree instead.

### 5.1 Real API/data mode — not a fixture build

| Would count | What exists on 2026-10-25 |
|---|---|
| **(a)** The production bundle contains the API origin: a build made with `VITE_API_URL=https://<api-host>/api/v1`, and the built asset greps positive for that host | No build in the tree sets `VITE_API_URL`; `app/.env.example` keeps it commented |
| **(b)** The response headers of the production site carry a CSP whose `connect-src` includes the API origin | `app/security-headers.mjs:77` and `vercel.json` both say `connect-src 'self'` |
| **(c)** S-04: a browser on the production URL makes requests to the API origin and the console shows zero CSP violations | Deployed app is fixture mode (`GO_LIVE_RUNBOOK.md` §1) |
| **(d)** S-05 + S-06: a record created through the UI reads back after reload, from the database, with its id | Only proven in the live suite against a local API + local PostgreSQL (`app/e2e/live/`, run via `playwright.live.config.ts`), never in production |
| **(e)** `GET /diagnostics/integrations` reports no provider as `mock`, and every provider the runbook's step 14 set live reports configured | No production instance exists; the mock's own status is `configured: false` by design (MVP-18) |

**Verdict: NOT PROVEN.** The code path is data-backed (PR-04 at the 2026-11-18 reconciliation: 352 of 471 screens wired, 0 mock-only, the rest reading no collection by design),
but the deployed artefact is a fixture build — the acceptance sentence is about production evidence, not
about code.

### 5.2 Supported journeys

The supported journeys are the three in `project-control/mvp/MVP_JOURNEY_MANIFEST.md`: **GP-MVP-01**
individual → garage (8 steps, 19 screens), **GP-MVP-02** full garage cycle (14 steps, 29 screens),
**GP-MVP-03** garage → supplier (11 steps, 13 screens). The manifest states plainly that it "does not
claim that any journey has been run end to end".

| Would count | What exists on 2026-10-25 |
|---|---|
| A per-journey, per-step result on the production stack: step id, action, HTTP status, the id of the record created, and the screen that read it back — one table per journey, signed by the operator | `project-control/GOLDEN_PATHS.json`: 23/23 passing, 0 failing, generated **2026-10-07**, desktop + mobile projects — but against the **fixture build** (`playwright.config.ts` builds with no `VITE_API_URL`) |
| The same for the write paths, which only the live suite exercises: `app/e2e/live/{customer-persistence,deep-page,estimate-approval,invoice-paid,role-scope,session-reload,workshop-stage}.spec.ts` (7 specs) against a real API and a real PostgreSQL | They exist and are runnable locally (`npx playwright test -c playwright.live.config.ts`), on an `e2e-live` database rebuilt from the migrations. No production run, and no run recorded in this task |
| A customer-visible journey walked once from a real browser by a human, with the record ids in the log | Not done |

**Verdict: NOT PROVEN for production.** Fixture-mode golden paths and the manifest's step→test map are
scope evidence, not execution evidence.

### 5.3 Alerts — detection is not "a human notices"

| Would count | What exists on 2026-10-25 |
|---|---|
| The alert rules for the `ON_CALL.md` §5 conditions loaded in a running stack, each showing `up`/firing state | No alerting stack chosen (P-23 **[H]**); `OBSERVABILITY.md` states most trigger conditions "cannot currently fire" |
| One test alert that reached the named on-call phone (G-8), with the notification screenshot or the provider's log line | Not done; the notification target is **[H]** |
| S-11 and S-12: `/metrics` scraped by the monitoring host, and 404 for anyone without the token | The endpoint exists behind `METRICS_TOKEN` (boot refuses a short token in production); no scrape target exists |
| A rota with names and numbers for T-0 → T+7d, held where the operating organisation keeps them | `ON_CALL.md` header: no rotation exists; §4 gives roles only |

**Verdict: NOT MET.** The metric surface exists; the alerting function does not.

### 5.4 Backup ownership — a named owner, a schedule, and a restore that was proved

| Would count | What exists on 2026-10-25 |
|---|---|
| A named owner for backups and restores, recorded in the cutover log | Nobody is named |
| A schedule with retention and an off-host destination, actually running (E-05), plus one restore of a backup it produced | Nothing schedules backups (`BACKUP_RESTORE_DRILL.md` §7). The backup module and its `npm run ops:backup` entry now exist and are tested, but no host runs the timer and no `BACKUP_*` destination or key is configured anywhere |
| `BACKUP_RESTORE_DRILL.json` with `source` = the production database, `passed: true`, `rlsForced` and `rlsEnforced` true, within 30 days | The record's `source` is `salis@localhost:5445/salis_drill_scale`, dated 2026-10-05 |
| Measured RTO/RPO from that drill, next to the 4 h / 1 h targets | The local drill measured 35.7 s end to end on 1.72 GB / 2.99 M rows — a tooling measurement, not a production RTO |
| The pre-migrate dump of the cutover itself, copied off-host, with its sha256 in the log | No cutover has run |

**Verdict: NOT MET.**

---

## 6. Owner release authorization record — blank

An agent must not fill this in, and a name typed here without the owner's own decision is a fabricated
signature. Signing means all of the following are true, and the owner can say so:

1. The **release SHA** is the commit that was built, and it is the commit the gates ran against.
2. The **environment** is named (host, region, database, domain), and it is the one the operator will
   touch.
3. **Mode** is stated per surface: app build (fixture | live), ZATCA (`off` | `production`), card
   payments (`unconfigured` | `moyasar`), messaging, email.
4. Every **waiver** is listed by criterion id, with the reason and the residual risk accepted.
5. The **window**, the incident commander, the on-call rota, the alert target and the rollback
   authority are named.

```text
Release authorization — SALIS AUTO production cutover

Release SHA:                     ______________________________________
Built from branch:               ______________________________________
Environment (host / region):     ______________________________________
Database (host / name / role):   ______________________________________
App origin / API origin:         ______________________________________
App build mode:                  fixture | live
ZATCA mode at T-0:               off | production        (per organisation: ____________)
Card payments:                   unconfigured | moyasar
Waivers (criterion, reason, risk accepted):
  ____________________________________________________________________
Cutover window (AST):            ______-__-__ __:__  →  __:__
Incident commander:              ______________________________________
On-call (T-0 → T+24h):           ______________________________________
Alert target (where pages go):   ______________________________________
Backup owner:                    ______________________________________
Rollback authority:              ______________________________________
S-07 authorised in production:   yes | no   (an issued invoice is an immutable tax document)
Decision:                        GO | GO WITH WAIVERS | NO-GO
Decided by (repository owner):   ______________________________________
Date/time (AST):                 ______________________________________
```

A NO-GO is a valid outcome and needs no apology. The runbook's §4.2 meeting produces it.

---

## 7. Hyper-care pack (T+0 → T+7d)

Coverage, severities, response targets and escalation are in `ON_CALL.md` §3–§5; the daily checks are
`GO_LIVE_RUNBOOK.md` §11.2. This section is the paperwork those two require and currently lack.

### 7.1 Standing rules during the week

- Any customer-reported problem with **money, invoices, ZATCA or another tenant's data** is **P1 until
  proven otherwise** (runbook §11.1).
- P0/P1: page the on-call and post to the incident channel; the incident commander posts the first
  customer-facing status at 30 min (P0) / 60 min (P1) using notice 5, Arabic first (runbook §10.2).
- A hotfix goes through a PR and, if it touches the API, the same §6 steps 6–13, including a fresh
  pre-migrate backup. There is no shortcut (runbook §11.3).

### 7.2 Daily note — one per day, 17:30 AST

| Field | Day 1 | Day 2 | Day 3 | Day 4 | Day 5 | Day 6 | Day 7 |
|---|---|---|---|---|---|---|---|
| Availability (`/ready` uptime, gaps) | | | | | | | |
| 5xx ratio (24 h) | | | | | | | |
| p95, top 10 routes | | | | | | | |
| Restarts not explained by a deploy | | | | | | | |
| ZATCA queue: pending near `deadline_at`; drain exit code | | | | | | | |
| Gateway: `initiated` > 1 h, `processing`, `unapplied` | | | | | | | |
| Backup: off-host copy present; schedule succeeded; free space | | | | | | | |
| Open P0 / P1 / P2 | | | | | | | |
| Audit-log spot check (`request_id` present) | | | | | | | |
| Actions for tomorrow | | | | | | | |

### 7.3 Incident record — one per incident

```text
Incident id (INC-YYYY-MM-DD-NN):   ____________________
Detected by:                       alert | customer | operator      at __:__ AST
Severity:                          P0 | P1 | P2 | P3      graded by ____________
Customer impact (who, what, how long): ____________________________________
Data impact (tenant? personal data? money? ZATCA document?): ______________
Timeline (detect → first response → mitigation → resolution), AST times:
  ____________________________________________________________________
Rollback taken?                    yes | no      which (§9.x): __________
Records reconciled afterwards (payments / invoices / submissions): ________
DEF id opened                      DEF-____   (P0–P3 per DEFECTS.json policy)
Post-incident review                required: yes | no   / ref: __________
Customer communication             notice 5 sent AR + EN at __:__
```

### 7.4 Exit criteria — the owner's checklist (runbook §11.4)

| # | Criterion | Evidence to attach | Met |
|---|---|---|---|
| 1 | No open P0/P1, and none opened in the last 72 h | `DEFECTS.json` extract at the exit date | |
| 2 | Seven consecutive days with 5xx ratio and p95 inside the `ON_CALL.md` thresholds, apart from explained closed incidents | The seven daily notes | |
| 3 | No ZATCA submission passed `deadline_at` while pending; drain exited 0 for 72 h (when mode ≠ `off`) | Drain log tail | |
| 4 | Gateway reconciliation clean: no unexplained `initiated`, `processing`, `unapplied` | Reconciliation queries from `docs/gov-access/payment-acceptance.md` §5 | |
| 5 | A restore drill against the **production** database, `passed: true`, and the schedule proven by one restore | `BACKUP_RESTORE_DRILL.json` at the exit date | |
| 6 | Every incident has a post-incident review with actions filed | Incident records §7.3 | |
| 7 | Steady-state rota named, and `ON_CALL.md` §3 targets ratified (they are `[D] proposed`) | Rota record; ratification | |

### 7.5 Hyper-care exit record — blank

```text
Hyper-care exit — SALIS AUTO

Release SHA in production:        ______________________________________
Hyper-care window:                ______-__-__ __:__  →  ______-__-__ __:__
Incidents in the window:          P0 __  P1 __  P2 __  P3 __   (all reviewed: yes | no)
Criteria 1–7 above:               __ / 7 met        (attach this table, filled)
Residual actions and owners:      ______________________________________
Open risks accepted:              ______________________________________
Change freeze lifted:             yes | no        TTLs restored: yes | no
Decision:                         EXIT | EXTEND HYPER-CARE
Signed (repository owner) **[H]**:  ______________________________________
Date/time (AST):                  ______________________________________
```

**What this signature is not.** It is not a legal or tax sign-off, not a ZATCA clearance, not payment
acceptance, and not a statement that every screen has met real users. It is the owner closing the
heightened-watch period on the evidence above — nothing more. Those other conclusions live in
`docs/gov-access/zatca-tax-mode.md` and `docs/gov-access/payment-acceptance.md` and remain open.

---

## 8. External actions still needed, in the order that unblocks the most

| # | Action | Type | Current |
|---|---|---|---|
| 1 | Choose the release SHA: merge or set aside the 400+ uncommitted paths from other lanes, then freeze | **[D]** owner/orchestrator | not chosen |
| 2 | Choose the production host and region (OA-14 / P-01) and provision PostgreSQL 16 with the three roles | **[D]** | `OPEN` |
| 3 | Ratify or replace branch protection while CI is down (P-04 cannot run as written) | **[D]** | OA-11 `OPEN`, DEF-091 |
| 4 | File the GitHub Support ticket so Actions returns (DEF-091) | **[H]** | package ready: `docs/29_OPERATIONS_DEVOPS/GITHUB_ACTIONS_OUTAGE_DEF-091.md` |
| 5 | Re-set the two staging database secrets and `STAGING_UAT_PASSWORD` (DEF-092) if staging is to be the rehearsal target | **[H]** | `OPEN` |
| 6 | Decide whether the DEF-012 login p95 shortfall (502/519 ms vs a PROPOSED 500 ms) is waived, or cut its cost, and ratify the thresholds | **[D]** | thresholds `PROPOSED` |
| 7 | Choose and pay for the alerting stack, notification target and external uptime check (P-23), then load the rules and prove one alert | **[H]** | none |
| 8 | Name the cutover window, incident commander, rota and backup owner (P-22) | **[D]** | none |
| 9 | Run a drill against a real environment and commit the record (OA-15) — required before G-2 can pass | **[H]** | `BLOCKED` on OA-14 |
| 10 | Countersign the requirements baseline and accept or defer residual risks (P-06 / PR-15) | **[H]** | `PENDING` |
| 11 | External penetration test, UAT with a pilot workshop and its exit report (P-07, P-08) | **[H]** | none |
| 12 | Decide the ZATCA mode per pilot organisation and complete provider onboarding (P-16…P-20) | **[D]/[H]** | see `zatca-tax-mode.md`, `payment-acceptance.md` |
| 13 | Counsel and tax-adviser sign-offs (P-10, P-14, P-15) | **[H]** | `OPEN` |

---

## 9. Open questions this pack could not settle

| # | Question | Why an agent cannot answer it | Where it is decided |
|---|---|---|---|
| Q1 | Which SHA is the release candidate, given the tree carries other lanes' uncommitted work that changed under this task (426 → 439 paths)? | It is a scope-ownership decision | Runbook §4.3; the orchestrator |
| Q2 | With Actions dead (DEF-091) and branch protection unavailable on the plan, what protects `main` during the freeze? | Policy decision | `BRANCH_PROTECTION.md`; owner |
| Q3 | Is the DEF-012 login budget (500 ms p95 at 20 concurrent on a 4-core shared host) the right SLO, or is the threshold wrong? | The thresholds are `PROPOSED [D]` | `LOAD_TEST.json` thresholds; owner |
| Q4 | Which is true — PR-04's "wired" or L-02's "not connected"? (At the 2026-10-25 writing they read "312 of 441 wired" and "0 of 441 not connected", contradicting each other.) | Generated file; fixing it is the docs generator's lane — **resolved 2026-11-18**: `release.mjs` prose is now gap-aware and the regenerated pages agree with their tables (352 of 471 wired; 0 no-backend; 0 mock-only; 119 by design) | `tools/docs/generators/release.mjs` |
| Q5 | Is S-07 (issue a SAR 1.00 invoice and reverse it) authorised in production? | An issued invoice is an immutable tax document | Runbook §8 S-07; owner + tax adviser |
| Q6 | Does the pilot start on ZATCA `off` (Phase 1 QR only) or wait for Phase 2 onboarding? | Tax decision | `docs/gov-access/zatca-tax-mode.md` Q12 |
| Q7 | Are card payments launched unconfigured (counter only), or after merchant onboarding? | Commercial/legal decision | `docs/gov-access/payment-acceptance.md` D1/D6 |
| Q8 | Who is the backup owner, and what retention is adopted where the two published documents disagree (90 days vs 30)? | Ownership + policy | `server/src/ops/backup/policy.ts` header; owner |
| Q9 | Does any of this authorise deploying the app itself? | No. The app already deploys on push; the cutover is the API, database and the live build | Runbook §6.7 |

---

## 10. References

| Document | What it decides |
|---|---|
| [`GO_LIVE_RUNBOOK.md`](../29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md) | The procedure: prerequisites, go/no-go, T-minus timeline, steps, smoke checks, rollback, comms, hyper-care |
| [`ON_CALL.md`](../29_OPERATIONS_DEVOPS/ON_CALL.md) | Severities, response targets, escalation, alert routes, incident playbooks |
| [`OBSERVABILITY.md`](../29_OPERATIONS_DEVOPS/OBSERVABILITY.md) | Probes, logging, what cannot fire yet |
| [`BACKUP_RESTORE_DRILL.md`](../29_OPERATIONS_DEVOPS/BACKUP_RESTORE_DRILL.md) | The drill, `db:migrate:deploy`, restore procedure, off-host gap |
| [`RELEASE_GATES.md`](RELEASE_GATES.md) · [`PRODUCTION_READINESS.md`](PRODUCTION_READINESS.md) · [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md) | Generated release state — read with §3 of this pack |
| [`OWNER_ACTIONS.md`](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md) | The OA ids and their live status |
| [`MVP_JOURNEY_MANIFEST.md`](../../project-control/mvp/MVP_JOURNEY_MANIFEST.md) | The three supported journeys, step by step |
| [`DEFECTS.json`](../../project-control/DEFECTS.json) | The P0–P3 ledger this pack's G-4 reads |
| [`payment-acceptance.md`](../gov-access/payment-acceptance.md) · [`zatca-tax-mode.md`](../gov-access/zatca-tax-mode.md) | The two provider decisions that gate S-07/S-09 |
