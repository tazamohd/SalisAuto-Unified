# Server suite triage — 2026-10-30

Why this file exists: #225 (`dbd9794`, squash-merged into `main` on 2026-10-30)
records in its own commit message that "the 19 files that fail locally fail
identically on a clean checkout (72 failures, environment)". That claim was
never tested on CI. This document tests it, names every failing file, and gives
each one a class and a fix.

## The environment the numbers below come from

Shaped to match the `server-test` job in `.github/workflows/ci.yml` exactly.

| | CI | here |
| --- | --- | --- |
| PostgreSQL | `postgres:16` service container | 16.15 (`postgresql-16`, `pg_ctlcluster 16 main`) |
| owner role | `salis` / `salis`, bootstrap superuser | same, superuser |
| application role | `salis_app`, created by `scripts/migrate.ts` | same |
| `DATABASE_ADMIN_URL` | `postgresql://salis:salis@localhost:5432/salis_test` | identical |
| `DATABASE_URL` | `postgresql://salis_app:salis_app@localhost:5432/salis_test` | identical |
| `JWT_SECRET` | `ci-test-secret` | identical |
| Node | `.nvmrc` → 22 | v22.22.0 |
| TZ / locale | UTC, en-US, full ICU | UTC, en-US, full ICU |

`rolsuper` and `rolbypassrls` were both confirmed `f` for `salis_app` before
every run below, so row-level security genuinely applies. A superuser or
BYPASSRLS DSN passes every isolation assertion vacuously, and
`release-gates.mjs` refuses such a run outright.

Docker is not available in this container (no daemon socket), so the cluster is
the distribution's own `postgresql-16` rather than the image. Same major
version, same two-role arrangement, same credentials; `release-gates.mjs` only
self-provisions a container when `DATABASE_URL` is unset or unreachable, and
here it is neither, so the script took this database just as it takes CI's.

## B2 — what the latest CI run actually says

Nothing, and that is the finding.

`ci.yml` runs on `main` since 2026-10-20:

| run | date | event | conclusion |
| --- | --- | --- | --- |
| 1340 | 2026-10-25 | workflow_dispatch | `startup_failure` |
| 1339 | 2026-10-25 | workflow_dispatch | `startup_failure` |
| 1338 | 2026-10-23 | workflow_dispatch | `startup_failure` |
| 1337 | 2026-10-23 | workflow_dispatch | `startup_failure` |
| 1336 | 2026-10-21 | workflow_dispatch | `startup_failure` |
| 1323 | 2026-10-20 | push | `failure` (the last run that actually started) |

PR #225's own check runs are CodeRabbit (success), Vercel Preview Comments
(success) and Supabase Preview (skipped). There is no `CI` workflow run on it
at all.

A `startup_failure` creates no jobs, so there are no job logs to read — `gh run
view --log-failed` has nothing to return, and neither does
`mcp__github__get_job_logs`. The newest server-job evidence on CI predates the
workshop flow by ten days and cannot be compared against anything in it.

The file header of `ci.yml` describes this condition from 2026-10-20 ("every
workflow in this repository was failing to start with startup_failure ...
GitHub's workflow registry was not [valid]") and was itself an attempt to force
re-registration. It did not take.

**Consequence for the ENV / REAL split.** With no CI side to diff against, a
failure cannot be classified by "fails on CI too". The second limb of the rule
is the one that applies: *fails locally with a correct environment* → REAL. The
table above is the evidence that the environment is correct. So a file that
fails here is REAL unless something specific and nameable about this container
(not about CI's) explains it.

## Failing files, class, and fix

Filled in from the baseline run below.

### Root cause 0 — the suite no longer fits the 45-minute cap that guards it

This one is not a test failure, and it outranks every test failure, because
while it holds no test result is reported at all.

Baseline run, `node project-control/release-gates.mjs --report-only`, on the
environment tabulated above:

```
RB-04  No cross-tenant access in the RBAC lab               UNCHECKABLE
RB-05  No unauthorized financial operation                  UNCHECKABLE
RB-06  No financial calculation corruption                  UNCHECKABLE
RB-07  No inventory corruption                              UNCHECKABLE
RB-08  No authentication bypass                             UNCHECKABLE
RB-14  Invoice and payment workflows intact                 UNCHECKABLE
```

`project-control/RELEASE_GATES.json`, `runs.serverSuite`:

```json
{
  "ran": false,
  "reason": "vitest could not be spawned (spawn ETIMEDOUT after 2700000 ms). ..."
}
```

2,700,000 ms is 45 minutes — `suiteTimeoutMs` in `release-gates.mjs`. The suite
was killed mid-run, wrote no JSON report, and therefore decided nothing.

On CI this is a red server job for a reason unrelated to any test: the "Fail on
any server test failure" step reads `s.ran`, and on `false` prints
`::error::The server suite did not run.` and exits 1.

The script's own sizing comment says why it no longer fits:

> The suite has ~2,900 tests and takes ~22 minutes on a 4-core host, so 45 is
> the default ... the suite resets the schema once per file (~190 files)

That was true when it was written. `server/tests` now holds **294** spec files.
The last recorded passing run in the committed `RELEASE_GATES.json` is 200
files / 3,100 tests / 1,116 s (18.6 min) — so the per-file cost is roughly
5.6 s, and 294 files is about 27 minutes of test time on top of ~1.85 s of
worker startup per file (`fileParallelism: false`, a fresh fork per file).

This is **not** a slow-container artifact, which is the only thing that could
have made it ENV:

| | GitHub `ubuntu-latest` | this container |
| --- | --- | --- |
| vCPU | 4 | 4 (`nproc`) |
| RAM | 16 GB | 15 GB |

The cap's own default was chosen "on a 4-core host". Same host shape, same cap,
same overrun. **Class: REAL.**

### The baseline, in full

Uncapped run (`vitest run --reporter=json`, the same entry `release-gates.mjs`
uses, with the cap taken off so the suite could finish):

```
Test Files  19 failed | 275 passed (294)
     Tests  72 failed | 4697 passed | 92 pending (4861)
```

**19 files, 72 failures — exactly the counts #225 reported.** The claim this
document set out to test was that they are "environment". They are not. Every
one of the 72 has a cause in the repository, and the classification below gives
each one.

The reason nobody had seen the cause: `vitest`'s JSON report serialises only
the top of the error, and drizzle wraps the driver error. Every failure read
`Error: Failed query: ...` with no further detail. The real cause is one level
down, in `cause`, and only appears when the file is run directly.

#### What they are

Eight root causes. Seven of the eight are the same kind of thing: the
reference-integrity migrations 0137 / 0141 / 0142 added composite,
tenant-scoped foreign keys (`(org_id, parent_id)` → `parent(org_id, id)`,
`ON DELETE RESTRICT`), and fixtures written before them insert child rows whose
parent was never created. Postgres is right and the fixtures are wrong.

| # | root cause | constraint / symptom | files | failures |
| --- | --- | --- | --- | --- |
| RC-0 | the suite outgrew the 45-minute cap | `ran: false`, 6 gates UNCHECKABLE | — | whole suite |
| RC-1 | `technicians.user_id` points at a `users` row the fixture never created | `technicians_user_fk` | `delivery-signoff` (8), `inspection-finding-review` (15), `inspection-findings` (12), `time-clock-attendance` (5), `storage-s3` (1), and `job-timer`, `technician-profile`, `time-clock` (0 each — the file failed to load) | 41 |
| RC-2 | ledger fixture inserts journal lines for an entry / account it never created | `journal_lines_entry_fk`, `journal_lines_account_fk` | `ledger-invariants` | 11 |
| RC-3 | leave-request approval writes an approver reference that does not resolve | route answers 422 `rule_violated` "That reference does not exist." | `hr` (2), `lifecycle-transitions` (1) | 3 |
| RC-4 | invariant fixtures insert children of fabricated parents to reach a CHECK | `inventory_movements_part_fk`, `purchase_order_lines_po_fk`, `invoice_lines_invoice_fk` | `db-invariants` (2), `line-quantity` (1) | 3 |
| RC-5 | `loadEnv` in production now demands `APPROVAL_LINK_URL_BASE`, and these tests do not set it | `APPROVAL_LINK_URL_BASE points at localhost` thrown before the assertion under test | `env-hardening` (5), `migrate-guard` (1) | 6 |
| RC-6 | an RLS policy calls `app_*()` per row instead of as a scalar subquery | `vehicle_history_shares.r_external` | `rls-initplan` | 1 |
| RC-7 | a fixture email now exists in more than one organization | 401 `unauthenticated` "exists in more than one organization" | `security-hardening` (0 — the block's `beforeAll` threw) | 0 |
| RC-8 | a `users` row is inserted with a `customer_id` that was never created | `users_customer_fk` | `push-notifications` (0 — the file failed to load) | 0 |
| RC-9 | the registered account cannot be deleted while its own session points at it | `user_sessions_user_fk` on `user_sessions` | `customer-registration` | 7 |

**The arithmetic.** 41 + 11 + 3 + 3 + 6 + 1 + 0 + 0 + 7 = **72, across 19
files**, which is the baseline. The part that is easy to misread:

- **Five of the 19 files contribute 0 assertion failures.** `job-timer`,
  `technician-profile`, `time-clock`, `push-notifications` and
  `security-hardening` threw in `beforeAll`, so vitest reported the file as
  failed with no assertion results at all, and counted the tests it never
  reached as *pending* — which is where 91 of the baseline's 92 "skipped" came
  from. They are three distinct root causes (RC-1, RC-7, RC-8) and every one
  had to be fixed; they simply contribute nothing to the 72. That is also why
  "19 files" and "72 failures" cannot be reconciled by per-file arithmetic
  alone, and why the counts above are given per file rather than only per
  cause.

A different count appears in RC-1's commit message — 44 — and it is not this
one. That is the number of *distinct `technicians_user_fk` violations observed*
when the 19 failing files were run together to recover their causes, where a
file that aborts in `beforeAll` still raises the violation even though it
reports no failing assertion. Both numbers are right about different things;
this table counts baseline assertion failures, because that is what reconciles
to 72.

RC-6 is the only one whose fix is in product code rather than a fixture: an RLS
policy that calls `app_*()` per row instead of once. That is a real performance
defect in the policy, and `rls-initplan.test.ts` exists precisely to catch it.

RC-3 needs its cause established before it is called a fixture problem or a
route problem — the route is answering 422 on a reference it should be able to
resolve.

#### Why none of these is ENV

ENV means "fails only locally — missing service, role, extension, timezone,
locale, binary". None of the eight is of that kind:

- all eight are deterministic, and reproduce on a database rebuilt from the
  committed migrations;
- seven are a constraint in those committed migrations rejecting a row a
  committed fixture builds — nothing about this machine is involved;
- RC-5 is about `process.env` inside the test, not about the host;
- the service, both roles, the extensions, the timezone (UTC), the locale
  (en-US, full ICU) and the Node version (22) all match the CI job, as
  tabulated at the top of this document.

#### Why none of these is GATE-PRESET either

GATE-PRESET is for a suite whose subject is not a workshop gate but which has
to move a card across a gated edge, and whose fix is `presetOrgDecisions`
switching off only the gates it does not test. No failure here is a gate
refusal: there is not a single D-214..D-221 message among the 72. They are
foreign keys, an env guard, an RLS policy and a duplicate email.

### Fixes, by root cause

One commit per cause, so each can be reverted alone.

| # | commit | what was wrong | fix | after |
| --- | --- | --- | --- | --- |
| RC-0 | `38e89ed` `fix(release-gates)` | the 45-minute cap is shorter than the suite, so it was killed mid-run and reported nothing | cap default 45 → 90 (the value a self-provisioned run already used); `ci.yml` job timeout 55 → 105, keeping the same 10-minute margin | the suite finishes and reports |
| RC-1 | `4d53a52` `fix(tests)` | 8 fixtures inserted `technicians.user_id` for a `users` row they never created | `insertUser` in `tests/harness.ts`, called before the technician row | 8 files, 111 passed |
| RC-2 | `b5f546c` `fix(tests)` | `insertLines` invented `account_id` per line and took an entry id callers never created | one `chart_of_accounts` row per file + the entry's draft header, `on conflict do nothing`; the other org gets its own | 19 passed |
| RC-3 | `6c686f0` `fix(tests)` | the leave approver is `principal.userId`, which existed only in the JWT | `principalId(role)` exported from the harness; the row created in `beforeAll` | hr 12, lifecycle-transitions 27 |
| RC-3b | `6c686f0` | deleting the registered account was blocked by its own session | delete the account's `user_sessions` first; the key keeps RESTRICT | customer-registration 15 passed |
| RC-4 | `1cd8d20` `fix(tests)` | three "accepts" cases wrote children of fabricated parents | create the `parts` / `purchase_orders` / `invoices` row; rejecting cases deliberately left alone | db-invariants 13, line-quantity + push-notifications 70 |
| RC-8 | `1cd8d20` | a `users` row claimed a `customer_id` that was never created | create the `customers` row beside it | (included above) |
| RC-5 | `f473a2a` `fix(tests)` | `loadEnv`'s production guard on `APPROVAL_LINK_URL_BASE` was missing from both production baselines, so every test got that refusal instead of the one it named | add it to `env-hardening`'s `production` object and `migrate-guard`'s stubs | 23 passed |
| RC-6 | `2ded542` `fix(rls)` | `vehicle_history_shares.r_external` called `app_user()` per row; 0140's sweep of "the three external policies" missed it | migration `0145` recreates it as `(SELECT app_user())` | rls-initplan + schema-parity + isolation + fk-tenant-references + loop-tables-isolation = 118 passed |
| RC-7 | `5047d1d` `fix(tests)` | `signIn` omitted the org slug for the one seed email that exists in two organizations, and the email → id map was not tenant-scoped | sign in by slug; narrow the lookup to `SEED.orgId` | 19 passed (3 that had been skipped now run) |

#### What was deliberately not done

- **No constraint, policy, trigger, grant or permission was weakened.** Every
  `ON DELETE RESTRICT` the migrations added is still RESTRICT. Nothing was
  changed to CASCADE to make a delete convenient; where a parent could not be
  deleted, the fixture now deletes the children it created.
- **No `.skip`, no `.only`, no deleted assertion, no catch-and-ignore.** RC-7
  moves three tests the other way: they were being skipped because their
  block's `beforeAll` threw, and they run now.
- **No test timeout was widened.** RC-0 raises a *suite* wall-clock cap, with
  the measurement above as its reason; no `testTimeout` or `hookTimeout`
  changed.
- **`BASELINE.json`, `.env*` and secrets untouched. No dependency added.**
- The rejecting halves of the invariant suites keep their invented parent ids,
  with a comment saying why: a CHECK is evaluated before a reference trigger,
  so they still report the constraint they assert, and giving them real parents
  would have been churn that hid the distinction.

#### Still unexplained, or not covered

Stated rather than left for someone to discover:

1. **The vehicle-history share routes have no behavioural test.** `grep` finds
   no suite hitting `/public/vehicle-history` or naming `public-history` /
   `public-history-lookup`. So RC-6's policy is covered only by
   `rls-initplan.test.ts` and `schema-parity.test.ts`, and the change rests on
   the predicate being provably equivalent — `app_user()` is STABLE and takes
   no argument, so wrapping it in a scalar subquery cannot change which rows
   it admits. A behavioural suite for those two principals is worth writing and
   is not written here.
2. **The suite's runtime is close to its new ceiling.** The green run measures
   **82 minutes** (4,917 s) for 294 files on a 4-core host. 120 is the cap and
   135 the job timeout — raised from 90 and 105 once that measurement existed,
   because 90 against 82 is 9% of headroom and a cap that tight re-creates the
   failure it exists to prevent. The margin is now ~45%, but the next tranche
   of files will eat into it. The structural fix is not a bigger number: it is that
   `fileParallelism: false` plus a schema reset per file makes the cost linear
   in files. A database per worker would let the files run in parallel, which
   is a change to `tests/harness.ts` and `vitest.config.ts` worth its own task
   — not something to attempt in the same change as a triage.
3. **#225's "environment" verdict.** Nothing found here supports it. The most
   likely explanation is that the claim was made from a run that died at the
   45-minute cap (RC-0), whose only visible symptom is the suite "not
   finishing", and that the per-failure causes were never read — they are
   invisible in `vitest`'s JSON report, which serialises only the top of a
   drizzle-wrapped error. That is a guess about how the conclusion was reached,
   and is recorded as a guess.

<!-- BASELINE -->

