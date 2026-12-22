> **UPDATE, 2026-12-22 15:00.** This review was written against main @ 7d53c89e7 at
> 07:53, before the parallel takeover programme landed. It stands as the record of that
> review, and its central finding was acted on: the three-way collision on migration
> number 0184 is resolved on main, which now carries 0184_invoice_one_live_per_job_card,
> 0185_identity_keys_vehicle_links and 0186_job_card_stage_clock, with the journal in step
> (check-migrations OK, 187 migrations). Every PR named here has since been merged:
> 491, 493, 494, 495, 496, 500 and 512 (492 had been closed in favour of 512), while 490
> had already been merged when the review was written. The per-PR notes below therefore
> read as a record of what each PR contained and what the review found, not as a statement
> of what is still open. For the current state, read
> SALIS-AUTO-TASK-STATUS-2026-12-22.md.
# PR review - task 0.2.1 (and the merge-order half of 0.2.2)

Repo: github.com/tazamohd/SalisAuto-Unified
Base reviewed: main @ 7d53c89e7 (test(appointments): cover error, empty, loading, phone and Arabic states (#532))
Reviewed 2026-12-22 against live GitHub state, not the workbook snapshot.
Local checkout used: C:\Users\Salisco\salis-main-wt (git worktree of origin/main, clean).

Nothing here was merged, pushed, deployed, or applied to any database. Review used
read-only GitHub API calls plus local test runs.

## 1. The workbook PR list is partly obsolete

The workbook asks for review of 7 PRs and a merge order of 491, 490, 492, 496, 494, 493, 495.
Current GitHub state changes three of those seven.

| PR | Workbook | Actual state on 2026-12-22 | Consequence |
|---|---|---|---|
| 490 | to be merged | MERGED (payroll calendar months; 31 files, +56,552/-266) | Nothing to review or merge. Its migration 0181_payroll_period_month.sql is already on main. Drop from the list. |
| 491 | to be merged | OPEN, claude/sms-restore-otp, 16 files, +700/-61, 12 commits, 4 review comments, 6 comments | Keep. Needs conflict resolution. |
| 492 | to be merged | CLOSED, never merged; base was claude/payroll-period-month (not main); 150 files, +63,853/-1,929 | Replace with 512, same title, base main, OPEN. |
| 493 | to be merged | OPEN, claude/close-rb09-rb11-gates, 20 files, +375/-236, 15 commits | Keep, but re-scope it (section 4). |
| 494 | to be merged | OPEN, claude/identity-keys-vehicle-links, 69 files, +58,214, 23 commits, 3 review comments | Keep. Carries a migration-number collision. |
| 495 | to be merged | OPEN, claude/zatca-phase2-onboarding, 32 files, +1,185/-168, 14 commits, 4 review comments | Keep. No migration. |
| 496 | to be merged | OPEN, claude/invoice-one-per-job-card, 41 files, +57,346/-78, 12 commits, ZERO review comments | Keep. Carries a migration-number collision. |
| 500 | WS2 reference | OPEN, still a DRAFT, claude/mvp-ws2-menus-permissions, 53 files, +490/-185, 13 commits | Keep. It blocks WS2 2.2.1, 2.3.1 and WS5 5.3.1. |

Every one of the seven is mergeable_state: dirty, that is, each branch conflicts with
current main. All were branched on 2026-12-13/14 and main has taken about 40 merges
since. Merging in order is therefore preceded by merging main into each branch, in
that order, or the order is not actually controlled.

## 2. Blocking defect: three PRs claim migration number 0184

This is the finding that gates task 0.2.2.

main's migration tip was 0183_no_cascading_deletes.sql (server/drizzle, 184 migrations,
journal in step, verified locally in section 5).

Three open PRs each add a DIFFERENT migration tagged 0184, each with its own
meta/0184_snapshot.json and each rewriting meta/_journal.json:

| PR | Migration file it adds |
|---|---|
| 494 | server/drizzle/0184_identity_keys_vehicle_links.sql |
| 496 | server/drizzle/0184_invoice_one_live_per_job_card.sql |
| 512 | server/drizzle/0184_job_card_stage_clock.sql |

Two files cannot both be 0184, and the Drizzle journal carries the migration tag, not
the filename. When the second one lands, its journal entry either replaces the first
tag (the first migration is silently skipped on a fresh database) or is ignored (the
second is never applied). Either way the fresh database no longer matches the schema
the code expects.

This is exactly the failure task 0.2.2 exists to catch, and it is already present in
the branches today.

Required before any of the three is merged: renumber the later migrations to the next
free numbers (0185, 0186, 0187), regenerate each snapshot and meta/_journal.json, and
re-run the fresh-database sequence check on the merged result. PR 493's own body
already flags this pattern for 490 vs 493, so the discipline is known, it just was
not applied to the later branches.

Also note 492 (and now 512) used 0182_job_card_stage_clock.sql while main already
carries 0182_employee_cost_breakdown.sql. The collision is inherited from 492.

## 3. Per-PR review notes

### 491 - claude/sms-restore-otp (SMSGate test gateway plus SMS 503 retry)
- No migration. Touches docs, project-control/TEST_REGISTRY, messaging code.
- CI on its head commit is green: Live API end-to-end, Live E2E (browser + API + PostgreSQL),
  Server / Unit Tests, Contract / Typecheck and tests, Backup and restore drill,
  Secrets and dependencies, Typecheck build and gates, Collect & Post Results - all success.
- 4 review comments and 6 discussion comments outstanding, no decision recorded.
- Blocker: conflicts with main. Merge main in, then re-review the resolution, because the
  SMS provider path is credential-sensitive.

### 496 - claude/invoice-one-per-job-card
- Migration 0184_invoice_one_live_per_job_card.sql: renumber (section 2).
- ZERO review comments on a 41-file, +57,346-line money-path change. This is the largest
  unreviewed surface in the set and it moves invoicing totals. The gate in its own title
  (one live invoice per job card; totals skip cancelled and unbilled invoices) is the
  invariant that WS1 tasks 1.2.3 and 1.6.3 check on staging, so it needs review BEFORE
  the WS1 verification, not after.
- CI on head commit green.

### 494 - claude/identity-keys-vehicle-links
- Migration 0184_identity_keys_vehicle_links.sql: renumber (section 2).
- 23 commits, 3 review comments, 69-file surface. CI on head commit green.
- It normalises phones, plates and SKUs, i.e. it changes the keys the WS3 (parts) and
  WS1 (customers) rows read. It must land BEFORE the WS1 and WS3 re-runs, or those
  re-runs test the old key format.

### 495 - claude/zatca-phase2-onboarding
- No migration. Adds app/src/screens/admin/OrganizationProfile.tsx,
  app/src/screens/compliance/ZATCASettings.tsx,
  app/src/screens/compliance/ZatcaOnboardingPanel.tsx,
  app/src/data/repository/apis-zatca.ts and two test files.
- Relevant to WS7 7.1.1: this is where seller VAT number, CR and address are captured.
- Depends on 494 conceptually (seller identity) and on 500 for settings-screen gating.

### 493 - claude/close-rb09-rb11-gates
Claimed to close release gates RB-09 and RB-11. On current main:
- RB-11 already landed as 0183_no_cascading_deletes.sql via merged PR 538.
- RB-09 already reads PASS in project-control/RELEASE_GATES.json, and I re-verified it
  locally with npm audit (section 5).
Remaining content of 493:
1. server/package.json - adds an overrides block pinning @esbuild-kit/core-utils to
   esbuild ^0.25.12. NOT on main at the time of the review.
2. server/src/db/schema/auth.ts - corrects a comment that still says the
   user_login_devices.user_id foreign key cascades. The code is already
   onDelete('restrict') at line 47; the comment at lines 169-172 is stale.
3. server/tests/fk-no-cascade.test.ts (+81) - a new test. NOT on main at the time of the
   review (main had fk-tenant-references.test.ts, a different file).
4. Documentation and registry regeneration.
Recommendation: re-scope 493 to items 1 to 3, drop the RB-11 migration claim, and merge
it last. Items 2 and 3 are worth landing; the stale comment is exactly the kind of
thing that misleads the next reader about whether hard-deleting a user cascades.

### 500 - claude/mvp-ws2-menus-permissions (draft; the WS2 reference PR)
- Adds app/tests/unit/design-nav-role-matrix.test.ts (48 lines). This is the most
  valuable single artefact in the whole PR set for this programme: for EVERY role it
  asserts in both directions that the sidebar shows exactly the screens the matrix
  allows (see mayView / shown.has assertions in the file).
- It is also the direct enabler of task 2.3.1 (6 hours of manual sign-in-and-compare
  across roles) and task 5.3.1 (it touches app/src/screens/admin/UsersTeams.tsx, the
  sample teams card).
- Still a DRAFT and conflicting. Take it out of draft, merge main in, land it, and
  WS2 and WS5 verification becomes a unit test instead of a manual sweep.

## 4. Proposed merge order (replaces the workbook order)

| # | PR | Why here | Migration needed |
|---|---|---|---|
| 1 | 491 | no migration, no dependency on the others | none |
| 2 | 496 | money path, must land before the WS1 re-runs | renumber 0184 to 0185 |
| 3 | 494 | changes the identity keys the WS1/WS3 rows read | renumber 0184 to 0186 |
| 4 | 512 | replaces the closed 492 | renumber 0184 to 0187 |
| 5 | 493 | no migration; docs, npm override, FK test | none |
| 6 | 495 | ZATCA onboarding, needs 494/500 context | none |
| 7 | 500 | role and menu matrix, unblocks WS2 and WS5 5.3.1 | none |

Each step: merge main into the branch, renumber and regenerate journal and snapshot,
re-run the fresh-database sequence check, then review and merge.

## 5. Local verification actually run (main @ 7d53c89e7)

All against a self-contained PostgreSQL 16.16 instance on 127.0.0.1:55432 (fresh
cluster created with initdb, trust auth, separate data directory
C:\Users\Salisco\salis-pgtest). No existing database was touched.

| Check | Command | Result |
|---|---|---|
| Migration journal consistency | npm run check-migrations (server) | OK - 184 migrations, journal and files in step, tip snapshot 0183_snapshot.json present, generate reports no schema changes |
| Migrations in sequence on a fresh DB | npm run db:migrate against a newly created empty database | PASS - exit code 0 in 18.2 s; drizzle.__drizzle_migrations = 184 rows; 329 tables in public; 327 with RLS enabled |
| App typecheck | npm run typecheck | PASS - clean |
| App unit suite | npm test | PASS - 590 files / 8379 tests, 0 failures, 388.6 s |
| RB-09 dependency gate | npm audit --json in app, server, packages/contract | app 0 critical, 0 high, 1 moderate; server 0 critical, 0 high, 5 moderate; contract 0 / 0 / 0 |

Gate-evidence drift found: the RB-09 evidence recorded in project-control/RELEASE_GATES.json
says server 0 critical, 0 high, 4 moderate and app 0 critical, 0 high, 0 moderate. The
live audit today reports 5 and 1. The gate rule (any critical, or a high reaching a
production dependency) still passes, so RB-09 is PASS, but the recorded evidence text
is stale and should be regenerated by the gate tool before release. (Later refreshed by
PR 561; on current main the server count is back to 1.)

## 6. Bottom line for 0.2.1 and 0.2.2

- 0.2.1 is reviewable now, but the set has changed: 490 is merged, 492 is closed and
  replaced by 512, and every remaining branch is conflicting. Review effort should go
  to 496 (57k lines, money path, zero review comments), 494 (58k lines, identity keys)
  and 500 (the role-matrix test that unlocks WS2 and WS5). 493 needs re-scoping, not
  merging as-is.
- 0.2.2 is BLOCKED on a real defect, not on process: three PRs claim migration number
  0184. The fresh-database sequence check passes on main alone, but it cannot pass on
  the merged result until the numbers are fixed. The check itself is written and
  passing, which is the good news: the check found the collision before the merge
  would have.