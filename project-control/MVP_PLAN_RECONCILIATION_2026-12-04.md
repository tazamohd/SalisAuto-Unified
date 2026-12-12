# MVP Plan Reconciliation — observed repository state vs. the execution plan

Produced: 2026-12-04
Method: direct inspection of `tazamohd/SalisAuto-Unified` at `4bb8871` (shallow clone), its
`project-control/` ledgers, the GitHub pull-request and Actions APIs.
Scope: Phase 1 (Discovery), Day 1 only — repository and deployment baseline. Days 2–3 of the plan
(frontend/API matrix, backend and database gap registers) are **not** covered here.

Status vocabulary: VERIFIED = observed in this session. STALE = the artifact exists but is
superseded by something newer. UNVERIFIED = not checked here.

---

## 1. Baseline

| Item | Observed |
|---|---|
| Canonical repository | `tazamohd/SalisAuto-Unified` (private), 304 remote branches |
| `main` HEAD | `4bb8871` — "feat(workshop): add customer approval link to current screen (#350)", 2026-12-01 |
| Working tree | clean |
| Open pull requests | 15 (4 draft) |
| Existing control ledgers | ~45 files in `project-control/` + 12 subdirectories |

The plan's instruction to reuse existing project-control files rather than create competing
sources of truth is the right call: the registries the master prompt asks for already exist
(`CAPABILITY_REGISTRY.json`, `API_REGISTRY.json`, `DEFECTS.json`, `RELEASE_GATES.json`,
`BLOCKERS.json`, `OWNERSHIP.json`, `TEST_REGISTRY.json`, `DECISIONS.md` and others). No new
registry was created for this report.

---

## 2. Five findings that change the plan

### 2.1 CI was dead for six weeks and came back yesterday — red — VERIFIED

`DEF-091` records that every workflow failed to start with `startup_failure` from 2026-10-19.
That is no longer true. GitHub re-registered this repository's workflows on 2026-12-03:

```
2026-12-04T00:06Z  CI  ci.yml  in_progress     <- PR #355
2026-12-03T23:55Z  CI  ci.yml  in_progress     <- PR #354
2026-12-03T23:54Z  CI  ci.yml  failure         <- PR #353
2026-12-03T23:44Z  CI  ci.yml  failure
2026-12-03T19:14Z  CI  ci.yml  failure
2026-12-03T18:53Z  CI  ci.yml  failure
2026-12-01T17:24Z  (empty)  BuildFailed  startup_failure   <- last run on main
```

Two consequences, and they pull in opposite directions:

- **Good:** the release-gate machinery can be exercised again for the first time since 19 October.
- **Bad:** `main` has still never had a passing run. The newest run on `main` is the 2026-12-01
  `startup_failure` at `4bb8871` — the current HEAD. The last green `ci.yml` on `main` was
  2026-10-19. Every commit merged into `main` across November, including the two merged finance
  pull requests and `#350`, carries **no automated verification**.

`DEF-091` should be re-scoped (GitHub-side registration: resolved) rather than closed, and a new
item opened for "`main` has no passing CI run".

### 2.2 The four red CI jobs already have fixes in flight — VERIFIED

From the most recent completed run (PR #353):

| Failing job | Failing step | Fix in flight |
|---|---|---|
| Server / Unit Tests | Fail on any server test failure | #310 |
| Typecheck, build and gates | Unit, component and integration tests | #310 |
| Documentation matches the implementation | Documentation check | #354 (draft) |
| Secrets and dependencies | Audit dependencies (app) | #355 (draft) |

Passing in the same run: Server / Typecheck, Lockfiles install, **Backup and restore drill**,
Security / Licence audit, Contract / Typecheck and tests, **Live E2E (browser + API + PostgreSQL)**,
legacy/salis-gms.

Skipped because an upstream job failed: Golden paths, RTL layout sweep, Accessibility (axe), Axe
inventory, Tablet sweep, Route/behaviour/brand checks, Live API end-to-end, DAST. **The gate
evidence jobs are precisely the ones not running.** Turning the four red jobs green is what
unlocks regeneration of the gate record — that is the critical path, not a parallel chore.

### 2.3 The finance pull requests are already resolved — plan section 14 is STALE

The plan lists #254, #276 and #277 as pending review with "Unknown" merge readiness. Observed:

| PR | Title | State |
|---|---|---|
| #254 | Finance F1-01 → F1-05: Accounting core system | **closed, not merged** (`mergeable_state: dirty`, 169 files, +217,378) |
| #276 | finance F2-09: aging on both sides, and the partner ledger | **merged** 2026-11-14 |
| #277 | finance F2-10: bank statement import and ranked reconciliation | **merged** 2026-11-14 |

Two of the three landed three weeks ago. The eight-step "safe finance merge process" has no
remaining subject. The real open question is different and worth a named task: **#254 was closed
without merging — did F1-01 → F1-05 land another way, or is the accounting core still absent?**
`project-control/finance/` and the accounting capability entries should answer it. Until it is
answered, the plan's P0 "Accounting and Finance" scope has an unknown floor, not a known one.

Note also that #277 merged **+113,607 lines** and #276 **+2,034** into a `main` whose CI had been
dead since 19 October. Neither was verified by CI at merge time.

### 2.4 Release gates: 11 PASS / 3 FAIL, and the three failures are one bug — STALE RECORD

`RELEASE_GATES.json` (generated 2026-11-21, `certifiable: false`):

| | Gates |
|---|---|
| PASS (11) | RB-01, RB-02, RB-04, RB-05, RB-06, RB-07, RB-08, RB-09, RB-10, RB-12, RB-14 |
| FAIL (3) | RB-03 golden paths · RB-11 data-loss path · RB-13 mobile workflow |
| UNCHECKABLE | 0 |

This does not match the plan's card (5 passed / 2 failed / 7 uncheckable). The plan's figure is
from an earlier audit; the repository's own record is better news. **RB-12 (backup restore drill)
passes** — both in the ledger and in yesterday's CI run — so the plan's framing of backup
restoration as an open blocker is out of date. RB-11 remains FAIL.

RB-03 and RB-13 are the same defect: three golden paths — **Customer estimate approval, Customer
portal, Kiosk** — fail in the Playwright *mobile* project (390×840) while passing on desktop. One
phone-specific break, counted twice. `BLK-013` is the matching blocker and is the only open entry
in `BLOCKERS.json`.

### 2.5 The "all green" golden-path record was produced against no database — VERIFIED

`GOLDEN_PATHS.json` (2026-11-30T04:48Z) reports **23 of 23 PASSING, 0 failing**. Three ledgers
disagree about the same week:

| Source | Date | Golden paths |
|---|---|---|
| `GOLDEN_PATHS.json` | 2026-11-30 | 23 passing / 0 failing |
| `STATUS.json` | 2026-11-30 | 20 passing / **3 failing** |
| `RELEASE_GATES.json` | 2026-11-21 | 3 failing (RB-03) |
| `BASELINE.json` | 2026-09-26 | `goldenPathsFailing: 0` |

Before treating the 23/23 as progress, read its own header:

```
"lane": "fixture",  "mode": "fixture",
"dataset": { "policy": "In-memory fixture repository: the build has no VITE_API_URL.
             Every Playwright context starts from the seeded fixture, and a reload
             discards writes.",
             "database": null },
"releaseSha": "e79419ce..."
```

It ran with **no API and no database**, and against a `releaseSha` that is not an ancestor of the
current HEAD (`git log e79419ce` → `fatal: bad object`). It is not evidence that the workflows
complete against the real backend. This is exactly the failure mode the plan warns about — a
screen-level pass standing in for a vertical one — and it is currently sitting in the ledger as the
most recent golden-path result. The `STATUS.json` figure of 3 failing is the one consistent with
the gate record.

**Do not reconcile these by hand.** Re-run the golden paths in the live lane once CI is green
(the "Live E2E (browser + API + PostgreSQL)" job already passes, so the lane exists) and let the
runner rewrite the record.

---

## 3. Defect ledger

3 open of 18 total. No P0 or P1 open — consistent with RB-01 and RB-02 passing.

| ID | Sev | Title | Owner action |
|---|---|---|---|
| DEF-091 | P2 | Workflows fail to start | **Re-scope** — GitHub side resolved 2026-12-03 |
| DEF-092 | P2 | `STAGING_DATABASE_ADMIN_URL` / `STAGING_DATABASE_URL` hold a truncated connection string (missing the `postgresql://user:password@` prefix), so no staging workflow reaches the database | **[H] owner must re-set the secrets** — write-only, cannot be read or reconstructed from a session |
| DEF-013 | P3 | Four wrong Arabic labels; fixed in source and pinned by a test | **[H] Arabic-speaking owner representative sign-off** |

All three terminate in an action only the owner can take. None is developer work. DEF-092 in
particular blocks the staging environment the plan's Sprint 0 depends on.

---

## 4. Capability position (from `STATUS.json`, 2026-11-30 — not independently verified here)

471 capabilities · 410 product · 28 reference-only · 33 external-dependency.

| Rung | Count |
|---|---|
| PRODUCTION_READY | 321 |
| BLOCKED | 33 |
| REFERENCE_ONLY | 28 |
| DATA_BACKED | 50 |
| IMPLEMENTED | 36 |
| TESTED | 3 |

0 placeholder · 0 mock-only · 0 no-backend · 357 data-backed · 471 axe-swept · 471 tablet-verified ·
471 Arabic-verified.

Two real gaps in `TEST_STATUS.json`, both self-declared and worth carrying into the backlog:

- **Integration suite: never written.** `msw` is in `app/package.json` and imported by nothing. No
  test exercises a screen against a mocked transport. The file notes this zero "is real".
- **Visual regression: never written.** Nothing captures or compares a screenshot. The tablet sweep
  asserts layout properties across eight viewports and stands in for it; it is not the same claim.

The plan's own warning applies to the 321 figure: it is a registry rung, computed largely from
fixture-lane and static evidence, and `main` has had no CI verification since 19 October. Treat it
as the ceiling of what might be verifiable, not as verified.

---

## 5. Unmerged work worth triaging before new feature work

15 open PRs. The ones that carry MVP scope rather than repairs:

| PR | Scope |
|---|---|
| #325 | Fleet, Insurance and Spare Parts modules (design handoff build) |
| #234 | Odoo ERP integration + government-integration audit |
| #262 | Partner Portals + workshop-side partner screens |
| #316 | Audit Sprints 1–4: core journey, data integrity, KSA fit, Odoo import, role handoffs |
| #239 | Subscription plan catalogue — four priced tiers |
| #342 | Import staff and services with labour fees |
| #319 | Front page: SALIS AUTO 2030 |
| #238 | DEF-013 §2 Arabic labels |
| #312 | `app/android/gradlew` executable bit — unblocks every Mobile Android run |
| #351 | Documentation operating model |

Repairs: #310 (tests failing on main), #353 (server lockfile), #354 (stale generated docs),
#355 (dependency advisories), #352 (orca worktree + gatekeeper bot).

This is the plan's W01 and it has real content. Several touch P0 and P1 MVP scope — #325 covers
three plan sections outright. **Triage these before commissioning new implementation**, or the
same work gets built twice. #312 is a one-line fix gating all Android CI.

---

## 6. Revised first-week sequence

The plan's seven days are sound in shape. Three changes follow from the findings above.

| Day | Plan | Revised |
|---|---|---|
| 1 | Audit repository and deployments | **Done — this document** |
| 2 | Audit frontend, routes, capabilities | Unchanged. Derive the screen-to-API matrix from `API_REGISTRY.json` + `CAPABILITY_REGISTRY.json` rather than from scratch |
| 3 | Audit backend and database | Unchanged |
| 4 | Review finance PRs and CI failures | **Replaced.** The finance PRs are resolved. Instead: (a) answer whether F1-01 → F1-05 landed after #254 was closed unmerged; (b) land #310/#353/#354/#355 to turn CI green |
| 5 | Fix release infrastructure and recovery blockers | **Owner actions first.** DEF-092 secrets, then verify `staging-db-setup.yml` reaches "Connectivity (admin role)". Nothing else in Sprint 0 unblocks staging |
| 6 | Execute garage and spare-parts workflows | **Re-run golden paths in the live lane**, not the fixture lane, and let the runner rewrite `GOLDEN_PATHS.json`. Then fix the mobile break behind BLK-013 / RB-03 / RB-13 |
| 7 | Assign all remaining tasks | Unchanged, plus: triage the 10 scope-carrying open PRs in §5 |

### Critical path to a decidable Go/No-Go

1. **[H] Owner re-sets the staging database secrets** (DEF-092). Blocks staging, the backup drill's
   dump, and UAT. Nothing downstream moves without it.
2. **Land #310, #353, #354, #355** → the four red jobs go green → the skipped gate jobs
   (golden paths, RTL, axe, tablet) start running.
3. **Get one passing `ci.yml` run on `main`.** This has not happened since 2026-10-19 and is the
   precondition for every gate claim.
4. **Re-run golden paths in the live lane**, overwrite the fixture-mode record, reconcile the
   23/23-vs-20/3 contradiction with a measurement rather than a judgement.
5. **Fix the one mobile break** behind the three failing gates (Customer estimate approval,
   Customer portal, Kiosk at 390×840).
6. **Re-generate `RELEASE_GATES.json`** against the current HEAD and re-read RB-11.
7. **Answer the #254 question** before accepting any accounting completeness figure.

Items 1 and 3 are not developer tasks and not parallelisable away. They are the two things
standing between this project and a release decision that means anything.

---

## 7. What this document does not establish

- No independent verification of the 471-capability registry, the 321 production-ready count, or
  any per-capability claim. Those are read from `STATUS.json` as of 2026-11-30.
- No frontend-to-API mapping, backend endpoint gap register, or database schema audit — the plan's
  Days 2–3.
- No test suite was executed in this session. The server suite is recorded at ~5,200s; the four CI
  job failures are read from the Actions API, not reproduced locally.
- RB-11's FAIL reason was read only in part. Its evidence string cites 7 failing assertions of
  5,641 and a schema scan of 168 migrations finding 458 foreign keys, 6 with `ON DELETE CASCADE`,
  and 0 destructive statements. **Which of those drives the FAIL is not established here** and
  needs a dedicated read before the gate can be cleared.
- Deployment state (what is actually running, at which commit, in staging and production) was not
  inspected. The plan's "deployment verification" remains open.
