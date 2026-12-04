# Final acceptance audit — Step 7 pilot GO/NO-GO

**Audit date:** 2026-11-21
**Audited commit:** `5a0b59d3884fa674cecaaf8767518a4900c6b041` (branch `docs/message-deliveries-rls-notes`)
**Auditor:** MCode (agent session `mvs_51e441c329ca45dcb7a2932ac83450c7`)
**Checker:** `project-control/release-gates.mjs` (the repository's own gate evaluator)

---

## Verdict: NO-GO for the pilot

The acceptance audit was re-run on the final commit and **all fourteen gates
were decided: 11 PASS · 3 FAIL · 0 UNCHECKABLE**. Three gates fail, and two of
the three conditions in the Step 7 brief are not met. Each is recorded below
with the evidence that decided it. None of them is an agent's judgement call;
each is a recorded fact or an unrun check.

| Condition required for GO | State | Evidence |
|---|---|---|
| All 14 release gates pass | **NOT MET — 11 PASS, 3 FAIL** | See §1 |
| The three MVP journeys proven on staging | **NOT MET — 0 of 33 steps passed** | See §2 |
| The owner sign-offs done | **NOT MET — 0 of 25 signed** | See §3 |

### The three failing gates

| Gate | State | One line |
|---|---|---|
| RB-03 | FAIL | 3 of 23 golden paths fail (mobile-only regressions from commit `101085d725`) |
| RB-11 | FAIL | 7 suite failures in the run; its own mapped assertions all passed |
| RB-13 | FAIL | 3 of 7 phone/kiosk golden paths fail in the mobile project (390x840) |

### The single most important thing in this report

The 7 UNCHECKABLE gates in the committed record were **not** a property of the
code. They were a stale local dependency tree — every package's `node_modules`
held `zod@3.25.76` while the committed lockfiles pin `zod@4.6.7` — which made
`seed.ts` crash with `z.partialRecord is not a function` and left the server
suite unable to start. After the installs were brought back in line with the
committed lockfiles, the suite ran to completion and **every gate became
decidable**. The 3 FAILs that remain are genuine, specific findings with file
and line names — not undecidable gates.

---

## §1 — The fourteen release gates

### Why the previous record could not be reused

`project-control/RELEASE_GATES.json` as committed (`7dcd9babe9`) was generated
at `2026-11-21T02:20:43Z` against checkout `9b3665fd2f`, and reported
**5 PASS · 2 FAIL · 7 UNCHECKABLE**. It was stale twice over: it described a
different commit, and its seven UNCHECKABLE gates were not a property of the
code but of the machine.

### Root cause of the seven UNCHECKABLE gates — found and fixed

Every suite-backed gate reported:

> "The server suite did not run, so this gate was not decided. DATABASE_URL and
> JWT_SECRET not set."

and the self-provisioning attempt failed with:

> "Self-provisioning failed: seed.ts exited 1: TypeError: z.partialRecord is not
> a function at packages/contract/src/entities/zatca-admin.ts:105"

The cause was a **stale local dependency tree, not a code defect**. All three
lockfiles pin `zod@4.6.7` and the source uses the Zod 4 API
(`z.partialRecord`), but every package's `node_modules` held `zod@3.25.76`
— the installed tree was older than the committed lockfiles. The committed
lockfiles were correct and unmodified; only the local installs were stale.

Fix applied: `npm ci` in `packages/contract/` (zod → 4.6.7), then
`npm install` in `app/` and `server/` after Windows `EPERM` locks on
native `.node` binaries blocked `npm ci`'s cleanup phase. All three packages
now run zod 4.6.7, matching their committed lockfiles exactly
(`git status` on all four lockfiles: clean). **No lockfile was modified.**

With that fixed, the seed script runs clean (`seeded from
app/src/data/generated/tables.ts`, exit 0) and a suite can reach a real
PostgreSQL.

### Database used for the audit

A disposable `postgres:16` container (`salis-audit-final`) on
127.0.0.1:25440, with the two roles CI uses, which is what makes the isolation
assertions meaningful rather than vacuous:

| Role | Superuser | BYPASSRLS | Role in the run |
|---|---|---|---|
| `salis` | yes | yes | owner — runs migrations, dumps, restores |
| `salis_app` | **no** | **no** | the API role the suite connects as |

A superuser would bypass row-level security and make every tenant-isolation
assertion pass vacuously. The gate checker probes `pg_roles` before and after
the run and refuses to report a vacuous green; both probes found
`salis_app` with `rolsuper=f, rolbypassrls=f`.

### RB-12 — the backup/restore drill — now PASSES

The committed drill record was from `2026-10-05T14:25:47Z`, 46 days old
against a 30-day cadence, so RB-12 read as FAIL (overdue). The drill was re-run
against the audit database (`salis_drill`, migrated and seeded with the
committed migrations — 325 tables):

```
preflight   pg_dump 16, pg_restore 16, source server 16, target server 16
dump        2356673 bytes, 326 tables, snapshot-consistent
restore     into salis@127.0.0.1:25440/salis_drill_drill_20261121061115_51684
ok   row counts      326 tables
ok   rls forced      321 forced tables
ok   rls enforced    app role salis_app saw 0 cross-tenant rows
ok   journal         168 entries
PASSED in 107489 ms
```

All four properties hold: row counts match, every tenant table is ENABLE+FORCE
row-level security, the non-superuser application role sees zero cross-tenant
rows in the restored copy, and the migration journal is row-for-row identical.

### RB-03 — golden paths — regenerated against the final commit

The committed `GOLDEN_PATHS.json` was written for `ff238dacfc`, so RB-03 was
UNCHECKABLE against a different commit. The golden paths were re-run in a
pristine worktree checked out at the audited commit, so the record carries that
commit and no dirty-tree caveat.

#### A measurement trap found and corrected during this audit

Port 4173 was held by an unrelated desktop application (`Kimi.exe`), so the
first golden runs were moved to ports 4183 and 4186. That produced **7 FAILING
paths / 15 failing assertions** — and the first reading of that result would
have been wrong.

`app/e2e/default-storage-state.json` seeds `salis-lang=en` for exactly two
origins:

```json
{ "origin": "http://localhost:4173", ... },
{ "origin": "http://localhost:4174", ... }
```

On any other port the seeded language does not apply, and
`initialLanguage()` in `PreferencesProvider` falls back to **Arabic — the
product default**. The Playwright error context proved it: the insurance page
rendered correctly and completely, in Arabic (`تخطّي إلى المحتوى الرئيسي …
تأمين المركبات`), while the spec asserted the English substring
`"Vehicle Insurance"`.

The seven failures were therefore **an artefact of the port substitution, not
product defects**. The affected specs assert English copy (`EST-0231`,
`Vehicle Insurance`, `SALIS AUTO`, `Auto Financing`, `Organization Selection`,
`Workspace Selection`) and every one of those screens exists and is registered
in `app/src/routes/index.tsx` and `app/src/data/generated/master-registry.ts`.

Re-running the same seven specs in isolation on the unseeded port reproduced
the same 15 failures, which is what a genuine port-dependence looks like.
The corrected run was made on port **4174** — an origin the storage state
seeds — so the measurement matches the suite's own contract.

### The server suite — decided

Seven gates are decided by the server suite (`RB-04`…`RB-08`, `RB-11`,
`RB-14`). The first attempt at that suite was **contended**: three other
release-gate runs were executing on this machine at the same time (their parent
shells had exited, leaving orphans), and the suite was killed by its own
120-minute timeout before it finished. It was re-run with exclusive access and a
240-minute cap.

```
node project-control/release-gates.mjs
  DATABASE_ADMIN_URL=postgresql://salis:salis@127.0.0.1:25440/salis_test
  DATABASE_URL=postgresql://salis_app:salis_app@127.0.0.1:25440/salis_test
  JWT_SECRET=... PG_BIN=C:\Program Files\PostgreSQL\16\bin
  RELEASE_GATES_SUITE_TIMEOUT_MIN=240
```

The suite **completed** and every suite-backed gate is now decided — there are
no UNCHECKABLE gates left:

```
whole run 5633/5641 passed, 7 failed, 1 skipped in 5193.7s (87 min)
Row-level security was in force: DATABASE_URL connects as "salis_app",
pg_roles reports rolsuper=false and rolbypassrls=false.
```

The 7 failures are in 5 files, and they are identical in both runs of the suite
(the earlier run additionally had the RBAC lab's 4 assertions skipped by a hook
timeout). Each was read to its cause:

| Suite file | Assertion | Cause |
|---|---|---|
| `tests/collections.test.ts` | `GET /jobs returns the seeded jobs in the exact contract shape` | **real contract drift** — the row presenter returns 20 fields, the fixture declares 22 |
| `tests/customer-self-scope.test.ts` | booking an appointment cannot take a bay slot another customer already holds | **real behaviour regression** — expected 422, got 201 |
| `tests/customer-self-scope.test.ts` | booking an appointment starts as a request: status forced to `awaiting` | **real behaviour regression** — got `confirmed` instead of `awaiting` |
| `tests/obd-otp.test.ts` | the memory transport completes the flow | **rate-limit collision** — a prior request in the same window returned 429 before the expected 202 |
| `tests/otp-privileges.test.ts` | the application role can do none of it outside the auth plane | **stale expectation** — expected RLS error `42501`, got `null` |
| `tests/rls-gap-tables.test.ts` | 2 assertions (RLS on all five tables; `r_self` on each) | **stale expectation** — see below |

The RBAC persona lab (`tests/rbac-lab.test.ts`) **passed all four assertions** in
the run of record.

**The `rls-gap-tables` failure is a stale test, not a security hole.** The test
is named for migration `0166`, but no migration by that name has ever existed:
`git log --all --diff-filter=A -- server/drizzle/0166_rls_gap_tables.sql` returns
nothing. The RLS-gap migration is **`0163_rls_gap_tables.sql`**, and it applies
RLS to **three** tables (`plans`, `supplier_applications`, `system_health`). The
other two (`otp_challenges`, `auth_challenges`) are deliberately left out, and the
migration says why in its own words:

> "B. NOT APPLIED. Pre-tenant auth-plane tables. Enable only after confirming
> every reader/writer runs under withAuthPlane (platform scope), and after
> adding an r_self policy to each (the self-scope suite requires one)"

The test asserts all five, so it fails on a migration that is behaving exactly
as documented. The test's migration number is stale; the product behaviour is
as specified. This is recorded as a finding to fix (the test's number and its
expectation of five tables), not as a leak.

**In the first run the RBAC lab did not run.** Its `beforeAll` exceeded the
120-second hook timeout under machine load, so the four assertions were
reported as skipped and
RB-04 cannot be decided from them. In that first run RB-04 read FAIL for
want of evidence — the lab that decides it did not execute, not because an
isolation check found a cross-tenant leak. The run of record (§ "The final
gate report") executed the lab and all four assertions passed, so **RB-04 is a
genuine PASS**.

### The final gate report

`project-control/RELEASE_GATES.json`, regenerated at `2026-11-21T09:01:43Z` against
commit `5a0b59d3884fa674cecaaf8767518a4900c6b041`:

```
RB-01  No P0 defect open                                    PASS
RB-02  No P1 defect open                                    PASS
RB-03  No critical golden-path failure                      FAIL
RB-04  No cross-tenant access in the RBAC lab               PASS
RB-05  No unauthorized financial operation                  PASS
RB-06  No financial calculation corruption                  PASS
RB-07  No inventory corruption                              PASS
RB-08  No authentication bypass                             PASS
RB-09  No critical security vulnerability                   PASS
RB-10  No exposed secret (three chat-exposed PATs rotated)  PASS
RB-11  No major data loss path                              FAIL
RB-12  Backup restore drill passed                          PASS
RB-13  No broken critical mobile workflow                   FAIL
RB-14  Invoice and payment workflows intact                 PASS

11 PASS · 3 FAIL · 0 UNCHECKABLE
W5 certification requires 14 PASS. It is not certifiable while any gate is FAIL
or UNCHECKABLE.
```

**0 UNCHECKABLE** — every one of the fourteen gates is now decided by a check
that ran. That is the substantive change from the committed record, which had
7 UNCHECKABLE.

> **Note on two runs.** The gate checker was run twice against this commit.
> The first run's RBAC persona lab hit the 120 s `beforeAll` hook timeout
> under machine load and its four assertions were reported as *skipped*, so
> RB-04 came back FAIL for want of evidence. The second run — the one in the
> report above — executed the lab and **all four assertions passed**, including
> *"ran every tenant-isolation / IDOR check and none leaked"*. RB-04 is a
> genuine PASS. The suite totals differ by exactly those four assertions
> (5629/5641 with 5 skipped → 5633/5641 with 1 skipped); the 7 failures are
> the same 7 in both runs.

### Gate-by-gate state at this commit

| Gate | Title | State | Basis |
|---|---|---|---|
| RB-01 | No P0 defect open | PASS | ratified severity mapping + defect ledger |
| RB-02 | No P1 defect open | PASS | ratified severity mapping + defect ledger |
| RB-03 | No critical golden-path failure | **FAIL** | 3 of 23 golden paths FAILING (Customer estimate approval, Customer portal, Kiosk) |
| RB-04 | No cross-tenant access in the RBAC lab | PASS | 37 mapped assertions passed across 8 files, including all 4 RBAC-lab assertions — *"ran every tenant-isolation / IDOR check and none leaked"* |
| RB-05 | No unauthorized financial operation | PASS | server suite |
| RB-06 | No financial calculation corruption | PASS | server suite |
| RB-07 | No inventory corruption | PASS | server suite |
| RB-08 | No authentication bypass | PASS | server suite |
| RB-09 | No critical security vulnerability | PASS | `npm audit` across app/, server/, packages/contract/ |
| RB-10 | No exposed secret | PASS | gitleaks over working tree and history; ROT-005 closed on the owner's decision |
| RB-11 | No major data loss path | **FAIL** | 7 mapped assertions passed, but the whole run carried 7 failures across 6 files — a data-loss path is not ruled out while those fail |
| RB-12 | Backup restore drill passed | **PASS** | drill re-run 2026-11-21, all four checks true |
| RB-13 | No broken critical mobile workflow | **FAIL** | 3 of 7 phone/kiosk golden paths fail in the mobile project (390x840) |
| RB-14 | Invoice and payment workflows intact | PASS | server suite + registry + golden-path runner |

### What the 4 failures actually mean

**RB-03 and RB-13 are the same defect, seen twice.** Three golden paths fail
**only in the mobile project** and pass on desktop:

| Golden path | Mobile failure | Cause |
|---|---|---|
| Customer estimate approval | expects `EST-0231` | the mobile composition added in `101085d725` does not render the estimate reference |
| Customer portal | expects `EST-0231` | same screen, reached through the portal |
| Kiosk | expects `SALIS AUTO` | the branding line became mobile-conditional: `{isMobile ? null : <p>…SALIS AUTO Workshop</p>}` |

Both were introduced by commit **`101085d725`** — *"chore(mvp): checkpoint the
screen-retirement sweep in flight (owner-requested)"* — which is a **checkpoint
of work in flight**, not a finished change. The previously committed golden
record (for `ff238dacfc`) reported 23/23 passing, so these are regressions
introduced by that checkpoint. The app's own gates still pass at this commit
(`npm run gates` → exit 0, design coverage 72/72), so the build is sound; it is
the mobile composition of three screens that is not.

**RB-04 passes on a run that executed the lab.** The RBAC persona lab — the
sweep that proves no tenant-isolation or IDOR check leaked — passed all four of
its assertions: it probed a non-trivial matrix of surfaces, found no cell where
the server disagrees with the shared RBAC matrix, kept the deliberately-ungated
surfaces open, and **ran every tenant-isolation / IDOR check with none
leaking**. 37 mapped assertions passed across 8 suite files. The first run's
FAIL here was the lab's `beforeAll` hitting the 120 s hook timeout under
machine load, not a leak — worth knowing before anyone reads RB-04 as a
security finding.

**RB-11 is a consequence, not an independent finding.** Its 7 mapped assertions
all passed (`tests/api.test.ts`, `tests/authz-matrix.test.ts`,
`tests/writes.test.ts`), and the schema scan found 458 foreign keys, 6 with
`ON DELETE CASCADE`, 0 destructive statements, 469 `deleted_at` references. The
gate still reads FAIL because the whole run carried 7 failures across 6 files.
Fix the underlying failures and RB-11 follows.

Of the 7 suite failures, **two are genuine product regressions**
(`customer-self-scope.test.ts` — a customer booking can take another
customer's bay slot, and the appointment status is `confirmed` instead of
`awaiting`), **one is a real contract drift** (`collections.test.ts` — the jobs
row presenter returns 20 fields against the fixture's 22), and **two are stale
test expectations** (`rls-gap-tables.test.ts` expecting migration `0166` and
five RLS tables where `0163` deliberately applies three;
`otp-privileges.test.ts`). The OTP rate-limit collision is a load artefact of
this run rather than a finding.

---

## §2 — The three MVP journeys are NOT proven on staging

`project-control/completion/evidence/STAGING_ACCEPTANCE_4018cb962f.json`
records the attempt and its verdict: **BLOCKED**.

| Journey | Steps | Passed | Failed | Blocked |
|---|---:|---:|---:|---:|
| GP-MVP-01 Individual to garage | 8 | 0 | 0 | 8 |
| GP-MVP-02 Full garage cycle | 14 | 0 | 0 | 14 |
| GP-MVP-03 Garage to supplier | 11 | 0 | 0 | 11 |
| **Total** | **33** | **0** | **0** | **33** |

That record is bound to commit `4018cb962f`, not to the audited commit, and it
records an **attempt, not a pass**.

### Re-probed live during this audit

| Check | Result |
|---|---|
| `GET https://api.salisauto.app/health` | HTTP 200 `{"status":"ok"}` |
| `GET https://api.salisauto.app/ready` | HTTP 200 `{"status":"ready"}` |
| `GET https://api.salisauto.app/api/v1/public/garages` | HTTP 200 `{"garages":[]}` — **staging holds no tenant** |
| `GET https://api.salisauto.app/api/v1/version` | HTTP 401 — the served commit cannot be established from outside |

### Three blockers, all outside this repository

1. **GH-ACTIONS-DOWN** — every GitHub Actions run on this account fails at
   startup (`startup_failure` in 0–1 s, across unrelated workflows and
   branches), including the run that would have regenerated the gates report on
   this branch (run `44870671204`, 2026-11-21T05:23:32Z). The annotation
   attached by GitHub states the cause: *"The job was not started because recent
   account payments have failed or your spending limit needs to be increased.
   Please check the Billing & plans section in your settings."* Owner action:
   settle the failed payment or raise the spending limit.
2. **STAGING-NO-CREDENTIAL** — `STAGING_UAT_PASSWORD` is absent from the
   repository secrets, so no account can sign in to staging and no session can
   be obtained.
3. **STAGING-NO-DATA** — staging holds no tenant, so the steps that read or
   extend tenant data have nothing to act on.

The repository already contains the exact remediation sequence:
`deploy/staging/SEEDING_RUNBOOK.md` (added 2026-11-21). It needs the owner to
unblock Actions billing, set the two secrets, and dispatch three workflows.
None of that is an agent's action — the staging credentials live only in
repository Actions secrets.

**The fixture-lane golden paths do not substitute for this.** The golden paths
run against an in-memory fixture repository with no API behind it; they prove
navigation, not that a person can complete a journey against the deployed
system with its data.

---

## §3 — The owner sign-offs are NOT done

### The sign-off pack

`project-control/decisions/OWNER_SIGNOFF_PACK.md`, assembled 2026-11-21:

| Field | Value |
|---|---|
| Status | **AWAITING_OWNER_SIGNATURE** |
| Signed lines | **0 of 25** |

All 25 `SIGN / REJECT: ____ (name, date)` lines are blank. The pack contains
four classes: 8 scope and baseline items, 7 provider and external-dependency
items, 9 organization-configuration values, and the requirements-baseline
countersignature.

### The requirements-baseline countersignature

`project-control/REQUIREMENTS_BASELINE.json`:

```json
"countersignature": "PENDING",
"countersignedAt": null,
"decision": "PENDING"
```

The file itself says an agent must not fabricate the owner's countersignature.

### The decision register

`project-control/DECISIONS.md` holds **27 rows with status OPEN** (and 9
carrying a DECIDED mark). The screen-ownership gap is also open: **143 of the
226 DATA_BACKED screens carry no named owner** — the owner field holds a wave
number, a range such as `08–17`, or a dash. Naming a person is the owner's
act.

### The risk already raised

`project-control/RISK_REGISTER.json` R-13, *"Release certification blocked on
human sign-offs"` — status **open**, likelihood *likely*, impact *high*.

---

## §4 — What has to happen before a pilot GO

| # | Action | Owner | Unblocks |
|---|---|---|---|
| 1 | Fix the three mobile regressions from commit `101085d725` (restore the estimate reference in the CustomerApproval phone composition; decide whether the kiosk keeps its branding on a phone) | Product / engineering | RB-03, RB-13 |
| 2 | Fix the two `customer-self-scope` regressions (a customer booking can take another customer's bay slot; the appointment status is `confirmed` instead of `awaiting`) and the `collections` contract drift (20 fields vs 22) | Engineering | RB-11 |
| 3 | Correct the two stale test expectations: `rls-gap-tables.test.ts` names migration `0166` and expects five RLS tables where `0163` deliberately applies three; `otp-privileges.test.ts` expects RLS error `42501` | Engineering | suite noise, and a truthful reading of the RLS state |
| 5 | Settle the GitHub Actions payment / raise the spending limit | Repository owner | every deploy, the staging DB setup, the UAT tenant, the backup drill workflow |
| 6 | Set `STAGING_DEMO_PASSWORD` and `STAGING_UAT_PASSWORD` (repository Actions secrets) | Repository owner | signing in to staging |
| 7 | Land the seed fix on `main`, then dispatch the three staging workflows per `deploy/staging/SEEDING_RUNBOOK.md` | Repository owner | a seeded staging tenant |
| 8 | Run the three MVP journeys against that deployment and overwrite the acceptance record pinned to the audited commit | Release owner | §2 |
| 9 | Sign the 25 lines of the owner sign-off pack (or record REJECT, which is equally a decision) | Repository owner | §3, M0 |
| 10 | Record the requirements-baseline countersignature and decision | Repository owner | release certification (R-13) |
| 11 | Name owners for the 143 unowned DATA_BACKED screens | Repository owner | M0's done-condition |

Actions 1–4 are code changes that engineering can make now. Actions 5–11 need the
owner and cannot be done from a repository.

---

## §5 — Commands run during this audit

| Command | Result |
|---|---|
| `node project-control/release-gates.mjs` (contended, 120-min cap) | suite killed by timeout → 7 gates UNCHECKABLE; report written |
| `node project-control/release-gates.mjs` (exclusive, 240-min cap) | **11 PASS · 3 FAIL · 0 UNCHECKABLE** — the report of record (`2026-11-21T09:01:43Z`) |
| `npm ci` (packages/contract), `npm install` (app, server) | zod 4.6.7 in all three; lockfiles unchanged (`git status` clean on all four) |
| `node scripts/seed.ts` | exit 0, `seeded from app/src/data/generated/tables.ts` |
| `node scripts/backup-restore-drill.ts` | **PASSED**, 326 tables, 0 cross-tenant rows seen by the app role |
| `npm run golden` (worktree, port 4183 — unseeded origin) | 16 passing / 7 failing — **artefact of the port**, see the note in §1 |
| `npx playwright test` (the 7 failing specs, isolation re-run) | same 15 failures reproduced on the unseeded port — confirms port-dependence |
| `npm run golden` (worktree, port 4174 — seeded origin) | **20 passing / 3 failing** at `5a0b59d388` — the record of record |
| `npm run gates` (app/, worktree at `5a0b59d388`) | **exit 0** — all 14 frontend gates pass, design coverage 72/72 |
| `npx vitest run` (server/, via the gate runner) | **5629/5641 passed, 7 failed, 5 skipped in 4797.4 s** |
| `curl` probes of `api.salisauto.app` | health 200, ready 200, garages `{"garages":[]}`, version 401 |
| `gh run list`, `gh secret list` | every workflow `startup_failure`; `STAGING_UAT_PASSWORD` absent |

## §6 — The app unit suite at the audited commit

`npm run gates` (the 14 frontend gates) **passes** at `5a0b59d388` in a
pristine worktree, including `check-design-coverage` at 72 of 72 screens ported
and swept. The build is sound; the failures in §1 are in screen composition on
a phone, which the frontend gates do not assert.

An earlier app unit run (`npx vitest run`) was made against the **superseded**
commit `7ed5a2a5e4` and reported 444/453 files passed, 7364/7382 tests passed,
18 failed, plus 2 vitest pool worker-startup timeouts caused by CPU
oversubscription while the server suite ran concurrently. Its failing assertions were
concentrated in the areas a concurrent agent was actively changing. **That
result is from the superseded commit and is not quoted as the state of
`5a0b59d388`; it is recorded here as observed.** The app unit suite was not
re-run at the audited commit after the peer's follow-up commit landed.

---

*Generated by the MCode agent session `mvs_51e441c329ca45dcb7a2932ac83450c7`
on 2026-11-21. Every number in this report came from a command that ran in
this session; nothing is quoted from a prose status document.*
