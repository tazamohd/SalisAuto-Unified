# MVP Plan Reconciliation — observed repository state vs. the execution plan

Produced: 2026-12-04 · Addendum: 2026-12-13 (§8) · Days 2–3: 2026-12-13 (§9) · RB-09 graded:
2026-12-13 (§10) · DEF-091 / BLK-013 closed: 2026-12-13 (§11)
Method: direct inspection of `tazamohd/SalisAuto-Unified` at `4bb8871` (shallow clone), its
`project-control/` ledgers, the GitHub pull-request and Actions APIs.
Scope: Phase 1 (Discovery), Day 1 only — repository and deployment baseline. Days 2–3 of the plan
(frontend/API matrix, backend and database gap registers) are **not** covered here.

> **Days 2–3 were since completed — see §9.** The sentence above describes the Day-1 scope as it
> stood; it is left as written.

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

### 2.2 The four red CI jobs already have fixes in flight — VERIFIED, then SUPERSEDED

> **Superseded 2026-12-13 — see §8.1.** The defects are fixed on `main`, but all four of the
> pull requests named below were closed without merging. The fixes landed another way.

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

### 2.3 The finance pull requests are already resolved — plan section 14 is STALE; question CORRECTED

> **Answered 2026-12-13 — see §8.7.** The open question below is closed: F1-01 → F1-05 landed
> via #243 (merged 2026-11-12), which carries F1-01 through F1-09. The P0 finance floor is
> known, and it is higher than this section assumes.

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

### 2.4 Release gates: 11 PASS / 3 FAIL, and the three failures are one bug — SUPERSEDED

> **Superseded 2026-12-13 — see §8.8.** The record below was correct at `4bb8871` and changed
> one day later (`d91d8e27`, 2026-12-05). It now reads **12 PASS / 2 FAIL**: RB-03 and RB-13
> PASS, RB-11 still FAIL, and RB-09 (critical security vulnerability) is a new FAIL. The
> "three failures are one bug" framing no longer applies, and `BLK-013`'s subject is fixed.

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

> **True at `4bb8871`, not true a day later — see §11.2.** The `BLK-013` entry was removed from
> `BLOCKERS.json` on 2026-12-05 (`c78ec796a`), which now reads `"open": 0`. The sentence above is
> left as the Day-1 record.

### 2.5 The "all green" golden-path record was produced against no database — VERIFIED, with a VOID recommendation

> **Corrected 2026-12-13 — see §8.2.** The finding holds; the instruction at the end of this
> section does not. There is no live golden-path lane to re-run the suite in, and the fixture
> lane is what this record is defined to measure, not a misconfiguration.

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

> **Refreshed 2026-12-13 — see §8.9.** The figures below still hold: 3 open of 18, same three
> entries, no P0 or P1. Two amendments — DEF-091's symptom is resolved while its entry stays
> open, and RB-09's `react-router` / `cross-spawn` advisories are filed nowhere in the ledger
> despite DEF-093's precedent for filing them.
>
> **Both are now filed and graded — see §10.** DEF-095 (P2) and DEF-096 (P3), both closed against
> the commit that fixed them; the ledger's `updatedAt` is 2026-12-13.
>
> **DEF-091 is now closed too — see §11.1.** The count above is now **2 open of 20**: DEF-013 (P3)
> and DEF-092 (P2). Still no P0 or P1 open, so RB-01 and RB-02 are unaffected.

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
  Days 2–3. **Since completed — see §9.**
- No test suite was executed in this session. The server suite is recorded at ~5,200s; the four CI
  job failures are read from the Actions API, not reproduced locally.
- RB-11's FAIL reason was read only in part. Its evidence string cites 7 failing assertions of
  5,641 and a schema scan of 168 migrations finding 458 foreign keys, 6 with `ON DELETE CASCADE`,
  and 0 destructive statements. **Which of those drives the FAIL is not established here** and
  needs a dedicated read before the gate can be cleared.
- Deployment state (what is actually running, at which commit, in staging and production) was not
  inspected. The plan's "deployment verification" remains open.

---

## 8. Addendum — 2026-12-13

Produced: 2026-12-13
Method: inspection of this branch at `2df1b5b` (`origin/main` merged in by the repository owner as a
pre-landing sync), CI run `49080936528` and its job logs, and direct reading of
`.github/workflows/ci.yml`, `app/playwright.config.ts`, `app/scripts/golden-paths.mjs` and
`app/scripts/lib/journey-evidence.mjs`.

Nothing above this line has been edited except two pointers added to §2.2 and §2.5, which this
section corrects. The Day-1 record stands as it was written.

### 8.1 CI is green again, and §2.2 was wrong about how it got there — VERIFIED

All eight repository checks that failed on 2026-12-04 now pass at `2df1b5b`: `Lockfiles install`,
`Live E2E (browser + API + PostgreSQL)`, `Backup and restore drill`, `Server / Typecheck`,
`Server / Unit Tests`, `Documentation matches the implementation`, `Secrets and dependencies`, and
`Typecheck, build and gates`. `Collect & Post Results` is green, which only happens when its
`failedOurs` list is empty — so this is the aggregator's own verdict, not an inference.

§2.2 said the fixes were "in flight" in #310, #353, #354 and #355. **All four are now closed
without merging.** The defects they addressed are nonetheless fixed on `main`, so the work landed
by some other route across the ~60 merges between 2026-12-04 and 2026-12-12. Which commits carried
it is not established here. Anyone auditing the lockfile or app-test history should trace the
commits, not those pull requests.

### 8.2 There is no live golden-path lane — §2.5's closing recommendation is VOID

§2.5 ended: *"Re-run the golden paths in the live lane once CI is green (the Live E2E job already
passes, so the lane exists)."* That instruction cannot be carried out. It assumed one suite with a
switchable backend. The repository is built the other way round, and three pieces of code say so:

1. **`.github/workflows/ci.yml:313`** — the `golden` job has no `services:` block, no PostgreSQL,
   no API process and no `VITE_API_URL`. `playwright.config.ts` owns its own `webServer`, and the
   branch it takes here is the fixture one.

2. **`app/playwright.config.ts:209`** — `SALIS_E2E_LIVE=1` switches the *test directory*, not just
   the backend:
   ```js
   projects: LIVE
     ? [{ name: 'live', testDir: './e2e/live', … }]
     : [ desktop, mobile ]
   ```
   The 23 golden-path specs are `app/e2e/*.spec.ts`. The live lane's `testDir` is `app/e2e/live/`,
   a different set of 18 specs. Setting the flag does not run the golden paths against a database;
   it stops collecting them.

3. **`app/scripts/golden-paths.mjs:255`** — the runner hard-codes the lane it will accept:
   ```js
   const provenance = verifyReportProvenance(report, { sha: RELEASE.sha, lane: 'fixture' })
   ```
   A literal, not a variable. A live-lane report fed to this script exits 2.

`app/scripts/lib/journey-evidence.mjs` confirms the split by definition: lane `fixture` is
`projects: ['desktop','mobile']`, `database: null`; lane `live-e2e` is `projects: ['live']`,
`database: 'salis_live'`. Disjoint.

**What this changes.** §2.5's diagnosis was right — `GOLDEN_PATHS.json` is fixture evidence and
cannot speak to RB-03 or RB-13 — but its framing was wrong twice over. The fixture lane is not a
misconfiguration to be corrected; it is what the golden-path record is *defined* to measure. And
live evidence is not missing: `ci.yml:417` runs a real `live-e2e` job with a PostgreSQL 16 service,
migrations and seed, `salis_app` as a non-superuser, and
`journey-evidence.mjs --lane live-e2e`, against typed `REQUIREMENTS` naming specific persistence
and role assertions. That job passes at `2df1b5b`.

The real gap is coverage, not plumbing: **no path exists by which a given golden path is proven
end-to-end against a database.** 23 paths are proven against fixtures; roughly 2 named persistence
requirements are proven against PostgreSQL. Closing that is design work, not configuration —
either declare golden paths inside `e2e/live/` so the live lane can claim them, or state in the
gate ledger that golden paths are fixture-only and name which live requirements stand in for them.
Until one of those happens, "23/23 passing" must not be quoted as release readiness.

### 8.3 The golden job's comment understates its own gate — minor, worth fixing

`ci.yml` (the step above `npm run golden -- --ratchet`) reads: *"Sixteen of twenty-three paths fail
today, so a gate demanding green would be switched off within a day."* The run at `2df1b5b`
reports 23 passing, 0 failing, over both desktop and mobile. `BASELINE.json` records
`goldenPathsFailing: 0` and `goldenPathsUnwritten: 0`, so the ratchet is in fact at its tightest
setting and any regression fails the job.

The comment is stale prose, not a broken gate, and it misleads in the lenient direction — a reader
would conclude the gate tolerates sixteen failures when it tolerates none.

### 8.4 Three gate-evidence sweeps did not run but are tallied as passed — VERIFIED

The CI report comment on #356 announces "All 21 repository checks passed" and renders these three
as ✅:

| Job | Conclusion | Steps | Timing |
|---|---|---|---|
| `RTL layout sweep` | skipped | 0 | completed 07:50:58, started 07:50:59 |
| `Tablet sweep (${{ matrix.shard }}/4)` | skipped | 0 | same |
| `Axe inventory (${{ matrix.shard }}/4)` | skipped | 0 | same |

Zero steps, unexpanded matrix expressions in the names, completion stamped before start: these
never ran. On a documentation-only diff that is correct behaviour and harmless. Inside a
release-gate tally it is not, and it contradicts the aggregator's own stated rule that a check
which never reported is not a pass. RB gates drawing evidence from the RTL or tablet sweeps got
nothing from this run.

### 8.5 A Vercel account block is the third owner-only gating item — VERIFIED

Four Vercel projects (`salis-auto-unified`, `salisauto-app`, `salisauto-unified`, `salisco-site`)
fail with `Account is blocked.` The same four fail identically on `main`'s own head, and passed on
this branch on 2026-12-04, so the block landed on the account between 2026-12-10 and 2026-12-12.
It is account-level and no branch can clear it.

Gating items that are owner actions rather than developer work are now three:

1. DEF-092 — truncated staging database secrets (write-only; not readable or reconstructable).
2. One passing `ci.yml` run on `main`.
3. The Vercel account block.

### 8.6 What this addendum does not establish

- Which commits actually carried the lockfile and app-test fixes onto `main` (§8.1).
- Whether the `live-e2e` requirement set is adequate cover for the 23 golden paths, or merely
  smaller. The requirements were read; their sufficiency was not judged.
- Why the three sweeps were skipped — path filter, event condition, or matrix definition. The
  skip was observed; its cause was not traced.
- Anything about Days 2–3 of the plan. They were uncovered when §8 was written; §9 covers them.
- RB-11's FAIL driver, still unread at the time this list was written. See §8.8.
- §8.6 was written before §8.7, §8.8, §8.9 and §9; each of those carries its own limits.

### 8.7 §2.3's open question, answered: F1-01 → F1-05 landed via #243 — VERIFIED

§2.3 left one named task: *"#254 was closed without merging — did F1-01 → F1-05 land another way,
or is the accounting core still absent?"*

**It landed, and it goes further than #254 claimed.** The carrier is PR **#243**, "finance:
Odoo-style accounting build, Phase 1 (F1-01 … F1-09)", merged **2026-11-12T13:49:19Z** — roughly
ten hours after #254 was closed at 03:36 the same day. #254 (`claude/finance-f1-05-impl`) was the
narrower sibling branch and was closed because #243 superseded it. #243's own body records the
same relationship to an earlier attempt: *"F1-01 replaces #248 in every file both touched."*

Traced from the files #254 named rather than from pull-request prose:
`server/src/accounting/accounts.ts` carries `2fc12e1` ("finance(F1-05): partners and payment
terms") and `bff2417` ("renumber finance migrations 014…"), and every one of those commits
resolves to #243 (323 files, +368,690 / −21,959, 38 commits).

| Package | Scope | Commit |
|---|---|---|
| F1-01 | Chart of accounts model and groups | `13e2605` |
| F1-02 | Saudi garage template + seed at sign-up | `4214ac3` |
| F1-03 | Journals, default accounts and gapless sequences | — |
| F1-04 | Moves and items | `3682ec1` |
| F1-05 | Partners and payment terms | `2fc12e1` |
| F1-06 | Taxes and invoices as moves | `13c1ce2` |
| F1-07 | Payments, matching, cash/bank journals, on-account | — |
| F1-08 | Import from Odoo: chart, partners, external IDs | `5e71…` |
| F1-09 | UX shell, roles, core reports, cleanup | — |

F1-02 is in #243 but was absent from #254's own package list, so the narrower pull request had a
gap the broader one closed.

Present on `main` at `1cf8884`, checked rather than assumed:

- All nine files #254 named exist, including `accounting/{accounts,journal-sequences,posting}.ts`,
  `{coa,journal,partner}-writers.ts` and the `sa-garage` / `seed-finance-setup` templates.
- The migrations shipped renumbered. #254 planned 0146–0149; `0146` and `0148` were taken by other
  work, so they landed as `0147_coa_odoo_fields` (F1-01), `0149_journals_settings_sequences`
  (F1-03), `0150_moves_and_items` (F1-04), `0151_partners_payment_terms` (F1-05) and
  `0152_taxes` (F1-06).
- The route is imported **and called** — `server/src/app.ts:44` and `server/src/app.ts:1133`. An
  unused import is the usual signature of half-landed work, so the call site was checked.
- Tests exist and run: `server/tests/coverage-accounting.test.ts`,
  `accounting-integration-boundary.test.ts`, `accounting-settings.test.ts`, with
  `Server / Unit Tests` green at the current head.
- `ENTITY_REGISTRY.json` documents the entities against their migrations, including the F1-04
  residual twins (`drizzle/0150`) and F1-06 `account.tax` (`drizzle/0152`).

**What this changes in the plan.** Section 14 is not merely stale about #254; it understates what
exists. The P0 "Accounting and Finance" scope was drawn as though the accounting core were open
work. A month ago the project shipped through F1-09 — taxes, payment matching, Odoo import, and a
reporting shell. That is scope to **verify, and possibly trim**, not scope to build. §2.3's
closing sentence — "an unknown floor, not a known one" — is resolved: the floor is F1-09.

**What this does not establish.** Files, wiring and unit tests are not verified working behaviour.
Per §8.2 there is no end-to-end proof of any accounting flow against PostgreSQL: the live lane's
named requirements are customer persistence and role scope, not journal posting or gapless
sequencing. "The accounting core landed" is established here. "The accounting core works" is not,
and should not be recorded as PASS anywhere on the strength of this section.

Two figures elsewhere in this document are now also aged and were not re-read: §4's capability
counts (`STATUS.json`, 2026-11-30) and §3's defect ledger.

### 8.8 RB-11's FAIL driver, and the gate record has moved to 12 PASS / 2 FAIL — VERIFIED

§7 left RB-11's FAIL reason "not established" and read its evidence as citing *7 failing
assertions of 5,641*. **That was a misreading: the 7 assertions passed.** The whole server run is
`5817/5818 passed, 0 failed, 1 skipped in 2212.3s`, with row-level security in force
(`DATABASE_URL` as `salis_app`, `rolsuper=false`, `rolbypassrls=false`). No test fails anywhere in
RB-11, which changes the shape of any fix.

#### The driver is the cascades, and nothing else

`project-control/release-gates.mjs:1599`:

```js
const schemaClean = migrations.ran && migrations.cascades.length === 0 && migrations.destructive.length === 0
```

and `:1619` — FAIL when `suiteResult.status === FAIL || (migrations.ran && !schemaClean)`.

Measured: suite PASS · destructive statements **0** · cascades **6**. `schemaClean` is therefore
false on the cascade term alone. Three of the gate's four data-loss paths pass; the failing one is
*"no foreign key cascades a parent's removal into its children."*

| Migration | Foreign key | Reason recorded in the migration |
|---|---|---|
| `0111_auth_hardening.sql:83` | `user_login_devices.user_id → users.id` | A test caught the need; `POST /auth/delete-account` deletes these rows explicitly, so "the ordinary path never relies on the cascade" |
| `0114_business_registration.sql:272,317,381,501` | `organization_{activities,licences,representatives,verification_states}.application_id → garage_applications.id` | Application-scoped children. The same tables take `ON DELETE restrict` to `organizations`; the cascade is scoped to the application alone |
| `0129_invoice_summary_rollup.sql:104` | `invoice_summary_rollup.org_id → organizations.id` | "CASCADE, not the usual RESTRICT: the rollup is derived data. A RESTRICT here would let a zero-count summary row block removing an organization whose invoices are already gone" |

#### Why §7 could not find the driver: the evidence string is truncated

`release-gates.mjs:1604` prints `migrations.cascades.slice(0, 5)`. Six cascades are counted; five
are named. The sixth — `invoice_summary_rollup` — never appears in the record, so RB-11 cannot be
resolved from the ledger alone. **Fixing that truncation is a prerequisite for the gate being
auditable**, independent of whatever is decided about the cascades themselves.

#### The gate has been enforced before

`0077_push_user_fk_restrict.sql` opens *"Release gate RB-11 (no data-loss path)"* and exists only
to convert the two push tables' user foreign keys from CASCADE to RESTRICT. So the history is:
enforced at 0077, then six cascades added since, each with a written justification the gate has no
way to express.

#### Diagnosis: policy versus practice, not a defect

The rule is absolute; the schema holds six reasoned exceptions. Under the plan's own instruction —
NO-GO whenever a mandatory condition is failed or unverified — RB-11 as written blocks release
permanently. Three exits:

1. Convert the six to RESTRICT and delete children explicitly. Real work, and the `0129` comment
   argues against it for derived data.
2. Give the gate a per-foreign-key exemption list carrying each justification, which also retires
   the `slice(0, 5)` truncation. **Recommended**: it keeps the gate honest and each exception
   auditable.
3. Accept the FAIL and state in the release record that RB-11 is failed by design.

#### §2.4 is superseded: the record is now 12 PASS / 2 FAIL

`RELEASE_GATES.json` now carries `generatedAt: 2026-12-01T15:19:43.727Z`, `certifiable: false`,
and `{"PASS": 12, "FAIL": 2, "UNCHECKABLE": 0}`. It reached `main` in `d91d8e27` on
**2026-12-05T22:51** — one day after this document's Day-1 read, which is why §2.4 recorded the
Nov 21 version correctly at `4bb8871` and is wrong now.

- **RB-03 and RB-13 now PASS.** The mobile-only break on Customer estimate approval, Customer
  portal and Kiosk is fixed. `BLK-013`'s subject is gone; the blocker entry should be closed or
  re-scoped. **Corrected in §11.2: the entry was already removed on 2026-12-05, eight days before
  this sentence was written. There was nothing left to close.**
- **RB-11 remains FAIL**, for the reason established above.
- **RB-09 is a new FAIL** — "No critical security vulnerability" — but see §10: both advisories
  below were fixed on 2026-12-05/06 and the gate record has not been regenerated since 2026-12-01,
  so the FAIL is stale. `npm audit` reports
  `app/react-router` **high, reaching a production dependency** (unauthenticated denial of service
  via unbounded route-manifest path expansion during SSR), and `app/cross-spawn` **critical but
  dev-only**. The failing rule is any critical anywhere, or any high that reaches production.

Two things about RB-09 deserve attention beyond the gate status:

- Its own evidence states that **CI audits `app/` only** (`npm audit --audit-level=high` in the
  security job), so the server's 1 high and 8 moderate advisories are gated nowhere. A release
  decision reading RB-09 is reading a partial scan.
- **#355 was the pull request that would have fixed this** ("fix(deps): patch the critical and
  high advisories in app") and it was closed without merging. Unlike the lockfile and app-test
  work in §8.1, this one does **not** appear to have landed another way, since the advisories are
  still reported. **Corrected in §10.2: it did land another way, in `c78ec796a` (#357) and
  `9298c578c`. "Still reported" was read off the stale gate record, not off a run of the audit.**

#### What this section does not establish

- Whether the six cascades are individually safe. Each carries a stated rationale; the rationales
  were read, not audited against the delete paths that would exercise them.
- Whether the server-side advisories are exploitable in this deployment, or merely present.
- Whether a regenerated gate record at the current head would still read 12/2. The figures above
  are from the committed file, generated 2026-12-01 against a tree twelve days old.

### 8.9 Defect ledger refreshed — §3's figures still hold, but the ledger has a gap

Re-read of `project-control/DEFECTS.json` at `1cf8884`.

**§3's content is accurate, not stale.** The file still reports `updatedAt: 2026-10-25`, 18
entries, 15 closed, **3 open — the same three**: DEF-013 (P3), DEF-091 (P2), DEF-092 (P2). No P0
or P1 open. §3's "3 open of 18 total" needs no correction.

What that means is less reassuring than it reads: the ledger has not been touched in seven weeks,
across a period in which CI died and recovered, 60-odd pull requests merged, and a release gate
changed verdict. An unchanged ledger here is an un-updated one, not a stable one.

#### Two amendments to §3

- **DEF-091 — "Every GitHub Actions workflow fails to start" — symptom resolved, entry still
  open.** Its evidence describes a GitHub-side fault with nothing running since 2026-10-19. CI run
  `49080936528` executed 21 jobs to completion on 2026-12-13. §3 recommended a re-scope on the
  strength of a 2026-12-03 GitHub-side resolution; there is now positive evidence from this
  repository's own runs. The entry should be closed, or re-scoped to whatever residue remains.
- **DEF-092 and DEF-013 — unchanged.** DEF-092's state cannot be verified from a session at all:
  the secrets are write-only. It remains the Sprint-0 blocker §3 named.

#### The gap: RB-09's advisories are not in the ledger — CLOSED, see §10

Neither `react-router` nor `cross-spawn` appears anywhere in `DEFECTS.json` — not open, not
closed. Yet RB-09 fails on them (§8.8), and filing dependency advisories here is established
practice: **DEF-093** records `zod ^3.25` carrying `GHSA-mrhx-c7xc-m3w5` (high), graded **P2**,
now closed.

So the precedent exists and this advisory was not filed. Two consequences, one of them a decision
that is not ours to take:

1. **Grading is the owner's call, and the precedent points to P2.** DEF-093 graded a high
   dependency advisory P2, which under the ratified policy "does not block release; scheduled."
   On that reading RB-01 and RB-02 keep their PASS and nothing is concealed. But the policy's P1
   definition — "a security weakness that is exploitable but not yet exploited" — is arguably met
   by an unauthenticated denial of service reaching a **production** dependency. P1 blocks
   release. **This document does not grade it; it records that the grading has not been done.**
2. **RB-01 and RB-02 read this ledger** (`policy.purpose` says so outright). Their PASS is
   therefore only as sound as the ledger's completeness, and the ledger's last update predates
   the advisory. That dependency is worth stating plainly in any Go/No-Go: two passing gates rest
   on a file nobody has revised in seven weeks.

#### What this section does not establish

- Whether the `react-router` denial of service is exploitable in this deployment, or merely
  present in the tree. That needs someone who knows how SSR document rendering is exposed here.
- The correct severity for either advisory. See above — recorded as ungraded, deliberately.
- DEF-092's current state, which no session can check.
- Whether any defect *closed* in the ledger has since regressed. Only the three open entries and
  the advisory gap were examined; the 15 closed ones were not re-tested.

---

## 9. Days 2–3 — frontend/API matrix, endpoint gap register, database gap register

Produced 2026-12-13, same session as §8. §7 recorded Days 2–3 as the outstanding gap in Day 1's
coverage; this section closes it. It is new scope, not a correction, so it is a top-level section
rather than another §8.x entry. The Day-1 record above and §8's corrections stand as written.

### 9.0 Method, and why this is analysis rather than a new register

The plan asks for a screen-to-API matrix, a backend endpoint gap register and a database schema
audit. The plan also says: *"Reuse existing equivalent project-control files rather than creating
competing sources of truth."* All four inputs already exist and were regenerated 2026-12-09:

| File | Generated | Contents |
| --- | --- | --- |
| `CAPABILITY_REGISTRY.json` | 2026-12-09 | 18 capabilities, each with `screens`, `dataBackedScreens`, `endpoints`, `entities`, `rules`, `roles`, `goldenPaths` |
| `API_REGISTRY.json` | 2026-12-09 | 1,566 endpoints across 138 collections |
| `RELATIONSHIP_REGISTRY.json` | 2026-12-09 | 862 relationships, DECLARED vs INFERRED |
| `ENTITY_REGISTRY.json` | 2026-12-09 | 288 entities, 5,284 columns, RLS and tenancy flags |

`CAPABILITY_REGISTRY.json` carries `handEdit: "Never. Edit the source, then regenerate."` So no new
register was written. What follows is the analysis of those four, which is the part that did not
exist. Figures below are computed from the files, not copied from their summaries.

### 9.1 The screen-to-API matrix (Day 2)

Columns: screens declared · screens backed by a real API call · gap · endpoints · entity refs ·
business rules · golden-path refs.

| Capability | Screens | Data-backed | Gap | Endpoints | Entities | Rules | GP |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-PLATFORM | 56 | 51 | 5 | 236 | 13 | 0 | 0 |
| CAP-WORKSHOP | 51 | 50 | 1 | 282 | 31 | 0 | 0 |
| CAP-ACCOUNTING | 43 | 42 | 1 | 251 | 29 | 0 | 2 |
| CAP-WEBSITE | 43 | 7 | **36** | 2 | 0 | 0 | 0 |
| CAP-PORTALS | 42 | 40 | 2 | 17 | 0 | 0 | 1 |
| CAP-CRM | 30 | 25 | 5 | 114 | 9 | 0 | 1 |
| CAP-IDENTITY | 30 | 14 | **16** | 39 | 0 | 0 | 0 |
| CAP-DESIGNSYSTEM | 28 | 0 | **28** | 0 | 0 | 0 | 0 |
| CAP-HR | 22 | 20 | 2 | 130 | 12 | 16 | 0 |
| CAP-AI | 22 | 13 | **9** | 51 | 6 | 0 | 2 |
| CAP-VEHICLES | 19 | 14 | 5 | 135 | 13 | 0 | 0 |
| CAP-REPORTING | 18 | 18 | 0 | 5 | 0 | 0 | 0 |
| CAP-PROCUREMENT | 17 | 17 | 0 | 40 | 4 | 5 | 1 |
| CAP-INVENTORY | 13 | 13 | 0 | 75 | 6 | 9 | 2 |
| CAP-BILLING | 13 | 12 | 1 | 60 | 4 | 0 | 0 |
| CAP-CUSTOMERAPP | 11 | 11 | 0 | 23 | 0 | 0 | 0 |
| CAP-GOVERNANCE | 8 | 8 | 0 | 72 | 7 | 4 | 0 |
| CAP-CUSTOMERS | 5 | 5 | 0 | 34 | 3 | 0 | 0 |
| **Total** | **471** | **360** | **111** | **1,566** | **137** | **34** | **9** |

**111 of 471 screens are not data-backed (23.6%).** Two capabilities account for 64 of them and are
legitimately static: CAP-DESIGNSYSTEM (28 of 28, with 0 endpoints — a component gallery) and
CAP-WEBSITE (36 of 43 — marketing pages). Excluding those, **47 screens sit inside data
capabilities without a data path**, concentrated in CAP-IDENTITY (16 of 30) and CAP-AI (9 of 22).
CAP-IDENTITY is the one worth a look: 30 screens, 39 endpoints, and a 16-screen gap in the surface
that handles sign-in, invitation and RBAC.

`rules` is 0 for 13 of 18 capabilities. All 34 declared business rules live in HR (16), inventory
(9), procurement (5) and governance (4). Accounting, with 251 endpoints and 29 entities, declares
none. That is a registry-extraction gap of the same kind as §9.2 below, not evidence that
accounting has no rules — but it means the capability registry cannot be used to answer "what are
this capability's invariants" for most of the product.

### 9.2 Two apparent findings that are not findings

Both were measured, looked alarming, and were disproved against the source before being recorded.
They are kept here because the raw numbers will recur for anyone who reads the registries.

**(a) "53 authenticated endpoints have no permission guard."** `API_REGISTRY.json` has 1,566
endpoints, of which 1,468 carry `withPermissionGuard` and 21 carry another named guard. 35 are
unauthenticated by design (23 `auth`, 12 `platform`, each stamped
`tenantScope: "none — unauthenticated surface"`). That leaves 53 authenticated endpoints with no
`permissionModule` — including `POST /api/v1/platform/organizations/:id/suspend` and the
impersonation endpoints, which would be a serious hole. Grepping the source shows they are guarded:
`routes/platform.ts` and `routes/platform-impersonation.ts` gate every one through
`requirePlatformOperator` / `requireImpersonationOperator`, and others document their module in a
comment instead of a field (`routes/bank.ts:4` says `accounting:c`,
`routes/part-warranties.ts:383` says `procurement:e` or `a`). Decisive detail: **all 53 are
`kind: EXPLICIT`, and all 757 `GENERATED` endpoints have the field.** The generator reads the
field from a declaration the hand-written routes do not use. So this is a registry-extraction gap:
the registry cannot be trusted as an authorization inventory, and a reader who takes it at face
value will report a hole that is not there.

**(b) "CAP-WORKSHOP has no golden path."** The matrix in §9.1 shows 9 golden-path references
across 18 capabilities, with WORKSHOP — 282 endpoints, 51 screens, the core of the business — at
zero. That reading is wrong. There are **23 golden-path spec files** in `app/e2e/`, and the
capability registry's `goldenPaths` field maps only **8** of them. The 15 unmapped specs include
`technician-job-completion.spec.ts`, `existing-customer-service.spec.ts`,
`org-branch-setup.spec.ts`, `user-invitation-rbac.spec.ts`, `customer-portal.spec.ts`,
`report-generation.spec.ts`, `fleet-contract.spec.ts` and `employee-onboarding.spec.ts`. Workshop,
identity and reporting are covered by specs that the registry does not attribute to them. The `GP`
column in §9.1 therefore measures the mapping, not the coverage, and should be read that way.

### 9.3 The backend endpoint gap register (Day 2)

`API_REGISTRY.json`, 2026-12-09: 1,566 endpoints · 757 generated · 809 explicit · 138 collections ·
20 idempotent · 1,371 with tests. Three real gaps:

**195 endpoints have no test** (102 EXPLICIT, 93 GENERATED):

| Domain | Untested | Domain | Untested |
| --- | --- | --- | --- |
| vehicles | 62 | ai | 5 |
| jobcards | 28 | inventory | 5 |
| accounting | 27 | appointments | 4 |
| insurance | 26 | timeclock | 4 |
| admin | 6 | procurement | 4 |
| hr | 5 | auth | 3 |

Vehicles, jobcards and accounting are 117 of the 195. Accounting's 27 matter most against the
plan's finance floor: §8.7 established that F1-01…F1-09 landed via #243, and 27 accounting
endpoints with no test is the gap between "landed" and "verified" that the plan's
*"distinguish implemented code from verified working behavior"* is aimed at.

**84 of 746 write endpoints are not audited:** auth 33, platform 13, admin 8, ai 5, jobcards 3,
crm 3, vehicles 3, payments 3, aiadmin 2, estimates 2. Auth and platform are 46 of the 84 — the two
surfaces where an unaudited write is worst, since they are the ones that change who can do what.

**Only 20 endpoints are idempotent** out of 746 writes. For payment and invoice creation that is a
duplicate-submission risk; it is not graded here because no evidence was examined about how the
client retries.

Zero endpoints lack a capability mapping, so the screen-to-capability-to-endpoint chain is complete
in that direction.

### 9.4 The database gap register (Day 3)

`ENTITY_REGISTRY.json`, 2026-12-09: 288 entities · 5,284 columns · 277 tenant-scoped ·
270 branch-scoped · 268 soft-delete · 270 versioned · 266 audited · 83 with money columns ·
286 RLS-enabled. 179 migration files; 277 `ENABLE ROW LEVEL SECURITY` statements across 112 of them.

**Two entities have no RLS: `ENT-WEBHOOK-EVENTS` and `ENT-MESSAGE-DELIVERIES`.** Both are also
non-tenant-scoped and both have `endpoints: []`. Of the 11 non-tenant-scoped entities
(organizations, plans, registration form definitions, supplier applications, saas_plans,
system_health, otp_challenges, webhook_events, message_deliveries, auth_challenges,
login_throttle), nine are plausibly global by design. The two without RLS are the exception, and
one of them is the finding below.

**445 of 862 relationships have no foreign key.** The registry's own caveat, verbatim:

> Only relationships marked DECLARED are backed by a database foreign key. INFERRED relationships
> are naming-convention links with no constraint behind them; referential integrity for those rests
> on application code and row-level security.

417 DECLARED, 445 INFERRED, plus **126 orphan reference columns** — columns that look like foreign
keys and point at nothing the generator could resolve. Top holders: audit_log 5, repair_cases 5,
impersonation_sessions 4, brand_profiles 4, chart_of_accounts 3, referrals 3, workshop_tools 3,
retention_erasures 3, job_cards 2, inventory_movements 2. `chart_of_accounts` is the one to look at
first: three unresolved reference columns in the table the accounting core is built on.

This 52% figure is not by itself a defect. Soft deletes (268 of 288 entities) and RLS make some FK
behaviour awkward, and §8.8 established that RB-11 fails *because* of six FKs that do cascade. But
it means that for most relationships in this schema the integrity guarantee is code, not the
database, and the schema will not stop a bad write.

### 9.5 `message_deliveries` — a structurally unenforceable cross-tenant read, correctly fenced today

This is the top Day-3 finding, and the repository documents it against itself.
`ENTITY_REGISTRY.json`, on `message_deliveries`:

> **That last sentence is an invariant this table cannot enforce.** With no org_id there is no
> policy to fall back on, and `scripts/migrate.ts` grants the application role blanket SELECT, so a
> query keyed on `campaign_id`, `recipient_masked` or `purpose` that has *not* already resolved the
> campaign under RLS reads every tenant's rows and the database will not object. The campaign lookup
> is the fence — see `GET /crm/campaigns/:id/deliveries` in `routes/messaging.ts`, which does it in
> that order on purpose.

Every reader of the table was audited. There are two:

1. `server/src/routes/messaging.ts:80-104` — correct, and verified line by line. The order is
   `requirePermission(principal, 'crm', 'v')` → resolve the campaign inside `withTenant` under RLS
   → `throw notFound('Campaign')` if it did not resolve → only then query `message_deliveries` by
   `campaign.id`. A caller from another tenant gets a 404 at the campaign, never reaching the
   untenanted table. The in-code comment states the reasoning.
2. `server/src/integrations/messaging.ts:230-233` — the per-number rate limiter, keyed on
   `recipientHash`, which reads across tenants **by design** and discloses only `createdAt` for an
   already-hashed recipient.

So there is no demonstrated cross-tenant read. The finding is that the invariant has no enforcement
below the application layer: the next endpoint that queries this table — by `recipient_masked`,
by `purpose`, or on a delivery-status webhook that arrives with no campaign in hand — reads every
tenant's rows unless its author repeats the fence by hand, and nothing in the schema, the RLS
policies or the test suite will catch the omission.

Under `DEFECTS.json`'s own grading, a cross-tenant read is P0. This is not that: it is latent, and
today's two call sites are correct. It is recorded here as a **structural P0 risk with no current
defect**, which is a distinction the ledger has no category for. Deciding where it belongs — a
graded defect, a blocker, or a note on the entity — is the owner's call, not this session's.

### 9.6 What Days 2–3 do not establish

- **No test was run.** Every figure comes from the four generated registries (2026-12-09) and from
  reading source files. The clone is at `ba2edd8e` on the reconciliation branch; the registries were
  generated three days before that from `main`.
- **Whether the 111 non-data-backed screens are defects.** The registry records that a screen makes
  no API call. For CAP-DESIGNSYSTEM and CAP-WEBSITE that is correct by design. For the other 47 it
  was not determined whether the screen is unbuilt, intentionally static, or fed by props from a
  parent that does call the API. That needs the screens read individually.
- **Whether the 195 untested endpoints are untested or just unattributed.** The same extraction
  weakness that produced §9.2(a) and §9.2(b) could understate test coverage for EXPLICIT routes.
  The 93 GENERATED ones are more trustworthy; the 102 EXPLICIT ones were not checked against the
  test tree.
- **The severity of the `message_deliveries` risk.** Recorded as ungraded, deliberately, for the
  same reason as the RB-09 advisories in §8.9. (Those have since been graded — §10 — on evidence
  about reachability. `message_deliveries` still has none: it is a structural risk with no
  observed defect, so it stays ungraded here.)
- **Whether the 126 orphan reference columns are dead columns or broken links.** Not one was traced
  to its intended target.
- **Anything about the 15 unmapped golden-path specs beyond their existence.** Whether they pass,
  and in which lane, was not examined here; §8.2 and §8.3 cover what is known about the lanes.

---

## 10. RB-09 graded (2026-12-13)

Written in answer to "grade the RB-09 advisories so the ledger and the gate agree." Nothing above
this line has been edited except the pointers added to §3, §8.8, §8.9 and §9.6, which this section
corrects. The record above stands as it was written.

The grading was done. It also found that the thing being graded had already been fixed, which
changes what "so the ledger and the gate agree" means: the ledger was short, and the gate is stale.

### 10.1 The measurement, first

`node tools/ci/npm-audit.mjs <workspace>` run in this checkout at `1144d5b0` on 2026-12-13, which
is the gate's own checker (`RELEASE_GATES.json` records RB-09 as `"checkedBy": "npm-audit"`):

| Workspace | critical | high | moderate | low | gate exit |
|---|---:|---:|---:|---:|---|
| `app` | 0 | 0 | 0 | 0 | 0 |
| `server` | 0 | 0 | 4 | 0 | 0 |
| `packages/contract` | 0 | 0 | 0 | 0 | 0 |

Against the figures RB-09's own evidence quotes from its 2026-12-01 run — app 1 critical / 2 high /
5 moderate, server 0 / 1 high / 8 moderate / 1 low. Nothing is left at high or above in any
workspace. `npm audit --json` for `app` independently reports `metadata.vulnerabilities.total` 0
over 429 resolved dependencies, so the clean result is a real audit and not a degraded one.

### 10.2 RB-09's FAIL is stale, not ungraded

| When | What |
|---|---|
| 2026-12-01T15:19:43Z | The gate run that produced the record now in `RELEASE_GATES.json`. |
| 2026-12-05T01:01:06Z | `c78ec796a` (PR #357) — `react-router` `^7.18.4` → `^7.18.5`, plus a `"tar": "8.0.2"` override; `cross-spawn` re-resolves `7.0.6` → `7.1.2` inside its existing `^7.0.3` range. **Both blocking advisories clear here.** |
| 2026-12-05T22:51:14Z | `d91d8e275` commits `RELEASE_GATES.json` — still carrying the 12-01 run. Stale on arrival, by 22 hours. |
| 2026-12-06T02:34:48Z | `9298c578c` clears the residue: app's two moderates (`glob` 13→14.0.7, `minimatch` 10.2.6→11.0.10, `rimraf` 6.1.4 under `@capacitor/cli`) and the server's high chain (`fastify` 5.12.8 header-validation bypass, `fast-uri` 4.2.4/3.1.9, `nodemailer` 10.6.3 addressparser recipient smuggling, and the `vitest` chain rebuilt so a nested `vite` 8.2.2 dedupes away). Lockfiles only; both `package.json` files untouched. |
| 2026-12-13 | This branch carries all of it, via the `2df1b5bb` merge of `origin/main`. |

**This corrects §8.8.** That section said #355 ("fix(deps): patch the critical and high advisories
in app") was closed unmerged and, unlike the §8.1 lockfile work, "does **not** appear to have
landed another way, since the advisories are still reported." It did land another way — twice, in
`c78ec796a` and `9298c578c`. The §8.1 pattern (a closed-unmerged PR whose substance arrives by
another route) holds here too. The inference was drawn from the gate record rather than from a run
of the audit, which is precisely the mistake the gate record invites.

### 10.3 The grades

Both are filed in `DEFECTS.json` (`updatedAt` 2026-12-13), opened at the gate's discovery date and
closed against the commit that fixed them, on DEF-093's precedent:

- **DEF-095 — `react-router` 7.18.4, graded P2, closed.** Two high advisories, not one:
  `GHSA-2rq8-3rm6-2w8f` (unauthenticated DoS via unbounded route-manifest path expansion during SSR
  document rendering — the one the gate names) and `GHSA-qhgm-jj2j-75wj` (prototype pollution via
  the vendored turbo-stream deserializer). Both cover `>=7.0.0 <7.18.5`.
- **DEF-096 — `cross-spawn` 7.0.6, graded P3, closed.** Three advisories, not one:
  `GHSA-ghv9-86vm-4v8m` (critical, `<7.1.0`, command injection on Windows when spawning batch
  files), `GHSA-m6qr-m48x-3xhh` (high, `>=7.0.4 <7.1.0`) and `GHSA-w3gc-668g-rf8f` (high,
  `<7.1.1`). Reached through root `dependencies` → `@capacitor/cli` 8.6.3 →
  `@ionic/utils-subprocess` `^3.0.1` → `cross-spawn` `^7.0.3`. All three need Windows and an
  attacker-chosen command or argument; the only caller is the Capacitor CLI, run against this
  repository's own committed configuration.

Advisory identifiers and ranges were read from `registry.npmjs.org`'s advisory bulk endpoint on
2026-12-13, queried for the exact pre-fix versions.

**§8.9's open question is answered.** It left "whether the `react-router` denial of service is
exploitable in this deployment, or merely present in the tree" to "someone who knows how SSR
document rendering is exposed here." It is not exposed at all. `app/src/App.tsx:2` imports
`BrowserRouter` and nothing else from `react-router`; there is no SSR entry anywhere under `app/`
— no `@react-router/node`, no `createStaticHandler`, `createStaticRouter` or
`StaticRouterProvider`, no `renderToString` or `renderToPipeableStream` — and the build script is
`tsc -b && vite build` with no server-render step. Both of DEF-095's advisories sit on code paths
this tree does not execute. That is the whole basis for P2 over P1: the dependency was vulnerable,
the running application was not, and there was no bypass to contain.

**And §8.9 was wrong that the grading is the owner's call.** `DEFECTS.json`'s own policy says
`"DEFECTS.json": "Graded directly on the P0–P3 scale above when each defect is recorded."` The
ratification requirement in `SEVERITY_MAPPING.json` governs `FINDINGS.json` and `BLOCKERS.json`,
whose vocabulary has to be *mapped* to P0/P1; this ledger grades at recording time, by whoever
records. §8.9 read the one requirement onto the other ledger.

### 10.4 Three corrections to how the gate states its own evidence

1. **The figures count packages, not advisories.** `npm audit` reports affected packages by top
   severity, so app's "1 critical, 2 high" is three packages — while `react-router` alone carried
   two advisories and `cross-spawn` three. Six advisories, reported as three numbers.
2. **"dev-only" is a judgement, not the manifest.** RB-09 labels `cross-spawn` "critical but
   dev-only". `@capacitor/cli` is declared in `app/package.json` **`dependencies`**, not
   `devDependencies`. The label is right about what a build CLI does and wrong about what the
   file says, and the difference matters: the next advisory on that chain will be counted against
   a production declaration, so it will fail RB-09 at **high**, not only at critical. Whether
   `@capacitor/cli` should move is a separate decision and is not taken here.
3. **The partial-scan note still stands.** §8.8's second point — that CI audits `app/` only, so the
   server's advisories are gated nowhere — is unaffected by any of this. The server is clean today
   because `9298c578c` cleaned it by hand, not because anything watches it.

### 10.5 What is left under the gate's threshold

- **Four moderates in `server`**, all one dev-only chain: `esbuild <=0.24.2`
  (`GHSA-67mh-4wv8-2f99`, dev-server request/response disclosure) reached through
  `drizzle-kit` → `@esbuild-kit/esm-loader` → `@esbuild-kit/core-utils`. `9298c578c` states the
  only fix is a breaking downgrade to `drizzle-kit` 0.18.1 and records that it was deliberately not
  taken. Below the gate's threshold, so not filed as a defect — the ledger's policy is for "something
  wrong with what exists", and a dev-tooling moderate with no non-breaking fix is a disposition, not
  a defect.
- **Three allowlist entries the audit itself now reports as removable** — `launch-editor`
  (`GHSA-587h-7wmj-h5pm`), `undici` (`GHSA-xjj6-f33q-929c`) and `picomatch`
  (`GHSA-fc5q-39xc-vjpf`). Every run of `npm-audit.mjs` now prints `is allowed but npm audit no
  longer reports it at high or above — the entry can go` for each. The `picomatch` entry expires
  2026-12-31 regardless.

### 10.6 What this section does not establish

- **RB-09 still reads FAIL.** Grading an advisory does not regenerate a gate. Regenerating
  `RELEASE_GATES.json` was not attempted: the full run includes the suite behind RB-11's
  2212-second evidence and needs PostgreSQL. Until someone regenerates it, the record will keep
  reporting two advisories that no longer exist — and `certifiable` will keep reading `false` for
  a reason that is half stale.
- **Nothing about application-code vulnerabilities.** RB-09's own scope note still holds: no SAST
  and no penetration test has been run against this tree, and the gate decides dependency
  advisories only.
- **The server's four moderates were not exposure-read.** What is said about them above is what
  `9298c578c`'s message says, not an independent reading of the `esbuild` dev-server surface.
- **Whether an owner would grade DEF-095 the same way.** P2 rests on the SSR exposure read in
  §10.3. An owner who weighs the advisory's own "high, production dependency" label above
  reachability would grade it P1 — which blocks release. The reasoning is recorded in the entry so
  that it can be overturned on its merits rather than re-derived.
- **Whether `cross-spawn` is absent from an installed tree.** This checkout has no
  `app/node_modules`; both the audit and the chain read above are against the lockfile, which is
  what `npm audit` itself reads.

---

## 11. DEF-091 closed, BLK-013 already closed (2026-12-13)

Written in answer to "close DEF-091 and BLK-013." One of the two was closable. The other had been
closed for eight days, which is itself a correction to §8.8.

### 11.1 DEF-091 — closed, on half its own closeWhen

`DEF-091` ("Every GitHub Actions workflow in this repository fails to start with
`startup_failure`") is now `closed` in `DEFECTS.json`, `closedAt` 2026-12-13, with no code change:
GitHub re-registered this repository's workflows some time between 2026-10-27 and 2026-12-09.

**The half that is met** — "a push to main produces a `ci.yml` run that starts its jobs instead of
the synthetic BuildFailed run":

| Evidence | Reading |
|---|---|
| Run `48989337752` — workflow `CI`, path `.github/workflows/ci.yml`, event `push`, branch `main`, 2026-12-12T15:06:08Z | **27 jobs, `completed/success`.** A push to main, starting its jobs. `Mobile` succeeded on the same push. |
| 60 most recent runs on `main` (2026-12-09T15:59:10Z → 2026-12-13T03:32:19Z) | **Zero** with path `BuildFailed` or an empty name. |
| Every run's displayed name | `CI`, `Mobile`, `Daily documentation sync` — the `name:` key, not the file path. The 2026-10-27 recheck recorded the file-path display as a second symptom; it is gone. |
| Run `49080936528` on this branch, 2026-12-13T07:16:32Z | 21 jobs to completion, `Live E2E` and `Golden paths` among them. §8.9 cited this run; note it is on the docs branch, not `main`, so the `main` push above is the stronger evidence. |

**The half that is not met, and cannot be met from a session** — "a dispatch of
`staging-db-setup.yml` reaches its `Config present` step." That workflow (id `383844476`) is
`state: active` and has 7 runs. The most recent is still `40501514386`, `workflow_dispatch`,
`startup_failure`, 2026-10-27T12:09:06Z. **Nobody has dispatched it since**, so the condition is
untested rather than satisfied. Dispatching it is an owner action, and it would stop at DEF-092's
truncated secrets one step later in any case.

So the closure rests on the cause being demonstrably gone, not on both conditions being walked.
What is *not* established: the date it went, the reason, and whether the `[H]` Support ticket the
closeWhen named was ever filed — nothing in this ledger records an outcome. The entry says to
reopen rather than file anew if a dispatch ever returns `startup_failure` again.

### 11.2 BLK-013 — nothing to close, and §8.8 was wrong about it

`BLOCKERS.json` reads `"open": 0, "blockers": []`, `generatedAt` 2026-12-01. The `BLK-013` entry
was removed in **`c78ec796a` (PR #357, 2026-12-05T01:01:06Z)** — the same commit that cleared the
RB-09 advisories in §10. Its diff is the whole of it:

```
-  "open": 1,
-  "blockers": [
-    { "id": "BLK-013", "severity": "BLOCKER", "title": "3 golden paths fail", … } ]
+  "open": 0,
+  "blockers": []
```

**This corrects §8.8**, which said today that "`BLK-013`'s subject is gone; the blocker entry
should be closed or re-scoped." The entry was already gone when that sentence was written. §2.4's
Day-1 statement that BLK-013 "is the only open entry in `BLOCKERS.json`" was true at `4bb8871` on
2026-12-04 and stopped being true the next day; it is left as written, as the Day-1 record.
`BLK013_SCOPE.md` had in any case already declared the blocker closed twice before that — on
2026-10-14 (3 capabilities left of 128) and again on 2026-10-27 (`noBackend: 0`, `mockOnly: 0`
across 441 capabilities).

### 11.3 One thing worth flagging: BLK-013 names two different subjects

The entry removed on 2026-12-05 reads `severity: BLOCKER`, `title: "3 golden paths fail"`. But
`SEVERITY_MAPPING.json`, ratified 2026-09-23, describes the same id as "BLK-013 (HIGH, 123
capabilities without a backend collection)" and uses it as its worked example of a severity that is
*ungraded rather than cleared*; `BLK013_SCOPE.md` describes it the same way ("honest no-backend gap
states"). Same identifier, two unrelated subjects, and `BLOCKERS.json` carries `generatedAt`, so
ids appear to be assigned by generation rather than held stable across runs. That matters for
anything that cites a BLK id across time — including `SEVERITY_MAPPING.json`'s ratified example,
which now points at an id whose entry described something else. Not investigated further here.

### 11.4 What these closures do not change

- **No gate moves.** DEF-091 is P2 and both RB-01 and RB-02 read only *open* P0/P1, of which there
  are still none. The defect ledger now stands at **2 open of 20** — DEF-013 (P3, Arabic
  mistranslations) and DEF-092 (P2, truncated staging secrets).
- **DEF-092 is untouched and unverifiable.** The secrets are write-only; no session can read them.
  It remains the Sprint-0 blocker §3 named, and it is what would stop the `staging-db-setup.yml`
  dispatch in §11.1 even now that the workflow starts.
- **RB-09 still reads FAIL** for the stale reason §10 established. Closing two ledger entries does
  not regenerate `RELEASE_GATES.json`.
- **Nothing was written to `BLOCKERS.json`.** It is a generated file that already says what the
  closure would have said.
