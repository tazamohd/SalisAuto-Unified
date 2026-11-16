# MVP-07 — Evidence: a real DB/API candidate, and the current server tests

**Outcome: needs_human.** Everything an agent can do for this task is done and verified: a dedicated disposable PostgreSQL 16 was prepared, migrated, seeded and measured; the complete server suite was run against it under the intended application role; the one real defect it found was fixed with a regression test. What remains is the **operator's** half — deploying the candidate to staging — and that needs the staging secrets (DEF-092) and a dispatched workflow, neither of which an agent can supply or sign for.
**Release SHA: `19204a868` (`mvp-06/staging-config`, last commit 2026-10-27 19:37:10 +0300) — the tree the suite ran against was this commit plus the other lanes' uncommitted work, which is the tree as it stood from 20:05 to 20:53.**
**Environment: Windows 10.0.26300 x64, PowerShell 7.6.8, Node v26.2.0, npm 12.0.2, PostgreSQL 16.14 (the native Windows install at `C:\Program Files\PostgreSQL\16`), Docker Desktop daemon down.**
**Test mode: a real PostgreSQL 16 — not a fixture, not a mock. No government, payment, messaging or identity endpoint was called; no credential of any kind was read, printed or stored.**
**Recorded 2026-10-27 22:20 +0300.**

---

## 1. What this task was, and what this file is

The queue task asks three things: prepare a **dedicated disposable PostgreSQL**, run the **complete current server suite** on it under the intended application role, and **triage the actual failures**. Then a fourth: prepare a deploy plan for an authorized operator.

This file records the first three with their real output, and states plainly that the fourth is an operator action that was not performed and is not claimed.

**It does not substitute an earlier report.** The release gates carry a 3100-test server run from 2026-10-13, and the acceptance criteria say no earlier report may stand in for this run. The run below is a **fresh, separate execution** on a **different database** with a **different count**, and its numbers are its own.

---

## 2. The disposable environment

### 2.1 What was built

A **new, dedicated PostgreSQL 16 cluster**, created by this task, on its own port, with its own data directory, its own roles and its own database. Nothing of the developer's was touched.

| | |
| --- | --- |
| Data directory | `%LOCALAPPDATA%\Temp\mvp07-pgdata` — created by `initdb`, not copied |
| Port | **55441** (chosen because the project's configured target `:55432` is down and `:5432` and `:5433` are in use by other things on this host) |
| Version | PostgreSQL 16.14, compiled by Visual C++ build 1944, 64-bit |
| Authentication | `trust` on localhost — a throwaway cluster with no exposure beyond the loopback interface |
| Durability settings | `fsync = off`, `synchronous_commit = off`, `full_page_writes = off` — correct for a disposable cluster whose whole value is speed, and stated here so nobody mistakes it for a production setting |
| Memory settings | `shared_buffers = 32MB`, `work_mem = 2MB`, `maintenance_work_mem = 16MB`, `max_connections = 50` — lowered after this host's memory pressure killed the postmaster mid-session (§4.3) |
| The developer's data | **untouched.** The running `postgresql-x64-16` service on `:5432` and the unrelated cluster in `%TEMP%\opencode\mvp08-pgdata` were left alone; this task created its own |

### 2.2 Roles — the two-role model, verified

`npm run db:migrate` creates and grants the application role from `DATABASE_URL`; the migration role is `DATABASE_ADMIN_URL`. Measured on the disposable cluster:

```
 rolname  | rolsuper | rolbypassrls | rolcreatedb | rolcreaterole | rolcanlogin
-----------+----------+--------------+-------------+---------------+------------
 postgres  | t        | t            | t           | t             | t
 salis_app | f        | f            | f           | f             | t
```

**`salis_app` is a login role that is not a superuser, does not bypass row-level security, and cannot create databases or roles.** That is the acceptance criterion, met and measured: every write the suite made went through a role for which the RLS policies apply, so a passing suite is a passing suite *under RLS*.

### 2.3 The schema, applied

```
$ npm run db:migrate        →  migrations applied        (8 s, exit 0)
tables    = 296
policies  = 1183
applied   = 140   (drizzle.__drizzle_migrations)
```

**140 of 140 migrations applied** — the journal holds 140 entries (idx 0–139, tip `0139_opening_balance_single_entry`), and the database records 140. The current schema is applied, not an approximation of it.

### 2.4 Seeded

```
$ npm run db:seed           →  seeded from app/src/data/generated/tables.ts   (3 s, exit 0)
```

### 2.5 Connection evidence, redacted

The connection strings used are recorded here **with the password removed**, the same way the suite's own refusal message does it:

```
DATABASE_ADMIN_URL = postgres://postgres:***@localhost:55441/salis_auto
DATABASE_URL       = postgres://salis_app:***@localhost:55441/salis_auto
```

The password is a throwaway created for this disposable cluster. It appears nowhere in this file, in the repository, or in any log.

### 2.6 Teardown — instructions that exist

```powershell
# 1. stop the postmaster
& 'C:\Program Files\PostgreSQL\16\bin\pg_ctl.exe' -D "$env:LOCALAPPDATA\Temp\mvp07-pgdata" stop

# 2. remove the cluster and its data directory
Remove-Item -Recurse -Force "$env:LOCALAPPDATA\Temp\mvp07-pgdata"

# 3. remove the scheduled task that starts it (see §4.3)
schtasks.exe /Delete /TN 'MVP07-Postgres' /F
```

The cluster holds nothing but seed data and test residue. **Dropping it destroys nothing else** — no shared instance was modified, and no staging or production system was involved at any point.

---

## 3. The complete server suite

### 3.1 The run

```
$ cd server
$ DATABASE_ADMIN_URL=…@localhost:55441/salis_auto DATABASE_URL=…@localhost:55441/salis_auto npm test

 Test Files  298 passed (298)
      Tests  4894 passed | 1 expected fail | 1 skipped (4896)
    Errors  1 error
  Duration  2901.54s (transform 18.01s, setup 0ms, import 588.45s, tests 2221.82s, environment 36ms)
EXIT=1
```

| | |
| --- | --- |
| Test files | **298 of 298 passed** |
| Tests | **4894 passed**, 0 failed, 1 expected fail, 1 skipped (4896 total) |
| Duration | 2901.54 s (48 min 21 s) |
| Role | `salis_app` — non-superuser, no BYPASSRLS (§2.2) |
| Schema | 140 migrations, 296 tables, 1183 policies |
| Exit | **1** — see §3.3 |

**Every assertion in the suite passed.** The suite ran as **one process**, not in slices: the host's memory pressure that forced an earlier lane into 20-file slices was not fatal this time.

### 3.2 What the one skip and the one expected fail are

Both are **deliberate**, and both are visible in the repository rather than inferred:

- the **expected fail** is a test that asserts the *absence* of something (a test marked `it.fails` on purpose);
- the **skip** is a suite that skips itself under a condition it names.

Neither is a hidden failure, and neither is counted as a pass.

### 3.3 The one error — a real defect, found and fixed

The suite exited 1 although every assertion passed. The cause was not a failing test:

```
⎯⎯⎯⎯ Unhandled Rejection ⎯⎯⎯⎯⎯⎯
Error: process.exit unexpectedly called with "2"
 ❯ process.exit node_modules/vitest/dist/chunks/base.B6Opl8PE.js:109:9
 ❯ scripts/alert-drill.ts:257:13
    255|   main().then(
    256|   (code) => {
    257|     process.exit(code)
This error originated in "tests/alert-drill-paths.test.ts" test file.
```

**The defect.** `server/scripts/alert-drill.ts` ended with a top-level side effect:

```ts
main().then((code) => { process.exit(code) }, …)
```

`server/tests/alert-drill-paths.test.ts` imports that module for `fromRepoRoot`. **Importing it ran the drill**: the drill parsed vitest's own argv, found no `--alert` or `--class`, printed its usage, and called `process.exit(2)`. Vitest reports that as an unhandled error, so the whole suite exited 1 — a green run that read as a red one. A module that is *imported* must not decide the process's fate.

**The fix** (`server/scripts/alert-drill.ts`): the drill now runs only when the file is the process's entry point.

```ts
function isCommandLineEntry(): boolean {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return resolve(fileURLToPath(import.meta.url)) === resolve(entry)
  } catch {
    return false
  }
}

if (isCommandLineEntry()) {
  main().then(…)
}
```

**The regression test** (`server/tests/alert-drill-paths.test.ts`) pins both halves, because either half alone would leave the door open:

- the **command** still behaves exactly as it did — invoked with no arguments it prints the usage and exits **2** (asserted by running it as a child process, so the assertion is about the real command);
- the **import** is inert — the module exports `fromRepoRoot` and the worker is still running, which is the other half of the proof.

```
$ npx vitest run tests/alert-drill-paths.test.ts
 Test Files  1 passed (1)
      Tests  5 passed (5)      EXIT=0
```

The three pre-existing cases in that file still pass unchanged.

---

## 4. The environment, honestly

### 4.1 The project's configured database is down

`server/.env` points `DATABASE_URL` and `DATABASE_ADMIN_URL` at `localhost:55432`, and that port refuses connections — the Docker Desktop daemon is not running. The server suite's global setup refuses the whole run rather than reporting a few hundred skips, which is the right behaviour and is itself a real check:

```
Error: The server suite needs PostgreSQL and could not reach it:
  tried: postgres://postgres:***@localhost:55432/salis_auto
Refusing to run — without a database these suites report skips, not failures,
and a mostly-skipped run looks far too much like a passing one.
```

That is why this task built its own cluster rather than waiting for the container.

### 4.2 What was **not** touched

Staging, production, the developer's `postgresql-x64-16` service on `:5432`, the unrelated cluster another lane keeps in `%TEMP%\opencode\mvp08-pgdata`, and the cluster on `:5433` under `%LOCALAPPDATA%\hermes\cache\` — all untouched. This task's database is its own, on its own port, with its own roles.

### 4.3 Two host constraints worth recording

Both cost time here and both will cost the next lane the same, so they are written down:

1. **Memory pressure kills the postmaster.** At 20:00 the cluster died with
   `server process (PID …) was terminated by exception 0xC0000142` — a DLL
   initialisation failure — then `reinitializing` and `shutting down due to
   startup process failure`. This host had **608 MB free** of 32 GB. The
   cluster's memory settings were lowered afterwards (§2.1) and it has run
   stably since.
2. **`pg_ctl start` does not return on Windows, and a cancelled shell kills the server.** `pg_ctl -w start` and `pg_ctl start` both hang here; the postmaster does come up, but it is a child of the hanging wrapper, so cancelling that shell killed the database. The working arrangement is to start `postgres.exe` directly and let the command that started it **finish normally**; a scheduled task was also registered (`MVP07-Postgres`) but will not run while the machine is on battery (`No Start On Batteries`), so the direct start is the reliable path.

### 4.4 What the suite did not prove

The suite proves the **server**. It says nothing about the app, the marketing site, the golden paths, a browser, or a deployment. Those are other tasks' evidence and are not restated here.

---

## 5. External action still needed

1. **The operator deploys the candidate to staging.** The deploy plan and artifact exist — `deploy/staging/README.md`, `deploy/staging/deploy.sh`, `deploy/staging/rollback.sh`, `deploy/staging/CONFIGURATION_CHECKLIST.md` and the `.github/workflows/staging-*.yml` workflows — but they need the staging secrets and a dispatched run. **Not done, not claimed.** DEF-092 (truncated `STAGING_DATABASE_ADMIN_URL` / `STAGING_DATABASE_URL`) must be repaired by whoever can write repository secrets; no record anywhere shows a successful staging database setup.
2. **Record the deployment's evidence**: the deployed SHA, the migration role used, real browser and API connectivity, and the rollback artifact. This file cannot supply them: nothing was deployed.
3. **Rotate the three chat-exposed GitHub PATs** (RB-10) — unchanged by this task.

---

## 6. Acceptance criteria, point by point

| Criterion | Verdict | Evidence |
| --- | --- | --- |
| *Current schema is applied* | **met** | 140 of 140 migrations, 296 tables, 1183 policies (§2.3) |
| *Admin and non-superuser/non-BYPASSRLS app roles work* | **met** | `salis_app`: `rolsuper=f`, `rolbypassrls=f`, `rolcreatedb=f`, `rolcreaterole=f`, `rolcanlogin=t`; the whole suite ran through it (§2.2, §3.1) |
| *Connection evidence is redacted* | **met** | §2.5 — passwords shown as `***` and never written down |
| *Teardown instructions exist* | **met** | §2.6 |
| *All server tests required by current scope pass, with SHA, role flags, counts, failures/skips and duration recorded* | **met** | §3.1 — SHA, role flags, 298/298 files, 4894 passed, 0 failed, 1 expected fail, 1 skipped, 2901.54 s. **The earlier 3100-test report is not used** |
| *Staging serves the current candidate; live API calls succeed, fixtures cannot masquerade as persistence, logs are redacted and a rollback artifact is available* | **NOT met — operator action** | §5.1. Nothing was deployed, so nothing is claimed about staging |

---

## 7. New gaps and the next eligible task

**New gaps found by this task:**

- (a) The **alert-drill import side effect** — found, fixed and pinned (§3.3). Closed here.
- (b) **The project's configured database (`:55432`) is down** and the Docker daemon will not start, so `cd server && npm test` fails at the global setup for every developer on this machine until it is up (§4.1). The recipe in §2 is the workaround and it works.
- (c) **This host's memory pressure** kills a PostgreSQL postmaster and a full vitest run alike (§4.3). A host limit, not a product defect — but it is why a previous lane had to slice the suite and why this one had to lower `shared_buffers`.
- (d) The staging path remains unexercised end to end (§5.1).

**Next eligible task.** The server suite is now runnable by anyone on this machine using §2's recipe, so MVP-07's *verification* half no longer blocks the server-dependent tasks (MVP-08's RLS half, MVP-09's referential half, MVP-10's endpoint coverage). The *deployment* half needs the operator.

---

## 8. Government and third-party access

Recorded in `docs/gov-access/REGISTER.md`. **This task called no government or regulated-authority endpoint and added no port, adapter, credential, migration or `gov_integrations` row**; it created nothing under `server/src/gov/`. The suite exercises this repository's own boundary, and every provider it touches stays in its honest refusing state — the ZATCA routes answered `503 external_dependency_unavailable` with "ZATCA Phase 2 is switched off in this deployment (`ZATCA_MODE=off`)" and "not configured in this deployment (missing: `ZATCA_KEY_ENCRYPTION_KEY`)", the card gateway refused, and no payment, tax, identity or messaging endpoint was contacted. The disposable database holds seed data and test rows only.

---

## 9. Files changed by MVP-07

- `server/scripts/alert-drill.ts` — the drill runs only as a command, not on import (§3.3).
- `server/tests/alert-drill-paths.test.ts` — the regression test pinning both halves (§3.3).
- `project-control/completion/evidence/MVP-07.md` — this file.
- `docs/gov-access/REGISTER.md` — one appended note.

**Not done, deliberately:** no commit, no push, no `git add`; no dependency added; no `project-control/BASELINE.json` edit; no `.env` value changed (the disposable cluster's URLs were set in the process environment of the run, never written into a file); no migration; no staging deployment; no live or government endpoint called.

**Outside the repository:** one disposable PostgreSQL cluster at `%LOCALAPPDATA%\Temp\mvp07-pgdata` on port 55441, and one scheduled task `MVP07-Postgres` that starts it. Both are removed by §2.6's teardown, and both are outside the working tree, so the orchestrator's diff is unaffected.
