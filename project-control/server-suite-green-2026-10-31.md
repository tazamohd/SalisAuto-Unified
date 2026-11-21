# Server suite — the 19 failing files, classified, and the suite green

Two things are on this branch:

1. **The evidence.** A clean-checkout reproduction of the "19 files, 72
   failures" baseline, the classification of every failing file, and three
   clean-checkout runs of the fixed suite — all as machine-readable JSON
   under `reports/`.
2. **One real defect the earlier triage missed.** `server/tests/zatca-chain-migration.test.ts`
   hardcoded the name of the database it creates, so two suite runs against
   one PostgreSQL instance collide on it. It is fixed here, with the
   red/green proof in "The one defect this branch fixes".

The fixes for the 19 files themselves landed in #228 and are already on
`main`. This branch does not re-fix them; it proves they hold, and it adds
the one that was missed.

## What was reproduced, and where

A clean clone of `origin/main` (`81348633e`), `npm ci` in every package from
its lockfile, and a disposable PostgreSQL 16.14 cluster shaped like the
`server-test` job in `.github/workflows/ci.yml`:

| | the CI job | here |
| --- | --- | --- |
| PostgreSQL | `postgres:16` service container | 16.14, `initdb`, 127.0.0.1:5455 |
| owner role | `salis`, bootstrap superuser | `salis`, superuser |
| application role | `salis_app` | `salis_app`, `rolsuper=f`, `rolbypassrls=f` |
| `DATABASE_ADMIN_URL` | `postgresql://salis:***@localhost:5432/salis_test` | identical shape |
| `DATABASE_URL` | `postgresql://salis_app:***@localhost:5432/salis_test` | identical shape |
| `JWT_SECRET` | `ci-test-secret` | identical |
| Node | `.nvmrc` → 22 | 22 |
| TZ / locale | UTC, en-US | UTC, C |

`rolsuper` and `rolbypassrls` are both `f` for `salis_app`, so row-level
security genuinely applies — a superuser DSN would pass every isolation
assertion vacuously.

The baseline was run against `008e10d61`, the last commit before #228's
fixes, so the "before" numbers are the suite as it stood when the 19 files
were failing.

## The baseline: 19 files, 72 failures

`reports/server-tests-before.json` is the full machine-readable record, and
`reports/server-suite-classification.json` is the same run's failing files
classified one by one. The headline:

```
files 294 · failed 22 · tests 4862 · passed 4695 · failed 75 · pending 92
```

Twenty-two files failed and seventy-five assertions failed. Three of those
files are **this host's invocation**, not the repository's — see "What was
ENV here, and why it was not in the repository" below. Subtracting them
leaves exactly the numbers the triage documented:

```
19 files · 72 failing assertions · 92 pending
```

The per-file counts match the triage table one for one, so the reproduction
is independent rather than a copy of it:

| file | assertions | class | root cause | fix |
| --- | --- | --- | --- | --- |
| `inspection-finding-review.test.ts` | 15 | REPO | `technicians.user_id` named a `users` row the fixture never created (`technicians_user_fk`) | `4d53a52` |
| `inspection-findings.test.ts` | 12 | REPO | same | `4d53a52` |
| `ledger-invariants.test.ts` | 11 | REPO | ledger lines named an entry and an account that were never created | `b5f546c` |
| `delivery-signoff.test.ts` | 8 | REPO | `technicians.user_id` | `4d53a52` |
| `customer-registration.test.ts` | 7 | REPO | the registered account could not be deleted while its own session pointed at it (`user_sessions_user_fk`) | `6c686f0` |
| `env-hardening.test.ts` | 5 | REPO | `loadEnv`'s production guard on `APPROVAL_LINK_URL_BASE` missing from the test's production baseline | `f473a2a` |
| `time-clock-attendance.test.ts` | 5 | REPO | `technicians.user_id` | `4d53a52` |
| `db-invariants.test.ts` | 2 | REPO | invariant fixtures wrote children of fabricated parents | `1cd8d20` |
| `hr.test.ts` | 2 | REPO | the leave approver was written as a principal with no row | `6c686f0` |
| `lifecycle-transitions.test.ts` | 1 | REPO | same | `6c686f0` |
| `line-quantity.test.ts` | 1 | REPO | invariant fixtures wrote children of fabricated parents | `1cd8d20` |
| `migrate-guard.test.ts` | 1 | REPO | the production baseline was missing the approval-link guard | `f473a2a` |
| `rls-initplan.test.ts` | 1 | REPO | an RLS policy called `app_user()` per row instead of as a scalar subquery | `2ded542` (migration 0145) |
| `storage-s3.test.ts` | 1 | REPO | `technicians.user_id` | `4d53a52` |
| `job-timer.test.ts` | 0 | REPO | `technicians.user_id` — the file aborted in `beforeAll`, so it reported no assertion | `4d53a52` |
| `push-notifications.test.ts` | 0 | REPO | a `users` row claimed a `customer_id` that was never created | `1cd8d20` |
| `security-hardening.test.ts` | 0 | REPO | the seed email exists in two organizations; `signIn` did not name the org | `5047d1d` |
| `technician-profile.test.ts` | 0 | REPO | `technicians.user_id` | `4d53a52` |
| `time-clock.test.ts` | 0 | REPO | `technicians.user_id` | `4d53a52` |

**The arithmetic.** 41 + 11 + 3 + 3 + 6 + 1 + 0 + 0 + 7 = 72, across 19
files. Five of the 19 contribute **zero** failing assertions: they threw in
`beforeAll`, so vitest reported the file as failed with no assertions and
counted the tests it never reached as pending — which is where 91 of the
baseline's 92 "skipped" came from. That is why "19 files" and "72 failures"
cannot be reconciled by per-file arithmetic alone.

### What was ENV here, and why it was not in the repository

Three files failed for reasons that belong to **how this host was invoked**,
not to the code. They are in the baseline JSON, and they are not in the
table above because they are not the 19:

| file | assertions | why |
| --- | --- | --- |
| `retention-coverage.test.ts` | 1 | the subject-erasure sweep walks every column of every table; under four concurrent suite runs on this host it passed the suite's 30 s test timeout and vitest reported `STACK_TRACE_ERROR` |
| `field-encryption-at-rest.test.ts` | 1 | the sealed-column scan — one of the four heavy files, same cause |
| `drivers.test.ts` | 1 | the driver master record — one of the four heavy files, same cause |

Each of the three was run **alone, against this same pre-fix code**, and
passed (35 tests across the four heavy files, all green). That is what
separates "this host was busy" from "the repository is broken".

The heavy files are the last on the suite's own advice — the skill notes
for this repo record that `retention-coverage.test.ts`'s sweep legitimately
needs more than 30 s and that concurrent suite runs on one host are a known
cause of exactly this failure shape. The suite runs them serially
(`fileParallelism: false`); it was **this host running four suites at once**
that pushed them over.

Two further ENV failures appeared in an earlier invocation and are recorded
here for completeness, because they are the same class of mistake and worth
naming: `pg_dump` is not on `PATH` on this host (CI's `postgres:16` image
carries the client binaries), and `OTP_TRANSPORT=log` was set, which makes
the messaging transport answer `202` where the suites assert the
unconfigured transport refuses with `503` — the CI job does not set it.
Both were corrected in the invocation for the runs below.

This is the ENV / REAL boundary, and it cuts the other way from what the
earlier triage concluded: **nothing among the 19 was ENV**. The 72 were all
in the repository, and the 3 that were ENV were introduced by this host's
invocation of a suite that is otherwise green.

## After: the suite is green

Three sequential clean-checkout runs of this branch, each with its own
checkout, its own `npm ci` and its own database, each with a
machine-readable report:

| run | files | tests | passed | failed | pending | failed files | exit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| after #1 | 294 | 4866 | 4864 | 1 | 1 | 1 | 1 |
| after #2 | 294 | 4866 | 4865 | 0 | 1 | 0 | 0 |
| after #3 | 294 | 4866 | 4865 | 0 | 1 | 0 | 0 |

The full records are `reports/server-tests-after1.json`,
`reports/server-tests-after2.json` and `reports/server-tests-after3.json`.

**After #1's one failure was the drill's wall-clock budget, not a defect.**
`server/tests/backup-restore-drill.test.ts` asserts that the drill finished
within 60 s:

```ts
expect(Date.now() - Date.parse(parsed.ranAt)).toBeLessThan(60_000)
```

Run #1 took 63.5 s — and it ran while the app suite was running
concurrently on the same host. The drill alone, measured three times on
this host, takes **12.6 s / 13.4 s / 14.9 s** (its own recorded
`durationMs`), so it uses about a quarter of the budget and the assertion
has roughly 4× headroom. It passed in run #2 and run #3, which ran without
a concurrent suite, and it passes when run alone (12/12). It is a load
artifact, not a regression, and the assertion was **not** touched.

The four heavy files above are the same story in the concurrent runs: with
four suites at once they time out; with one they pass.

### The concurrency that made it

The three "before/after" runs that produced the baseline were run **four at
once**, each against its own database. That is what the repo's own notes
warn against: the suites share one database and reset it per file, and
`fileParallelism: false` keeps the files inside a run serial — but four
*processes* on one host still contend for the same PostgreSQL server and
the same disk. The sequential runs above are what CI does, and they are
green.

## The one defect this branch fixes

`server/tests/zatca-chain-migration.test.ts` created its own scratch
database — it needs the schema at 0046 before 0047 is applied, so it does
not use the harness's per-run database — and it hardcoded that database's
name:

```ts
const DB = 'salis_zatca_migration_test'
```

Every other suite derives its database from `TEST_DATABASE`, the variable
`tests/harness.ts` honours precisely so that concurrent runs stay apart.
This one file did not, so two suite runs against one PostgreSQL instance
collided on it. The second run failed in `beforeAll` with

```
duplicate key value violates unique constraint "pg_database_datname_index"
```

and lost all five of its tests.

This is a real defect, not an artefact of how the runs were launched: the
suite is meant to be runnable in parallel against one database, and the
harness already provides for that. It is also invisible to a single
sequential run — which is why it was not in the 19.

### The red/green proof

Two concurrent runs of the file against one PostgreSQL instance, on the
pre-fix code and on the fixed code:

```
=== RED: the pre-fix file (hardcoded database name)
red: A_EXIT=0 B_EXIT=1
duplicate key value violates unique constraint "pg_database_datname_index"

=== GREEN: the fixed file
green: A_EXIT=0 B_EXIT=0
 Test Files  1 passed (1)
      Tests  9 passed (9)
 Test Files  1 passed (1)
      Tests  9 passed (9)
```

### The fix

The name now comes from `TEST_DATABASE`, folded to a bare identifier and
clipped to PostgreSQL's 63-byte limit — the same shape as
`scratchDatabaseName` in `scripts/backup-restore-drill.ts`:

```ts
function scratchDatabaseName(testDatabase: string): string {
  const suffix = '_zatca_migration'
  const base = testDatabase.toLowerCase().replace(/[^a-z0-9_]/g, '_')
  return `${base.slice(0, 63 - suffix.length)}${suffix}`
}
```

Four behaviour-contract tests pin it: two different `TEST_DATABASE` values
give two different names; the name is never the harness's own database; it
is a bare identifier within 63 bytes, and a longer `TEST_DATABASE` is
clipped rather than rejected; and characters PostgreSQL would reject in an
unquoted identifier are folded.

**Nothing was weakened.** No `.skip`, no `.only`, no deleted assertion, no
catch-and-ignore, no widened timeout. The five original tests are untouched;
the four new ones are about the name, which was the defect.

## Reproducing this

```bash
# A disposable PostgreSQL 16, shaped like the CI job.
initdb -D "$PGDATA" -U salis --auth=scram-sha-256 --encoding=UTF8
#   then: port 5455, listen_addresses=127.0.0.1, timezone=UTC
psql -h 127.0.0.1 -p 5455 -U salis -d postgres \
  -c "alter role salis with password 'salis'" \
  -c "create database salis_test with template template0 encoding 'UTF8'"

# A clean checkout, installed from the lockfiles.
git clone --branch main --single-branch https://github.com/tazamohd/SalisAuto-Unified.git
cd SalisAuto-Unified
for p in packages/contract server app; do (cd "$p" && npm ci); done

# The suite, with the CI job's environment and a machine-readable report.
cd server
export TZ=UTC LANG=C.UTF-8 NODE_ENV=test JWT_SECRET=ci-test-secret
export DATABASE_URL='postgresql://salis_app:salis@127.0.0.1:5455/salis_test'
export DATABASE_ADMIN_URL='postgresql://salis:salis@127.0.0.1:5455/salis_test'
export PG_BIN='C:/Program Files/PostgreSQL/16/bin'   # where pg_dump lives
export PATH="/c/Program Files/PostgreSQL/16/bin:$PATH"
export TEST_DATABASE=salis_run_1                      # per run, so runs do not collide
node node_modules/vitest/vitest.mjs run --reporter=json \
  --outputFile=server-tests-after1.json
```

`OTP_TRANSPORT` is deliberately **not** set: the CI job does not set it, and
the suites assert the unconfigured transport refuses with `503`.

To reproduce the baseline, check out `008e10d61` (the commit before #228's
fixes) instead of `main` and use the same commands.

## Known-outstanding

- **CI cannot run, and it is not this diff.** Every `ci.yml` run on `main`
  since 2026-10-20 is `startup_failure` in one second with zero jobs —
  account- or repository-level (Actions billing or a spending limit).
  `site.yml`, which this branch does not touch, fails identically. The
  server job cannot be shown green on CI until that is fixed, so the claim
  above rests on running the job's exact command locally.
- **The runtime is close to its cap.** The measured run is ~82 minutes
  against a 120-minute inner allowance and a 135-minute job timeout. The
  cost is linear in files — `fileParallelism: false` plus a schema reset per
  file — so a database per worker is the structural answer and belongs in
  its own task.
- **`reports/` holds the normalised records, not vitest's raw JSON.** The
  raw report embeds the absolute path of the checkout that produced it and
  runs to megabytes; the normalised form keeps the counts, the per-file
  list and each failing file's first message, with the runner's paths
  removed.
