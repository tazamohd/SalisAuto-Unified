# Lane 09 — Server tests and database (2026-11-14)

**HEAD at report time:** `805b98d38459cf546873ada65c0cbc16a81849b5` on `feature/port-16-boards` (was `1f32e00705` when the lane started — another session committed "registration is the only way in, and the demo logins are gone" in between; the tree is moving).
**Status counts:** `git status --short` was **37 lines** before my first command (`_work/lane09/status-before.txt`), **70** at an intermediate point, **55** at report time (`status-after.txt`). The 17 tracked-modified entries from before were committed by that other session; the growth is other sessions' untracked files (shell-fragment junk names such as `!a.observed).length`, `{for(const`). **None of it was created by my commands** (see Section 9 for what I did create).
**Findings were measured on the tree as it was on disk when each command ran.** Re-checked at the new HEAD: `server/tests/ledger-invariants.test.ts` still last changed in `1cb5057ef4` and line 465 is unchanged; `server/src/routes/system-status.ts` is still the only modified tracked server file.

---

## 1. Verdict

The server suite **could not be run**: PostgreSQL 16 is installed and listening on `localhost:5432` (Windows service `postgresql-x64-16`, postgres.exe PID 8956), but the only credentials the repository documents as local defaults were both rejected (`28P01 password authentication failed for user "salis"`), so per the rules I stopped. Everything that needs a database is `NOT VERIFIED — no database`. What did run: typecheck (**FAILS**, one syntax error in a test file), check-migrations (**FAILS**, snapshot for migration 0155 missing), and 67 server test files that look database-free by their imports. Of those 67, 25 files failed, 23 of them because they in fact need a database (547 tests skipped, hook timeouts), and **2 genuine failures** in tests that need no database. Net: 2,864 tests passed, 2 failed, 547 skipped (3,413 total) in 619 s — a **partial, DB-free slice (about 8 percent of the 4,528 `it()` lines by file count: 42 passing files of 340)**, not the suite. Seven release gates (RB-04, 05, 06, 07, 08, 11, 14) remain undecided. To run the suite the owner must start a PostgreSQL 16 whose owner and app credentials they supply (Docker Desktop with `docker compose up postgres`, or `tools/dev/local-up.sh`, or fix the existing local service credentials) and set `DATABASE_ADMIN_URL`/`DATABASE_URL` for that run.

## 2. Scoreboard

| Measure | Value | Source |
|---|---|---|
| Server test files | 340 `*.test.ts` under `server/tests` (no subfolder tests; `tests/zatca/` holds only `independent-verifier.ts`) | `find server/tests -name "*.test.ts" | wc -l` |
| `it`/`test(` lines | 4,528 (static; `it.each` expands at run time — `transitions.test.ts` alone runs 280) | `_work/lane09/test-stats.txt` |
| `expect(` calls | 16,369 | same |
| `vi.mock(` | **0** in all 340 files; `vi.fn/spyOn` 3 | same |
| Files with no harness/DB reference by keyword | 72 | same |
| `npm run typecheck` | **exit 2**, 13 s | `01-typecheck.log` |
| `npm run check-migrations` | **exit 1**, 5 s | `02-check-migrations.log` |
| DB probe | 2 attempts, both `28P01` rejected | `03-db-probe.log` |
| DB-free slice (67 files) | `Test Files 25 failed \| 42 passed (67)`, `Tests 2 failed \| 2864 passed \| 547 skipped (3413)`, `Duration 619.39s` | `04-nodb-tests.clean.log` |
| `it.skip` / `.todo` / `.only` in `server/tests` + `server/src` | 1 `it.skip`, 0 `.todo`, 0 `.only` | `skips.txt` |
| Literal route registrations found in `server/src` | 635 (path-and-method heuristic: 575 mentioned in a test, **60 not**) | `untested-routes-method.txt` |

## 3. Commands, exit codes, real output

1. **`npm run typecheck`** — exit 2, 13 s.
   ```
   tests/ledger-invariants.test.ts(465,7): error TS1109: Expression expected.
   ```
2. **`npm run check-migrations`** — exit 1, 5 s, **no database needed** (it reads files).
   ```
   check-migrations FAILED
     - the newest migration is 0155_opening_balance_single_entry but meta/0155_snapshot.json does not exist, so the next `generate` would diff against a stale state. Run `npm run db:snapshot`.
   ```
   (`server/drizzle/meta` ends at `0154_snapshot.json`.) CI job `server-typecheck` runs both, so it would be red.
3. **Database availability.**
   - `netstat -ano`: `TCP 0.0.0.0:5432 LISTENING 8956`; PID 8956 is `postgres`; service `postgresql-x64-16`. Nothing listens on 5445 or 55432.
   - No `pg_isready`, `psql`, `pg_ctl` on PATH. `server/.env` exists (not read by me). Docker: not running (briefing).
   - Credentials tried, once each, via a throwaway probe against `localhost:5432/postgres` (`_work/lane09/probe.mjs`): `salis` / the `docker-compose.yml` default (`POSTGRES_PASSWORD:-salis-local-dev`) and `salis` / the CI default documented in `server-suite-triage-2026-10-30.md`. Output: `REJECTED salis 28P01 password authentication failed for user "salis"` twice. **Stopped; no other password tried; no `db:*` or `ops:*` script run.**
   - **Disclosure:** my DB-free test run used a custom vitest config (no `globalSetup`). Seventeen-odd suites' `beforeAll` call `resetDatabase()`, which calls `loadDotEnvFile()` and so the program itself read `server/.env`; the log shows it attempted `localhost:55432` (the `DATABASE_ADMIN_URL` host in that file) and got `write CONNECTION_CLOSED localhost:55432`. Nothing listens on 55432, so no connection was established and nothing was dropped or created. I did not read or print `.env`; the port number appears only in vitest's error text. The harness only ever drops `salis_auto_test`.
4. **`npm test`** — **not run** (no database). Substitute: the 67 database-free-looking files (list `candidates-nodb.txt`), run with `_work/lane09/vitest.nodb.config.mjs` (same include/aliases, no globalSetup, `DATABASE_URL` pointed at a dead address), exit 1, 636 s.
5. `npm run audit:rls-coverage`, `npm run check:mvp-coverage` — **NOT VERIFIED**: not read or run (I ran out of the run before reading the scripts; both need to be read before anyone runs them). `tests/mvp-coverage-check.test.ts` passed in the DB-free slice.

## 4. What is done and working (VERIFIED by output)

- 42 DB-free files pass, including: `rules.test.ts` (money, payments, approval ceilings, SoD, inventory rules), `rbac-matrix.test.ts` and `rbac-parity.test.ts` (server/client parity), `field-crypto.test.ts`, `zatca-signing.test.ts`, `zatca-fatoora-client.test.ts`, `identity-verifier-port.test.ts` (gov port refusal), `integration-status-honesty.test.ts`, `backup-*` (5 files), `csv`, `env-example`, `schema-compat`, `writers-coverage`.
- The suite uses **no mocks**: 0 `vi.mock`, 3 `vi.fn/spyOn`; integration files drive `app.inject` against a real migrated database (`tests/harness.ts` drops/rebuilds `salis_auto_test`, seeds, `withTenant`). `tests/global-setup.ts` refuses to start without Postgres (a good guard against "196 skips looks like a pass").

## 5. Failures (all VERIFIED; diagnosis tags noted)

| # | Test / file | Output | Diagnosis |
|---|---|---|---|
| F1 | whole file `tests/ledger-invariants.test.ts` (19 `it`) | `[PARSE_ERROR] Unexpected token … ledger-invariants.test.ts:465:7` (`05-ledger-invariants-parse.log`); the file loads 0 tests | **Code (test file) wrong.** The `rejectedBy(async (tx) => {` block in "checks each entry within its own org" (lines ~447–466) is not closed (`)` / `),` where `})` is needed); the same test also reads `otherAccount` while the inserts use `account`. Introduced by merge commit `1cb5057ef4` (12 insertions). Breaks `typecheck`. |
| F2 | `no-hardcoded-account-codes.test.ts > accounting\chart.ts names no account code literal` | `expected [ …(10) ] to deeply equal []` listing `src/accounting/chart.ts:52–61` (`BASE_CHART` `'1000'`…`'6000'`) | **Test and code disagree, not environment** (the `\` is only `path.relative` on Windows; the exclusion list names only `templates/sa-garage.ts`). `chart.ts` is the base-chart data and is deliberately a literal table. INFERRED: the test (F1-03, `9cce304073`) predates `chart.ts` holding the table; either exclude `chart.ts` or move the table into the template. |
| F3 | `transitions.test.ts > restricts an edit to the lifecycle whitelist…` (279 of 280 cases pass) | `expected { code: 'rule_violated' … "An estimate at draft cannot move to approved." } to be null` at `transitions.test.ts:545` | **Test stale.** `packages/contract/src/entities/estimate.ts:43-49` makes `draft: ['sent','expired']`; `estimateMayApprove` (`:58-64`) says a draft "has to be sent first" (SAL-11, commit `f19259a6ca`, 2026-11-12). The test still expects draft→approved legal as an action. (The comment at `estimate.ts:41-42` is also stale.) |
| F4 | 23 files: `proof-collections-01…10`, `collections`, `writes`, `security`, `promotions`, `referrals`, `chat`, `marketing-automation`, `service-reminders`, `maintenance-schedules`, `appointment-series`, `appointment-reminders`, `proof-actions-1/2` | `FAIL … [ tests/x.test.ts ]`, `Hook timed out in 20000ms` / `write CONNECTION_CLOSED`; 547 tests skipped | **Environment — no database.** Not code or test defects; my import-based classification was wrong for these (they use `tests/helpers.ts` → `setupDb()` → `resetDatabase()`). |

**Comparison with `server-suite-triage-2026-10-30.md`: NOT VERIFIED.** Its 19 failing files (RC-1…RC-9: `delivery-signoff`, `inspection-finding*`, `time-clock*`, `storage-s3`, `job-timer`, `technician-profile`, `ledger-invariants`, `hr`, `lifecycle-transitions`, `db-invariants`, `line-quantity`, `env-hardening`, `migrate-guard`, `rls-initplan`, `security-hardening`, `push-notifications`, `customer-registration`) all need the database except possibly `env-hardening`/`migrate-guard`, which I did not run. What I can say: **`ledger-invariants` (RC-2) is not fixed — it is now unparseable (F1)**; F2 and F3 are **new** (not in the triage list). The triage's 82-minute estimate and 120-minute cap were not tested.

## 6. Suite shape (INFERRED from filenames; overlapping keyword buckets, `it(` line counts)

| Area | Files | `it(` lines |
|---|---:|---:|
| auth / otp / mfa / sso / session | 13 | 198 |
| isolation / RLS / rbac / authz | 15 | 203 |
| accounting / ledger / invoice / payment / tax | 42 | 440 |
| workshop / job / estimate / inspection / vehicle / time-clock | 50 | 530 |
| procurement | 7 | 127 |
| inventory / parts | 14 | 199 |
| ZATCA / billing | 8 | 96 |
| HR / payroll / leave / commission | 9 | 94 |
| CRM / loyalty / marketing / customer | 21 | 251 |
| gov ports (identity, verifier) | 4 | 52 |
| generic router (collections, proof-collections, writers) | 18 | 395 |

`proof-collections-01…10` and `proof-actions-1/2` are **machine-written** (`scripts/gen-proof-suites.ts`): uniform create/read/patch/404-on-missing/history/export/bulk/delete per collection; they prove the generic router behaves, not collection business rules; their 404 assertion is "missing id", not cross-tenant.

### Untested routes (heuristic, `_work/lane09/untested-routes-method.txt`, script `untested-routes.mjs`)
Static path-and-method matching of 635 literal registrations against test source — same limitation the previous audit named (URLs built by wrappers are missed). **60 with no matching test text**; generic `${base}/…` and `/${def.path}/:id/history` (7 of the 60) are served by shared handlers covered elsewhere. Recheck of the last audit's list:

| Last audit's untested endpoint | Today |
|---|---|
| `POST /auth/2fa/recovery-codes` | **still untested** (`src/auth/factor-routes.ts:168`) |
| `DELETE /auth/biometric/credentials/:id` | **still untested** (`:255`; `mfa-sso.test.ts:342` covers GET list only) |
| `POST /auth/biometric/punch-challenge` | **still untested** (`:231`) |
| `DELETE /invoices/:id/apply-discount-code` | **still untested** (`promotions.ts:779`; the test hits POST invoices and DELETE estimates only) — also `POST/DELETE /estimates/:id/apply-discount-code` flagged by the path heuristic (DELETE estimate is tested at `promotions.test.ts:487`; heuristic over-reports) |
| `POST /admin/rbac-matrix/bulk` (+ `GET/DELETE` per-module/role) | **still untested** |
| `POST /repair-cases/:id/consent-otp/request`, `/verify`, `signoff-otp/request` | **still untested** |
| `POST /repair-cases/:id/photos`, `/photos/:photoId/remove`, `GET /repair-case-photos/:id/file` | **still untested** |
| `GET /workshop-photos/:id/file`, `POST /workshop/qc/:jobId/photos` | **still untested** |
| `/vehicle-documents` GET/POST/PATCH/DELETE, `POST /document-expiry/sweep`, `…/acknowledge`, `GET /document-expiry/settings` | **still untested** (`document-expiry.ts`) |
| `PUT /vehicles/:id/vehicle-type`, `PATCH /maintenance-templates/:id`, `maintenance-schedules/:id/serviced|snooze|unsnooze` | **still untested** |
| `/commissions/rules` (GET/POST/PATCH), `/commissions/statement` | **still untested** |
| `POST /time-clock/entries/:id/location-approval` | **still untested** |
| `GET/POST /accounting/opening-balances` | **no test file exists** — `server/tests/opening-balances.test.ts`, which the 2026-11-10 audit said existed, is **absent** from this tree (RECORD vs CODE) |

Other untested: `job-timer` (reasons, settings, pause approve/reject), `fleets …/versions/:versionId/decide`, `insurance-supplements/:id/respond`, `customer-app/privacy-requests/:id/withdraw`, `loaners/agreements/:id/return`, `vehicle-storage/items/:id/release`, `waiting-room/displays/:id/revoke`, `workshop-tool-requests/:id/${outcome}`, `GET /admin/sso`, `DELETE /integration-center/:key/credentials`, `GET /predictive/pricing/:partId/history`. (`vehicle-history-shares …/revoke` **is** tested, `vehicle-history-share.test.ts:57`.)

Non-route modules with no test or script importing them by path (`untested-modules.txt`, 137 of 324 `src` files; **weak signal** — route files are exercised through `buildApp`, so only the non-route entries matter): `auth/jwt.ts`, `auth/mfa.ts`, `auth/webauthn.ts`, `gov/ports/document-verifier.ts`, `gov/ports/online-payment.ts`, `gov/adapters/manual-document-verifier.ts`, `http/idempotency.ts`, `accounting/{account-payments,accounts,chart,credit-effects,document-postings,journal-sequences,on-account,payment-methods,stock-posting}.ts`, `workflow/runner.ts`, `retention/*`, `security/secretbox.ts`. Gov ports `document-verifier`/`online-payment` having no refusal test matches the previous audit. INFERRED (indirect coverage not excluded).

## 7. Skipped tests (complete for `server/tests` and `server/src`)
- `server/tests/business-rules-section-12.test.ts:444` — `it.skip('[blocked: V5-26-FOLLOWUP · LABOUR-VALUES] keeps standard, estimated, actual and billed labour as four distinct values')`, body is a comment only; blocked on a feature that does not exist (documented, deliberate).
- No `.todo`, `.only`, `skipIf`, `runIf`, `.fails` anywhere. Comment-only mentions: `business-rules-section-12.test.ts:20`, `job-assignment-response.test.ts:313`.
- Beware: **runtime skips** — a DB-less run silently skips every integration test (547 here); `global-setup.ts` exists to stop that in the real runner.

## 8. Test quality (sample of 37 files read by metrics plus targeted reading of 12)
Files: isolation, rbac-lab, authz-matrix, authz-sod, auth, api, impersonation, supplier-bills, ledger-invariants, db-invariants, finance-reports, estimate-money, inventory-enforcement, procurement, fk-tenant-references, rls-initplan, schema-parity, loop-tables-isolation, history-read, approvals-queue, hr, time-clock-attendance, zatca-qr, job-assignment-response, lifecycle-transitions, mfa-sso, otp-privileges, public-principal, vehicle-history-share, repair-cases, proof-collections-01, writers-coverage, adversarial-sweep, customer-registration, push-notifications, business-rules-section-12, plus headers of field-crypto, rules, env-example, security, no-hardcoded-account-codes, transitions. (`zatca-chain` was named by me but does not exist.)
- **Real DB assertions: yes.** Most integration files read state back with drizzle/raw SQL under `withTenant`/`withAuthPlane` (e.g. `ledger-invariants` 39 DB statements, `loop-tables-isolation` 52, `fk-tenant-references` 33). `db-invariants` and `ledger-invariants` deliberately bypass the API to prove storage refuses — strong.
- **Tenant isolation:** `isolation.test.ts` (21 cases) goes through `app.inject` with real tokens for a second org, asserts 404 not 403 and also that real permission refusals stay 403, plus widened-scope-claim and edited-token cases (header comment lines 1–15). RB-04 additionally reads `rbac-lab`, `api`, `export`, `estimate-money`, `approvals-queue`, `finance-reports`, `history-read`. Gap: isolation of the 60 untested routes above — notably photo file downloads (IDOR surface) — is asserted nowhere.
- **Weak assertions:** `toBeTruthy/toBeDefined` appear in 22+ files at low density (e.g. `customer-registration.test.ts:138,143,257,268,315,324,361`, `repair-cases.test.ts:151`); none are a vacuous `expect(true)`; no `toBeLessThan(500)` pattern found. Lowest expects/case: `db-invariants` 1.00 (appropriate — one constraint per case). No test found that was weakened to pass; the triage's own claim ("no .skip, no deleted assertion") is consistent with `grep` (one documented skip).
- **Machine-generated suites** (12 files, ~390 cases) inflate case counts with uniform CRUD checks; the 80%-style "cases" figure overstates behavioural coverage.
- **Guard rails that make tests vacuous?** `rbac-lab` pins a minimum cell count so it cannot pass probing nothing (header lines 13–19) — good practice.

## 9. Release gates that depend on the server suite (read-only; `release-gates.mjs` NOT run — it ends with `writeFileSync(OUTPUT…)` at line 1723 and, with no reachable DB and Docker present, tries to start its own container)
`RELEASE_GATES.json` (generated 2026-10-27T16:20:06Z): `runs.serverSuite = {ran: false, reason: "could not verify the application role: could not reach PostgreSQL to read pg_roles"}`. The seven suite-dependent gates:

| Gate | Needs (from `release-gates.mjs`) | Decided by today's run? |
|---|---|---|
| RB-04 cross-tenant | `rbac-lab` (≥3), `isolation` (≥20, all), `api` "tenant isolation " ≥6, + 5 named cases | **No** — needs DB. Note `isolation` has 21 `it` (min 20: **one deletion away from UNCHECKABLE**) |
| RB-05 unauthorized financial op | `authz-sod` (≥7 — file has exactly 7), `authz-matrix` (≥20 — exactly 20), `approvals-queue` (≥5), `collections` "server-side RBAC re-check" ≥4, others | **No**. Thresholds are exact counts of today's files |
| RB-06 calculation corruption | `rules` `money `/`payments ` prefixes, `estimate-money` (≥3), `api` "invoices and payments " ≥8, `finance-reports` | **No** (`rules.test.ts` itself passes DB-free, but the gate needs the whole JSON report) |
| RB-07 inventory corruption | `inventory-enforcement` (≥20; file has 21), `procurement` (≥8), `rules`, `api` | **No** |
| RB-08 authentication bypass | `auth.test.ts` (≥30; 47), `api`, `isolation`, `security` "unknown paths " ≥2 | **No** |
| RB-11 major data-loss path | suite result **plus** schema scan (cascade/destructive scan of `server/drizzle`); committed FAIL | **No**; the schema half is DB-free and was FAIL in the 2026-10-27 record |
| RB-14 invoice/payment workflows | `api` "invoices and payments " ≥8, `writes` "invoice issue" ≥2, `rules` "payments ", `collections`, `finance-reports` | **No** |

A role probe (`pg_roles`: the DATABASE_URL role must not be superuser/BYPASSRLS) is also required before any PASS (`release-gates.mjs:393-460`). Suite wall-clock cap 120 min (`:231`); the triage doc measured 82 min on CI-shaped 4-core. Additional caution: gate thresholds are exact current counts; with `ledger-invariants` now unparseable and `transitions` red, a real run would FAIL, not PASS, anything those files feed (`ledger-invariants` feeds none of the seven by name; `rules.test.ts` and `transitions` are not in the lists, so F3 does not touch a gate directly).

## 10. Defects and risks

| ID | Sev | Finding | Evidence | Tag | Fix |
|---|---|---|---|---|---|
| D1 | HIGH | `server/tests/ledger-invariants.test.ts` does not parse; `npm run typecheck` fails; the file's 19 tests (the finance ledger invariants, RC-2) are not run; CI job `server-typecheck` red | `01-typecheck.log`; `05-ledger-invariants-parse.log`; merge `1cb5057ef4` | VERIFIED | Close the `rejectedBy` callback, use `account`/`otherAccount` consistently |
| D2 | HIGH | `check-migrations` fails: no `meta/0155_snapshot.json`; blocks `server-typecheck` job | `02-check-migrations.log` | VERIFIED | `npm run db:snapshot` (a lane may not run it) |
| D3 | MEDIUM | `no-hardcoded-account-codes` fails: `src/accounting/chart.ts:52-61` | `04-nodb-tests.clean.log` | VERIFIED (cause INFERRED) | Add `chart.ts` to `EXCLUDED` or move table to template |
| D4 | MEDIUM | `transitions.test.ts:545` stale after SAL-11; `estimate.ts:41-42` doc comment stale | log; `estimate.ts:43-66` | VERIFIED / INFERRED | Update test and comment |
| D5 | HIGH | Server suite cannot be run by the owner as documented: local PG16 on 5432 rejects the documented `salis` credentials; `.env` points at a port (55432) nothing listens on | `03-db-probe.log`; netstat | VERIFIED | Start `docker compose up postgres` or `tools/dev/local-up.sh`, or set known credentials |
| D6 | HIGH | 60 route registrations have no test text; the money/credential/consent ones from the last audit are all still untested | Section 6 | VERIFIED (heuristic) | Add tests, starting with 2FA recovery, biometric delete, invoice discount release, repair-case OTP/photos, rbac bulk |
| D7 | MEDIUM | Release gate thresholds are exact current counts (`authz-sod` 7/7, `authz-matrix` 20/20, `isolation` 21/20) | `release-gates.mjs:1326-1340` | VERIFIED | Pin to a margin or to named cases |
| D8 | LOW | A DB-less `vitest` run reports 547 skips and hook timeouts rather than one clear error unless `globalSetup` is present | log | VERIFIED | Already mitigated by `global-setup.ts` |

## 11. Record versus code
- `project-control/TEST_STATUS.json` says `server/tests` has "340 spec file(s)" — matches (340).
- `audit-2026-11-10/04-testing-ci.md` says 313 files / 4,291 cases (different tree), says `tests/opening-balances.test.ts` exists (150 lines) — **absent now**; says one `it.skip` — matches.
- Triage doc: "294 files", "82 minutes" — suite is now 340 files; the 120-minute cap still holds only if per-file cost is unchanged (82 × 340/294 ≈ 95 min, INFERRED) and cannot be confirmed.
- `server/tests/global-setup.ts` tells people to `pg_ctlcluster 16 main start` — Linux-only advice on this Windows host.
- `release-gates.mjs` header and `RELEASE_GATES.json` (2026-10-27, 4/3/7) are stale relative to this tree; not re-decided.

## 12. Status of earlier open items in this lane
- **Server suite unrun / seven gates UNCHECKABLE (2026-11-10 §6.1):** **open**, still no run.
- **26 untested bespoke endpoints:** **open**, all rechecked above remain untested.
- **Triage RC-2 ledger fixtures:** **changed for the worse** (file unparseable).
- **Triage "still unexplained" #1 (vehicle-history-share routes lack behaviour test):** **closed in part** — `tests/vehicle-history-share.test.ts` exists (4 cases); the public read route is not examined.
- **Triage #2 (runtime near cap):** open, unmeasured.
- Document verifier / online-payment refusal tests: **open**.

## 13. What remains (ordered)
1. (S) Fix `ledger-invariants.test.ts` parse error — unblocks typecheck.
2. (S) Create the 0155 snapshot — unblocks `check-migrations`.
3. (S) Get a reachable disposable PostgreSQL 16 with owner + non-superuser `salis_app` roles, then run `npm test` once in the background (≈80–95 min), then `release-gates.mjs --report-only` on a copy path — decides RB-04/05/06/07/08/11/14.
4. (S) Resolve F2/F3 (test-vs-code drift).
5. (M) Write tests for the 60 untested routes, security-critical first; recreate `opening-balances.test.ts`.
6. (S) Read and run `audit:rls-coverage` and `check:mvp-coverage` once a DB exists.
7. (M) Replace exact-count gate thresholds with margins.

## 14. Coverage statement
**Examined:** `00-BRIEFING`, `AGENTS.md`, test-guard skill, `docs/TESTING.md`, triage doc, `TEST_STATUS.json`, `local-up.sh` (first 140 lines), `server/package.json`, `vitest.config.ts`, `tests/global-setup.ts`, `tests/harness.ts` (first 120 lines), `env.ts` loader, `.env.example`, `docker-compose.yml` (first 80 lines), previous audit `04-testing-ci.md`, `release-gates.mjs` (gate blocks 1320-1660 and header), `RELEASE_GATES.json`, 37 test files by metrics plus selective reading, all 635 literal route registrations by script.
**Not examined / not verified:** any result requiring a database (including whole-suite pass/fail, triage RC-1…RC-9 status, RLS coverage, MVP coverage script content); `local-up.sh` after line 140; `server/.env` (deliberately never read); `vitest.mvp08.config.ts`, `vitest.verify.tmp.config.ts` (permission denied on read); routes registered through non-literal paths or other receiver names than `app/r/router/fastify/scope/api/server/instance`; whether untested-by-path modules are covered indirectly; the 1,456-endpoint registry denominator; the ~280 test files not individually read.
**Files my commands created or modified:** only under `audit-2026-11-14/_work/lane09/` (logs, probe, scripts, `vitest.nodb.config.mjs`) and this report. Temporary copies of scripts placed in `server/` (`probe-lane09.tmp.mjs`, `untested-lane09.tmp.mjs`, `um.tmp.mjs`) were deleted. Vitest/Node may have written cache under the junctioned `node_modules` (`C:\dev\salis-node-modules`), outside the repo. No tracked file was changed. Pre-existing untracked clutter in `server/` (`db-probe.tmp.mjs`, `JSON.parse(require(…`, etc.) is not mine.
