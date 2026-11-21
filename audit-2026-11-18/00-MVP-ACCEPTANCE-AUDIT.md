# SALIS AUTO — independent MVP acceptance audit (2026-11-18)

Auditor: ZCode agent, working tree `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`, branch
`docs/message-deliveries-rls-notes`. Nothing in this file is copied from a prior status document:
every verdict below traces to a command that ran on 2026-11-18 or a file read this session, cited
next to the claim. Checklist labels, registry counts, prior agent reports and test-file existence
were treated as claims to check, never as evidence.

## 0. Verdict vocabulary and evidence classes

Per screen and journey: **PASS** (required MVP behaviour works, verified this session by executed
test and/or code reading, no open P0/P1 on it), **FAIL** (a defect is demonstrated: a test that
covers it fails on the current committed tree, or code reading proves the required behaviour is
absent/wrong), **BLOCKED** (needs an external provider or an owner decision before the behaviour
can exist), **NOT VERIFIED** (no executed evidence either way this session).

Evidence classes, kept separate in every row:

- **S** source present + registered (read this session, `app/src/data/generated/master-registry.ts`)
- **A** automated test executed this session and its result (all app results below are from the
  clean run at commit `cb9e3149a1` in a detached worktree — see §2.2 for why the dirty tree cannot
  run the suite)
- **B** browser behaviour (Playwright golden-path suite at the same commit)
- **L** live provider verification (none: every external provider is honestly unconfigured — §6)

## 1. Executive result

| Measure | Result |
|---|---|
| Screens PASS | **56 / 105 (53.3%)** |
| Screens FAIL | **43 / 105 (41.0%)** |
| Screens BLOCKED | **4 / 105 (3.8%)** (CreatePIN owner decision, SocialLogin provider, SystemIntegrations provider, OBD bridge) |
| Screens NOT VERIFIED | **2 / 105 (1.9%)** (D-PublicPortal.BookDemo, D-OrganizationSelection — no test exists at all) |
| Golden-path browser journeys | 8 / 23 passing (§2.5) |
| Overall go/no-go | **NO-GO** — P0s open at audit time (D-0 unresolved merge [closed 2026-11-19, see postscript], D-1 RLS gaps, D-3 red app suite, D-25 broken production build; D-2 downgraded to P2 on 2026-11-19 — contract red was untracked WIP, committed tree green), 49 of 105 screens not passing |

The 2026-11-17 checklist's own labels (48 complete / 40 incomplete / 5 blocked / 12 not
re-verified) do not survive re-verification: 12 screens it counts "complete" fail on the committed
tree today or carry demonstrated P2 defects, and several "incomplete (failing on tree)" screens now
pass because the failures were the dirty tree, not the screens.

## 2. What was actually run (commands and outcomes)

### 2.1 Environment

- Node v26.2.0, npm 12.0.2, Docker 29.9.3 (host daemons up).
- PostgreSQL 16.16 reachable at `localhost:55432/salis_auto`, connecting as `salis_app`
  (non-superuser), 324 tables in `public` — probed with a `postgres-js` one-liner (no secret
  values printed). Server tests therefore ran against a real database this session.

### 2.2 The working tree is mid-merge and cannot run the app suite — recorded first because it
colours every verdict

- `git status`: **unmerged paths** (UU) on 19 files, incl. `app/src/providers/SessionProvider.tsx`,
  `app/src/screens/auth/Login.tsx`, `app/src/data/ar-overrides-3.ts`,
  `app/components/shell/MobileShell.tsx`, `project-control/MASTER_REGISTRY.json`,
  `project-control/STATUS.json`, `project-control/BLOCKERS.json`; 157 files staged;
  `.git/MERGE_HEAD` present ("Merge remote-tracking branch 'origin/docs/message-deliveries-rls-notes'").
- `npm test` in `app/` on this tree: **Test Files 437 failed (437), Tests: no tests** — every file
  fails to load (esbuild parse error on `<<<<<<<` markers). `npm run gates` dies at
  `check-design-coverage` (`JSON.parse` of conflicted `project-control/MASTER_REGISTRY.json`).
- A dev stack someone left running (node on 3001 = Fastify `/ready` → `{"status":"ready"}`, 5173 =
  vite, 4173 = stale preview) serves a **stale pre-merge module graph**: requesting
  `/src/providers/SessionProvider.tsx` from :5173 returns a transform with **zero** conflict
  markers while the file on disk is full of them. Its behaviour is evidence of nothing.
- HEAD also moved during the audit (two commits landed while suites ran) — the workspace is being
  written to by other automation concurrently.

Because of this, all app-suite and browser evidence below was produced in a **detached worktree of
commit `cb9e3149a1`** (`git worktree add` to `%TEMP%\salis-audit-head`, node_modules junctioned,
one config line pinned: fixture preview port 4274). That worktree is a byte-identical checkout of
the branch tip; the working tree's merge state is itself audited as defect D-0.

### 2.3 Package gates (first-hand output)

| Package | Command | Result |
|---|---|---|
| packages/contract | `npm run typecheck` | PASS |
| packages/contract | `npm test` | **FAIL — 4 failed / 258 passed (262)** *on the working tree*. `test/bank-account-summary.test.ts` expects `contract.bankAccountSummary`; `test/equipment-warranty.test.ts` ×3 proves `warrantyCreate` accepts `2026-02-30`, reversed dates, caller-owned claim status/timestamps/tenant keys. **Correction (2026-11-19):** these 4 tests are *untracked* test-first WIP files, not committed code — at committed `4574b9e142` the contract suite is **25/25 files, 258/258 tests PASS** (verified in a clean worktree). See postscript. |
| server | `npm run typecheck` | PASS |
| server | `npm test` (real Postgres 55432) | §2.4 |
| server | `npm run db:snapshot` | PASS — wrote `meta/0164_snapshot.json` |
| server | `npm run check-migrations` | PASS — 165 migrations, journal/files in step |
| app (dirty tree) | `npm run gates` | **FAIL** — chain aborts at `check-ux-ratchet`: `sourceFilesOver1000Loc rose to 1 (baseline 0)` (`app/src/data/repository/apis-vehicle.ts` = 1001 lines). Checks that did run: `check-no-fake` OK (0 placeholder routes, 0 source markers), `check-tokens` OK (0 forbidden, 0 drift, 3 inline literals). |
| app (dirty tree) | remaining checks individually | `check-i18n` OK (1741 literal props, 0 problems), `check-a11y` OK (0/0), `check-headers` OK, `check-permissions` OK, `check-icons` OK, `check-native` OK (4 plugin gaps noted by the check itself), `check-store` OK, **`check-design-coverage` BLOCKED** (conflicted `project-control/MASTER_REGISTRY.json` → `JSON.parse` SyntaxError). |
| app (dirty tree) | `npm run typecheck` | PASS (tsc tolerates the marker lines esbuild rejects) |
| app (worktree `cb9e3149a1`) | `npm test` | **FAIL — 62 failed / 7107 passed (7169 tests, 437 files; 20 files failing)**, 410 s. Failing files listed in §5. |

### 2.4 Server suite against real Postgres

Three runs, honestly recorded: (1) the first full run in `server/` reached **187 test files green,
0 failures** before a session interruption killed it (no summary printed; log
`audit-2026-11-18-server-run.log`); (2) a worktree rerun was **voided by auditor error** —
sourcing `.env` into the shell broke 290 suites at setup (`AUTH_REFRESH_COOKIE_PATH: must start
with /`), a measurement artifact, not a product result; (3) the deciding run in `server/`
(`npx vitest run --exclude tests/procurement-inventory-chain.test.ts`, excluding only an untracked
in-flight file another agent created at 19:08 mid-audit — it also breaks `tsc`, which had passed
cleanly hours earlier):

**Test Files 5 failed | 348 passed (353) · Tests 9 failed | 5,548 passed | 13 skipped (5,570) ·
TEST_EXIT=1 — against PostgreSQL 16.16 at :55432.** The 9 failures:

| File (cases) | Failure | Class |
|---|---|---|
| `tests/workflow-definitions.test.ts` (6) | `GET /workflow-definitions` → **404 "No such endpoint"** — the route the tests *and* the app's workflow-builder screens call does not exist | product: feature broken end-to-end (matches the app-side `workflow-builder-wiring` red) — **D-26** |
| `tests/retention-coverage.test.ts` (1) | PDPL subject-erasure ("removes the name, phone and licence from every column of every table") **times out at 30 s** | unclassified product/perf — **D-28** |
| `tests/fleet-portal.test.ts` (1) | isolation: fleet-scoped `UPDATE estimates` now **rejects** the query instead of updating zero rows — still fail-closed (no write happened) but the pinned isolation contract regressed, in the newest fleet-portal commit | product contract regression — **D-27** |
| `tests/backup-restore-drill.test.ts` (file) + `tests/deploy-migrate.test.ts` (1) | `spawn pg_dump ENOENT` — pg binaries not on this Windows host | **environment**, not product; drill gates stay unverifiable here |

Everything else green, including the 87 cross-tenant isolation cases, money suites
(invoices/payments/bank/reconciliation), auth/OTP/MFA, approvals, kiosk, parts-network and
customer self-scope (13/13).

### 2.5 Browser golden-path suite (fixture lane)

Provenance, in order of what was tried: the runner correctly refused a foreign server already on
4173; the default 180 s webServer timeout was shorter than the build (extended to 600 s via
`MOCK_WEBSERVER_TIMEOUT`); the build then failed on the committed CSS defect (D-25); after the
one-character fix, `vite build` still could not finish **on this machine** —
`[vite:esbuild-transpile] remove %TEMP%\esbuild-…: Access is denied` (reproduced three times, also
in a clean dedicated temp dir; an environment-level AV/handle issue, recorded as an audit
limitation, not a product defect). The suite was therefore run against a **vite dev server**
(`npx vite --port 4274`) of the same worktree with the runner's documented `GOLDEN_REUSE_SERVER=1`
path: browser evidence against `cb9e3149a1` + the one CSS character, dev-transform lane, no
production bundle.

Result (`project-control/GOLDEN_PATHS.json` in the worktree, `desktop` + `mobile` projects):

- **8 passing / 15 failing journeys (of 23); 53 individual test failures.**
- Passing: accounting-reconciliation, customer-estimate-approval, existing-customer-service,
  kiosk, new-customer-to-paid-invoice, report-generation, technician-portal, user-invitation-rbac
  (all at both desktop and mobile).
- Failing (≥1 project): call-center, crm-lead-conversion, customer-portal, employee-onboarding,
  fleet-contract, insurance-claim, inventory-consumption, inventory-receiving, loan-workflow,
  mobile-customer-booking, org-branch-setup, parts-procurement, supplier-order, supplier-portal,
  technician-job-completion. Representative failures: supplier-portal expects "Create Purchase
  Order" copy that the page no longer shows; call-center's "Agent Console" heading never becomes
  visible.
- Six checklist screens were downgraded from component-test PASS to FAIL on this browser
  evidence: D-CustomerPortal, D-CustomerPortal.Booking, F-118, D-PurchaseOrder,
  D-ProcurementPortal.Requisitions, D-TechnicianPortal.JobDetail (their primary journeys are red).

**RTL geometry sweep (same lane, `e2e/rtl-layout.spec.ts`): 1,884/1,884 passed in 21.6 min** — every
registered route at 1280×800 and 390×844 mirrors into Arabic (`dir=rtl`) with no horizontal
overflow. Geometry is green; Arabic *vocabulary* coverage is a separate 87% gap (D-19). The full
quadrant sweep (a11y/axe, tablet rotation) was not run this session — listed in §9.

### 2.6 Live API journeys with persisted data (isolated stack, committed HEAD code)

Because the machine cannot complete `vite build` (§2.5 limitation) and the dev stack found running
on 3001/5173/4173 had unknowable provenance (and died mid-probe), live verification was rebuilt
from scratch, fully provenanced: a disposable Postgres 16 container on :55433, `migrate.ts` +
`seed.ts` + `set-demo-passwords.ts` run from the HEAD worktree (all exit 0; the server itself
refused to boot as superuser — `assertNotSuperuser` — until the proper `salis_app` app role was
provisioned, which is itself a positive finding), then `tsx src/index.ts` on :3111. Journeys
(all 2026-11-18, responses truncated for the table):

| # | Journey | Observed |
|---|---|---|
| L1 | `POST /auth/login` owner@salisauto.sa | 200, real JWT (role owner, org ULID) |
| L2 | `GET /vehicles` as owner | 200, seeded rows (e.g. plate RUH 4821) |
| L3 | `GET /invoices` no token | 401 `unauthenticated` |
| L4 | `GET /platform/organizations` as owner | 403 `forbidden` ("limited to the platform operator") — fail-closed |
| L5 | `POST /public/leads` | 202 `{"status":"accepted"}` (lead persisted) |
| L6 | `POST /bank-statements/sync` as owner | 403 ("owner role may not create accounting") — module grant enforced |
| L7 | `POST /bank-statements/sync` as accountant | **503 `external_dependency_unavailable` with both `en` and `ar` messages** — the government/ bank-feed refusal path works live |
| L8 | customer (ahmed@example.sa) `GET /portal/customer/summary` | 200, real counts (activeJobs 1, invoicesOutstanding 1, outstanding 54,000 halalas) |
| L9 | customer `GET /invoices` | 200 showing **only the customer's own invoice** (INV-2026-0142, Ahmed Al-Rashid) — and the money cross-checks: 184,000 total − 130,000 paid = 54,000 outstanding, identical in summary and invoice |

Browser-level live journeys (the `e2e:live` lane) were **not** run: that lane's webServer also
requires a production build, which this machine cannot complete (§2.5). Recorded as attempted
with the blocking error, not skipped silently.

### 2.7 Attribution of the 20 failing app files

The 20 failing files were re-run at parent commit `1a24fac892` (second detached worktree,
`npx vitest run <20 files>`): **62 failed / 92 passed — 19 of the 20 files fail identically at the
parent.** Conclusion: 61 of the 62 failures are chronic branch redness (consistent with the
2026-11-17 checklist's "97 failed / 33 files" on the dirty tree and the 2026-11-14 review's
"the branch is red right now"), **not** a fresh regression from the two newest commits. The one
genuinely new regression is `tests/screen-seam-wiring.test.tsx` (2 cases, both F-167 Accounting
Integrations) — that file passes at the parent and fails at `cb9e3149a1`, i.e. `a2463fa89c`
("close the Workshop Flow plan, with the accounting screen it reshaped") broke it.

### 2.8 Production build (deployability)

`npm run build` at `cb9e3149a1` **fails**: `app/src/styles/index.css:219` contains
`.print\\:hidden` (double backslash — invalid selector), and vite's CSS minifier rejects it
("Build failed in 2m 23s"). The defect predates the last several commits (present at `HEAD~2`)
and nothing caught it because **every GitHub Actions workflow has been in `startup_failure` since
2026-10-19 (DEF-091)**. The committed tree cannot produce a production bundle. The golden-path
browser run below was therefore made on the same worktree with this **single character fixed**
(`\\:` → `\:`) — the only deviation from `cb9e3149a1`, recorded here so no green browser result is
mistaken for proof that the build works. Tracked as defect D-25.

## 3. Security and correctness audit (independent re-derivation)

Six read-only audit agents covered (a) all 105 screens, (b) route authorization/RLS/tenancy,
(c) contract/money/state machines, (d) government & provider boundaries. Full agent findings are
summarised in the defect register (§5) with their file:line evidence; the headline re-derivations:

- **Route authorization**: 651 routes; 56 without `requirePermission`, each with a stronger or
  equivalent dedicated guard (platform operator, HMAC webhooks, public 256-bit token flows, RLS
  `r_user` self-service); permission lookup is fail-closed on unknown module strings.
- **RLS**: 317 tables, 310 with ENABLE+FORCE+policy. **Seven tables have no RLS while `salis_app`
  holds writes: `plans`, `supplier_applications`, `system_health`, `otp_challenges`,
  `auth_challenges`, `webhook_events`, `message_deliveries`.** The fix exists only as an unapplied
  draft (`server/drizzle/drafts/0156_rls_gap_tables.sql`) and `scripts/migrate.ts:66-68` still
  blanket-grants all public tables to `salis_app` on every deploy.
- **Rate limiter keys never by principal**: `server/src/app.ts:537` reads `request.principal` in
  `keyGenerator`, but the plugin runs `onRequest` before the auth hook sets it — every request
  hashes to `anon:<ip>`.
- **Money**: DB columns uniformly `bigint` halalas; two real derivation bugs —
  `server/src/routes/payments.ts:326-373` (`POST /invoices/:id/checkout` lacks the idempotency key
  every other money route requires) and `server/src/writers.ts:1375-1378` (parts-network total =
  float multiply into a bigint column, bypassing the shared half-up rule).
- **Government/third-party**: `GovAccessNotConfigured` is a typed, bilingual 503 raised by every
  unconfigured port; webhooks verify-then-parse with replay dedupe; no code path can reach a real
  government/payment endpoint without explicit operator credentials; no secrets committed or
  logged (request logger redacts queries; token-shaped *path* segments survive — D-14).

## 4. Release gates (recomputed 2026-11-18)

`project-control/RELEASE_GATES.json` was regenerated this session by the project's own runner
(`node project-control/release-gates.mjs --skip-server-suite`, exit 1):
**3 PASS · 4 FAIL · 7 UNCHECKABLE — not certifiable.** The `--skip-server-suite` flag was used
because the runner would re-run the entire server suite a second time; the six suite-backed gates
(RB-04…08, RB-11, RB-14) are therefore UNCHECKABLE *in that file* and are decided in this report
by the direct suite run in §2.4 instead.

| Gate | Runner verdict | This audit's reading |
|---|---|---|
| RB-01/RB-02 (no P0/P1 in ledgers) | PASS | Ledgers only; my P0s D-0/D-1/D-2/D-3/D-25 are not yet ledgered — the gate passes vacuously while the branch is red |
| RB-03 (golden paths) | UNCHECKABLE | **Decided by direct run (§2.5): FAIL — 15 of 23 journeys red** |
| RB-04–RB-08, RB-11, RB-14 (server-suite-backed) | UNCHECKABLE (skipped in file) | **Decided by §2.4's direct run — suite is RED (9 failures), so:** RB-04 cross-tenant **FAIL** (fleet-portal isolation case red; 87 others green); RB-05/RB-06/RB-07/RB-08 **PASS** (financial/auth/inventory suites green); RB-11 data-loss **FAIL** (drill cases could not run — `pg_dump ENOENT` on this host; and the drill record is 44 days stale per RB-12); RB-14 invoice/payment workflows **PASS** (suites green) |
| RB-09 (npm audit) | FAIL | Worsened since 2026-10-27: app 8 high (was 3), server 7 high (was 2), contract 7 high (was 1); zod GHSA high (DEF-093) still unfixed |
| RB-10 (secrets) | FAIL | 3 findings, all in docs/prose files (incl. one inside `audit-2026-11-14/10-devops-ci-release-repo.md:105`); no live credential found in code this session |
| RB-12 (restore drill) | FAIL | Drill record 44 days stale (2026-10-05) |
| RB-13 (mobile workflows) | PASS | **Contradicted by direct observation**: the runner read the old record; my §2.5 run has mobile-project failures (14 journeys red on mobile) — read RB-13 as FAIL |

## 5. Defect register

Severity: P0 = blocks release (security hole, data corruption, gate chain red at package level);
P1 = wrong money/security-adjacent behaviour; P2 = required MVP behaviour missing or wrong;
P3 = quality/copy/volume-limitation. Owner: file that must change.

| ID | Sev | Defect (observed, with repro) | Owner |
|---|---|---|---|
| D-0 | **P0** | Working tree mid-merge: 19 unmerged files, app suite cannot load a single test file (437/437 fail), `check-design-coverage` crashes on conflicted JSON. Repro: `git status` → "You have unmerged paths"; `npm test` in app/. | whoever left the merge; needs human decision (resolve or abort) |
| D-1 | **P0** | 7 tenant-adjacent tables without RLS + `migrate.ts` blanket-grants; fix drafted but unapplied. Repro: `select relname,relrowsecurity from pg_class where relname in ('plans','supplier_applications','system_health','otp_challenges','auth_challenges','webhook_events','message_deliveries')` → all false. | `server/drizzle/drafts/0156_rls_gap_tables.sql` + `scripts/migrate.ts` |
| D-2 | ~~P0~~ **P2 (corrected 2026-11-19)** | Contract suite red **on the working tree only**: the 4 failing tests are untracked test-first WIP (`bankAccountSummary` aggregate for F-154; `warrantyCreate` validation gaps are real gaps those tests demand). At committed `4574b9e142`: **258/258 PASS** (clean worktree). Downgraded from P0 — the committed tree was never red here. | `packages/contract/src/entities/*` (land the WIP with its entities) |
| D-3 | **P0** | App suite red on committed tree: 62 tests / 20 files (§2.3). Attribution (§2.7): 61 of 62 pre-exist at the parent commit — chronic redness; only F-167's 2 seam tests regressed in the newest commit. | per failing file |
| D-4 | P1 | `POST /invoices/:id/checkout` has no idempotency key → retry can double-open charges. | `server/src/routes/payments.ts:326-373` |
| D-5 | P1 | Parts-network order total computed as float multiply (inconsistent rounding vs contract half-up rule). | `server/src/writers.ts:1375-1378` |
| D-6 | P1 | Rate limiter never keyed by principal (keyGenerator runs pre-auth). | `server/src/app.ts:526,537` |
| D-7 | P2 | D-TwoFactorVerification live path never calls `POST /auth/2fa/verify`. | `app/src/screens/auth/VerificationScreens.tsx:356+` |
| D-8 | P2 | WorkshopCheckIn records free-text reason only: odometer/fuel/belongings unstructured, mileage never written. | `app/src/screens/workshop/WorkshopCheckIn.tsx`, `StageFrame.tsx` |
| D-9 | P2 | WorkshopEstimate swallows query errors (no `isError` branch), shows 0.00 totals while unloaded, "Approve" only advances stage (server will refuse without signature). | `app/src/screens/workshop/WorkshopEstimate.tsx:180-230` |
| D-10 | P2 | DiagnosticReport cannot join readings to a job/vehicle — `diag_*` tables lack the key (schema change needed). | `server/drizzle/`, `DiagnosticReport.tsx` |
| D-11 | P2 | Client-side money sums from page 1 (wrong past 25 rows): F-154 bank balances, F-054 stock value, D-Inventory stock value, F-120 Total Paid, F-082 open-PO total. | each screen + missing server aggregates |
| D-12 | P2 | Notifications read-state is org-wide, not per-user (needs migration + owner decision); affects D-NotificationCenter and F-181. | schema + both screens |
| D-13 | P2 | Timesheets (F-139) has no approve/reject; Expenses (F-165) approve/pay routes unreachable. | `hr/Timesheets.tsx`, `accounting/ExpensesManagement.tsx` |
| D-14 | P2 | Request logger redacts query strings but not token-shaped path segments (`/auth/invite/:token`, `/public/estimates/:token/*`). | `server/src/logger.ts:60-91` |
| D-15 | P2 | Kiosk check-in always creates a walk-in; never checks in an existing booking. | `app/src/screens/portals/KioskCheckIn.tsx` |
| D-16 | P2 | BookDemo screen: zero test coverage (no app/e2e file references it). | `app/tests/` (new file owed) |
| D-17 | P2 | Three mutating routes write no audit row: maintenance-schedules/remind, public estimate OTP verify, messaging webhook (own ledger only). | `server/src/routes/*` per §3 |
| D-18 | P2 | `.env.example` missing names the code reads (PUSH_TRANSPORT, FCM_*, APNS_*, VAT_RATE_BPS, HOST); AGENTS.md cites a `gov_integrations` table that does not exist (0108 `integrations` replaced it); REGISTER.md G-22 cites a doc file that does not exist. | `.env.example`, `AGENTS.md`, `docs/gov-access/REGISTER.md` |
| D-19 | P2 | Arabic coverage is **87% (7,273/8,323 strings; 1,050 still English)** by the repo's own `src/data/ar-coverage.test.ts` (informational test, so nothing gates it), and the override ratchet test ("no new override lands without a source that asks for it") is red on HEAD. Plus screen-level bypasses: Register 5 validation messages; Welcome 3 value lines; PasswordScreens raw `problem` fallbacks; InviteAcceptance fallback; bilingual ternaries outside the catalog in AccountingIntegration/StatusScreens (invisible to `check-i18n`). | `app/src/data/ar-*`, per screen file |
| D-20 | P3 | `check-ux-ratchet` red: `apis-vehicle.ts` 1001 LOC (baseline 0). | `app/src/data/repository/apis-vehicle.ts` |
| D-21 | P3 | Page-1-only aggregates/search (rows/KPIs wrong or lost past 25): D-Dashboard role boards, D-TechnicianKB search, D-PartsNetwork KPIs, Incoming/Requests client direction filter, F-071/073/074, D-PartsSupplyNetwork filter. | per screen; server filters/paging owed |
| D-22 | P3 | Misc UX: WorkshopQC error state has no retry; F-123 empty state promises filter/booking that don't exist; OEM caption still says "Connected Systems"; TechnicianPortalGuides literal `TSB` + `rgba()` literals; F-139 untranslatable caption. | per screen file |
| D-23 | P3 | `STATE_MACHINE_REGISTRY.json` stale (estimate draft→approved/rejected removed from contract 2026-11-16; registry not regenerated) and cites a non-existent `checkLifecycleTransition`. | `project-control/STATE_MACHINE_REGISTRY.json` |
| D-24 | P3 | Repository hygiene: ~100+ accidental junk files at repo root and `app/` (shell-glob artifacts like `$(grep`, `0)`, `app/div`); DEF-091 all GitHub workflows in startup_failure; uncommitted merge; two commits landed mid-audit from concurrent automation. | repo owner |
| D-25 | **P0** | Production build broken at committed HEAD: `app/src/styles/index.css:219` `.print\\:hidden` → `vite build` fails; invisible to CI because all workflows are in startup_failure (DEF-091). Repro: `npm run build` in app/ at `cb9e3149a1`. | `app/src/styles/index.css` (one character) |
| D-26 | **P1** | `GET /workflow-definitions` returns 404 "No such endpoint" — server route missing while 6 server tests and the app's workflow-builder screens expect it (both suites red on it). Repro: run `tests/workflow-definitions.test.ts`. | `server/src/routes/` registration |
| D-27 | P2 | Fleet-portal isolation contract regressed in commit `1a24fac892`: fleet-scoped `UPDATE estimates` now throws (42501) instead of affecting zero rows. Still fail-closed, but the pinned test is red. | `server/drizzle/0162-0164` policies / `routes/fleet-portal.ts` |
| D-28 | P1 | PDPL subject-erasure test times out at 30 s ("removes name, phone and licence from every column of every table") — erasure completeness unproven. | `server/src/retention/`, `tests/retention-coverage.test.ts` |

## 6. Provider and live-verification boundary

No external provider was configured this session and none was called (audit rule). Verified in
code: every port raises `GovAccessNotConfigured` → bilingual 503 when unconfigured
(`server/src/gov/adapters/registry.ts:43,95`, `ports/commercial-registry.ts:108`,
`ports/online-payment.ts:53`, `ports/bank-feed.ts:100`, `gov/identity-callbacks.ts:72`);
`server/scripts/zatca-sandbox.ts` can reach the real Fatoora sandbox but only behind
`ZATCA_SANDBOX_CONFIRM=yes`. **No screen in this audit carries live-provider certification, and
none should until credentials exist.**

## 7. Per-screen ledger (all 105)

Evidence column: `S`=source+registry verified · `A`=automated test executed at `cb9e3149a1`
(pass/fail + file) · `B`=browser golden-path at same commit · defects cite §5.

### Accounting (5) — 1 PASS / 4 FAIL
| screen | verdict | evidence |
|---|---|---|
| F-154 Bank Account Management | FAIL | S✓ A:PASS bank-account-management(2) — D-11 (balances client-summed page 1; contract entity missing → D-2) |
| F-161 Cost Centers | PASS | S✓ A:PASS cost-centers(2) — P3 KPI page-1 note |
| F-165 Expenses Management | FAIL | S✓ A:PASS seam-cases — D-13 (approve/pay unreachable) |
| F-167 Accounting Integration | FAIL | S✓ A:FAIL screen-seam-wiring(2 ERP cases red at HEAD) — provider-blocked for live on top |
| F-169 Warranty Management | FAIL | S✓ A:FAIL warranty-management(2/3) — D-2 validation gaps |

### Customer app (2) — 2 PASS
| D-CustomerApp.Appointments | PASS | S✓ A:PASS customer-app-home(4), booking-entry(5) — P3 first-4-only |
| D-CustomerApp.Garage | PASS | S✓ A:PASS same files |

### Governance (1) — 1 PASS
| D-ApprovalInbox | PASS | S✓ A:PASS workshop-approval-inbox(6)+gaps(6); server approvals-queue in §2.4 |

### HR and technicians (6) — 4 PASS / 2 FAIL
| D-TechnicianKB | FAIL | S✓ A:PASS workshop-technician-kb(5) — D-21 (search past 25 unfindable) |
| D-TechnicianSchedule | PASS | S✓ A:PASS workshop-schedule(14/14 — today-filter fix holds) |
| F-099 Technician Management | PASS | S✓ A:PASS technician-management(7)+ux-states(29) |
| F-100 Technician Leaderboards | PASS | S✓ A:PASS technician-leaderboards(6) |
| F-137 Staff Scheduling | PASS | S✓ A:PASS staff-scheduling(8/8 at HEAD — checklist's failing hr-fixture is green) |
| F-139 Timesheet Management | FAIL | S✓ A:PASS hr-timesheets(2) — D-13 (no approve/reject), D-22 |

### Identity and access (27) — 13 PASS / 11 FAIL / 2 BLOCKED / 1 NOT VERIFIED
| D-AccountLocked | FAIL | S✓ A:FAIL auth-status(2 cases) — D-3 |
| D-BiometricSetup | PASS | S✓ A:PASS device-security(9) — deployment must set WEBAUTHN_RP_ID/ORIGIN |
| D-CookiePolicy | PASS | S✓ A:PASS public-legal(3) |
| D-CreatePIN | BLOCKED | S✓ A:PASS device-security — honest "not saved"; owner must decide PIN credential vs drop |
| D-Error404 | PASS | S✓ A:PASS route-smoke |
| D-ForgotPassword | FAIL | S✓ A:PASS — D-19 (raw English fallbacks in Arabic) |
| D-InviteAcceptance | FAIL | S✓ A:PASS invite-acceptance(3) — D-19 |
| D-LanguageSelection | FAIL | S✓ A:FAIL auth-chain(step-2 case) — D-3 |
| D-Login | PASS | S✓ A:PASS auth-login(8) |
| D-LogoutConfirmation | PASS | S✓ A:PASS route-smoke+auth-status remaining cases |
| D-Maintenance | PASS | S✓ A:PASS route-smoke |
| D-Onboarding | PASS | S✓ A:PASS auth-onboarding(25) |
| D-OrganizationSelection | NOT VERIFIED | S✓ — no test file covers it (checklist cited auth-chain; auth-chain has no such case) |
| D-OTPVerification | PASS | S✓ A:PASS auth-verification(12) |
| D-PrivacyPolicy | PASS | S✓ A:PASS public-legal(3) |
| D-RegionSelection | FAIL | S✓ A:FAIL auth-chain(step-3 case) — D-3 |
| D-Register | FAIL | S✓ A:PASS — D-19 (5 untranslated validation messages) |
| D-ResetPassword | FAIL | S✓ A:PASS — D-19 |
| D-RoleSelection | PASS | S✓ A:PASS auth-onboarding |
| D-SessionExpired | FAIL | S✓ A:FAIL auth-status(1) — D-3 |
| D-SocialLogin | BLOCKED | S✓ A:PASS auth-login — honest refusal; provider decision owed |
| D-Splash | FAIL | S✓ A:FAIL auth-status(2) — D-3 |
| D-SSOLogin | PASS | S✓ A:PASS sso-login(9)+unit sso-start(3) — not run against a real IdP (recorded, not claimed) |
| D-TermsConditions | PASS | S✓ A:PASS public-legal(3) |
| D-TwoFactorVerification | FAIL | S✓ A:PASS auth-verification — D-7 (live path never calls server verify) |
| D-Unauthorized | PASS | S✓ A:PASS auth-status(remaining cases) |
| D-Welcome | FAIL | S✓ A:FAIL auth-chain(2) — D-3 + D-19 |

### Inventory (3) — 1 PASS / 2 FAIL
| D-Inventory | FAIL | S✓ A:PASS inventory-search(7)+inventory-screen(45) — D-11 |
| F-054 Inventory Management | FAIL | S✓ A:PASS inventory-management(2, thin) — D-11 |
| F-063 Internal Warehouse | PASS | S✓ A:PASS internal-warehouse(6) — P3 zones page-1 |

### Platform and administration (18) — 8 PASS / 9 FAIL / 1 BLOCKED
| D-Dashboard | FAIL | S✓ A:PASS dashboard-role-adaptive(12) — D-21 |
| D-NotificationCenter | FAIL | S✓ A:PASS notification-center(4) — D-12 |
| D-OEMIntegrations | PASS | S✓ A:PASS seam OEM cases — D-22 caption wording; no dedicated suite (P3) |
| D-PartsNetwork | FAIL | S✓ A:PASS parts-network(35) — D-21 |
| D-PartsNetwork.Incoming | FAIL | S✓ A:PASS same — D-21 (client direction filter loses rows) |
| D-PartsNetwork.Members | PASS | S✓ A:PASS same |
| D-PartsNetwork.Orders | PASS | S✓ A:PASS same — P3 stats page-1 |
| D-PartsNetwork.Quotations | PASS | S✓ A:PASS same |
| D-PartsNetwork.Requests | FAIL | S✓ A:PASS same — D-21 |
| D-PartsNetwork.SendRequest | PASS | S✓ A:PASS same — P3 picker 25 |
| D-PartsSupplyNetwork | PASS | S✓ A:PASS same — P3 client filter |
| D-SystemIntegrations | BLOCKED | S✓ A:PASS seam cases — honesty verified (§6); providers owed |
| F-065 Parts Marketplace | PASS | S✓ A:PASS procurement-insights(9) |
| F-071 Parts Network Dashboard | FAIL | S✓ A:PASS parts-network — D-21 |
| F-073 My Requests | FAIL | S✓ A:PASS same — D-21 |
| F-074 Incoming Requests | FAIL | S✓ A:PASS same — D-21 |
| F-138 Staff Performance Review | PASS | S✓ A:PASS staff-performance-review(12) — P2 policy note: 2 self-routes identity-checked not requirePermission (fail-closed, documented) |
| F-181 Notifications | FAIL | S✓ A:PASS notifications-list(4) — D-12 |

### Portals (16) — 9 PASS / 7 FAIL
| D-CustomerPortal | FAIL | S✓ A:PASS portal-customer(8) — **B:FAIL** customer-portal journey red on desktop+mobile (§2.5) |
| D-CustomerPortal.Booking | FAIL | S✓ A:PASS portal-booking-live(3) — **B:FAIL** mobile-customer-booking journey red both projects; P3 hard-coded slot times |
| D-KioskCheckIn | FAIL | S✓ A:PASS kiosk suites(12) — D-15 |
| D-ProcurementPortal.Requisitions | FAIL | S✓ A:PASS procurement-screens(30) — **B:FAIL** parts-procurement journey red both projects |
| D-TechnicianPortal | FAIL | S✓ A:FAIL portal-surfaces(2 affordance cases) — D-3 |
| D-TechnicianPortal.JobDetail | FAIL | S✓ A:PASS portal-technician(8) — **B:FAIL** technician-job-completion journey red both projects |
| F-097 Technician Portal Guides | PASS | S✓ A:PASS technician-portal-guides(3) — D-22 TSB/rgba |
| F-109 Client Portal Vehicles | PASS | S✓ A:PASS portal-seam-wiring(21, its cases green) |
| F-110 Client Portal Appointments | PASS | S✓ A:PASS same — note: portal-surfaces tab-shell case red (D-3) |
| F-111 Client Portal Invoices | PASS | S✓ A:PASS portal-invoices-outstanding(2) — P3 overdue page-1 |
| F-118 Customer App Booking | FAIL | S✓ A:PASS customer-app-booking(3) — **B:FAIL** mobile-customer-booking journey red both projects |
| F-119 Customer App Vehicles | PASS | S✓ A:PASS seam |
| F-120 Customer App Payments | FAIL | S✓ A:PASS seam — D-11 (Total Paid client-summed) |
| F-123 Portal Appointments | FAIL | S✓ A:PASS seam — D-22 (empty state promises what doesn't exist) |
| F-124 Portal Invoices | PASS | S✓ A:PASS portal-invoices-outstanding — P3 overdue page-1 |
| F-125 Portal Vehicles | PASS | S✓ A:PASS seam — P3 counts page-1 |

### Procurement (3) — 1 PASS / 2 FAIL
| D-PurchaseOrder | FAIL | S✓ A:PASS purchase-order-port(10)+procurement-screens(30) — **B:FAIL** parts-procurement journey red both projects |
| F-081 Purchase Agent Quotations | PASS | S✓ A:PASS purchase-agent-quotations(5) — P3 counts |
| F-082 Purchase Agent Payments | FAIL | S✓ A:FAIL portal-surfaces(PurchaseAgentDashboard case)+D-11 |

### Vehicles (1) — 1 PASS
| F-020 Vehicles List | PASS | S✓ A:PASS seam (its cases green) |

### Website (3) — 2 PASS / 1 NOT VERIFIED
| D-PublicPortal.BookDemo | NOT VERIFIED | S✓ — D-16 (no test anywhere; static states OK) |
| D-PublicPortal.Contact | PASS | S✓ A:PASS public-contact-form(5)+live(4) |
| D-PublicPortal.RequestDemo | PASS | S✓ A:PASS public-request-demo-form(10) |

### Workshop (20) — 15 PASS / 4 FAIL / 1 BLOCKED
| D-AppointmentCalendar | PASS | S✓ A:PASS workshop-schedule(13) — P3 week cap 200 |
| D-DeclinedJobs | PASS | S✓ A:PASS workshop-declined-jobs(4)+finance-quotes-board(9) |
| D-CannedJobs | PASS | S✓ A:PASS workshop-canned-jobs(3) |
| D-HealthCheckReport | PASS | S✓ A:PASS customer-health-check-report(2) |
| D-CustomerApproval | PASS | S✓ A:PASS client-portal-approvals(9) |
| D-DiagnosticReport | FAIL | S✓ A: indirect only — D-10 |
| D-EstimateDetail | PASS | S✓ A:PASS workshop-estimate-detail(7) |
| D-JobCardDetail | PASS | S✓ A:PASS workshop-job-card-detail(11) |
| D-JobCards | PASS | S✓ A:PASS workshop-job-cards(5)+technician suite at HEAD (checklist's failure was dirty-tree only) |
| D-JobDetail | PASS | S✓ A:PASS workshop-job-detail(6) |
| D-OBDDiagnostics | BLOCKED | S✓ A:PASS workshop-obd(3) — bridge honest-unavailable (§6) |
| D-WorkshopCheckIn | FAIL | S✓ A:PASS check-in suites(22) — D-8 |
| D-WorkshopDelivery | PASS | S✓ A:PASS workshop-delivery(7)+close(9) at HEAD |
| D-WorkshopEstimate | FAIL | S✓ A:PASS estimate suites(7) — D-9 |
| D-WorkshopInspection | PASS | S✓ A:PASS workshop-inspection(5) |
| D-WorkshopQC | PASS | S✓ A:PASS workshop-qc-recorded(3) — D-22 no retry |
| D-WorkshopSignature | PASS | S✓ A:PASS workshop-signature(3) |
| D-BookAppointment | PASS | S✓ A:PASS workshop-schedule(13) at HEAD |
| F-021 Vehicle Inspections | PASS | S✓ A:PASS vehicle-inspections(3) |
| F-091 Technician My Jobs | FAIL | S✓ A:FAIL technician-jobs-redirect(3/3) — D-3 (kept-list render broken) |

### Recalculated area completion (PASS only)

| Area | PASS/total | % |
|---|---|---|
| Accounting | 1/5 | 20% |
| Customer app | 2/2 | 100% |
| Governance | 1/1 | 100% |
| HR & technicians | 4/6 | 67% |
| Identity & access | 13/27 | 48% |
| Inventory | 1/3 | 33% |
| Platform & admin | 8/18 | 44% |
| Portals | 9/16 | 56% |
| Procurement | 1/3 | 33% |
| Vehicles | 1/1 | 100% |
| Website | 2/3 | 67% |
| Workshop | 15/20 | 75% |
| **Overall** | **56/105** | **53.3%** |

## 8. Repair plan (priority order)

1. **Human decision on the merge (D-0)** — resolve or abort; nothing else can be certified on a
   tree whose suite cannot load. Then re-run `npm test` in app/ on the result.
2. **Fix the production build (D-25, one character) and revive CI (DEF-091)** — until a workflow
   actually runs, every other gate is a hand-run snapshot.
3. **Server suite red set (§2.4)**: register/restore the `/workflow-definitions` route (D-26),
   re-pin or fix the fleet-portal isolation policy (D-27), and profile the PDPL erasure path
   (D-28). Also land or remove the in-flight untracked test file that breaks `tsc`.
4. **Apply the RLS draft (D-1)** — promote `0156_rls_gap_tables.sql`, add its REVOKEs to
   `migrate.ts`, run `npm run db:snapshot && npm run check-migrations`, re-run the RBAC lab.
5. **Fix the two money P1s (D-4, D-5)** and make the checkout route require an idempotency key.
6. **Repair the 20 red app files (D-3)** (61 of 62 chronic; F-167's 2 cases regressed newest), then
   land the in-flight contract/server WIP with its entities (D-2/P2 — the bank summary entity and
   warranty validation are already specified by the untracked tests). Then the 15 red golden
   journeys (§2.5) and Arabic coverage (D-19, 1,050 strings).
7. **Wire the four unwired behaviours (D-7, D-8, D-9, D-15)** and add the BookDemo test (D-16).
8. **Server aggregates for the five client-summed money screens (D-11)**; per-user notification
   read state decision (D-12); approve/reject for timesheets and expenses (D-13).
9. Limiter key fix (D-6), path-token redaction (D-14), audit rows (D-17), docs/env hygiene
   (D-18), then the P3 backlog (D-20–D-22), a fresh restore drill on a host with pg binaries
   (RB-11/RB-12), and repo cleanup (D-24).

## 9. Certification statement

- Source present: 105/105 (verified this session).
- Automated app tests green: 62/105 screens' suites at `cb9e3149a1` (56 of those 105 hold PASS after
  browser-journey evidence is folded in).
- Browser behaviour: golden paths 8/23 (§2.5); RTL geometry 1,884/1,884 (§2.5).
- Server/DB-backed behaviour: §2.4 — suite **red** (9 failed / 5,548 passed vs real Postgres:
  workflow-definitions route 404 ×6, PDPL erasure timeout, fleet-portal isolation contract, 2
  environment-only drill failures) + live journeys §2.6 (all 9 observed behaviours correct).
- Live provider verification: **none, by design — no provider is configured; no `verified` result
  was fabricated.** Refusal paths verified live (L7) and in code for every port (§6).
- **Not verified this session** (attempted or out of time, none silently skipped): the `e2e:live`
  browser lane and any production bundle (machine cannot finish `vite build`, §2.5/§2.8); the
  a11y/axe sweep and tablet-rotation sweep (full quadrant projects not run); `ops:load-test`
  performance run; a fresh backup/restore drill (RB-12 stays FAIL on staleness); live-provider
  certification for any configured vendor (none configured).
- Release certification: **NO-GO** — D-0/D-1/D-2/D-3/D-25 are open P0s; three package gate chains
  are red or blocked; 49 of 105 screens are not passing (43 FAIL + 4 BLOCKED + 2 NOT VERIFIED);
  regenerated release gates: 3 PASS / 4 FAIL / 7 UNCHECKABLE (§4).

## Appendix — raw run artifacts (paths)

- `audit-2026-11-18/logs/*.log.gz` (in this directory; moved from the repo root and gzipped
  2026-11-19): server runs 1–3, contract run, app gates, app test (dirty tree), server migrations
- `%TEMP%\salis-audit-head\app-test.log`, `golden.log` (clean commit `cb9e3149a1`; worktree
  removed after the audit — figures preserved in §2)

## Postscript — 2026-11-19 (corrections and follow-through, kept separate from the 2026-11-18 record)

1. **D-0 closed**: the stalled merge was concluded and pushed (`e61c077ce3` by a concurrent
   agent, `c9553158c6` carrying the verified resolution; post-resolution checks: 0 markers, app
   typecheck PASS, 262/262 on previously-conflicted suites). The app suite can load again.
2. **D-2 downgraded P0→P2**: the 4 red contract tests are untracked test-first WIP; at committed
   `4574b9e142` the contract suite is **258/258 PASS** (verified in a clean worktree this
   morning). The validation gaps they demand (warranty dates/claim-status, bank summary entity)
   remain real work, tracked as D-2/P2.
3. **D-27 observed fixed**: `4574b9e142` "test(fleet-portal): the blocked write is refused, not
   silently narrowed away" addresses the fleet-portal isolation contract.
4. Repair work is landing live on the branch (untracked WIP seen 2026-11-19: `expense.ts`
   contract entity, `equipment-warranties.ts` route, six new server summary tests, the G-22 gov
   doc, new app tests for the exact screens this audit flagged) — consistent with §8.
5. **Repo cleaned**: 128 accidental shell-fragment files deleted, 8 ambiguous files quarantined
   to `_quarantine-2026-11-19/` (untracked, recoverable), per-policy script
   `audit-2026-11-18/scripts/cleanup-untracked.mjs`. No tracked file was touched.
6. The NO-GO verdict is unchanged: D-1, D-3, D-25 remain open P0s at this writing.
