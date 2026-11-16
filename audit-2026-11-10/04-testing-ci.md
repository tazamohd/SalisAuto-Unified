# Lane 4 — Testing, CI and release readiness

**Tree audited:** A — `C:\Users\Salisco\SalisAuto-Fix-Integration`, branch `fix/local-integration`, HEAD `36ae25d8069e2a0afb51ae56181166ff52c6a4e6`, working tree **1,373 entries uncommitted** (538 added, 797 modified, 35 deleted, 3 renamed). The merge is deliberately uncommitted, which has one consequence that colours everything below: **no CI run has ever seen this tree.** Every green in this report is a local run, not a pipeline result.

**Method:** read-only inspection plus targeted test runs. No code, git state, `.env` or database was modified. Two full-package suites *were* run because they need no database (app, contract) — numbers below are from those runs, at 2026-11-10 00:10–00:30 UTC. The server suite was **not** run (see §1).

---

## 1. Inventory

### 1.1 What exists, and what was actually executed

| Package | Test files | Cases (static count) | Runner | Run in this session? |
|---|---:|---:|---|---|
| `app/` unit + component | **345** (113 `tests/` root, 180 `tests/component`, 45 `tests/unit`, 7 under `src/`) | **6,225** | vitest 5.0.4 + RTL, jsdom | **Yes — 345 files, 6,225/6,225 passed** (189.7 s) |
| `app/` e2e | **76** Playwright specs (49 top-level, 19 `e2e/quadrants`, 8 `e2e/live`) | not counted per case | Playwright (chromium) | **No** — needs a build + preview server |
| `server/` | **313** (`server/tests/*.test.ts`, flat + `tests/zatca/`) | **4,291** `it`/`test` calls | vitest, node, `fileParallelism: false` | **No** — no database configured (see 1.3) |
| `packages/contract/` | **8** | **62** | vitest | **Yes — 8 files, 62/62 passed** (2.3 s) |

Command evidence:

```
cd app && npx vitest run tests/                       → 338 files, 6,161 tests passed, 182.10 s
cd app && npx vitest run <7 files under src/>         →   7 files,    64 tests passed,   5.47 s
cd packages/contract && npm test                      →   8 files,    62 tests passed,   2.32 s
```

6,161 + 64 = 6,225: the whole app unit/component suite is green, including the file previously reported red (see §5).

`project-control/TEST_REGISTRY.json` (generated 2026-11-07) catalogues **716 suites / 7,588 cases** across all packages — it counts the Playwright specs as cases, which the static vitest count above does not, hence the larger figure.

### 1.2 Server tests by risk area

Filename-keyword classification over the 313 files (a file can be counted in more than one area; the last line is the deduplicated total):

| Risk area | Files | `it`/`test` calls |
|---|---:|---:|
| Workshop / job card / estimate / inspection / vehicle | 41 | 394 |
| Accounting / ledger / invoice / VAT / bank / payroll | 25 | 281 |
| RBAC / authz / auth / OTP / SSO / impersonation / SOD | 20 | 325 |
| Backups / restore / drill / retention | 10 | 119 |
| ZATCA (e-invoicing) | 6 | 82 |
| RLS / tenancy / isolation | 6 | 72 |
| Payments / gateway / refunds | 7 | 62 |
| Monitoring / metrics / alerts / health | 5 | 45 |
| **Total (all areas)** | **313** | **4,291** |

Coverage exists for every named risk area. What is *not* established is that any of it passes **on this tree** — see 1.3.

### 1.3 Why the server suite is unverified here

- `server/.env` **does not exist**; no `DATABASE_URL` / `DATABASE_ADMIN_URL` is configured.
- PostgreSQL 16 **is** running (`postgresql-x64-16`, port 5432 accepting), and Docker 29.9.2 is installed — so the suite *could* run, but only with credentials and a database target this lane is not allowed to invent (the rule is: never mutate a database other than the suite's own `salis_auto_test`).
- `server/vitest.config.ts:19` requires `tests/global-setup.ts`, which refuses to run without a reachable PostgreSQL; `fileParallelism: false` (line 25) means one file at a time, ~2 h for the full set.

So: **4,291 server cases exist and none was executed in this audit.** Any statement below about server behaviour is inspection, not test evidence.

### 1.4 Screen-level coverage (from `project-control/TEST_STATUS.json`, generated 2026-11-09)

439 registered screens:

| Layer | Covered | Note |
|---|---:|---|
| Component (RTL render) | **126 / 439 (28.7 %)** | `route-smoke.test.tsx` deliberately excluded as the weakest possible test |
| Unit (`src/**` module test) | 6 / 439 | |
| Integration (MSW) | **0 / 439** | `msw` is a dependency imported by nothing — "this zero is real" |
| Visual regression | **0 / 439** | nothing captures or compares a screenshot |
| Route smoke | 439 / 439 | asserts only that something rendered |
| a11y (axe), tablet, RTL | 439 / 439 | Playwright sweeps, not run in this session |
| Mobile design implemented | 157 / 439 | |

This is the single most useful number in the file: **313 of 439 screens have no component test**, and the 439/439 figures that look like coverage are route-render smoke tests.

---

## 2. Endpoint coverage

### 2.1 The registry number

`project-control/API_REGISTRY.json` (generated 2026-11-07) records **1,456 endpoints**, of which **1,285 carry at least one matching test (88.3 %)** and **171 carry none (11.7 %)**.

How that match is made matters: `tools/docs/lib/model.mjs:236-247` matches a normalised path (params and ids wildcarded) and, where the spec states one, the HTTP method, against touch points extracted from test source by `tools/docs/lib/extract-tests.mjs`. It is **static path matching**, not observation of a request. It misses URLs built by a wrapper or a loop (the comment at `model.mjs:228-235` says so: "whatever remains still over-reports and is still real").

Verified consequence of that caveat: of the 171, **17 do appear in test source** the parser failed to link; **154 have no textual trace at all**.

Second, the denominator is not the route table. `/accounting/opening-balances` is registered at `server/src/routes/opening-balances.ts:170` and `:176` and is exercised by `server/tests/opening-balances.test.ts` — yet it is **absent from API_REGISTRY**. The registry both over-counts (`/:id/history` expanded for all 130 collections) and under-counts (bespoke routers absent). A runtime count exists (`server/scripts/endpoint-coverage.ts`, denominator from `app.printRoutes()`), but it needs a database and an instrumented suite run → **not run**.

### 2.2 What the 154 trace-less endpoints actually are

| Kind | Count | Interpretation |
|---|---:|---|
| `GENERATED` (generic collection router, `server/src/routes/collections.ts`) | 66 | One shared handler serves all collections; the marginal risk is per-collection config (search columns, writer schema, permission module), not handler logic |
| `EXPLICIT` (bespoke routers) | 88 | The real gap: unique code paths |
| of which `/:id/history` | ~60 | Served by **one** generic handler, `server/src/routes/history.ts:180-187` (loops every collection), and covered by `server/tests/history-read.test.ts` plus `proof-collections-01…10.test.ts` (10–22 `/history` assertions each) — **not a real gap** |
| **`EXPLICIT` excluding `/history`** | **26** | Genuinely no test names them |

That 26 is the honest headline: **26 bespoke endpoints, of 1,456 registered, have no test that reaches them.**

### 2.3 Fifteen highest-risk untested endpoints

Ranked by money, credential, consent-evidence and binary-access risk. Each was confirmed absent from test source by literal search, not only by the registry.

| # | Endpoint | Permission | Why it is high risk |
|---|---|---|---|
| 1 | `POST /auth/2fa/recovery-codes` | *(none declared)* | Account recovery for every 2FA user; the sole way back into a locked account. Neighbouring enrolment/verify routes are tested (`mfa-sso.test.ts:327-355`), this one is not |
| 2 | `DELETE /auth/biometric/credentials/:id` | *(none declared)* | Deletes a registered device credential — a credential-lifecycle write with no test |
| 3 | `POST /auth/biometric/punch-challenge` | *(none declared)* | Issues the attendance challenge; `time-clock-attendance.test.ts:140-148` tests only that a malformed body is rejected |
| 4 | `DELETE /invoices/:id/apply-discount-code` | `invoices:c` | Removes a discount from an invoice. `promotions.test.ts:538` tests **applying** to an invoice; releasing a discount from an invoice is untested (only the estimate equivalent is, at :487) — a money path |
| 5 | `POST /admin/rbac-matrix/bulk` | `admin:e` | Bulk permission-matrix write. The matrix itself is well tested (`rbac-matrix-enforcement.test.ts:124-361`); the bulk endpoint is not — one request can rewrite many grants |
| 6 | `POST /repair-cases/:id/consent-otp/request` + `/verify` | `insurance:e` | Customer consent by OTP — the evidence a regulated repair was authorised (PDPL-relevant). Zero tests, zero textual trace |
| 7 | `POST /repair-cases/:id/signoff-otp/request` | `insurance:e` | Same class: repair sign-off authorisation |
| 8 | `POST /repair-cases/:id/photos` + `/photos/:photoId/remove` | `insurance:e` | Evidence capture and removal — the removal half can erase claim evidence with no test |
| 9 | `GET /repair-case-photos/:id/file` | `insurance:v` | Binary download by id — the classic IDOR surface; tenant scoping here is asserted nowhere |
| 10 | `GET /workshop-photos/:id/file` | `jobcards:v` | Same for job-card photos. The *list* routes are tested (`workshop-ops.test.ts:321`), the file read is not |
| 11 | `GET/POST/PATCH/DELETE /vehicle-documents` (all four) | `vehicles:v/c/e/d` | An entire resource — including delete — with no test. `document-expiry.test.ts` tests the expiry sweep, not this CRUD |
| 12 | `PUT /vehicles/:id/vehicle-type` | `vehicles:e` | Reclassifies a vehicle; affects which rules, rates and inspections apply downstream |
| 13 | `POST /document-expiry/sweep` | `vehicles:e` | Triggers a cross-tenant sweep as an HTTP call. The *job function* is unit-tested (`document-expiry.test.ts:35` imports `runExpirySweepTick`), the endpoint that exposes it is not — different authz surface |
| 14 | `POST /document-expiries/:id/acknowledge` | `vehicles:e` | Operator acknowledgement that suppresses an expiry warning — a compliance record |
| 15 | `GET/POST/PATCH /commissions/rules` + `GET /commissions/statement` | `hr:v/c/e` | Pay-affecting configuration. `commission-rules.test.ts` and `commissions.test.ts` exist but never name these paths; nothing tests the rule CRUD or the statement |

Just outside the fifteen: `POST /time-clock/entries/:id/location-approval` (`timeclock:e`, zero trace) and `PATCH /maintenance-templates/:id` (create/list are tested at `maintenance-schedules.test.ts:61,191`; the patch is not).

---

## 3. CI

### 3.1 `.github/workflows/ci.yml` — 20 jobs, 1,544 lines

Triggers: `push` to **main only**, every `pull_request`, `workflow_dispatch` (`ci.yml:19-22`). Four jobs are additionally gated `if: github.ref == 'refs/heads/main' || workflow_dispatch`: **`a11y-inventory`, `tablet`, `rtl-layout`, `dast`**. Everything else runs on a PR.

| Job | What it runs | Could it pass today? |
|---|---|---|
| `build` | `npm ci`, typecheck, `npm test`, build (`SALIS_BUILD_KIND=test`), then 16 gate scripts: bundle budget, service worker, headers, registry, no-fake, ux ratchet, tokens, logical CSS, a11y copy, icons, native claims, claims register, store listing, smoke assertions, i18n, permissions, plus `check-app-gates-wired` and `check-package-scripts` | **Probably.** Typecheck, tests, tokens, i18n, a11y, headers, no-fake all verified green (shared context + this run). `build`, `check-bundle`, `check-sw` **not run here**. `check-app-gates-wired` → **OK (16 gates wired)**; `check-package-scripts` → **OK (3 packages)** — both run in this session |
| `lockfiles` | `node tools/ci/check-lockfiles.mjs` | Not run (it installs); lockfiles present for all three packages |
| `e2e` | build + preview, `npm run smoke`, `audit-arabic` desktop and mobile | **Not run.** Needs a build and chromium |
| `golden` | `npm run golden -- --ratchet` | **Not run.** Ratcheted, not green — the workflow comment says "sixteen of twenty-three paths fail today", yet the committed record says 23/23 passing (see §4) |
| `a11y` | `npx playwright test e2e/a11y.spec.ts` | Not run |
| `live-e2e` | postgres 16 service, migrate, seed, set demo passwords, start API on 3101, `verify-live-api`, `npm run e2e:live` through a proxied preview | Not run |
| `capture-fallbacks` | `e2e/native-capture.spec.ts` | Not run |
| `a11y-inventory` (matrix ×4) | `e2e/a11y-inventory.spec.ts --project=desktop --shard=n/4` | Not run; **main-only** |
| `tablet` (matrix ×4) | tablet sweep, 8 viewports × 439 screens | Not run; **main-only** |
| `rtl-layout` | `e2e/rtl-layout.spec.ts` | Not run; **main-only** |
| `contract` | contract typecheck + `npm test` | **Yes — 62/62 passed here** |
| `server-typecheck` | `npm ci` ×2, `npm run typecheck`, `npm run check-migrations` | **Yes** (typecheck pass and 150 migrations / tip 0149 / no drift already verified) |
| `server-test` | postgres 16 service, PG 16 client, **the whole suite via `project-control/release-gates.mjs --report-only`**, then a step that fails the job on any test failure and prints each failing test; uploads gates + vitest JSON. 135-min job timeout, 120-min inner allowance | **Cannot be evaluated here.** Needs the suite; ~82 min on a 4-core runner per the workflow's own comment |
| `restore-drill` | migrate + seed a throwaway DB, `scripts/backup-restore-drill.ts`, upload the record | Not run (needs DB + PG 16 binaries) |
| `e2e-live` | `playwright.live.config.ts`, whose `webServer` starts `scripts/e2e-live-server.ts` (migrate+seed+API) and a built preview — self-contained, does not use the service DB directly | Not run |
| `legacy-salis-gms` | `legacy/salis-gms`: typecheck, lint, 249-file test suite, build (needs its own postgres + `SESSION_SECRET`) | Not run; workspace **is present** |
| `security` | gitleaks, `npm-audit.mjs` on all three workspaces, and a bash scan for committed database dumps | Not run (network + `GITHUB_TOKEN`); `GITHUB_TOKEN` is the **only** secret in `ci.yml` |
| `docs` | `node tools/docs/check.mjs` — regenerates docs and fails on drift | **Deliberately not run**: the toolchain writes drifted files back to disk (`tools/docs/lib/write.mjs`), which would mutate the tree |
| `licences` | tooling tests + `node tools/security/licence-audit.mjs` | **Yes — run here: PASS**, 0 production packages outside the allow-list (app 148 prod / 285 dev, server 148 / 187, contract 0 / 71) |
| `dast` | ZAP api-scan + baseline against a live lane, judged by `zap-triage.mjs` | Not run; **main-only**, needs Docker |

Two structural observations:

- **No job, step or flag is `continue-on-error`**, and no job is `if: false`. There is no dead job. The three main-only jobs plus `dast` are scheduled gates, not skipped ones — they simply never run on a PR, so a PR can be fully green while the axe inventory, tablet sweep, RTL sweep and DAST have not run on that code.
- `golden` passes by **ratchet against `BASELINE.json`**, not by being green. Its own comment (`ci.yml:314`) says sixteen of twenty-three paths fail; the committed record claims 23/23. One of those two statements is stale (see §4).

### 3.2 The other eleven workflows

| File | Trigger | Jobs | Secrets |
|---|---|---|---|
| `deploy-api-staging.yml` | `workflow_run: CI completed` on main + dispatch | `deploy` | `STAGING_SSH_HOST/USER/PORT/KEY/KNOWN_HOSTS` |
| `deploy-hostinger.yml` | `workflow_run: CI` on main + dispatch | `deploy-site` | `HOSTINGER_FTP_*` |
| `deploy-pages.yml` | `workflow_run: CI` on main + dispatch | `build`, `deploy` | none |
| `mobile.yml` | push main + dispatch | `android` (ubuntu, Java 21), `ios` (macos-15) | `ANDROID_KEYSTORE_*`, `IOS_CERTIFICATE_*`, `IOS_TEAM_ID` — **optional**: absent secrets produce an unsigned debug APK / simulator app |
| `pr-report.yml` | `pull_request` → main | `report` | none |
| `restore-drill-quarterly.yml` | cron `17 3 1 1,4,7,10 *` + dispatch | `scaled-drill` | none |
| `staging-backup-drill.yml` | weekly cron (Fri 01:23 UTC) + dispatch | `backup-restore-drill` | `STAGING_DATABASE_*` |
| `staging-db-setup.yml` | dispatch | `migrate-seed-verify` | `STAGING_DATABASE_*`, `STAGING_DEMO_PASSWORD` |
| `staging-uat-tenant.yml` | dispatch | `uat-tenant` | `STAGING_*` |
| `site.yml` | push main on `sites/salisauto/**` | `build` | none |
| `ci.yml` | see above | 20 | `GITHUB_TOKEN` |

The three deploy workflows fire **only after a successful CI run on main**, so they are not a release risk today — they are downstream of the reds in §4. `mobile.yml` is worth flagging on its own: both mobile jobs build with `SALIS_BUILD_KIND: demo` and the comment states "the packaged app ships the fixture demo — there is no API origin in the bundle". A signed store build from this configuration is **a demo app, not a connected client**.

### 3.3 The "12 CI failures on main" claim

Not verifiable from this machine: `gh` is installed but **not authenticated** (`gh auth status` → not logged in), and there is no CI history in the tree. Treat "main's CI had 12 failures" as **reported, unverified**. What *is* verifiable is that this tree cannot produce a CI run at all until the merge is committed.

---

## 4. Release gates

`project-control/RELEASE_GATES.json` was generated **2026-10-27T16:20:06Z — 13.3 days ago**, by `release-gates.mjs`, against a different checkout (`5cee2b7b…`, per RB-03's own evidence). Committed verdict: **4 PASS · 3 FAIL · 7 UNCHECKABLE, `certifiable: false`**, 14 gates (RB-01…RB-14).

### 4.1 What each gate says today

| Gate | Committed | Would decide today | Evidence |
|---|---|---|---|
| RB-01 No P0 defect | PASS | **PASS** | Mapping is `BLOCKER→P0`, `CRITICAL→P1` (`SEVERITY_MAPPING.json`); `FINDINGS.json` has 49 entries, **0 not RESOLVED**; `BLOCKERS.json` has 2 open but graded HIGH and MEDIUM — **ungraded, so neither gate speaks to them** |
| RB-02 No P1 defect | PASS | **PASS** | same |
| RB-03 No critical golden-path failure | UNCHECKABLE | **UNCHECKABLE** | `GOLDEN_PATHS.json` (2026-11-07) carries **no `releaseSha`, no `lane`, no `mode`**; `verifyGoldenRecord` (`app/scripts/lib/journey-evidence.mjs:404-420`) returns three reasons → not a record of this checkout |
| RB-04…RB-08, RB-11, RB-14 | UNCHECKABLE | **UNCHECKABLE** | Decided by the server suite, which has no database here |
| RB-09 No critical vulnerability | **FAIL** | **FAIL (recorded)** | `npm audit`: 2 blocking highs — `zod` in app **and** server ("Zod can exhaust memory while validating oversized constrained collections"). Not re-run (needs network); the code has not changed in a way that would retire the advisory |
| RB-10 No exposed secret | **FAIL** | **FAIL** | The two findings still exist in the tree: 1 `sk_live_…`-shaped match in `docs/_WRITING/02_full_topics/10_integrations.md:265` and 1 `BEGIN … PRIVATE KEY` block in `docs/_WRITING/03_wave1_expansion/New folder/01_cicd_pipeline.md:442`. Rotation is recorded as done (`SECRET_ROTATION_LOG.json`, BLK-003, 2026-09-17; `pending: []`). Both matches look like documentation samples — but the gate as written fails, and a doc that contains a live-key-shaped string and a private-key block is worth removing regardless |
| RB-12 Backup restore drill | PASS | **FAIL — drill overdue** | See 4.2 |
| RB-13 No broken critical mobile workflow | PASS | **PASS (on an unattributable record)** | Reads `GOLDEN_PATHS.json` rows with a mobile project. **This gate has no provenance check** — only RB-03 calls `verifyGoldenRecord` (one call site, `release-gates.mjs:1273`). So RB-13 reports PASS from the same record RB-03 refuses to accept. That inconsistency is a defect in the gate set |

**Expected tally if run now: 3 PASS · 3 FAIL · 8 UNCHECKABLE, `certifiable: false`** — worse than the committed 4/3/7, and still not certifiable either way.

### 4.2 The restore drill: 35 days old, and behind the schema

`project-control/BACKUP_RESTORE_DRILL.json`:

- `ranAt: 2026-10-05T14:25:47Z` → **35 days ago** at 2026-11-10T00:24Z.
- `RESTORE_DRILL_MAX_AGE_DAYS = 30` (`release-gates.mjs:1017`); the evaluator FAILs past it (`:1078-1084`, "drill overdue — a drill is a cadence, not a one-off"). The committed PASS was written when the record was 22 days old; **it has since expired**.
- Content: 221 tables, row counts equal, `rlsForced: true`, `rlsEnforced: true`, `journalIntact: true`, `passed: true`, 35.7 s.
- Source: **`salis@localhost:5445/salis_drill_scale`** — a local synthetic scale database, not staging and not production. The gate's own text says a drill of a seed database "proves the procedure, not production restorability".
- The drilled database carried **79 rows in `drizzle.__drizzle_migrations`**; this tree has **150 migration files, tip 0149**. So the record also describes a schema roughly half the current one.

`restore-drill-quarterly.yml` (cron, Jan/Apr/Jul/Oct) exists and would have been due 2026-10-01; `staging-backup-drill.yml` runs weekly with staging URLs but requires `STAGING_DATABASE_*` secrets whose presence cannot be checked from here.

### 4.3 What would block a release today

In order of decisiveness: **RB-12 (overdue drill), RB-10 (two secret-shaped strings), RB-09 (zod high in a production dependency), and the eight UNCHECKABLE gates** — six of which are decided by a server suite that has not run against this tree, one by a golden record that cannot be attributed to it, one by an invoice/payment journey read from that same record.

---

## 5. Reds, skips and flakiness

### 5.1 The "known red" is not red on this tree

`app/tests/technician-jobs-redirect.test.tsx` (staged/added as part of the uncommitted merge) was reported as the single app failure (6,224/6,225) in the earlier verification. It is **green now**, twice:

```
npx vitest run tests/technician-jobs-redirect.test.tsx        → 1 file, 4/4 passed, 6.55 s
npx vitest run tests/                                        → 338 files, 6,161/6,161 passed (includes it)
npx vitest run --coverage                                    → 345 files, 6,225/6,225 passed
```

The test asserts that `/technician-app-jobs` and `/technician-mobile` are not registered and redirect to `/technician-portal-my-jobs`; `technician-portal-my-jobs` is present in `app/src/data/generated/spec-screens.ts`. Either the earlier run predates a fix in the merge, or the file is order-dependent — I could not reproduce a failure in three runs, so **do not carry "known red" forward as a fact**. If the parent lane needs certainty, the discriminating experiment is a full-suite run on a clean checkout of the merge parent.

### 5.2 A red gate nobody runs: coverage

`app/vitest.config.ts:63-79` defines thresholds — lines 25, statements 25, functions 60, branches 75, plus 90 % for `src/data/rbac.ts`, `Money.tsx`, `Charts.tsx`. **`npm run coverage` is never invoked by `ci.yml`** (the only "coverage" match in the file is a comment). Run once here:

```
cd app && npx vitest run --coverage
Statements : 60.21% (20809/34558)
Branches   : 51.33% (16979/33078)
Functions  : 52.47% ( 6552/12486)
Lines      : 62.27% (19338/31054)
ERROR: Coverage for functions (52.47%) does not meet global threshold (60%)
ERROR: Coverage for branches (51.33%) does not meet global threshold (75%)
```

The suite is green; the **coverage gate is red**. The thresholds were calibrated for a smaller tree (the comment cites 28.4 % lines / 81.8 % branches / 65.2 % functions); the tree grew and the ratios fell, and because no CI step runs the script, nothing noticed. Either the numbers are re-baselined (a decision, recorded) or coverage work is scheduled — right now the repo holds a gate that fails silently.

### 5.3 Skips and focus markers — complete list

| Where | Marker | What it is |
|---|---|---|
| `server/tests/business-rules-section-12.test.ts:444` | `it.skip` | The **only** skipped server test: "keeps standard, estimated, actual and billed labour as four distinct values", blocked on `V5-26-FOLLOWUP · LABOUR-VALUES` (the job-costing labour model does not exist yet) |
| `app/e2e/offline.spec.ts:29` | `test.skip(({ browserName }) => …)` | Conditional: service-worker suite only on chromium. Not a coverage hole |
| everywhere | `it.only` / `describe.only` | **none** — no accidentally focused suite |
| everywhere | `test.todo` | **none** |

Scope of that sweep: `server/tests`, `server/src`, `app/src`, `app/tests`, `app/e2e`, `packages/contract/src` and `legacy/salis-gms` — the legacy workspace returns 0 `.only` and 0 skips as well.
| `app/tests/money-f007.test.ts:12`, `app/tests/unit/rbac.test.ts:140`, `server/tests/job-assignment-response.test.ts:313` | comments only | Describe cases that *were* `it.fails`; the marker is gone, the comments remain |

Flake policy: fixture Playwright config retries once on CI (`app/playwright.config.ts:118`), 30 s test timeout; live config `retries: 0` (`app/playwright.live.config.ts:53`); app vitest raises `testTimeout`/`hookTimeout` to 20 s with the comment that the 5 s default was expiring on scheduling latency. No vitest `retry` is configured anywhere, so a flaky component test fails the build first time.

### 5.4 Arabic coverage: 88 %, and the test cannot fail

`app/src/data/ar-coverage.test.ts` prints **`Arabic coverage: 5892/6700 (88%) — 808 strings still English`** and its own test name is "reports the outstanding gap without failing the build". The static gate `check-i18n` passes (7,036/7,036 keys resolve); 808 user-visible strings do not. Against the house rule "Arabic and English for every string", that is a gap of 808, measured but not enforced.

---

## 6. What is not tested at all

Ordered by pilot relevance.

1. **The server, on this tree.** 313 files / 4,291 cases exist; none ran. Seven of fourteen release gates are decided by them. This is the largest single unknown in the audit.
2. **All 76 Playwright specs.** Route smoke, golden paths, axe, tablet, RTL, Arabic render, live API lanes, camera fallbacks. The committed golden record says 23/23 passing but cannot be attributed to this commit (no `releaseSha`).
3. **Government / regulated adapters.** `server/src/gov/` has 4 ports (`identity-verifier`, `document-verifier`, `commercial-registry`, `online-payment`) and `adapters/registry.ts` throws `GovAccessNotConfigured` (`registry.ts:43`, `:95`). Only the **identity** port's refusal is tested (`identity-verifier-port.test.ts:78-93`, `identity-callbacks.test.ts:139-158`). **`document-verifier`, `commercial-registry` and `online-payment` have no test asserting the unconfigured refusal** — so three of four ports could regress to a silent success without a red test. No test calls a real endpoint, which is correct.
4. **Mobile builds.** `mobile.yml` builds a `SALIS_BUILD_KIND: demo` bundle with no API origin, and silently degrades to an unsigned debug APK / simulator app when signing secrets are absent. Nothing tests a connected mobile client, and the job runs on main only.
5. **Visual regression: 0 of 439 screens.** Nothing captures a screenshot.
6. **Integration tests (MSW): 0 of 439 screens.** The dependency is installed and imported by nothing.
7. **313 of 439 screens have no component test** — including, by the registry's own count, whole accounting and HR areas where only module-level tests exist.
8. **26 bespoke endpoints** (§2.3), of which the money/credential/consent ones matter most.
9. **Opening balances.** Better than feared: `server/tests/opening-balances.test.ts` (150 lines) covers `GET`/`POST /accounting/opening-balances` including a second-entry 409 and a two-role refusal. There is **no opening-balance screen** (`screens.ts` has zero matches) and the endpoint is **missing from API_REGISTRY** — so the API exists and is tested, the UI does not exist, and the documentation does not know about either.
10. **ZATCA against a real authority.** 6 files / 82 cases cover the chain, QR, signing, fatoora client and tax-mode boundary — against fixtures. That is the correct boundary; nothing proves a live clearance, and nothing should.
11. **Restore of the *current* schema.** The only passing drill is 35 days old and its database carried 79 of 150 migrations.

---

## 7. Verdict

**Could this tree be released to a pilot today? No.**

Not because a test is red — the app suite is green (6,225/6,225), the contract suite is green (62/62), and the one test carried forward as red does not reproduce. The blockers are of a different kind:

1. **The tree has never been through CI.** 1,373 uncommitted entries; every green here is a laptop result. Commit the merge (or push the branch) and let `ci.yml` run before anything else is claimed.
2. **Seven of fourteen release gates are UNCHECKABLE solely because the server suite has not run against this tree.** Point `DATABASE_URL`/`DATABASE_ADMIN_URL` at a disposable PostgreSQL 16 and run it (≈82 min on a 4-core runner, per the workflow's own measurement). This is the highest-value hour in the whole plan.
3. **Re-run the restore drill** against a database at the current schema (temporary) 150 migrations. RB-12 is overdue at 35 days against a 30-day cadence, and the last drilled database was at 79 migrations. Command is in `release-gates.mjs:1018-1020`.
4. **Clear RB-10's two findings** — remove or replace the key-shaped strings in the two `docs/_WRITING` files — and **decide RB-09's zod advisory** (upgrade, or record an accepted-risk entry with an owner and an expiry in `tools/ci/npm-audit-allowlist.json`).
5. **Re-run `npm audit`** on the merged tree so RB-09 is decided on today's lockfiles rather than 2026-10-27's.
6. **Fix or re-baseline the coverage gate** (measured 62.3 lines / 51.3 branches / 52.5 functions against 25/75/60 thresholds) and, if it is meant to be a gate, add `npm run coverage` to `ci.yml`. A gate outside CI is a script.
7. **Stamp the golden record** with `releaseSha`/`lane`/`mode` and re-run `npm run golden -- --ratchet` on the merged commit, so RB-03 and RB-13 read the same attributable evidence. RB-13 currently passes on a record RB-03 rejects.
8. **Before a real pilot, not before a staging pilot:** the 26 untested bespoke endpoints (start with 2FA recovery codes, biometric credential deletion, the invoice discount release, and the insurance consent/sign-off OTP trio); a component test for the accounting and HR screens that have none; and a decision on `mobile.yml` shipping a demo bundle.

**What the tests do prove, precisely:** the React app's unit and component behaviour against fixtures (6,225 assertions, including money helpers, RBAC `canscreen`, routing, Arabic string tables and 126 rendered screens), and the zod contract's primitives. **What they do not prove:** any server behaviour on this tree, any browser journey, any real database, any restore, and any government integration.

---

*Numbers in this file come from the commands shown inline. Where a statement rests on reading code or a committed record rather than on a run, it is labelled as such. Nothing here should be read as "the server suite passed" — it was not run.*
