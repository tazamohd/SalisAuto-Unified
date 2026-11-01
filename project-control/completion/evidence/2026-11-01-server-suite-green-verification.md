# The 72 server test failures are cleared — independently re-verified on `origin/main`

Checked 2026-11-01. This closes the open item "17 — Clear the 72 server test
failures (19 files) … not proven green yet."

## 1. The result

An independent run of the server suite against **`origin/main` at `1acb67fae`**, in
a fresh worktree, against a disposable PostgreSQL 16.14 cluster shaped like CI's
`server-test` job:

| | |
| --- | --- |
| **Files** | **294 / 294 passed** — 0 failed |
| **Tests** | **4862 total · 4861 passed · 0 failed · 1 pending** |
| **Exit code** | **0** |
| **Duration** | 81.8 minutes (13:14:15Z → 14:36:00Z) |

The one pending test is `business-rules-section-12.test.ts`'s
`it.skip('[blocked: V5-26-FOLLOWUP · LABOUR-VALUES] …')` — a deliberate, documented
skip for a feature not yet built. It matches the baseline exactly.

**The claim in the checklist — "19 files fail locally and on a clean checkout
(environment)" — was wrong, and the run proves it.** The 72 failures were eight
root causes in the repository (tenant-scoped foreign keys from migrations
0137/0141/0142 refusing fixtures whose parents were never created; a `loadEnv`
production guard missing from two test baselines; an RLS policy calling
`app_user()` per row; a seed email that exists in two organizations; and four
more), not an environment. They were fixed and **merged into `main` via PR #228**
(2026-10-30).

## 2. The environment this was measured in

Shaped to match the `server-test` job in `.github/workflows/ci.yml`:

| | CI | here |
| --- | --- | --- |
| PostgreSQL | `postgres:16` service container | 16.14, disposable cluster, `127.0.0.1:5433` |
| owner role | `salis` / `salis`, bootstrap superuser | `salis` (superuser) |
| application role | `salis_app` | `salis_app`, confirmed `rolsuper=f`, `rolbypassrls=f` — **RLS genuinely applies**, so the isolation assertions are not vacuous |
| `JWT_SECRET` | `ci-test-secret` | identical |
| `TZ` / locale | UTC / en-US | UTC / `C.UTF-8` |
| Node | `.nvmrc` → 22 | v26.2.0 |
| `OTP_TRANSPORT` | **not set** | **not set** (CI does not set it; setting it to `log` makes the messaging transport answer 202 where the suites assert a 503) |
| `PG_BIN` | in the image | `C:/Program Files/PostgreSQL/16/bin` (so `pg_dump`/`pg_restore` exist for the drill suites) |

One deviation from the earlier session's run, and it is a **stricter** one: the
run used a **separate database name** (`TEST_DATABASE=salis_hermes_verify_01`)
so a concurrent session could not reset the same test database underneath it.

## 3. The commands, to reproduce

```bash
# A disposable PostgreSQL 16, two roles, RLS in force on the app role.
#   (the cluster used here: 16.14 on 127.0.0.1:5433, role salis = superuser,
#    role salis_app with rolsuper=f / rolbypassrls=f)
psql -h 127.0.0.1 -p 5433 -U salis -d postgres \
  -c "select rolname, rolsuper, rolbypassrls from pg_roles where rolname like 'salis%'"

# A clean checkout of origin/main, installed from the lockfiles.
git worktree add C:/Users/Salisco/AppData/Local/hermes/cache/salis-verify/main-green origin/main
cd C:/Users/Salisco/AppData/Local/hermes/cache/salis-verify/main-green
for p in packages/contract server app; do (cd "$p" && npm ci); done

# The suite, with the CI job's environment and a machine-readable report.
cd server
export PATH="C:/Program Files/PostgreSQL/16/bin:$PATH"
export PG_BIN="C:/Program Files/PostgreSQL/16/bin"
export TZ=UTC LANG=C.UTF-8 LC_ALL=C.UTF-8
export JWT_SECRET=ci-test-secret NODE_ENV=test
export DATABASE_ADMIN_URL="postgresql://salis@127.0.0.1:5433/salis_auto_test"
export DATABASE_URL="postgresql://salis_app@127.0.0.1:5433/salis_auto_test"
export TEST_DATABASE="salis_hermes_verify_01"
unset OTP_TRANSPORT
node node_modules/vitest/vitest.mjs run --reporter=json --outputFile=../verify-main-report.json
```

### One trap worth recording

**`packages/contract` needs its own `node_modules`.** `zod` is a devDependency of
`packages/contract`, and the contract's schemas are imported into the server suite
through the `@salis/contract` vitest alias. With `packages/contract/node_modules`
absent, Node resolves `zod` from `C:/Users/Salisco/node_modules/zod` — **zod 4.6.5**,
while the contract's lockfile pins **3.25.76**. The result is not a clean failure:
every test file aborts with

```
cannedJobCreate.innerType is not a function
```

284 of 294 files "failed" in ~6 minutes, with 103 passing tests. That is a zod
v4-vs-v3 API mismatch surfacing as a schema-shape error, and it reads exactly like
a mass infrastructure failure. The fix is `npm ci` in `packages/contract` (which
the CI job does for every package); copying `server/node_modules` alone is not
enough.

**A suite run that fails 284 of 294 files in minutes is not a product failure.**
Check the failure message and the package installs before believing the count.

## 4. What is still open on the test item

PR **#230** (`fix/server-tests-green`) is **open, not merged**. It carries:

1. the evidence (`reports/server-tests-before.json`, `server-tests-after{1,2,3}.json`,
   `server-suite-classification.json`, and `project-control/server-suite-green-2026-10-31.md`),
   and
2. **one real defect the triage missed** — `server/tests/zatca-chain-migration.test.ts`
   hardcoded the name of the scratch database it creates, so two suite runs against
   one PostgreSQL collide on it and the second loses the whole file. It now derives
   from `TEST_DATABASE`, like every other suite.

**That defect is invisible to a sequential single-run** — which is exactly what this
verification is. So this run confirms `main` is green; it does **not** exercise
#230's fix, because #230 is not on `main`. Merging #230 adds the fix and the
evidence; the fix itself was proven red/green both ways in that PR.

### The runtime is close to its cap

81.8 minutes against a 120-minute inner allowance (`suiteTimeoutMs` in
`project-control/release-gates.mjs`) and a 135-minute CI job timeout. The cost is
linear in the number of files: `fileParallelism: false` plus a schema reset per
file. The structural fix is a database per worker, which is a change to
`server/tests/harness.ts` and `server/vitest.config.ts` and belongs in its own
task — it is not a bigger number.

## 5. What is still failing, and it is not the server suite

| gate | state | note |
| --- | --- | --- |
| **The server suite** | **green** — 294/294 files, exit 0 | this document |
| **CI (`ci.yml`)** | **cannot run** — every run on every branch is `startup_failure** in ~1s with zero jobs, since 2026-10-20 | account/repo-level Actions **billing** (OA-10), owner-only fix. Not this diff. |
| **RB-09 / RB-10 / RB-11** | still FAIL | static gates (`npm audit`, secret scan, schema scan). They failed before, and they are outside the server job's remit — that job runs `--report-only` precisely so it is not coupled to them. So the server job is green; W5 certification is not. |
| **Vercel deployments** | **FAIL on `main`** | a **new** regression found today and not part of this item: `main`'s newest commit `1acb67fae` added an API-deployment build gate that refuses a build without `SALIS_BUILD_KIND`, and `vercel.json` declares no such env. See `2026-11-01-vercel-build-gate-regression.md`. |

## 6. The honest limit on this result

**CI has never observed a green server job for this tree**, because Actions cannot
get a runner. The evidence above is a local run of CI's exact command, against a
database shaped to CI's, with the roles and RLS arranged the way CI's job arranges
them. That is the strongest evidence obtainable on this host, and it is not the
same as "CI showed green" — a distinction the repository has already been bitten
by once, since #225's "environment" verdict came from a run that died at the
45-minute cap rather than from a per-failure diagnosis.

The owner action that converts this into CI-verified evidence is **OA-10**: restore
Actions billing.
