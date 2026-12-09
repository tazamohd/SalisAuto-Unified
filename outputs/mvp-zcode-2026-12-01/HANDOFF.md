# Handoff: the Book1.xlsx MVP work list — complete state for MiniMax

Written 2026-12-01 ~16:50 by ZCode (GLM), the agent that did the tasks below, for the next agent to pick up cold. The user asked for "complete details": every command that was verified, every result with its numbers, every trap on this machine, and exactly what remains.

- Repo: `SalisAuto-Unified`, branch `otpcode`, HEAD `6c5e47deb4`. **Nothing staged, committed or pushed** — everything is in the working tree, per `AGENTS.md` (read it first: no commits, no new dependencies, closing gates before finishing, no `.env` edits beyond names in `.env.example`).
- The work list lives in `C:\Users\Salisco\OneDrive\Desktop\Book1.xlsx` (see §2).
- **Two other agents have been working this same checkout all day** (a Codex session and a Kimi session). They are not enemies; they are doing the same sheet. Their evidence is in `outputs/mvp-final-2026-12-01/` and is good — several sheet items are already done by them (§1). Do not edit their files while they are active; check mtimes first.

## 1. Scoreboard (as of 16:45)

| Sheet row | State | Who | Evidence |
| --- | --- | --- | --- |
| OTP testing | **Done.** `MESSAGING_TRANSPORT=smsgate` (SMSGate open-source test gateway), adapter-tested; handset + deployment pending owner | ZCode | `outputs/otp-test-gateway-2026-12-01/HANDOFF.md` (full report) |
| 1c Diagnostic Report | **Code done and tested; browser run not yet done.** Server 13/13, app 40/40, contract suite green incl. the new test | ZCode | §5; spec `app/e2e/live/diagnostic-report.spec.ts` written, not run |
| 1a Invite Acceptance | **Done by the parallel session** (browser + DB agreement + tampered-link refusal) | Codex | `outputs/mvp-final-2026-12-01/07-live-lane-final.log` (9 passed), `20-live-db-assertions.txt` |
| 1b Workshop Check-In | **Done by the parallel session** (intake stored; linked vehicle 40,000→41,250 km; twin untouched) | Codex | same logs |
| 3 Mobile journeys | **Mostly done:** customer-portal desktop+mobile 26/26 green (Garage, Service Tracking, Arabic RTL). **Missing: 5 consecutive estimate-approval runs, each recorded** | Codex | `08-phase3-reruns.log` |
| 4 Website Book Demo | **Done by the parallel session** (form → lead row in PostgreSQL; double-click = 1 lead; invalid input = no request) | Codex | `07-live-lane-final.log`, `20-live-db-assertions.txt` |
| 2 Product decisions | **Not started by anyone.** Draft only, each awaiting owner decision | — | §8.3 |
| 5 Full MVP audit | **In progress by the parallel session since 16:12** (their chain: app gates exit 1 / typecheck 0 / app test 4 failed of 8216 / contract typecheck+test 0 / server typecheck+check-migrations 0 / **full server test running at handoff**, 162 of 377 files done, 2 known failures so far) | Codex | `chain-summary.txt`, `18-server-test.log` |

What is genuinely left for you: **(a)** the 1c browser run (§8.1), **(b)** the 5× estimate-approval record (§8.2), **(c)** the product-decisions draft (§8.3), **(d)** finishing/reconciling item 5 with the parallel session's results (§8.4), **(e)** cleanup (§9).

## 2. The work sheet (Book1.xlsx)

- One sheet `Sheet1`, columns A–C are the owner's (`Order` / `Row` / `What to do`) — **never touch them**. I added `Status` (D) and `Evidence` (E) with matching styles. Original backed up once: `Desktop/Book1_backup.xlsx` (the 07:00 version).
- Updater script (copies styles, verifies A:C unchanged, supports `"link"`/`"unlink"`): **`outputs/mvp-zcode-2026-12-01/update_sheet.py`**, run as
  `zcode-python -I update_sheet.py C:/Users/Salisco/OneDrive/Desktop/Book1.xlsx <updates.json>`
  (JSON: `{"cells": {"D3": {"text": "…"}}}`; `ensure_columns`/`backup` only on first use — already done).
- Validate after every edit: `zcode-python -I "$SKILL/xlsx.py" audit|scan|validate <file>` with `SKILL=…/spreadsheets/0.2.10/skills/xlsx`. All three pass now. **No `file://` hyperlinks** — the validator flags them; write plain paths like `[HANDOFF.md](/C:/…/H ANDOFF.md)`.
- Excel lock: no `~$Book1.xlsx` on the Desktop means it is closed. It sits on OneDrive — sync can lag a write; re-read before overwriting.

## 3. The disposable PostgreSQL (mine)

PostgreSQL **16.16**, binaries `M:\C_Offload\pgsrc\pgsql\bin` (full toolset: initdb, pg_ctl, psql, pg_isready). Data dir **survives in temp**: `C:\Users\Salisco\AppData\Local\Temp\salis-zcode-pg-20261201\data`. Roles: superuser `salis/salis` (scram); `salis_app/salis_app` created by `scripts/migrate.ts` (the API must run as salis_app — RLS applies to it). Databases: `salis_test` (suite template base) and `salis_live` (migrated, seeded, demo passwords set).

**Down at handoff.** Restart (background, logs to stdout):

```bash
"/m/C_Offload/pgsrc/pgsql/bin/postgres.exe" -D "C:/Users/Salisco/AppData/Local/Temp/salis-zcode-pg-20261201/data" -h 127.0.0.1 -p 56512
# wait: pg_isready -h 127.0.0.1 -p 56512
```

Recreate from scratch if temp was cleaned (verified commands): `initdb.exe -D <data> -U salis --auth=scram-sha-256 --encoding=UTF8 --locale=C --pwfile=<file with 'salis'>`, start, then `psql -U salis -d postgres -c "create database salis_test with template template0 encoding 'UTF8'" -c "alter database salis_test set timezone to 'UTC'"`, then migrate+seed (§7). Note: the **other** cluster `M:\C_Offload\pgdata-2026-12-01` on port **55432** belongs to the other lane — leave it alone.

## 4. Server-suite evidence (the "no full server run" gap)

**Run 1 (mine, 04:06–04:52, disposable DB, CI env minus the pin below):** 376 files — **5798 passed, 6 failed, 1 skipped**, 2729 s. Log: `%TEMP%/salis-zcode-pg-20261201/suite-run1/vitest.log`.

Failure analysis (verified):
1. **Five failures = the local `.env` leaks into the harness.** `server/src/env.ts loadDotEnvFile()` fills unset keys from `server/.env`, and this machine's `.env` selects a development OTP transport, so "the default refuses with 503" tests see a send succeed (`obd-otp` ×3, `messaging-email` ×1, `crm-actions` ×1; one follow-on 429 from the resend cooldown). CI has no `.env`. **Fix without touching `.env`: export every selector at its default** (block below). Verified: the four files then pass 35/35 — except…
2. **`collections.test.ts` "GET /jobs … exact contract shape"** — the parallel session's *uncommitted* check-in-intake fields (`fuelEighths`, `belongings`, `addOnsAccepted`, `reportedIssues`) are in the `jobs` presenter but the test's exact key list wasn't extended. Theirs to finish; do not "fix" their file while they're in it.

**Pinned env for any server-suite run** (this is the CI shape):

```bash
cd server
export TZ=UTC LANG=C.UTF-8 NODE_ENV=test JWT_SECRET=ci-test-secret
export DATABASE_URL='postgresql://salis_app:salis_app@127.0.0.1:56512/salis_test'
export DATABASE_ADMIN_URL='postgresql://salis:salis@127.0.0.1:56512/salis_test'
export PG_BIN='M:/C_Offload/pgsrc/pgsql/bin'
export TEST_DATABASE=salis_zcode_<unique-per-run>
export OTP_TRANSPORT=unconfigured MESSAGING_TRANSPORT=unconfigured EMAIL_TRANSPORT=unconfigured OBD_TRANSPORT=unconfigured
export PAYMENT_GATEWAY=unconfigured PUSH_TRANSPORT=unconfigured ZATCA_MODE=off STORAGE_DRIVER=local AUTH_REFRESH_TRANSPORT=body
export PAYMENT_TOKENISER_TRANSPORT=unconfigured VISION_QC_TRANSPORT=unconfigured TECDOC_TRANSPORT=unconfigured VIN_SERVICE_TRANSPORT=unconfigured
node node_modules/vitest/vitest.mjs run            # ~45 min under load
```

The parallel session's own full run (`outputs/mvp-final-2026-12-01/18-server-test.log`) started 16:12 **without** the pin — expect the `.env` failures in it too; read their `chain-summary.txt` for the other steps' exits.

## 5. Task 1c — the Diagnostic Report write path (mine, code-complete)

**What was missing:** the five `diag_*` tables were seed-only; nothing in the product could write a diagnostic record (migration 0174 said so).

**Files (all uncommitted):**

| File | What |
| --- | --- |
| `packages/contract/src/entities/diagnostics.ts` **(new)** | Five create bodies (`diagnostic{Stage,Finding,Part,Labour,Copy}CreateBody`) + ladders (`critical/due/advisory`, `in/order`, `saved/sent`). Money = integer halalas. Arabic optional everywhere. Export added in `entities/index.ts`. |
| `packages/contract/test/diagnostics.test.ts` **(new)** | Body tests. **Green in the parallel session's 16:11 contract run** (their `15-contract-test.log`, exit 0). |
| `server/src/routes/diagnostics.ts` **(new)** | `POST /job-cards/:id/diagnostic-{stages,findings,parts,labour,copies}`. Registered in `app.ts` beside the inspection routes. |
| `server/tests/diagnostics-write.test.ts` **(new)** | **13/13 green** on the disposable DB. |
| `app/src/screens/workshop/api.ts` | `recordDiagnostic()` + `DiagnosticKind`/`DiagnosticCreateBody` types (overloaded per kind). |
| `app/src/screens/workshop/DiagnosticRecordForm.tsx` **(new)** | One form component for all five kinds; validates with the contract schema (Save disabled until valid); riyals→halalas via `toHalalas`; blanks not sent so route defaults apply. |
| `app/src/screens/workshop/DiagnosticReport.tsx` | `mayRecord = isLive && scope && can('jobcards','e')`; an Add control in each of the five section headers, phone and wide layouts. |
| `app/src/data/ar-overrides-1.ts` | +27 Arabic keys (section at the end, marked D-DiagnosticReport). `check-i18n` 9929/9929. |
| `app/tests/component/workshop-diagnostic-write.test.tsx` **(new)** | 9/9 green. |
| `app/tests/component/workshop-diagnostic-report.test.tsx` | +1 no-API case → 7/7 green. |
| `app/tests/unit/workshop-api.test.ts` | +6 recordDiagnostic cases → 16/16 green. |
| `app/e2e/live/diagnostic-report.spec.ts` **(new)** | The browser proof (§8.1). **Not yet run.** |

**Design rules the route follows** (keep them if you touch it): the job card is read first under the caller's RLS (`findOne` → 404 before any write); `branchId` comes from the card; permission is `jobcards:e` (a technician's grant — the generic router's `c` would refuse them), mirroring `POST /job-cards/:id/inspection-findings`; `stageKey` from the label, `atLabel` from the server clock (Asia/Riyadh, `1 Dec · 07:35` shape); no update/delete — a report is a record, not a document.

**Gates after 1c (mine, 07:4x):** app `typecheck` 0; every gate green **except `check-tokens`, which fails on `#310 src/screens/workshop/WorkshopCheckIn.tsx:139` — a false positive on the comment text "React #310"** in the parallel session's file (they were editing it at 07:44). Do not edit their file to silence it; either wait for them or get the owner to bless changing the comment to "React issue 310". The parallel session's 15:43 gates run hits the same thing (their `10-app-gates.log`, exit 1).

## 6. Traps on this machine (all verified the hard way)

1. **`vite build` fails while minifying**: esbuild 0.25.12 cannot delete its own temp file — `remove %TEMP%\esbuild-…: Access is denied` (15 leftover 1.25 MB files from other sessions). Reproducible standalone. **Workaround that builds clean: `--minify false --target esnext`** (19 s, 3046 modules). Fine for test bundles.
2. **`.env` leaks into server tests** — §4.
3. **Live-mode component tests:** with `isLive` mocked, `SessionProvider` exposes the default role `owner` until a real sign-in — a "role without the grant" case cannot be reached via `{ role }`; mock `useSession` instead (see the top of `workshop-diagnostic-write.test.tsx`).
4. `grep` is **ugrep**; Git Bash rewrites `/`-leading patterns into Windows paths — use fixed strings or non-slash patterns.
5. Ports/dist are territory: **3101/4273 and `app/dist/` are the parallel session's live stack; mine are 3102/4274 with the bundle in `%TEMP%/salis-zcode-pg-20261201/live/dist`.** Never reuse the other's preview — you'd test their bundle.
6. The full app suite throws 2–4 **load timeouts** (20 s) under this machine's parallel load; each file passes alone. Re-run singly before believing a failure.
7. `zcode-python -I` has openpyxl; use it for the sheet. No `file://` hyperlinks (§2).

## 7. The live stack for browser journeys (mine; down at handoff — restart order)

The CI recipe is the `live-e2e` job in `.github/workflows/ci.yml`; the repo's own fixtures are `app/e2e/live/fixtures.ts` (real sign-in via `owner@salisauto.sa` + `DEMO_PASSWORD` from `packages/contract/src/demo.ts`; setup via API; **assertions through the UI**). My stack uses the same shape on my ports/DB.

1. **Postgres** — §3.
2. **API on 3102** (background):

```bash
cd server
export TZ=UTC LANG=C.UTF-8 NODE_ENV=test JWT_SECRET=ci-live-e2e-secret
export DATABASE_URL='postgresql://salis_app:salis_app@127.0.0.1:56512/salis_live'
export DATABASE_ADMIN_URL='postgresql://salis:salis@127.0.0.1:56512/salis_live'
export PG_BIN='M:/C_Offload/pgsrc/pgsql/bin'
export PORT=3102 CORS_ORIGINS=http://localhost:4274 LOG_LEVEL=warn RATE_LIMIT_MAX=100000 AUTH_RATE_LIMIT_PER_MINUTE=1000 LOGIN_RATE_LIMIT_PER_MINUTE=1000
export OTP_TRANSPORT=log                      # approval specs read the code from the log
export AUTH_ENCRYPTION_KEY="$(cat /c/Users/Salisco/AppData/Local/Temp/salis-zcode-pg-20261201/live/auth-key.txt)"
export API_LOG_PATH='C:/Users/Salisco/AppData/Local/Temp/salis-zcode-pg-20261201/live/api.log'
npx tsx src/index.ts > "$API_LOG_PATH" 2>&1    # wait: curl -4 -f http://127.0.0.1:3102/health
```

   (If `salis_live` were ever lost: migrate → `seed.ts` → `set-demo-passwords.ts` with the salis_live URLs, NODE_ENV=test — verified this morning.)
3. **Build** (workaround mandatory, §6.1): `cd app && export VITE_API_URL=http://localhost:4274/api/v1 LIVE_API_URL=http://127.0.0.1:3102 SALIS_BUILD_KIND=test` then `npx vite build --config e2e/live/vite.live.config.ts --outDir <tmp>/live/dist --emptyOutDir --minify false --target esnext`. The dist from this morning **survives in temp** — reusable if the tree hasn't changed your screens.
4. **Preview on 4274** (proxies `/api/` → `LIVE_API_URL`): `cd app && export LIVE_API_URL=http://127.0.0.1:3102 && npx vite preview --config e2e/live/vite.live.config.ts --outDir <tmp>/live/dist --port 4274 --strictPort`.
5. Health check through the proxy: `curl -4 http://localhost:4274/api/v1/auth/providers`.

Chrome for Playwright: `PLAYWRIGHT_CHROMIUM_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"`.

**`app/playwright.zcode-live.config.ts` is my temporary session config** (live project, no webServer, baseURL 4274). It must be **deleted in cleanup** — nothing in the repo references it.

## 8. Remaining work, in order

### 8.1 The 1c browser run (the sheet's own wording: create, reopen, correct job only)

Restart the stack (§7), then:

```bash
cd app && export PLAYWRIGHT_CHROMIUM_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
SALIS_E2E_LIVE=1 npx playwright test --config playwright.zcode-live.config.ts e2e/live/diagnostic-report.spec.ts --reporter=list
```

The spec signs in as owner, opens `/diagnostic-report?jobCardId=<A>`, records one of each of the five kinds through the Add forms, reloads (reopen), verifies all five still there, opens card B's report and asserts **none** of the five appear, then back to A. Expect possible selector friction on first run (labels are exact: `Finding`, `Part`, `Task`, `Sent to`, `Stage`; choices are `select`s). On green: update sheet D3/E3 (script §2). Optionally verify rows in `salis_live` by the run stamp (`diag_*` tables, `job_card_id`).

### 8.2 Item 3's missing piece: five consecutive estimate-approval runs, each recorded

The live spec is `app/e2e/live/estimate-approval.spec.ts` (green once in the parallel session's lane). The sheet asks for **five consecutive runs on desktop and mobile with each result recorded**. Estimate approval lives in the `live` project (a journey against the real API), while "desktop/mobile" projects are the mock lane — record that distinction rather than forcing it. Practical route: run the live spec five times against §7's stack (it reads the code from `API_LOG_PATH`), log each exit to `outputs/mvp-zcode-2026-12-01/estimate-approval-<n>.log`, and note that the mock-lane desktop/mobile approval page is covered by `08-phase3-reruns.log`. Then update sheet D5/E5.

### 8.3 Item 2: the five product decisions (drafts, all AWAITING OWNER)

Write `outputs/mvp-zcode-2026-12-01/product-decisions.md`: one section each for **Organization Selection, Role Selection, Create PIN, consumer Social Login, Accounting/ERP Integration** — proposed disposition (ship as-is / change / defer), owner `Motaz`, acceptance criteria or an explicit deferral sentence, and `Status: awaiting owner decision`. Ground each in current code, e.g.: social login — `server/src/auth/providers.ts` ships the refusing adapter only, `GET /auth/providers` reports `no adapter`; ERP — register row G-30 / `docs/gov-access/accounting-erp-export.md`, inbound Odoo import only; org selection — `app/src/screens/auth/OrganizationSelection.tsx` (parallel session's, read before citing); role selection — demo-mode picker vs live role from the token (`SessionProvider` `role = LIVE ? user?.role : demoRole`). Update sheet D7 when drafted.

### 8.4 Item 5: finish the audit with the parallel session's results

1. Read `outputs/mvp-final-2026-12-01/chain-summary.txt` + `18-server-test.log` (their full server run; treat the `.env` failures per §4 and the jobs-shape failure as theirs).
2. "One revision" caveat: the tree is shared and moved all day (my run-1 start/end snapshots in `%TEMP%/salis-zcode-pg-20261201/suite-run1/tree-at-*.txt` show a dozen files changing mid-run). AGENTS.md forbids committing, so either coordinate a quiet tree with the other session, or record `git rev-parse HEAD` + `git status` + diff hash at run start and say so in the evidence.
3. 105-screen reconciliation + RB-03/RB-11/RB-13: tooling is `project-control/release-gates.mjs` and `project-control/RELEASE_GATES.json` / `MASTER_REGISTRY.json` / `STATUS.json` (the other session touched the registry files — coordinate). Staging evidence/sign-offs that don't exist get **recorded as missing**, never invented.
4. Fold my numbers (§4, §5) and theirs into the sheet row 8 and the final report.

### 8.5 Closing gates (AGENTS.md — real output only)

`app/`: `npm run gates && npm run typecheck && npm test`. `server/` and `packages/contract/`: `npm run typecheck && npm test` (server needs §4's pin + DB). Known standing reds to report, not hide: check-tokens false positive (§5), app load-timeouts (§6.6), jobs-shape + `.env` failures if unpinned.

## 9. Cleanup checklist (before saying done)

- [ ] Delete **`app/playwright.zcode-live.config.ts`** (my temporary config).
- [ ] Stop my background tasks if still running (API 3102, preview 4274, Postgres 56512 — `taskkill /PID <pid> /F` or close the shells; they were already down at handoff).
- [ ] Delete `%TEMP%/salis-zcode-pg-20261201/` **only after** the server suite / live runs are truly finished (it holds the data dir, dist, auth-key, suite logs — copy anything you cite into `outputs/mvp-zcode-2026-12-01/` first).
- [ ] Keep `Book1_backup.xlsx` (owner's original) — it is not a temp file.
- [ ] Final report per AGENTS.md: outcome, files changed, commands + results, not-verified list. Government access: **1c and the sheet touched no government dependency; register row G-26 was already updated by the OTP task — say "checked, none touched" for this work.**

## 10. Verification ledger (what is green, where)

| Check | Result | Where |
| --- | --- | --- |
| Server typecheck | 0 (mine 07:2x; theirs 16:12) | — |
| Server diagnostics-write | **13/13** | my run, disposable DB |
| Server suites pinned re-check | 35/35 on 3 files; jobs-shape still red (theirs) | `%TEMP%/…/probe2.log` |
| Server full run 1 | 5798/6/1 (§4 analysis) | `%TEMP%/…/suite-run1/` |
| Contract typecheck + test | 0 / 0 — **includes my diagnostics bodies test** | their 14/15 logs |
| App typecheck | 0 | both sessions |
| App gates | all green except check-tokens false positive | mine `app-checks-1c/`, theirs `10-app-gates.log` |
| App targeted (1c files) | 40/40 across 4 files | my runs |
| App full | 4 failed / 8212 passed (load timeouts) | their `21-app-gates-test-final.log` |
| Live lane (1a/1b/4 + approval + stage) | 9 passed | their `07-live-lane-final.log` |
| Customer-portal desktop+mobile | 26 passed | their `08-phase3-reruns.log` |
| **1c browser spec** | **not run** | §8.1 |
| Sheet | validates clean, rows current | §2 |
