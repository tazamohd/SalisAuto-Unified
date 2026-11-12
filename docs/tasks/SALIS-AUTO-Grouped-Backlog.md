# SALIS AUTO — grouped task backlog

This is a topic-based split, not an execution order or new scope approval. Every task has exactly one home section; cross-section dependencies remain in force. Shared UI and repository-policy tasks remain shared rather than being duplicated into product sections.

**Preservation:** Original IDs, priorities, status, owner wording, dependencies, acceptance, preserved source notes and regression examples are unchanged. The earlier review findings remain unresolved; this split does not silently repair them. No application or repository changes, tracker actions, credentials, provider calls or deployments are authorized or performed.

**Before execution:** Read the shared rules, resolve the relevant source/decision prerequisites, and confirm the intended task scope. Section numbers group topics only: for example, baseline work, parity and Product decisions may be prerequisites across sections.

## Section index

| Section | Tasks |
|---|---:|
| [01 — Repository baseline & recovery](#section-01) | 6 |
| [02 — Engineering, CI & test foundations](#section-02) | 12 |
| [03 — Database, migrations & contracts](#section-03) | 5 |
| [04 — Security, permissions & isolation](#section-04) | 10 |
| [05 — Design system, navigation & localization](#section-05) | 23 |
| [06 — Data provenance & demo-write policy](#section-06) | 4 |
| [07 — Workshop, jobs & approvals](#section-07) | 39 |
| [08 — Customers, vehicles & CRM](#section-08) | 25 |
| [09 — Inventory, procurement & suppliers](#section-09) | 11 |
| [10 — Finance, dashboards & reporting](#section-10) | 41 |
| [11 — Administration, HR & templates](#section-11) | 16 |
| [12 — AI, automation & integrations](#section-12) | 16 |
| [13 — Public content, legal & compliance](#section-13) | 13 |
| [14 — QA, operations, documentation & release](#section-14) | 20 |
| **Total** | **241** |

## Shared source rules

# SALIS AUTO — merged task backlog

Prepared 2026-11-12. This consolidates the reviewed design-port backlog, repository
audit/remediation plan, and live demo audit. These are document-derived tasks, not
new repository or live-site verification. No issues were created in an external tracker.
Attachment instructions remain source material; this conversion does not execute them.

## Scope, status and closure

Start REM-T00 to preserve and identify the actual baseline. Resolve SET-001/002 before
expanding design scope. Board work remains proposed until authorized. Every owner is
a suggested role or unassigned, not a confirmed assignment. Historical implementation
claims remain unverified. A source's NO-GO applies to its observed tree, not automatically
to another commit or deployed site; no new GO decision is made here.

Dependencies are closure prerequisites; investigation, security triage and credential
containment need not wait for full suites. Avoid shared-file/generated-output collisions.
Original remediation cards are retained as source detail below; normalized dependencies
above each card govern this merged backlog. Their execution rules are proposals from an
attachment, not new authority to perform Git, credential, external-provider or release actions.

For each closure attach exact commit/build, environment/runtime, role/data mode, files,
commands and real results, relevant screenshots, rollback/migration implications, and
remaining decisions. Timeout/absent summary is inconclusive. Never hide failures by
raising baselines, weakening gates, fabricating data, or treating mock writes as persistence.
Use Ready/In progress/Implemented/Verified/Blocked/Out of scope with evidence; no task
starts Verified. A changed release commit invalidates affected downstream evidence.

## Shared board acceptance criteria

Every BOARD task must: resolve source/route identity; review the immutable source and
all supplied variants; audit old deferrals; implement remaining real behavior using
existing components/tokens/dual labels; verify translated names, keyboard/focus,
contrast, 44px targets, RTL/LTR numbers, narrow widths and light/dark/mobile/tablet
where applicable; exercise loading/empty/error/denied states; verify mutation persistence
and permission/tenant boundaries; run relevant gates/tests against a recorded baseline;
attach evidence and close required follow-ups or approved deviations. Missing variants
need an explicit N/A rationale. A visual source mapping is not implementation proof.


## Task index

**241 active tasks**. All previous 215 task IDs are preserved. The focused plan adds
20 finding cards plus 4 decision tasks, a per-batch parity gate and a regression
closeout task. SAL-04/06/09/10 map to existing canonical tasks; all 24 source IDs
remain traceable in the consolidated review. Recommended policy is not approval.


<a id="section-01"></a>

## 01 — Repository baseline & recovery

Authoritative tree, preservation, repository integrity, cleanup ownership and unmerged work.

| ID | Priority | Task |
|---|---|---|
| [REM-T00](#rem-t00) | P0 | Preserve and rebaseline the authoritative working tree |
| [REM-T25](#rem-t25) | P2 | Establish repository ownership and safely remove accidental clutter |
| [UNF-008](#unf-008) | P2 | Disposition the zero-byte key-shaped artifact |
| [UNF-017](#unf-017) | P1 | Check repository object integrity and preserve recovery options |
| [UNF-018](#unf-018) | P1 | Triage historical database dump and repository slimming proposal |
| [UNF-025](#unf-025) | P1 | Reconcile unmerged branches, worktrees and stashes |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T01](#rem-t01) | 02 — Engineering, CI & test foundations |
| [REM-T10](#rem-t10) | 04 — Security, permissions & isolation |
| [REM-T19](#rem-t19) | 14 — QA, operations, documentation & release |

### REM-T00

**Preserve and rebaseline the authoritative working tree**

- Priority / suggested owner: P0 / Repository orchestrator
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: None
- Source: REM-A / REM-B §T00; REPO findings (see coverage map); UNFINISHED §6.1; UNFINISHED §7.1

Source owner is a role, not an assigned person. Yes

Acceptance: recovery method confirmed; authoritative commit named; current failing checks listed; no unresolved ambiguity about which tree tasks may edit. Revalidate and disposition the additional historical detail in UNFINISHED §6.1. Revalidate and disposition the additional historical detail in UNFINISHED §7.1.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 — repository orchestrator.
- **Depends on:** none. **Blocks:** every other task.
- **Primary scope:** Git/worktree metadata, recovery archive, task ownership record; no product source edits.

**Context brief:** The audit observed mass deletions and thousands of expanded untracked entries. HEAD has since changed from `553de2568` to `2fe59e409`. The current tree may represent different work, so preservation and rebaseline must precede fixes.

**Tasks**

- [ ] Record current branch, HEAD, status, diff summary, worktrees, and active generated-file changes.
- [ ] Preserve uncommitted and untracked work through an orchestrator-approved recovery method.
- [ ] Name one authoritative release-repair commit/worktree and identify intended versus accidental deletions.
- [ ] Rerun scoped typechecks, migration check, docs check, and test collection smoke to determine which audit findings still reproduce.
- [ ] Update this plan’s evidence notes with current commit, runtime, and reproduced failures without rewriting historical audit results.

**Verification:** `git status --short`; `git diff --stat`; `git worktree list`; scoped commands from `outputs/full-repo-audit/FULL_REPOSITORY_AUDIT.md`.

**Exit criteria:** recovery method confirmed; authoritative commit named; current failing checks listed; no unresolved ambiguity about which tree tasks may edit.

**Rollback:** stop work and use the preservation record; never reconstruct the old tree through memory or bulk cleanup.

</details>

### REM-T25

**Establish repository ownership and safely remove accidental clutter**

- Priority / suggested owner: P2 / Repository orchestrator
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T00; REM-T01; REM-T19
- Source: REM-A / REM-B §T25; REPO findings (see coverage map); UNFINISHED §6.15

Source owner is a role, not an assigned person. Clean-tree portion required

Acceptance: no confirmed accidental root fragments remain; canonical ownership is documented; production builds exclude legacy/archive; no unmerged work was lost. Revalidate and disposition the additional historical detail in UNFINISHED §6.15.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P2 — repository orchestrator.
- **Depends on:** T00, T01, T19.
- **Primary scope:** root fragments, `legacy/`, `_ARCHIVE/`, `project/`, `marketing/`, `brand-completion/`, `site/`, `sites/`, local worktrees/artifacts.

**Context brief:** The audit found 28 zero-byte shell-fragment-like root files and mixed production/historical/content trees. Earlier disk measurements were indicative, not fresh.

**Tasks**

- [ ] Classify root fragments and remove only confirmed accidental artifacts through reviewed changes.
- [ ] Assign canonical ownership and build/release inclusion rules for production, generated, reference, marketing, legacy, and archive trees.
- [ ] Exclude legacy/archive material from production builds and active generated-documentation inputs without deleting historical evidence.
- [ ] Inspect worktrees for unmerged work before any local artifact cleanup.
- [ ] Reclaim dependency/worktree disk space only through explicit owner approval; never use unscoped `git clean`.

**Verification:** `git status --short`; package installs/typechecks/tests; docs and CI checks; build inclusion review; post-cleanup disk/status measurement.

**Exit criteria:** no confirmed accidental root fragments remain; canonical ownership is documented; production builds exclude legacy/archive; no unmerged work was lost.

**Rollback:** restore removed reviewed files from the preservation point; stop local cleanup immediately if worktree provenance is uncertain.

</details>

### UNF-008

**Disposition the zero-byte key-shaped artifact**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T10
- Source: UNFINISHED §2.9 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Verify current server/d.key status and references without exposing key material. Record whether empty/unused or sensitive, owner and safe disposition; no deletion of unrelated work.

- [ ] Evidence and closure disposition recorded.

### UNF-017

**Check repository object integrity and preserve recovery options**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00
- Source: UNFINISHED §4.12 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: On a preserved checkout, verify current object-store integrity and referenced objects, distinguish provider read failures from corrupt packs, and document narrow recovery using a verified source. Preserve uncommitted work/stashes; no blind object deletion or reset.

- [ ] Evidence and closure disposition recorded.

### UNF-018

**Triage historical database dump and repository slimming proposal**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T10; REM-T25
- Source: UNFINISHED §4.13 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Confirm actual slsdb.sql location, sensitivity and branch/history reachability without exposing contents. Correct wrong runbook paths and produce a reviewed cleanup/history-remediation plan. Do not execute broad purge/history rewrite from this audit recommendation.

- [ ] Evidence and closure disposition recorded.

### UNF-025

**Reconcile unmerged branches, worktrees and stashes**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T25
- Source: UNFINISHED §7.2, 7.4, 7.5, 7.6, 7.7, 7.8 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Inventory current branches/worktrees/stashes and compare critical schema, migration, security and RBAC divergences. Name authoritative MVP baseline and disposition each still-relevant change. Preserve unreviewed stashes/unmerged work; no automatic merge, pruning or bulk deletion.

- [ ] Evidence and closure disposition recorded.

<a id="section-02"></a>

## 02 — Engineering, CI & test foundations

Missing tooling, compiler blockers, complete package suites, endpoint tests and maintainability.

| ID | Priority | Task |
|---|---|---|
| [REM-T01](#rem-t01) | P0 | Restore CI, lockfile, and documentation tooling |
| [REM-T03](#rem-t03) | P0 | Classify and repair server compilation blockers |
| [REM-T04](#rem-t04) | P0 | Restore frontend type correctness by contract cluster |
| [REM-T06](#rem-t06) | P0 | Drive the complete frontend suite to green |
| [REM-T07](#rem-t07) | P0 | Complete the backend suite and stabilize worker teardown |
| [REM-T17](#rem-t17) | P2 | Close or explicitly disposition unmatched endpoint tests |
| [REM-T23](#rem-t23) | P2 | Modularize oversized hand-written server modules incrementally |
| [REM-T24](#rem-t24) | P2 | Triage TODO/FIXME markers and explicit `any` occurrences |
| [UNF-011](#unf-011) | P0 | Diagnose hosted CI startup failures |
| [UNF-016](#unf-016) | P1 | Wire and validate currently required build and runtime gates |
| [UNF-023](#unf-023) | P2 | Make shared component test selectors intentional |
| [UNF-028](#unf-028) | P1 | Make conditional E2E and Arabic completeness checks meaningful |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T08](#rem-t08) | 04 — Security, permissions & isolation |
| [REM-T09](#rem-t09) | 04 — Security, permissions & isolation |
| [REM-T11](#rem-t11) | 04 — Security, permissions & isolation |
| [REM-T12](#rem-t12) | 04 — Security, permissions & isolation |
| [REM-T13](#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T15](#rem-t15) | 03 — Database, migrations & contracts |
| [REM-T16](#rem-t16) | 03 — Database, migrations & contracts |
| [REM-T20](#rem-t20) | 14 — QA, operations, documentation & release |

### REM-T01

**Restore CI, lockfile, and documentation tooling**

- Priority / suggested owner: P0 / Tooling lead
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T00
- Source: REM-A / REM-B §T01; REPO findings (see coverage map); UNFINISHED §5.18

Source owner is a role, not an assigned person. Yes

Acceptance: all referenced modules exist; lockfile and docs checks execute; CI reaches actual assertions rather than `MODULE_NOT_FOUND`. Revalidate and disposition the additional historical detail in UNFINISHED §5.18.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 — tooling lead.
- **Depends on:** T00. **Parallel with:** T02, T03, T04, T10.
- **Primary scope:** `.github/workflows/ci.yml`, `tools/ci/`, `tools/docs/`, package-script references.

**Context brief:** CI references absent modules including `tools/ci/check-lockfiles.mjs`, `tools/ci/npm-audit.mjs`, and `tools/docs/lib/structure.mjs`. Documentation validation currently stops at module resolution.

**Tasks**

- [ ] Inventory every local module invoked by CI, package scripts, and docs generation; compare with files in the authoritative tree.
- [ ] Restore required implementations from reviewed history or intentionally rewire CI to existing supported equivalents.
- [ ] Do not create empty wrappers, bypass checks, or remove jobs merely to make startup succeed.
- [ ] Validate lockfile installation, package-script targets, app-gate wiring, docs generation, and docs checks.
- [ ] Record any intentionally retired tool and its replacement in the relevant documentation.

**Verification:** `node tools/ci/check-package-scripts.mjs`; `node tools/ci/check-app-gates-wired.mjs`; `node tools/ci/check-lockfiles.mjs`; `node tools/docs/check.mjs`; CI workflow dry run or a real orchestrator-run CI job.

**Exit criteria:** all referenced modules exist; lockfile and docs checks execute; CI reaches actual assertions rather than `MODULE_NOT_FOUND`.

**Rollback:** restore only the task’s tooling edits; preserve recovered historical implementations for review.

</details>

### REM-T03

**Classify and repair server compilation blockers**

- Priority / suggested owner: P0 / Backend lead
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T00
- Source: REM-A / REM-B §T03; REPO findings (see coverage map); UNFINISHED §1.2; UNFINISHED §5.6; UNFINISHED §5.7; UNFINISHED §5.8; UNFINISHED §5.9

Source owner is a role, not an assigned person. Yes

Acceptance: zero server TypeScript errors; every implicated file has an active/obsolete/misplaced disposition; no new dependency or suppressed error was introduced. Revalidate and disposition the additional historical detail in UNFINISHED §1.2. Revalidate and disposition the additional historical detail in UNFINISHED §5.6. Revalidate and disposition the additional historical detail in UNFINISHED §5.7. Revalidate and disposition the additional historical detail in UNFINISHED §5.8. Revalidate and disposition the additional historical detail in UNFINISHED §5.9. Reinstall/hydrate dependencies in the intended environment and distinguish cloud-provider import failures from actual active-source compiler defects.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 — backend lead.
- **Depends on:** T00. **Parallel with:** T01, T02, T04, T10.
- **Primary scope:** `server/src/auth/jwt.ts`, `server/src/db/migrate.ts`, `server/src/db/seed.ts`, `server/src/db/seed-data.ts`, `server/src/routes/diagnostics.ts`, `server/src/env.ts`, `server/tsconfig.json`.

**Context brief:** Twelve errors may come from stray or legacy-like files rather than active production code. They still break package-wide compilation and require explicit classification.

**Tasks**

- [ ] Trace imports and route registration before classifying a file as active.
- [ ] Repair intended code using existing auth (`jose`/Argon2), `env()` access, DB entry points, and integration registry patterns.
- [ ] Remove or exclude obsolete files only through reviewed narrow edits; do not add `jsonwebtoken` or `bcryptjs` just to satisfy stray code.
- [ ] Keep test servers in test files and preserve explicit integration-not-configured behavior.
- [ ] Run the contract package checks because server compilation depends on shared types.

**Verification:** from `server/`: `npm run typecheck`; from `packages/contract/`: `npm run typecheck && npm test`.

**Exit criteria:** zero server TypeScript errors; every implicated file has an active/obsolete/misplaced disposition; no new dependency or suppressed error was introduced.

**Rollback:** revert only T03 file edits; do not delete unrelated untracked source.

</details>

### REM-T04

**Restore frontend type correctness by contract cluster**

- Priority / suggested owner: P0 / Frontend lead
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T00
- Source: REM-A / REM-B §T04; REPO findings (see coverage map); UNFINISHED §4.8; UNFINISHED §6.1; UNFINISHED §6.2; UNFINISHED §6.15

Source owner is a role, not an assigned person. Yes

Acceptance: zero TypeScript errors; generated registry is reproducible; no new static gate violations. Revalidate and disposition the additional historical detail in UNFINISHED §4.8. Revalidate and disposition the additional historical detail in UNFINISHED §6.1. Revalidate and disposition the additional historical detail in UNFINISHED §6.2. Revalidate and disposition the additional historical detail in UNFINISHED §6.15.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 — frontend lead.
- **Depends on:** T00. **Parallel with:** T01, T02, T03, T10.
- **Primary scope:** `app/src/components/`, `app/src/routes/`, `app/src/screens/feature/`, `app/src/screens/inventory/`, `app/src/screens/registry/`, `app/src/screens/workshop/`, `app/src/data/`, router imports and generated registries.

**Context brief:** The 197 audit errors form clusters: router module drift, shared component prop mismatches, missing exports, repository divergence, and feature/workshop type mismatches. Treat these as coherent API mismatches, not 197 independent edits.

**Tasks**

- [ ] Choose canonical router APIs (`react-router` versus obsolete `react-router-dom` imports) and migrate consistently.
- [ ] Align `DataTable`, `Column`, `Button`, `PageHeader`, `States`, `Select`, and KPI contracts with their callers.
- [ ] Restore or intentionally replace missing hooks and stage/layout exports.
- [ ] Regenerate derived frontend data through `npm run registry` only after source definitions agree.
- [ ] Preserve translated strings, token-only colors, logical CSS, and accessible labels.
- [ ] Do not use `any`, `@ts-ignore`, or non-null assertions to silence structural mismatches.

**Verification:** from `app/`: `npm run typecheck`; `npm run registry`; `npm run check-tokens`; `npm run lint:css`; `npm run lint:a11y`.

**Exit criteria:** zero TypeScript errors; generated registry is reproducible; no new static gate violations.

**Rollback:** revert the affected contract cluster together rather than mixing partial component generations.

</details>

### REM-T06

**Drive the complete frontend suite to green**

- Priority / suggested owner: P0 / Frontend + QA
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T05
- Source: REM-A / REM-B §T06; REPO findings (see coverage map); UNFINISHED §6.7

Source owner is a role, not an assigned person. Yes

Acceptance: all test files complete with zero unexpected failures; workers terminate cleanly; build and bundle/service-worker checks pass. Revalidate and disposition the additional historical detail in UNFINISHED §6.7.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 — frontend + QA.
- **Depends on:** T05.
- **Primary scope:** failing app source/tests in auth, onboarding, public pages, SEO/legal, inventory, workflow builder, workshop, navigation, shells, and i18n.

**Context brief:** The audit suite completed with 49 failed and 5,985 passed tests, then experienced worker-termination timeouts. Fix behavioral failures separately from process teardown.

**Tasks**

- [ ] Re-run under Node 22 and save machine-readable results plus console output.
- [ ] Group failures by root cause and repair production behavior or stale tests according to the current contract.
- [ ] Do not delete tests, broaden mocks, or mark unexpected failures as expected to obtain green.
- [ ] Resolve fork/worker teardown, leaked handles, and test-environment cleanup without hiding assertion failures.
- [ ] Run build and static gates after behavior stabilizes.

**Verification:** from `app/`: `npm test`; `npm run typecheck`; `npm run build`; `npm run check-bundle`; `npm run check-sw`.

**Exit criteria:** all test files complete with zero unexpected failures; workers terminate cleanly; build and bundle/service-worker checks pass.

**Rollback:** revert the smallest behavior cluster that caused regression; retain failing regression tests as evidence.

</details>

### REM-T07

**Complete the backend suite and stabilize worker teardown**

- Priority / suggested owner: P0 / Backend + QA
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T02; REM-T03
- Source: REM-A / REM-B §T07; REPO findings (see coverage map); UNFINISHED §3.1; UNFINISHED §5.10

Source owner is a role, not an assigned person. Yes

Acceptance: suite ran, exited zero, has a complete summary, and terminates cleanly; release evidence records the same commit and database lane. Revalidate and disposition the additional historical detail in UNFINISHED §3.1. Revalidate and disposition the additional historical detail in UNFINISHED §5.10. Verify PostgreSQL client tools and hydrated declared dependencies; historical 273 import failures/2375 passed tests do not establish suite-level pass or code failure.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 — backend + QA.
- **Depends on:** T02, T03.
- **Primary scope:** `server/tests/`, test setup, PostgreSQL test configuration, `project-control/release-gates.mjs` result handling.

**Context brief:** The previous run had many successful requests but no final summary. HTTP 200 lines are not a suite result.

**Tasks**

- [ ] Provision the intended PostgreSQL 16 owner/application-role arrangement in a test environment.
- [ ] Run the complete suite with sufficient bounded time and JSON output.
- [ ] Repair assertion failures by domain while preserving financial, inventory, auth, and tenant-isolation invariants.
- [ ] Diagnose worker termination and leaked resources independently from test results.
- [ ] Verify release-gate handling fails when the suite is absent, timed out, or nonzero.

**Verification:** from `server/`: `npm test`; from repository root with test DB configured: `node project-control/release-gates.mjs --report-only`; inspect `project-control/RELEASE_GATES.json` and the suite JSON.

**Exit criteria:** suite ran, exited zero, has a complete summary, and terminates cleanly; release evidence records the same commit and database lane.

**Rollback:** revert task-owned source changes; retain test output and do not relabel an incomplete run as passed.

</details>

### REM-T17

**Close or explicitly disposition unmatched endpoint tests**

- Priority / suggested owner: P2 / Backend + QA
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T07
- Source: REM-A / REM-B §T17; REPO findings (see coverage map)

Source owner is a role, not an assigned person. Yes, disposition required

Acceptance: every unmatched endpoint is covered or formally dispositioned; high-risk endpoints have direct behavioral tests; docs checker passes.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P2 — backend + QA.
- **Depends on:** T07.
- **Primary scope:** `server/tests/`, route files, documentation endpoint/test matching configuration.

**Context brief:** The historical report lists 172 endpoints without a matched test. Path normalization can over-report wrappers and golden paths, so each requires evidence-based matching or a real test.

**Tasks**

- [ ] Regenerate unmatched endpoint output and eliminate parser/mapping false positives without broad exclusions.
- [ ] Add direct tests for authentication, permission, tenant isolation, validation, success, and failure behavior as applicable.
- [ ] Link legitimate golden-path/wrapper coverage explicitly when direct path matching cannot see it.
- [ ] Prioritize auth, finance, inventory, personal data, deletion/export, and integration routes.
- [ ] Record accepted exceptions with owner and rationale; do not mark untested endpoints as verified.

**Verification:** `npm test`; `node tools/docs/generate.mjs`; `node tools/docs/check.mjs`; inspect regenerated endpoint coverage.

**Exit criteria:** every unmatched endpoint is covered or formally dispositioned; high-risk endpoints have direct behavioral tests; docs checker passes.

**Rollback:** retain added tests; revert only incorrect matcher exclusions that hid real gaps.

</details>

### REM-T23

**Modularize oversized hand-written server modules incrementally**

- Priority / suggested owner: P2 / Architecture lead
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T15; REM-T16; REM-T17; REM-T08; REM-T09; REM-T11; REM-T12
- Source: REM-A / REM-B §T23; REPO findings (see coverage map)

Source owner is a role, not an assigned person. No; post-stabilization

Acceptance: extracted boundaries are cohesive, behavior remains unchanged, and each step is independently reviewable/reversible.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P2 — architecture lead.
- **Depends on:** T08, T09, T11, T12, T15, T16, T17. **Not release-blocking.**
- **Primary scope:** `server/src/db/schema.ts`, `server/src/registry.ts`, `server/src/auth/service.ts`, `server/src/routes/invoices.ts`, `server/src/writers.ts`, `server/src/app.ts`.

**Context brief:** These files range from roughly 1,322 to 8,406 lines in the audit. Split only after behavior is green; generated dictionaries and XSD resources are not part of this hand-written-code task.

**Tasks**

- [ ] Select one module and one domain boundary per change set.
- [ ] Add characterization tests before moving code.
- [ ] Extract modules without changing public contracts, permission checks, transaction scope, or route behavior.
- [ ] Keep imports and generated schemas reproducible; avoid a large-bang rewrite.
- [ ] Re-run all checks after each extraction and regenerate release evidence if the release candidate changes.

**Verification:** server/contract typechecks and tests; migration checks for schema moves; app live-E2E when API behavior is touched.

**Exit criteria:** extracted boundaries are cohesive, behavior remains unchanged, and each step is independently reviewable/reversible.

**Rollback:** revert one extraction unit and its import updates; characterization tests remain.

</details>

### REM-T24

**Triage TODO/FIXME markers and explicit `any` occurrences**

- Priority / suggested owner: P2 / Domain maintainers
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T03; REM-T04
- Source: REM-A / REM-B §T24; REPO findings (see coverage map)

Source owner is a role, not an assigned person. No, unless triage finds a blocker

Acceptance: every occurrence has a disposition; no unresolved actionable marker is hidden in code; edited types pass all checks.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P2 — domain maintainers.
- **Depends on:** T03, T04. **Not release-blocking unless triage finds a defect.**
- **Primary scope:** locations in `outputs/full-repo-audit/static-scan.json` and their current equivalents.

**Context brief:** The scan found 37 TODO/FIXME-like markers and 15 explicit `any` occurrences. Some hits are generated Arabic content or data, not unfinished code.

**Tasks**

- [ ] Classify each current occurrence as generated text, intentional documentation, actionable work, or type-safety debt.
- [ ] Convert actionable markers into owned tasks with domain and acceptance criteria; do not leave untracked code TODOs.
- [ ] Replace high-risk `any` with precise contract types, especially auth, notifications, loyalty, impersonation, and shared RBAC.
- [ ] Preserve generated data and avoid cosmetic churn in unrelated files.
- [ ] Escalate any discovered correctness/security issue into a new P0/P1 task under the mutation protocol.

**Verification:** rerun the static scan; app/server/contract typechecks and tests for edited files; static frontend gates.

**Exit criteria:** every occurrence has a disposition; no unresolved actionable marker is hidden in code; edited types pass all checks.

**Rollback:** revert only unsafe type narrowing or unrelated cleanup; keep newly discovered blocker tests.

</details>

### UNF-011

**Diagnose hosted CI startup failures**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T01
- Source: UNFINISHED §4.1 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Check present GitHub workflow execution independently from local missing-tool failures. Record startup logs and account/runner restrictions; prepare a support escalation if still needed. Verify an actual pipeline runs assertions; do not assume a historical GitHub-side cause persists.

- [ ] Evidence and closure disposition recorded.

### UNF-016

**Wire and validate currently required build and runtime gates**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T01; REM-T04
- Source: UNFINISHED §4.6, 4.7, 6.9, 7.14, 7.15 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Inventory orphan scripts and decide canonical invocation/CI ownership. Build first, then check service-worker/precache and bundle artifacts; distinguish missing dist from source defects. Ensure required Arabic, SW, bundle, registry, claims/CSS/a11y/delivery checks execute and fail CI on actual regressions; disposition intentionally optional tools.

- [ ] Evidence and closure disposition recorded.

### UNF-023

**Make shared component test selectors intentional**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T04; REM-T06
- Source: UNFINISHED §6.16 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Review the in-flight selector contract; prefer stable accessible queries where suitable. Supply agreed page-header/data-table/loading/error/modal selectors where required and update behavior tests without indiscriminately adding IDs to every component.

- [ ] Evidence and closure disposition recorded.

### UNF-028

**Make conditional E2E and Arabic completeness checks meaningful**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T06; REM-T13; REM-T20
- Source: UNFINISHED §6.10, 6.21 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Review weak outstanding-gap assertions and viewport/environment skip guards. Run VISUAL=1 and live-API loading/error lanes under the right prerequisites; record real skips and outcomes. Ensure newly missing Arabic fails the appropriate agreed gate without inventing coverage from static counts.

- [ ] Evidence and closure disposition recorded.

<a id="section-03"></a>

## 03 — Database, migrations & contracts

Migration lineage, referential integrity, lifecycle contracts and request-validation boundaries.

| ID | Priority | Task |
|---|---|---|
| [REM-T02](#rem-t02) | P0 | Reconcile migration journals, snapshots, and upgrade lineage |
| [REM-T15](#rem-t15) | P2 | Disposition convention-only relationships and referential integrity |
| [REM-T16](#rem-t16) | P2 | Disposition undeclared lifecycle transitions |
| [UNF-019](#unf-019) | P1 | Repair non-monotonic migration timestamps and DEF-094 evidence |
| [UNF-020](#unf-020) | P2 | Audit shared-contract request validation boundaries |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T03](#rem-t03) | 02 — Engineering, CI & test foundations |
| [REM-T07](#rem-t07) | 02 — Engineering, CI & test foundations |

### REM-T02

**Reconcile migration journals, snapshots, and upgrade lineage**

- Priority / suggested owner: P0 / Database lead
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T00
- Source: REM-A / REM-B §T02; REPO findings (see coverage map); UNFINISHED §5.2; UNFINISHED §5.1; UNFINISHED §5.3

Source owner is a role, not an assigned person. Yes

Acceptance: checker passes; snapshot generation is clean; fresh/upgrade databases reach the same schema; all 11 files have recorded dispositions. Revalidate and disposition the additional historical detail in UNFINISHED §5.2. Revalidate and disposition the additional historical detail in UNFINISHED §5.1. Revalidate and disposition the additional historical detail in UNFINISHED §5.3.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 — database lead.
- **Depends on:** T00. **Parallel with:** T01, T03, T04, T10.
- **Primary scope:** `server/drizzle/`, `server/scripts/`, migration tests and schema-parity fixtures.

**Context brief:** The audit found 11 SQL files without journal entries and a shared predecessor between `meta/0103_snapshot.json` and `meta/0001_snapshot.json`. Applied production history must not be casually renumbered.

**Tasks**

- [ ] Compare SQL, journal, snapshots, Git history, and deployed migration records where authorized.
- [ ] Classify each of the 11 files as real history, superseded work, duplicate, or accidental artifact.
- [ ] Repair journal/snapshot lineage while preserving already-applied migration identities.
- [ ] Allocate migration number ranges for later tasks; no other task may guess a number.
- [ ] Test an empty database and representative upgrade paths, including schema parity and RLS policies.
- [ ] Document any environment requiring manual reconciliation without executing production changes.

**Verification:** from `server/`: `npm run check-migrations`; `npm run db:snapshot`; `npm run check-migrations`; `npm test` with PostgreSQL; fresh and upgrade migration rehearsals using test databases only.

**Exit criteria:** checker passes; snapshot generation is clean; fresh/upgrade databases reach the same schema; all 11 files have recorded dispositions.

**Rollback:** restore migration artifacts from the preservation point and leave any deployed database untouched until a reviewed recovery plan exists.

</details>

### REM-T15

**Disposition convention-only relationships and referential integrity**

- Priority / suggested owner: P2 / Database + domain owners
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T02; REM-T07
- Source: REM-A / REM-B §T15; REPO findings (see coverage map)

Source owner is a role, not an assigned person. Yes, disposition required

Acceptance: every reported relationship has an owner and disposition; no undocumented unresolved high-risk relationship remains; migrations and tests pass.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P2 — database + domain owners.
- **Depends on:** T02, T07.
- **Primary scope:** `server/src/db/schema.ts`, `server/drizzle/`, `packages/contract/src/entities/`, relationship documentation and tests.

**Context brief:** The 2026-10-27 report lists 416 of 727 relationships without FK backing. This is a review queue, not authorization to add 416 constraints blindly.

**Tasks**

- [ ] Regenerate the relationship list and group by domain and ownership.
- [ ] Classify each as required FK, intentional polymorphic/convention relationship, obsolete, or unresolved.
- [ ] Add justified FKs through allocated migrations with orphan checks and indexed delete/update behavior.
- [ ] Document intentional non-FK relationships and their application-level integrity controls.
- [ ] Test backfill/orphan handling and rollback for every new constraint.

**Verification:** `npm run check-migrations`, `npm test`, docs relationship generation/check; fresh and upgrade database rehearsals.

**Exit criteria:** every reported relationship has an owner and disposition; no undocumented unresolved high-risk relationship remains; migrations and tests pass.

**Rollback:** use reviewed migration rollback/recovery; do not drop existing data to make a constraint deploy.

</details>

### REM-T16

**Disposition undeclared lifecycle transitions**

- Priority / suggested owner: P2 / Backend + contract owners
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T07
- Source: REM-A / REM-B §T16; REPO findings (see coverage map)

Source owner is a role, not an assigned person. Yes, disposition required

Acceptance: all 41 historical entries have current dispositions; declared transitions are enforced by handlers, not merely unit-tested in isolation.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P2 — backend + contract owners.
- **Depends on:** T07.
- **Primary scope:** `packages/contract/src/rules/transitions.ts`, entity contracts, route guards, lifecycle docs/tests.

**Context brief:** The historical report lists 41 lifecycles with state enums but no declared transition table. Some may be intentional; others may rely on inconsistent route checks.

**Tasks**

- [ ] Regenerate the lifecycle list and identify route-enforced transitions for each.
- [ ] Declare legal transition tables where domain rules require them.
- [ ] Route mutations through the shared guards and add legal/illegal transition tests.
- [ ] Document deliberate enum-only lifecycles and why no central table is appropriate.
- [ ] Preserve authorization, approval ceilings, and customer-signature semantics.

**Verification:** from `packages/contract/`: `npm run typecheck && npm test`; from `server/`: `npm run typecheck && npm test`; docs generation/check.

**Exit criteria:** all 41 historical entries have current dispositions; declared transitions are enforced by handlers, not merely unit-tested in isolation.

**Rollback:** revert the specific lifecycle contract/guard cluster and retain regression coverage for any discovered illegal transition.

</details>

### UNF-019

**Repair non-monotonic migration timestamps and DEF-094 evidence**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T02
- Source: UNFINISHED §5.2, 5.4, 5.5 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Verify current journal timestamps, SQL equivalence and deployed history rather than deleting the alleged duplicates. Prove existing-database upgrade applies every intended migration, not only fresh installs; set measurable DEF-094 closeWhen and attach real evidence. Preserve applied identities.

- [ ] Evidence and closure disposition recorded.

### UNF-020

**Audit shared-contract request validation boundaries**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T03; REM-T07
- Source: UNFINISHED §5.15 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Inventory inline schemas, query casts and strictness differences; distinguish intentional compatibility from bypassed validation. Repair high-risk routes using canonical shared schemas and test unknown fields, malformed query/body and valid requests without blindly making every schema strict.

- [ ] Evidence and closure disposition recorded.

<a id="section-04"></a>

## 04 — Security, permissions & isolation

Authorization, suspension, credentials, dependency risks, RLS, consent boundaries and audit access.

| ID | Priority | Task |
|---|---|---|
| [REM-T08](#rem-t08) | P1 | Make authorization-policy failure behavior safe |
| [REM-T09](#rem-t09) | P1 | Enforce tenant suspension on existing sessions |
| [REM-T10](#rem-t10) | P1 | Verify/rotate documented credentials and scan history |
| [REM-T11](#rem-t11) | P1 | Remediate production dependency advisories |
| [REM-T12](#rem-t12) | P1 | Repair RLS audit and expand behavioral isolation evidence |
| [BOARD-062](#board-062) | P2 | Port and verify SettingsRoles |
| [API-010](#api-010) | P1 | Audit event history |
| [UNF-007](#unf-007) | P0 | Revalidate security evidence gaps beyond known audit findings |
| [UNF-012](#unf-012) | P1 | Establish effective main-branch merge protection |
| [UNF-026](#unf-026) | P0 | Verify staff write-deny for notification preferences and consent |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T04](#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T06](#rem-t06) | 02 — Engineering, CI & test foundations |
| [REM-T07](#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T13](#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](#set-001) | 05 — Design system, navigation & localization |
| [SET-002](#set-002) | 05 — Design system, navigation & localization |
| [SET-004](#set-004) | 05 — Design system, navigation & localization |
| [SET-006](#set-006) | 05 — Design system, navigation & localization |
| [SET-007](#set-007) | 05 — Design system, navigation & localization |
| [SET-010](#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](#board-077) | 05 — Design system, navigation & localization |

### REM-T08

**Make authorization-policy failure behavior safe**

- Priority / suggested owner: P1 / Security + backend
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T07
- Source: REM-A / REM-B §T08; REPO findings (see coverage map)

Source owner is a role, not an assigned person. Yes

Acceptance: induced read failures cannot broaden access; every access model has tested behavior; any exception is explicitly approved and monitored.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 — security + backend.
- **Depends on:** T07.
- **Primary scope:** `server/src/security/permission-matrix.ts`, `server/src/security/user-access.ts`, `server/src/security/permissions.ts`, auth/security tests, telemetry.

**Context brief:** Matrix/policy read exceptions currently return static/default access. Restrictive tenant or user overrides can therefore be bypassed during infrastructure failures under role-based models.

**Tasks**

- [ ] Distinguish absent rows from failed reads and corrupt stored values.
- [ ] Implement fail-closed behavior for authorization read failures, or obtain a documented security decision for a narrower alternative.
- [ ] Add fault injection for matrix, access-policy, and user-grant reads under `role`, `role_user`, and `assigned` models.
- [ ] Cover cache hit/miss, connection/RLS errors, corrupt enums, restrictive overrides, and denial logging.
- [ ] Emit actionable security telemetry without leaking tenant data or credentials.

**Verification:** from `server/`: `npm run typecheck && npm test`; targeted new fault-injection suites must appear in the final summary.

**Exit criteria:** induced read failures cannot broaden access; every access model has tested behavior; any exception is explicitly approved and monitored.

**Rollback:** restore the prior code only behind an explicit security decision; never silently reintroduce broad fallback to fix availability.

</details>

### REM-T09

**Enforce tenant suspension on existing sessions**

- Priority / suggested owner: P1 / Security + auth owner
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T08
- Source: REM-A / REM-B §T09; REPO findings (see coverage map)

Source owner is a role, not an assigned person. Yes

Acceptance: suspension takes effect within the approved bound and tests prove it; any accepted residual window is documented with compensating controls.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 — security + auth owner.
- **Depends on:** T08.
- **Primary scope:** `server/src/app.ts`, `server/src/auth/service.ts`, `server/src/auth/routes.ts`, organization/session schema and tests; migrations only through T02 allocation.

**Context brief:** `server/src/app.ts` deliberately leaves suspended tenants’ existing access tokens valid until expiry. Account-expiry handling already provides a nearby uncached per-request pattern.

**Tasks**

- [ ] Choose immediate org-status enforcement, tenant session-version revocation, or an equivalent revocable session design.
- [ ] Apply the decision to access tokens, refresh, role switching, impersonation, and reactivation.
- [ ] Avoid cached suspension state that delays revocation unless the maximum delay is explicitly approved.
- [ ] Test suspension mid-session, refresh, reactivation, deleted users/orgs, and database failure behavior.
- [ ] Update comments and operational documentation to match actual behavior.

**Verification:** from `server/`: `npm run typecheck && npm test`; `npm run check-migrations` if schema changed.

**Exit criteria:** suspension takes effect within the approved bound and tests prove it; any accepted residual window is documented with compensating controls.

**Rollback:** revoke affected sessions operationally and restore the last reviewed auth path; do not weaken tests to permit stale access.

</details>

### REM-T10

**Verify/rotate documented credentials and scan history**

- Priority / suggested owner: P1 / Security owner + credential owners
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T00
- Source: REM-A / REM-B §T10; REPO findings (see coverage map); UNFINISHED §2.8

Source owner is a role, not an assigned person. Yes

Acceptance: both findings dispositioned; required rotations completed; history reviewed; no secret values appear in plan/report/chat artifacts. Revalidate and disposition the additional historical detail in UNFINISHED §2.8.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 Human — security owner and credential owners.
- **Depends on:** T00. **Parallel with:** all non-overlapping engineering tasks.
- **Primary scope:** the two documented locations in the audit, credential-provider consoles, Git history, `project-control/RISK_REGISTER.json`, secret-scan evidence.

**Context brief:** A Stripe-live-key pattern and private-key block were found. The audit preserved locations only and did not prove validity. Real or uncertain credentials require revocation/rotation.

**Tasks**

- [ ] Identify owners and validity without printing matched values.
- [ ] Revoke/rotate real or uncertain credentials and update approved secret stores outside the repository.
- [ ] Replace repository examples with obvious non-live placeholders.
- [ ] Run an approved scanner over full Git history and current worktrees; record scope, date, tool, and disposition.
- [ ] Confirm dependent systems use rotated credentials without logging them.
- [ ] Record closure evidence without embedding secrets.

**Verification:** approved secret-scan report; provider rotation record; repository scan returns no unreviewed high-confidence findings.

**Exit criteria:** both findings dispositioned; required rotations completed; history reviewed; no secret values appear in plan/report/chat artifacts.

**Rollback:** credential rotation rollback is provider-specific; never restore an exposed old credential to regain service.

</details>

### REM-T11

**Remediate production dependency advisories**

- Priority / suggested owner: P1 / Security + package owners
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T06; REM-T07
- Source: REM-A / REM-B §T11; REPO findings (see coverage map); UNFINISHED §2.8; UNFINISHED §4.9; UNFINISHED §4.10; UNFINISHED §4.11; UNFINISHED §5.18

Source owner is a role, not an assigned person. Yes

Acceptance: no unapproved high production advisory remains; moderate production findings are fixed or formally dispositioned; all package checks pass. Revalidate and disposition the additional historical detail in UNFINISHED §2.8. Revalidate and disposition the additional historical detail in UNFINISHED §4.9. Revalidate and disposition the additional historical detail in UNFINISHED §4.10. Revalidate and disposition the additional historical detail in UNFINISHED §4.11. Revalidate and disposition the additional historical detail in UNFINISHED §5.18. Revalidate historical Tailwind/Capacitor/Zod advice and allowlist expiry (reported 2027-01-25); do not blindly downgrade or mandate an obsolete migration without current advisory/reachability evidence.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 — security + app/server/contract package owners.
- **Depends on:** T06, T07.
- **Primary scope:** `app/package.json`, `app/package-lock.json`, `server/package.json`, `server/package-lock.json`, `packages/contract/package.json`, `packages/contract/package-lock.json`.

**Context brief:** Current advisories include direct production Zod, Fastify/Nodemailer chains, and development-only Vite/Vitest/Undici paths. Coordinate Zod across all packages to avoid type/runtime drift.

**Tasks**

- [ ] Refresh `npm audit --json` in each package and classify production versus development reachability.
- [ ] Upgrade affected packages within existing dependency architecture; add no new package without separate approval.
- [ ] Review Zod schema behavior and Fastify/Nodemailer security changes before lockfile regeneration.
- [ ] Document any residual advisory with reachability, compensating control, owner, and expiry/review date.
- [ ] Rerun all package checks because shared validation types cross package boundaries.

**Verification:** `npm audit --json` in all three packages; from each package: `npm run typecheck && npm test`; from `app/`: `npm run build`; from `server/`: `npm run check-migrations`.

**Exit criteria:** no unapproved high production advisory remains; moderate production findings are fixed or formally dispositioned; all package checks pass.

**Rollback:** restore reviewed manifests/lockfiles together per package set and rerun affected tests; do not mix incompatible lockfile generations.

</details>

### REM-T12

**Repair RLS audit and expand behavioral isolation evidence**

- Priority / suggested owner: P1 / Database security owner
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T02; REM-T07
- Source: REM-A / REM-B §T12; REPO findings (see coverage map); UNFINISHED §2.8

Source owner is a role, not an assigned person. Yes

Acceptance: RLS audit exits zero; no unexplained stale exceptions; cross-tenant tests demonstrate denial/isolation for prioritized populated tables. Revalidate and disposition the additional historical detail in UNFINISHED §2.8.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 — database security owner.
- **Depends on:** T02, T07.
- **Primary scope:** `server/scripts/check-rls-coverage.ts`, `server/tests/`, tenant policies/migrations, generated `docs/salis/RLS_COVERAGE.json`.

**Context brief:** The audit reported 190/190 structural coverage but failed on a stale `impersonation_sessions` exception; 115 tables had no rows to observe. Structural coverage is not behavioral proof.

**Tasks**

- [ ] Confirm current table and org-predicate state before changing the exception list.
- [ ] Remove or update only the verified stale exception.
- [ ] Add populated cross-tenant tests for high-risk and newly added tables, including empty-table behavior.
- [ ] Verify application role cannot bypass RLS and admin/migration roles are not used for API requests.
- [ ] Preserve generated coverage output as evidence, with commit provenance.

**Verification:** from `server/`: `npm run audit:rls-coverage`; `npm test`; `npm run rbac-lab`; `npm run check-migrations` if policies changed.

**Exit criteria:** RLS audit exits zero; no unexplained stale exceptions; cross-tenant tests demonstrate denial/isolation for prioritized populated tables.

**Rollback:** revert policy changes through reviewed migration recovery; never disable RLS to restore test availability.

</details>

### BOARD-062

**Port and verify SettingsRoles**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-062

Candidate: `RolesPermissions`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### API-010

**Audit event history**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /audit-log. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### UNF-007

**Revalidate security evidence gaps beyond known audit findings**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T07
- Source: UNFINISHED §2.8 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Inspect current OTP/reset-token hardening, push-table delete behavior, WAF/rate limits and skipped security tests. Add adversarial regression checks and owned child findings for reproduced risks. Treat historical critical-advisory claims as historical pending a fresh audit.

- [ ] Evidence and closure disposition recorded.

### UNF-012

**Establish effective main-branch merge protection**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00
- Source: UNFINISHED §4.2 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Revalidate current plan/permissions/rulesets; choose enforced branch protection or an approved equivalent with release-owner decision. Test the control; record unresolved limitations rather than certifying unenforced policy.

- [ ] Evidence and closure disposition recorded.

### UNF-026

**Verify staff write-deny for notification preferences and consent**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T08
- Source: UNFINISHED §7.3 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Inspect the historical mm08 branch and current effective policy without blindly merging it. Test staff-denied preference/consent writes, allowed self-service/authorized operations and tenant boundaries; apply a minimal fix if the regression reproduces.

- [ ] Evidence and closure disposition recorded.

<a id="section-05"></a>

## 05 — Design system, navigation & localization

Board authorization/source decisions, shared UI, shell/navigation, registry mapping and Arabic completeness.

| ID | Priority | Task |
|---|---|---|
| [REM-T13](#rem-t13) | P1 | Restore Arabic literal and text-prop completeness |
| [REM-T14](#rem-t14) | P1 | Restore UX states and remove pending-route placeholders |
| [SET-001](#set-001) | P0 | Confirm authorized board scope |
| [SET-002](#set-002) | P0 | Decide design-source precedence |
| [SET-003](#set-003) | P0 | Select dashboard direction and resolve Main/Dashboard |
| [SET-004](#set-004) | P0 | Archive an immutable design source |
| [SET-006](#set-006) | P0 | Resolve board identities and route ownership |
| [SET-007](#set-007) | P1 | Add versioned mappings and coverage checks |
| [SET-010](#set-010) | P1 | Audit shared tokens and bilingual primitives |
| [FIX-001](#fix-001) | P1 | Resolve sidebar role-filtered navigation deviation |
| [FIX-002](#fix-002) | P1 | Implement live sidebar counts or record approved exclusion |
| [FIX-003](#fix-003) | P1 | Resolve branch badge versus switcher |
| [FIX-005](#fix-005) | P1 | Integrate shared breadcrumbs |
| [FIX-014](#fix-014) | P1 | Audit all historical commit deferrals |
| [BOARD-076](#board-076) | P1 | Port and verify Sidebar |
| [BOARD-077](#board-077) | P1 | Port and verify Stepper |
| [BOARD-039](#board-039) | P2 | Port and verify States |
| [BOARD-065](#board-065) | P2 | Port and verify SystemStates |
| [LIVE-D08](#live-d08) | P2 | Mixed localization |
| [UNF-021](#unf-021) | P3 | Obtain Arabic-speaking owner terminology review |
| [UNF-022](#unf-022) | P1 | Resolve feature-layout definitions and stale route mappings |
| [UNF-024](#unf-024) | P1 | Repair registry attribution and overstated capability metadata |
| [SAL-18](#sal-18) | P3 | Owner sees inaccessible admin destinations (Low) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T03](#rem-t03) | 02 — Engineering, CI & test foundations |
| [REM-T04](#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T06](#rem-t06) | 02 — Engineering, CI & test foundations |
| [REM-T07](#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [SAL-PARITY](#sal-parity) | 14 — QA, operations, documentation & release |

### REM-T13

**Restore Arabic literal and text-prop completeness**

- Priority / suggested owner: P1 / Frontend localization owner
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T06
- Source: REM-A / REM-B §T13; REPO findings (see coverage map); UNFINISHED §6.8

Source owner is a role, not an assigned person. Yes

Acceptance: zero missing static literal keys and zero untranslated literal text props; no frontend regressions. Revalidate and disposition the additional historical detail in UNFINISHED §6.8.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 — frontend localization owner.
- **Depends on:** T06.
- **Primary scope:** `app/src/data/ar-overrides*.ts`, `app/src/data/ar-supplement.ts`, files listed by `check-i18n`, generated Arabic data.

**Context brief:** Static analysis found 61 missing literal keys and 9 literal text props. Dynamic sites are not proven by the static checker.

**Tasks**

- [ ] Regenerate the missing-key list and map each to its owning screen.
- [ ] Add accurate Arabic translations, including accessible names, table captions, modal titles, and workshop vehicle terminology.
- [ ] Replace literal text props with translated values where required.
- [ ] Preserve terminology consistency across inventory, AI, public, registry, and workshop screens.
- [ ] Run rendered Arabic checks for dynamic strings in T20 and feed any discovered gaps back to this task.

**Verification:** from `app/`: `npm run check-i18n`; `npm run lint:a11y`; `npm run typecheck`; `npm test`.

**Exit criteria:** zero missing static literal keys and zero untranslated literal text props; no frontend regressions.

**Rollback:** revert only the affected translation/module entries; never remove the checker or accept English fallback as complete.

</details>

### REM-T14

**Restore UX states and remove pending-route placeholders**

- Priority / suggested owner: P1 / Frontend UX owner
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T06
- Source: REM-A / REM-B §T14; REPO findings (see coverage map); UNFINISHED §6.11

Source owner is a role, not an assigned person. Yes

Acceptance: UX ratchet returns to zero missing states; no-fake passes; registry is current; accessibility and tests remain green. Revalidate and disposition the additional historical detail in UNFINISHED §6.11.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 — frontend UX owner.
- **Depends on:** T06.
- **Primary scope:** `app/src/routes/SpecScreenResolver.tsx`, screens flagged by `check-ux`, shared state components, registry mappings.

**Context brief:** One data-backed screen lacks loading state, one lacks error state, and `SpecScreenResolver` contains two `PendingScreen` markers above zero baselines.

**Tasks**

- [ ] Identify exact screens from current checker output.
- [ ] Add accessible loading and error states using existing shared components and translated strings.
- [ ] Replace pending routes with real registered implementations or honest unsupported/not-configured states supported by product behavior.
- [ ] Preserve RBAC and empty/success states; do not create fabricated data to fill a screen.
- [ ] Register screens using neighboring patterns and regenerate the registry.

**Verification:** from `app/`: `npm run check-ux`; `npm run check-no-fake`; `npm run registry`; `npm run check-a11y`; `npm run typecheck && npm test`.

**Exit criteria:** UX ratchet returns to zero missing states; no-fake passes; registry is current; accessibility and tests remain green.

**Rollback:** restore the prior route/state implementation while retaining an honest unsupported state rather than a fake success.

</details>

### SET-001

**Confirm authorized board scope**

- Priority / suggested owner: P0 / Unassigned
- Status: Open
- Workstream / phase: Planning / 0
- Dependencies: None
- Source: DESIGN; OLD-TASKS SET-001

Acceptance: Record the exact authorized board IDs from the 16-board brief or proposed 75-board backlog, named decision owner and date. Mark excluded board tasks Out of scope.

- [ ] Evidence and closure disposition recorded.

### SET-002

**Decide design-source precedence**

- Priority / suggested owner: P0 / Unassigned
- Status: Open
- Workstream / phase: Planning / 0
- Dependencies: REM-T00
- Source: DESIGN; OLD-TASKS SET-002

Acceptance: Record whether the new canvas replaces overlapping old boards or extends them; define fallback for the 116 old-only screens.

- [ ] Evidence and closure disposition recorded.

### SET-003

**Select dashboard direction and resolve Main/Dashboard**

- Priority / suggested owner: P0 / Unassigned
- Status: Open
- Workstream / phase: Planning / 0
- Dependencies: SET-004; REM-T00
- Source: DESIGN; OLD-TASKS SET-003

Acceptance: Identify the selected source files/variants and whether Main and Dashboard are separate screens or alternatives; merge or exclude tasks accordingly.

- [ ] Evidence and closure disposition recorded.

### SET-004

**Archive an immutable design source**

- Priority / suggested owner: P0 / Unassigned
- Status: Open
- Workstream / phase: Planning / 0
- Dependencies: REM-T00
- Source: DESIGN; OLD-TASKS SET-004

Acceptance: Store an accessible immutable export/revision, checksum, tokens and all board variants; enumerate missing variants explicitly.

- [ ] Evidence and closure disposition recorded.

### SET-006

**Resolve board identities and route ownership**

- Priority / suggested owner: P0 / Unassigned
- Status: Open
- Workstream / phase: Planning / 0
- Dependencies: SET-001; SET-002; SET-004; REM-T00
- Source: DESIGN; OLD-TASKS SET-006

Acceptance: Review source and existing screens side by side for each authorized board. Record route/dialog/detail identity, overlap and net-new decision; consult NET-NEW-SCREENS-DECISION.md and resolve conflicts. No duplicate implementations for shared candidates.

- [ ] Evidence and closure disposition recorded.

### SET-007

**Add versioned mappings and coverage checks**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Planning / 0
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS SET-007

Acceptance: Registry captures board ID, source revision, variants and mapped/implemented/verified status. Detect missing/duplicate IDs and unregistered routes, including /estimate-approval. Generate artifacts from intended committed sources and review diffs.

- [ ] Evidence and closure disposition recorded.

### SET-010

**Audit shared tokens and bilingual primitives**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Planning / 0
- Dependencies: SET-004; REM-T00
- Source: DESIGN; OLD-TASKS SET-010

Acceptance: Verify reported token/BiLabel changes against pinned source; test Arabic halves in English sessions, numeric LTR rendering, lazy dictionary behavior and actual warning/destructive foreground/background contrast in both themes.

- [ ] Evidence and closure disposition recorded.

### FIX-001

**Resolve sidebar role-filtered navigation deviation**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 1
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-001

Acceptance: Record product disposition of role-filtered navigation and verify owner/technician permission behavior.

- [ ] Evidence and closure disposition recorded.

### FIX-002

**Implement live sidebar counts or record approved exclusion**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 1
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-002

Acceptance: Read authorized counts from the corresponding screen queries; verify refresh, zero, loading and error handling, or record approved exclusion.

- [ ] Evidence and closure disposition recorded.

### FIX-003

**Resolve branch badge versus switcher**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 1
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-003

Acceptance: Record approval for badge-only behavior or implement persisted branch switching with permission checks and tenant-safe data refresh.

- [ ] Evidence and closure disposition recorded.

### FIX-005

**Integrate shared breadcrumbs**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 1
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-005

Acceptance: Identify the concurrent change owner; integrate one breadcrumb implementation without overwriting work; verify route labels and navigation.

- [ ] Evidence and closure disposition recorded.

### FIX-014

**Audit all historical commit deferrals**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 0
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-014

Acceptance: Inspect original port commit messages; create individually scoped tasks for additional missing affordances with owners, criteria and screen dependencies. Reconcile every deferral with this backlog.

- [ ] Evidence and closure disposition recorded.

### BOARD-076

**Port and verify Sidebar**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 1
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; FIX-001; FIX-002; FIX-003; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-076

Candidate: Existing shell component. Identity: counterpart reported. Historical report: Implementation reported; follow-ups open.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-077

**Port and verify Stepper**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 1
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-077

Candidate: Existing WorkflowStepper. Identity: counterpart reported. Historical report: Implementation reported; verification pending.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-039

**Port and verify States**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-039

Candidate: `UI.EmptyStates` + `UI.LoadingStates`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-065

**Port and verify SystemStates**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-065

Candidate: `UI.EmptyStates`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### LIVE-D08

**Mixed localization**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18; REM-T13
- Source: LIVE §D08

- /workshop-inspection has an untranslated **Build estimate** button.
- /workshop-estimate includes **Recommended from inspection** and **Customer optional**.
- /crmcalendar shows English task titles while the corresponding /crmtasks list translates them to Arabic.
- /customer-feedback exposes English category names in accessible star labels despite Arabic visible labels.
- Expected: consistent Arabic localization, with intentional bilingual workflow headings distinguished from missing translations.
- Priority: P2.

Acceptance: Localize the named workflow strings, CRM task titles and star-rating accessible names in Arabic; preserve intentionally bilingual headings; rendered English/Arabic checks pass.

- [ ] Evidence and closure disposition recorded.

### UNF-021

**Obtain Arabic-speaking owner terminology review**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T13
- Source: UNFINISHED §5.17 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Revalidate DEF-013 and its three unresolved wording questions; obtain named Arabic-speaking owner review, align approved terminology and record decision plus rendered evidence.

- [ ] Evidence and closure disposition recorded.

### UNF-022

**Resolve feature-layout definitions and stale route mappings**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T04; REM-T18
- Source: UNFINISHED §6.13, 6.14 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Regenerate current feature/layout inventory. Resolve the source contradiction between zero shaped definitions and a test observing 25; establish intended per-screen layouts and data contracts, remove verified stale mappings, and test actual routes rather than satisfying an arbitrary majority threshold alone.

- [ ] Evidence and closure disposition recorded.

### UNF-024

**Repair registry attribution and overstated capability metadata**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T04; REM-T14; REM-T18; SET-007
- Source: UNFINISHED §6.12, 6.17, 6.18, 6.19, 6.20 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Trace actual routed component ownership before adding duplicate loading/error UI. Reconcile dataBacked/PendingScreen claims, orphans, blockers, PublicPortal.Marketplace and eight unmapped module keys. Verify zero export/print/audit/security/integration counters against actual test metadata rather than treating zeros as proof no implementation/tests exist.

- [ ] Evidence and closure disposition recorded.

### SAL-18

**Owner sees inaccessible admin destinations (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-18

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: Owner sees neither destination and direct access remains denied; superadmin sees and opens them; tenant grant overrides behave consistently; no authorization decision relies on hiding alone.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** Owner navigation exposes Organizations and Super Admin but direct routes deny access. Current `app/src/components/shell/Sidebar.tsx` consumes `useSession().nav`; `app/src/providers/SessionProvider.tsx` calls `navFor`; `app/src/data/rbac.ts` filters with `canScreen`, the same predicate used by `app/src/routes/RequireAccess.tsx`. This may already differ from the deployed build.
- **Fix:** Reproduce first. If current, correct the source-of-truth role/module/screen mapping so owner lacks those nav items and superadmin retains them. Preserve direct-route denial independently. Do not hand-edit `app/src/data/generated/nav.ts` or `app/src/data/generated/rbac.ts`; update their generation inputs and run `npm run registry` when those inputs change.
- **Files:** `app/src/components/shell/Sidebar.tsx`, `app/src/providers/SessionProvider.tsx`, `app/src/data/rbac.ts`, `app/src/routes/RequireAccess.tsx`, generated nav/RBAC sources, `app/scripts/build-registry.mjs`, `app/e2e/navigation.spec.ts`, `app/e2e/live/role-scope.spec.ts`.
- **Owner/dependencies:** RBAC/frontend engineer; Backend authorization owner.
- **Acceptance:** Owner sees neither destination and direct access remains denied; superadmin sees and opens them; tenant grant overrides behave consistently; no authorization decision relies on hiding alone.
- **Regression:** `SAL-18-owner-nav-excludes-platform-operator-destinations` and `SAL-18-direct-route-and-superadmin-access-remain-correct`.

Regression lane mapping from source §9:

| SAL-18 | `SAL-18-owner-nav-excludes-platform-operator-destinations`; `SAL-18-direct-route-and-superadmin-access-remain-correct` | Yes | Extend `role-scope` | `navFor`/`canScreen` unit matrix |

</details>

<a id="section-06"></a>

## 06 — Data provenance & demo-write policy

One repository-wide data/write policy, fixture/API selection, screen wiring and truthful data claims.

| ID | Priority | Task |
|---|---|---|
| [REM-T05](#rem-t05) | P0 | Remove fake persistence and restore repository parity |
| [REM-T18](#rem-t18) | P2 | Verify live-API and unwired-screen classifications |
| [LIVE-D04](#live-d04) | P1 | Demo records described as real server records |
| [SAL-D1](#sal-d1) | P1 | Confirm one demo-write contract |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T04](#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T06](#rem-t06) | 02 — Engineering, CI & test foundations |
| [REM-T14](#rem-t14) | 05 — Design system, navigation & localization |
| [SAL-PARITY](#sal-parity) | 14 — QA, operations, documentation & release |

### REM-T05

**Remove fake persistence and restore repository parity**

- Priority / suggested owner: P0 / Frontend data owner
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T04; SAL-PARITY; SAL-D1
- Source: REM-A / REM-B §T05; REPO findings (see coverage map); UNFINISHED §6.3; UNFINISHED §6.4; UNFINISHED §6.5; UNFINISHED §6.6; UNFINISHED §7.11; FOCUSED SAL-06

Source owner is a role, not an assigned person. Yes

Acceptance: repository tests pass; unsupported mock writes reject; production cannot silently persist only in memory; parity checks pass. Revalidate and disposition the additional historical detail in UNFINISHED §6.3. Revalidate and disposition the additional historical detail in UNFINISHED §6.4. Revalidate and disposition the additional historical detail in UNFINISHED §6.5. Revalidate and disposition the additional historical detail in UNFINISHED §6.6. Revalidate and disposition the additional historical detail in UNFINISHED §7.11. Inspect duplicate HTTP-layer selection, collection key completeness, missing/extraneous endpoint mappings and bare-array response unwrapping; test mock bulk-write refusal as well as create/update/delete. Focused SAL-06: One repository-wide policy; no contradictory tests; no unqualified temporary success; live customer and vehicle creates persist after reload and fresh session.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 — frontend data owner.
- **Depends on:** T04.
- **Primary scope:** `app/src/data/http/`, `app/src/data/repository/`, repository selection/providers, `app/src/data/http/repository.test.ts`.

**Context brief:** The mock repository resolved invoice creation when tests required explicit unsupported-operation refusal. Endpoint maps and mock/http collection sets also diverged.

**Tasks**

- [ ] Trace every repository implementation and selection path, including test, preview, development, and production builds.
- [ ] Restore `RepositoryError` with `unsupported` semantics for mock create/update/delete operations.
- [ ] Make production configuration fail explicitly rather than silently selecting mock persistence.
- [ ] Align collection keys, endpoint mappings, bare-array envelopes, and explicit `null` decisions.
- [ ] Add regression coverage for unsupported writes, operation naming, parity, and production selection.

**Verification:** from `app/`: `npm test -- src/data/http/repository.test.ts`; `npm run typecheck`; `npm run check-no-fake`; `npm run check-production-delivery`.

**Exit criteria:** repository tests pass; unsupported mock writes reject; production cannot silently persist only in memory; parity checks pass.

**Rollback:** disable the changed selection path and restore explicit refusal before addressing any dependent UI failure.

### Source finding SAL-06 — Customer and vehicle create success is temporary (Medium)

**Observed.** Add Customer and Add Vehicle show success and insert rows, but both disappear after reload.

**Current-source diagnosis.** This is the direct consequence of session-local writes in `app/src/data/repository/mock.ts` combined with generic “added” success in the registry forms. The dialogs disclose demo mode, but the outcome wording still implies persistence.

**Implementation.** Implement D1 once, then update customer/vehicle forms and all generic CRUD call sites to follow it. Rewrite the temporary in-memory create/edit/delete assertions in `app/e2e/crud-flow.spec.ts` and related specs. Replace fixed `waitForTimeout(500)` calls with observable expectations. Extend the existing live customer persistence pattern to vehicle and ensure fresh-session readback.

**Files.** `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`, `app/src/screens/registry/CustomerForm.tsx`, `app/src/screens/registry/VehicleForm.tsx`, `app/e2e/crud-flow.spec.ts`, `app/e2e/customers.spec.ts`, `app/e2e/live/customer-persistence.spec.ts`, and the proposed live write-integrity spec listed in §8.

**Owner/dependencies.** Frontend/data engineer and QA; D1; writable staging API for persistence proof.

**Acceptance.** One repository-wide policy; no contradictory tests; no unqualified temporary success; live customer and vehicle creates persist after reload and fresh session.

**Regression.** `SAL-06-fixture-create-policy-is-consistent-for-customer-and-vehicle`, `SAL-06-live-vehicle-create-reload-fresh-session`, and the existing live customer persistence scenario retained as a must-pass adjacent test.

Regression lane mapping from source §9:

| SAL-06 | `SAL-06-fixture-create-policy-is-consistent-for-customer-and-vehicle`; `SAL-06-live-vehicle-create-reload-fresh-session` | Yes | Yes | Mock repository contract tests |

</details>

### REM-T18

**Verify live-API and unwired-screen classifications**

- Priority / suggested owner: P2 / Frontend + product owners
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T06; REM-T14
- Source: REM-A / REM-B §T18; REPO findings (see coverage map)

Source owner is a role, not an assigned person. Yes, classification required

Acceptance: all 129 historical entries have current classifications; no product screen silently uses fixtures or claims unsupported provider success.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P2 — frontend + product owners.
- **Depends on:** T06, T14.
- **Primary scope:** `project-control/MASTER_REGISTRY.json`, `app/src/screens/`, repository endpoints, public/reference/external-service screens.

**Context brief:** The historical report says 129 of 441 screens are not live-API wired, classifying them as content-only, reference-only, or external-service-dependent rather than mock-only product screens.

**Tasks**

- [ ] Regenerate screen classifications and sample every category against actual runtime behavior.
- [ ] Connect any product screen incorrectly classified as content/reference/external.
- [ ] Keep honest empty/not-configured states where no backend or provider exists.
- [ ] Verify public content does not render design fixtures as operational data.
- [ ] Record external provider dependencies in `docs/gov-access/REGISTER.md` when government-related.

**Verification:** from `app/`: `npm run registry`; `npm run check-no-fake`; `npm run check-claims`; `npm test`; targeted live-API checks in T20.

**Exit criteria:** all 129 historical entries have current classifications; no product screen silently uses fixtures or claims unsupported provider success.

**Rollback:** restore honest empty/not-configured behavior and remove any misleading public claim until the real integration exists.

</details>

### LIVE-D04

**Demo records described as real server records**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D04

- /reports calls records server records and says reports use actual server data.
- /custom-reports describes preview rows as actual server rows.
- /aianalytics calls its listed conversations real.
- The global banner identifies a demo; dashboard, settings, and AI pages explicitly say no API is configured.
- Expected: each demo-derived view should identify sample data consistently. Do not imply verified server data.
- Priority: P1 for trust in operational/financial reports. Confirmed contradictory labeling; no network-level provenance check was completed.

Acceptance: Identify actual data provenance in reports, custom reports and AI analytics; sample data is labeled consistently and real-server claims appear only with verified API provenance.

- [ ] Evidence and closure disposition recorded.

### SAL-D1

**Confirm one demo-write contract**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Decision / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-D1

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: Refusal is the recommended existing-contract default. Record Product disposition; align create/update/delete/bulk behavior, all callers and old tests. Any deliberate temporary-write alternative must change the contract explicitly and label every outcome temporary demo session only, with tested disappearance after reload; no durable-success copy.

- [ ] Evidence and closure disposition recorded.

<a id="section-07"></a>

## 07 — Workshop, jobs & approvals

Appointments, arrivals, technicians, inspection, estimate decisions, repair/QC and delivery workflows.

| ID | Priority | Task |
|---|---|---|
| [FIX-004](#fix-004) | P1 | Add technician and bay assignment at check-in |
| [FIX-006](#fix-006) | P1 | Integrate canonical job-card stage filtering |
| [FIX-007](#fix-007) | P1 | Deliver job-card bulk actions or record approved exclusion |
| [FIX-008](#fix-008) | P1 | Resolve inspection measured-readings deferral |
| [FIX-009](#fix-009) | P1 | Resolve job-card total deferral |
| [FIX-010](#fix-010) | P1 | Resolve estimate validity deferral |
| [FIX-011](#fix-011) | P1 | Deliver estimate channel sending or record approved exclusion |
| [FIX-012](#fix-012) | P1 | Verify customer per-line acceptance flow |
| [BOARD-004](#board-004) | P1 | Port and verify AppointmentsCalendar |
| [BOARD-005](#board-005) | P1 | Port and verify CheckIn |
| [BOARD-006](#board-006) | P1 | Port and verify JobCards |
| [BOARD-007](#board-007) | P1 | Port and verify JobCardDetail |
| [BOARD-008](#board-008) | P1 | Port and verify Inspection |
| [BOARD-009](#board-009) | P1 | Port and verify Delivery |
| [BOARD-010](#board-010) | P1 | Port and verify Estimate |
| [BOARD-015](#board-015) | P1 | Port and verify TechMyJobs |
| [BOARD-042](#board-042) | P1 | Port and verify BookAppointment |
| [BOARD-045](#board-045) | P1 | Port and verify QualityCheck |
| [BOARD-049](#board-049) | P1 | Port and verify TechBoard |
| [BOARD-066](#board-066) | P1 | Port and verify Arrivals |
| [BOARD-028](#board-028) | P2 | Port and verify Approvals |
| [BOARD-038](#board-038) | P2 | Port and verify CustomerEstimate |
| [BOARD-043](#board-043) | P2 | Port and verify InspectionTemplates |
| [BOARD-044](#board-044) | P2 | Port and verify RepairGuide |
| [BOARD-050](#board-050) | P2 | Port and verify TechnicianProfile |
| [BOARD-063](#board-063) | P2 | Port and verify CustomerBooking |
| [BOARD-067](#board-067) | P2 | Port and verify CustomerJob |
| [LIVE-D07](#live-d07) | P2 | Inconsistent demo technician workload |
| [API-002](#api-002) | P1 | Reception arrival queue |
| [API-003](#api-003) | P1 | Job hold tracking |
| [API-004](#api-004) | P1 | Staff-side customer approval context |
| [API-043](#api-043) | P2 | Selected-job workshop navigation |
| [API-044](#api-044) | P2 | Replaced-part registration and job histories |
| [SAL-D2](#sal-d2) | P1 | Decide estimate approval eligibility across layers |
| [SAL-08](#sal-08) | P2 | Dashboard and Job Cards status data disagree (Medium) |
| [SAL-11](#sal-11) | P1 | Draft estimates expose approval actions (Medium) |
| [SAL-12](#sal-12) | P2 | Customer approval shows work without an estimate (Medium) |
| [SAL-22](#sal-22) | P3 | Empty job-card sections use filter copy (Low) |
| [SAL-23](#sal-23) | P3 | Arabic mobile Job Cards placeholder remains English (Low) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T03](#rem-t03) | 02 — Engineering, CI & test foundations |
| [REM-T04](#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T07](#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T13](#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](#set-001) | 05 — Design system, navigation & localization |
| [SET-002](#set-002) | 05 — Design system, navigation & localization |
| [SET-004](#set-004) | 05 — Design system, navigation & localization |
| [SET-006](#set-006) | 05 — Design system, navigation & localization |
| [SET-007](#set-007) | 05 — Design system, navigation & localization |
| [SET-010](#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](#board-077) | 05 — Design system, navigation & localization |
| [SAL-PARITY](#sal-parity) | 14 — QA, operations, documentation & release |

### FIX-004

**Add technician and bay assignment at check-in**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-004

Acceptance: Inspect existing job-assignment contract and permission; valid selection persists and survives reload; invalid and unauthorized assignment fails safely.

- [ ] Evidence and closure disposition recorded.

### FIX-006

**Integrate canonical job-card stage filtering**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-006

Acceptance: Resolve competing strips; one stage filter supplies correct counts and reads/writes the URL; associated tests pass.

- [ ] Evidence and closure disposition recorded.

### FIX-007

**Deliver job-card bulk actions or record approved exclusion**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-007

Acceptance: Define action set; deliver row selection, permission checks and partial-failure feedback with persistence, or record approved exclusion.

- [ ] Evidence and closure disposition recorded.

### FIX-008

**Resolve inspection measured-readings deferral**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-008

Acceptance: Inspect the implementation commit and board, define required readings and source; deliver real data with units and missing-state behavior, or record approved exclusion.

- [ ] Evidence and closure disposition recorded.

### FIX-009

**Resolve job-card total deferral**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-009

Acceptance: Define authoritative total calculation/currency and source; render correct real totals with missing-state handling, or record approved exclusion.

- [ ] Evidence and closure disposition recorded.

### FIX-010

**Resolve estimate validity deferral**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T00
- Source: DESIGN; OLD-TASKS FIX-010

Acceptance: Define expiry source and date/time interpretation; render correct validity and missing-state behavior, or record approved exclusion.

- [ ] Evidence and closure disposition recorded.

### FIX-011

**Deliver estimate channel sending or record approved exclusion**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-011

Acceptance: Verify real WhatsApp/SMS delivery and failure/retry feedback for agreed channels, or record approved exclusion.

- [ ] Evidence and closure disposition recorded.

### FIX-012

**Verify customer per-line acceptance flow**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-012

Acceptance: Verify acceptedLineIds persists, staff/customer links reach the correct flow, and approval permissions and failure behavior are correct.

- [ ] Evidence and closure disposition recorded.

### BOARD-004

**Port and verify AppointmentsCalendar**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-004

Candidate: `AppointmentCalendar` `/appointment-calendar`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-005

**Port and verify CheckIn**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-004; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-005

Candidate: `WorkshopCheckIn` `/workshop-check-in`. Identity: counterpart reported. Historical report: Implementation reported; required follow-up open.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-006

**Port and verify JobCards**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-006; FIX-007; FIX-009; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-006

Candidate: `JobCards` `/job-cards`. Identity: counterpart reported. Historical report: Implementation reported; verification pending.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-007

**Port and verify JobCardDetail**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-007

Candidate: `JobCardDetail` `/job-card-detail`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-008

**Port and verify Inspection**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-008; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-008

Candidate: `WorkshopInspection` `/workshop-inspection`. Identity: counterpart reported. Historical report: Implementation reported; verification pending.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-009

**Port and verify Delivery**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-009

Candidate: `WorkshopDelivery` `/workshop-delivery`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-010

**Port and verify Estimate**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-010; FIX-011; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-010

Candidate: `WorkshopEstimate` + `EstimateDetail`. Identity: counterpart reported. Historical report: Implementation reported; verification pending.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-015

**Port and verify TechMyJobs**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-015

Candidate: `Technician-Portal-My-Jobs`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-042

**Port and verify BookAppointment**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-042

Candidate: `Appointments` `/appointments`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-045

**Port and verify QualityCheck**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-045

Candidate: `WorkshopQC` `/workshop-qc`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-049

**Port and verify TechBoard**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-049

Candidate: `Service-Bay-Dashboard`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-066

**Port and verify Arrivals**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-066

Candidate: appointments. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-028

**Port and verify Approvals**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-028

Candidate: `ApprovalInbox` `/approval-inbox`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-038

**Port and verify CustomerEstimate**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-012; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-038

Candidate: `EstimateApproval` `/estimate-approval`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-043

**Port and verify InspectionTemplates**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-043

Candidate: `Service-Templates`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-044

**Port and verify RepairGuide**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-044

Candidate: `TechnicianKB` `/technician-kb`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-050

**Port and verify TechnicianProfile**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-050

Candidate: `Technician-Portal-Profile`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-063

**Port and verify CustomerBooking**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-063

Candidate: `CustomerApp.Appointments`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-067

**Port and verify CustomerJob**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-067

Candidate: customer-app. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### LIVE-D07

**Inconsistent demo technician workload**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D07

- /technicians lists active jobs of 5, 3, 4, and 2 (14 total).
- /operational-reports repeats those values, but has only 5 total job cards and an average of 1.3 jobs per technician.
- /technician-schedule adds three technicians absent from the four-person directory to carry the listed appointments.
- Expected: one coherent demonstration data set, or clearly explained differences in scope.
- Priority: P2. Confirmed inconsistent presentation; assignment rules were not tested.

Acceptance: Reconcile technician directory, schedule and report fixtures with actual assignments and identical scopes; workload sums and averages agree or explain differing scope.

- [ ] Evidence and closure disposition recorded.

### API-002

**Reception arrival queue**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /reception-queue. Related board tasks (coordinate; identity must be confirmed): BOARD-066.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-003

**Job hold tracking**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /blocked-work. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-004

**Staff-side customer approval context**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /customer-approval. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Keep /customer-approval staff-side and /estimate-approval customer-side identities distinct; check linked-estimate access, OTP and signature requirements.

- [ ] Evidence and closure disposition recorded.

### API-043

**Selected-job workshop navigation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /dashboard; /workshop-check-in; /workshop-inspection; /workshop-estimate; /workshop-qc; /workshop-delivery. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Pass an explicit permitted job ID; preserve read-only/wrong-stage protections; never silently choose the first job for writes.

- [ ] Evidence and closure disposition recorded.

### API-044

**Replaced-part registration and job histories**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /job-card-detail. Related board tasks (coordinate; identity must be confirmed): BOARD-007.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### SAL-D2

**Decide estimate approval eligibility across layers**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Decision / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-D2

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: Resolve the current draft→approved contract against the proposed sent-only rule. Record Product decision and update contract/API/inbox/detail/fixtures/tests consistently; no claim that hiding controls enforces the server lifecycle.

- [ ] Evidence and closure disposition recorded.

### SAL-08

**Dashboard and Job Cards status data disagree (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; REM-T05
- Source: FOCUSED SAL-08

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 2. Source severity: Medium.

Acceptance: The same job shows the same canonical status on Dashboard, Job Cards, and detail before and after a transition; aggregate counts reconcile to the same scope.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** Dashboard showed active jobs at Check-In while Job Cards showed other stages. Current `app/src/screens/dashboard/OperationalDashboard.tsx` and `app/src/screens/workshop/JobCards.tsx` both read `jobs`, but dashboard aggregation uses `app/src/screens/dashboard/kpis.tsx` and workshop display uses `app/src/screens/workshop/stages.ts`. Aggregation/vocabulary drift or a stale deployed artifact is a hypothesis, not yet a proven entity mismatch.
- **Fix:** Capture the same job’s ID/code, raw `st`, raw `stage`, and displayed label on both routes. Reuse one query/selectors and one stage vocabulary; do not fix aggregate labels alone. If pagination causes disagreement, use a server-backed aggregate rather than treating page 1 as the organization total.
- **Files:** The four files above, `app/src/data/useCollection.ts`, and `app/e2e/live/workshop-stage.spec.ts`.
- **Owner/dependencies:** Workshop/dashboard engineer; Backend if aggregate endpoint/pagination is implicated.
- **Acceptance:** The same job shows the same canonical status on Dashboard, Job Cards, and detail before and after a transition; aggregate counts reconcile to the same scope.
- **Regression:** `SAL-08-same-job-status-matches-dashboard-list-and-detail` and `SAL-08-live-stage-transition-updates-all-views`.

Regression lane mapping from source §9:

| SAL-08 | `SAL-08-same-job-status-matches-dashboard-list-and-detail`; `SAL-08-live-stage-transition-updates-all-views` | Yes | Yes | Shared selector/stage unit tests |

</details>

### SAL-11

**Draft estimates expose approval actions (Medium)**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; REM-T05; SAL-D2
- Source: FOCUSED SAL-11

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 2. Source severity: Medium.

Acceptance: Draft has no Approve/Decline in inbox/detail under the recommended policy; submitted eligible work does; direct API draft approval is refused; final states stay read-only; no fixture write is represented as success.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/workshop/ApprovalInbox.tsx` includes every non-approved/non-rejected estimate; `app/src/screens/workshop/EstimateDetail.tsx` permits anything not decided. The shared contract and existing server test currently allow draft approval, so this requires D2 rather than a button-only change.
- **Fix:** Encode the approved eligibility rule in the contract/shared helper and mirror it in inbox, detail, server approve/reject routes, and tests. Under the recommended policy, only `sent` is actionable; drafts require submit/send; approved/rejected remain read-only; expired estimates follow the contract.
- **Files:** Both screens, `packages/contract/src/entities/estimate.ts`, `packages/contract/src/rules/transitions.ts` if helper exposure changes, `server/src/routes/estimates.ts`, `server/tests/estimate-lifecycle.test.ts`, `app/e2e/estimates.spec.ts`, `app/e2e/customer-estimate-approval.spec.ts`.
- **Owner/dependencies:** Full-stack workflow engineer; Product approval of D2; Backend/QA.
- **Acceptance:** Draft has no Approve/Decline in inbox/detail under the recommended policy; submitted eligible work does; direct API draft approval is refused; final states stay read-only; no fixture write is represented as success.
- **Regression:** `SAL-11-draft-estimate-is-not-actionable-in-inbox-or-detail`, `SAL-11-sent-estimate-is-actionable`, and `SAL-11-direct-draft-approval-is-refused-without-state-change`.

Regression lane mapping from source §9:

| SAL-11 | `SAL-11-draft-estimate-is-not-actionable-in-inbox-or-detail`; `SAL-11-sent-estimate-is-actionable`; `SAL-11-direct-draft-approval-is-refused-without-state-change` | Yes | Eligible transition only | Contract + direct API lifecycle tests |

</details>

### SAL-12

**Customer approval shows work without an estimate (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; REM-T05
- Source: FOCUSED SAL-12

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 2. Source severity: Medium.

Acceptance: Missing ID produces only a clear recovery message; no fixture business detail leaks; valid ID still renders exact server lines/totals; invalid ID is not treated as valid.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `/customer-approval` without `?estimate=` presents generic recommended work while saying no estimate is attached. `app/src/screens/workshop/CustomerApproval.tsx` deliberately retains this legacy branch using `approvalLines` fixtures.
- **Fix:** Replace the no-ID branch with one missing/invalid-link state: no customer, vehicle, generic work lines, totals, or approval controls. Keep valid estimate preview and OTP boundary behavior unchanged. Rewrite existing tests that currently pin generic lines; do not weaken valid-link coverage.
- **Files:** `app/src/screens/workshop/CustomerApproval.tsx`, `app/e2e/customer-estimate-approval.spec.ts`, `app/e2e/live/estimate-approval.spec.ts`, and the workshop approval-gap unit test referenced by the screen comment, located during implementation.
- **Owner/dependencies:** Workshop frontend engineer; QA; Backend only if valid-link errors are ambiguous.
- **Acceptance:** Missing ID produces only a clear recovery message; no fixture business detail leaks; valid ID still renders exact server lines/totals; invalid ID is not treated as valid.
- **Regression:** `SAL-12-missing-estimate-renders-only-missing-link-state` and `SAL-12-valid-estimate-preview-remains-intact`.

Regression lane mapping from source §9:

| SAL-12 | `SAL-12-missing-estimate-renders-only-missing-link-state`; `SAL-12-valid-estimate-preview-remains-intact` | Yes | Valid link only | Estimate lookup/error unit cases |

</details>

### SAL-22

**Empty job-card sections use filter copy (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-22

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: Empty detail sections explain the actual empty resource; filtered lists still use filter copy; no invented notes/work items are introduced to make the state disappear.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** Deployed Work items and Technician notes say “Nothing matches the current filters” with no filter active. `app/src/components/ui/States.tsx` uses that as EmptyState’s default. Current `app/src/screens/workshop/JobDetail.tsx` instead has Parts Used copy and passes demo comments to `app/src/components/ui/Comments.tsx`; therefore the exact deployed component must be located before editing.
- **Fix:** Pass explicit no-filter copy for each empty section, e.g. no work items and no technician notes. Add an optional localized empty state to Comments only if the current component needs it. Retain filter-specific copy only when filters are active; do not change the shared default blindly for every screen.
- **Files:** `app/src/screens/workshop/JobDetail.tsx`, `app/src/components/ui/Comments.tsx`, `app/src/components/ui/States.tsx`, and the exact release-SHA component found during reproduction.
- **Owner/dependencies:** Workshop frontend engineer; Arabic reviewer.
- **Acceptance:** Empty detail sections explain the actual empty resource; filtered lists still use filter copy; no invented notes/work items are introduced to make the state disappear.
- **Regression:** `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource` and `SAL-22-filtered-empty-copy-remains-filter-specific`.

Regression lane mapping from source §9:

| SAL-22 | `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource`; `SAL-22-filtered-empty-copy-remains-filter-specific` | Yes | Optional detail smoke | Comments/EmptyState unit tests |

</details>

### SAL-23

**Arabic mobile Job Cards placeholder remains English (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-23

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: Arabic placeholder and accessible name are Arabic; `lang=ar`, `dir=rtl`, document width remains 390 px with no horizontal overflow; drawer opens; search still filters.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** At 390 × 844 Arabic/RTL, deployed placeholder is “Card number, plate or customer”. Current `app/src/screens/workshop/JobCards.tsx` uses `t('Search job cards...')`, and `app/src/data/ar-overrides-2.ts` contains its Arabic translation. The deployed literal was not found in current `app`; this may be deployed-only or come from another release component.
- **Fix:** Reproduce against release/current and update the actual owner of the literal. Reuse the translated current key if behavior is equivalent; otherwise add both English and Arabic strings through the normal catalog. Do not translate only placeholder text while leaving its accessible label English.
- **Files:** `app/src/screens/workshop/JobCards.tsx`, `app/src/data/ar-overrides-2.ts`, generated Arabic catalogs only through their source process, `app/e2e/rtl.spec.ts`, `app/e2e/rtl-layout.spec.ts`.
- **Owner/dependencies:** Frontend localization engineer; Arabic reviewer; release parity check.
- **Acceptance:** Arabic placeholder and accessible name are Arabic; `lang=ar`, `dir=rtl`, document width remains 390 px with no horizontal overflow; drawer opens; search still filters.
- **Regression:** `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout`.

---

Regression lane mapping from source §9:

| SAL-23 | `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout` | Desktop + mobile projects | Arabic deploy smoke | Translation catalog gates |

</details>

<a id="section-08"></a>

## 08 — Customers, vehicles & CRM

Authentication/onboarding, customer and vehicle records, fleet relationships, leads, feedback and communications.

| ID | Priority | Task |
|---|---|---|
| [FIX-013](#fix-013) | P1 | Resolve onboarding submission contract |
| [BOARD-001](#board-001) | P2 | Port and verify SignIn |
| [BOARD-002](#board-002) | P2 | Port and verify VerifyCode |
| [BOARD-003](#board-003) | P2 | Port and verify WorkshopSetup |
| [BOARD-011](#board-011) | P2 | Port and verify Customers |
| [BOARD-012](#board-012) | P2 | Port and verify CustomerProfile |
| [BOARD-013](#board-013) | P2 | Port and verify Vehicles |
| [BOARD-014](#board-014) | P2 | Port and verify VehicleProfile |
| [BOARD-029](#board-029) | P2 | Port and verify Reviews |
| [BOARD-030](#board-030) | P2 | Port and verify Campaigns |
| [BOARD-037](#board-037) | P2 | Port and verify CustomerHome |
| [BOARD-048](#board-048) | P2 | Port and verify NewCustomer |
| [BOARD-056](#board-056) | P2 | Port and verify FleetPortal |
| [BOARD-057](#board-057) | P2 | Port and verify FleetAccount |
| [BOARD-058](#board-058) | P2 | Port and verify Inbox |
| [BOARD-059](#board-059) | P2 | Port and verify CallScreen |
| [BOARD-060](#board-060) | P2 | Port and verify NotificationSettings |
| [BOARD-074](#board-074) | P2 | Port and verify FleetPlan |
| [LIVE-D09](#live-d09) | P3 | CRM calendar opens on an old month |
| [API-005](#api-005) | P1 | Customer feedback save |
| [API-009](#api-009) | P1 | Manual call logging and telephony disposition |
| [SAL-02](#sal-02) | P1 | Lead creation throws after a success toast (High) |
| [SAL-03](#sal-03) | P1 | Convert to Opportunity is a silent no-op (High) |
| [SAL-05](#sal-05) | P2 | Seeded customer and vehicle edits fail with missing IDs (Medium) |
| [SAL-17](#sal-17) | P2 | Registration consent has no legal links (Medium) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T03](#rem-t03) | 02 — Engineering, CI & test foundations |
| [REM-T04](#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T07](#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T13](#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](#set-001) | 05 — Design system, navigation & localization |
| [SET-002](#set-002) | 05 — Design system, navigation & localization |
| [SET-004](#set-004) | 05 — Design system, navigation & localization |
| [SET-006](#set-006) | 05 — Design system, navigation & localization |
| [SET-007](#set-007) | 05 — Design system, navigation & localization |
| [SET-010](#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](#board-077) | 05 — Design system, navigation & localization |
| [SAL-PARITY](#sal-parity) | 14 — QA, operations, documentation & release |
| [SAL-D1](#sal-d1) | 06 — Data provenance & demo-write policy |

### FIX-013

**Resolve onboarding submission contract**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-013

Acceptance: Agree complete versus partial submission; collect required representative/legal/address/license fields as applicable; payload validates and persists with recoverable errors.

- [ ] Evidence and closure disposition recorded.

### BOARD-001

**Port and verify SignIn**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-001

Candidate: `Login` `/login`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-002

**Port and verify VerifyCode**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-002

Candidate: `OTPVerification` `/otpverification`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-003

**Port and verify WorkshopSetup**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-013; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-003

Candidate: `Onboarding` `/onboarding`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-011

**Port and verify Customers**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-011

Candidate: `Customers` `/customers`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-012

**Port and verify CustomerProfile**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-012

Candidate: `CustomerDetail` `/customer-detail`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-013

**Port and verify Vehicles**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-013

Candidate: `Vehicles` `/vehicles`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-014

**Port and verify VehicleProfile**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-014

Candidate: `VehicleDetail` `/vehicle-detail`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-029

**Port and verify Reviews**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-029

Candidate: `Customer-Reviews-Ratings`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-030

**Port and verify Campaigns**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-030

Candidate: `Campaigns` `/campaigns`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-037

**Port and verify CustomerHome**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-037

Candidate: `CustomerApp.Home` `/customer-app/home`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-048

**Port and verify NewCustomer**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-048

Candidate: `Customers` (create form). Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-056

**Port and verify FleetPortal**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-056

Candidate: `FleetManagement`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-057

**Port and verify FleetAccount**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-057

Candidate: `FleetContract`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-058

**Port and verify Inbox**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-058

Candidate: `CallCenter` `/call-center`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-059

**Port and verify CallScreen**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-059

Candidate: `CallCenter` `/call-center`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-060

**Port and verify NotificationSettings**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-060

Candidate: `Notifications`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-074

**Port and verify FleetPlan**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-074

Candidate: fleet. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### LIVE-D09

**CRM calendar opens on an old month**

- Priority / suggested owner: P3 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D09

- /crmcalendar opens on July 2026 on 11 November 2026.
- Expected: current month or an explicit indication that the demo is pinned to sample dates.
- Priority: P3. Could be intentional demo behavior; calendar navigation was not tested.

Acceptance: Confirm intended calendar date policy; default to current month or prominently disclose pinned demo period. Verify next/previous navigation and timezone boundary behavior.

- [ ] Evidence and closure disposition recorded.

### API-005

**Customer feedback save**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18; SAL-PARITY; SAL-D1
- Source: LIVE unavailable-feature table and page inventory; FOCUSED SAL-04

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /customer-feedback. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Focused SAL-04: Fixture mode shows an error, retains a non-success state, and never claims recording. Live success appears only after the API accepts the write and the record can be read back after reload/fresh session. Category ratings and comments retain the documented serialization.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>



### Source finding SAL-04 — Feedback claims recording but resets after reload (High)

**Observed.** A five-star submission shows “Your rating has been recorded” although reload restores an empty form and there is no writable API.

**Current-source diagnosis.** `app/src/screens/registry/CustomerFeedback.tsx` sets `submitted` only after `useCreate('feedback')` resolves. The mutable fixture repository currently resolves locally, so the durable-success copy is misleading. The screen comment says fixture submission refuses, demonstrating the same contract drift as D1.

**Implementation.**

1. Apply D1 centrally. Under the recommended policy, `useCreate('feedback')` rejects and the existing error path displays the localized no-API refusal.
2. Do not set `submitted` on refusal. Never show “recorded” for a temporary/local-only mutation.
3. If Product selects the temporary alternative, replace the success panel with explicit temporary-session wording and do not call it recorded; the recommended policy remains refusal.
4. In the writable lane, create isolated feedback tied to a generated completed job/customer where required, then prove it through an authorized readback after reload/fresh session. Do not contact a customer or send a message.

**Files.** `app/src/screens/registry/CustomerFeedback.tsx`, `app/src/screens/registry/writes.tsx`, `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`, `app/e2e/crm-lead-conversion.spec.ts`, and the feedback route/tests if writable readback exposes a contract gap.

**Acceptance.** Fixture mode shows an error, retains a non-success state, and never claims recording. Live success appears only after the API accepts the write and the record can be read back after reload/fresh session. Category ratings and comments retain the documented serialization.

**Regression.** `SAL-04-fixture-feedback-refusal-never-claims-recorded` and `SAL-04-live-feedback-success-requires-reload-persistence`.

Regression lane mapping from source §9:

| SAL-04 | `SAL-04-fixture-feedback-refusal-never-claims-recorded`; `SAL-04-live-feedback-success-requires-reload-persistence` | Yes | Yes | Feedback API readback if needed |

</details>

### API-009

**Manual call logging and telephony disposition**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /call-center. Related board tasks (coordinate; identity must be confirmed): BOARD-058, BOARD-059.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### SAL-02

**Lead creation throws after a success toast (High)**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D1
- Source: FOCUSED SAL-02

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 1. Source severity: High.

Acceptance: A complete valid lead either returns an honest fixture refusal or renders as a coherent row; success and runtime failure never coexist; all rendered enum values are known and localized; live creation persists.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

**Observed.** A valid lead produces “Lead added” and then “Cannot read properties of undefined (reading replace)” with the global error boundary.

**Current-source hypothesis.** `app/src/screens/crm/LeadFormModal.tsx` awaits create, shows the toast, and closes; `app/src/screens/crm/pipeline.tsx` immediately renders the created row. `app/src/screens/crm/shared.tsx` calls `value.replace` in `Tone`, so a missing or invalid display value is a plausible crash point. The deployed stack was not captured, so this remains a hypothesis until reproduced.

**Implementation.**

1. Capture the exact undefined field and determine whether it is omitted by the form, mock repository, or API presenter.
2. Normalize lead stage/status/source values at the repository boundary using the contract vocabulary. Keep display components defensive as secondary protection, with an intentional fallback rather than an exception.
3. Make success contingent on a completed accepted write. Under D1 refusal, show no “Lead added” toast and insert no row.
4. Verify English/Arabic and desktop/mobile pipeline rendering. Add live create/reload/fresh-session coverage.

**Files.** `app/src/screens/crm/LeadFormModal.tsx`, `app/src/screens/crm/pipeline.tsx`, `app/src/screens/crm/shared.tsx`, `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`, and the lead presenter/route reached through `app/src/data/repository` if live normalization is implicated.

**Acceptance.** A complete valid lead either returns an honest fixture refusal or renders as a coherent row; success and runtime failure never coexist; all rendered enum values are known and localized; live creation persists.

**Regression.** `SAL-02-created-lead-row-has-normalized-display-values` (unit), `SAL-02-lead-create-never-combines-success-and-pageerror` (fixture), and `SAL-02-live-lead-create-reload` (writable).

Regression lane mapping from source §9:

| SAL-02 | `SAL-02-created-lead-row-has-normalized-display-values`; `SAL-02-lead-create-never-combines-success-and-pageerror`; `SAL-02-live-lead-create-reload` | Yes | Yes | Lead row normalization unit |

</details>

### SAL-03

**Convert to Opportunity is a silent no-op (High)**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D1
- Source: FOCUSED SAL-03

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 1. Source severity: High.

Acceptance: Every click produces an observable result. Fixture mode refuses honestly; writable mode creates exactly one opportunity and persists the converted lead after reload/fresh session; repeat conversion is idempotent or returns the existing result without duplication.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

**Observed.** On Tariq Al-Dosari’s lead, conversion leaves stage, content, and URL unchanged and provides no status or error.

**Parity note and source direction.** Current `app/src/screens/crm/LeadDetail.tsx` opens `app/src/screens/crm/ConvertLeadModal.tsx`; `app/src/screens/crm/api.ts` posts `crm/leads/:id/convert` and refuses fixture mode. The modal invalidates lead/opportunity queries, shows success, and navigates only after the request resolves. This differs from the deployed no-op and may already be newer correct behavior.

**Implementation.**

1. Reproduce against the release SHA and current branch. If current behavior already opens a modal and reports fixture refusal, treat deployment parity as the first fix rather than replacing the modal.
2. Keep the action unavailable on converted leads. While pending, prevent duplicate submission and expose progress.
3. Fixture acceptance is an explicit localized refusal, unchanged lead stage, no success toast, and no opportunities navigation.
4. Writable acceptance is one transaction: one opportunity, converted lead, query refresh, and navigation to the new opportunity/list. Repeating the request or double-clicking must not create a duplicate.
5. Confirm the server’s idempotency behavior with an API regression; do not infer it solely from a toast.

**Files.** `app/src/screens/crm/LeadDetail.tsx`, `app/src/screens/crm/ConvertLeadModal.tsx`, `app/src/screens/crm/api.ts`, the CRM conversion route and its existing server tests (locate from the `crm/leads/:id/convert` registration during reproduction), and `app/e2e/crm-lead-conversion.spec.ts`.

**Acceptance.** Every click produces an observable result. Fixture mode refuses honestly; writable mode creates exactly one opportunity and persists the converted lead after reload/fresh session; repeat conversion is idempotent or returns the existing result without duplication.

**Regression.** `SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change`, `SAL-03-live-conversion-creates-one-opportunity-and-persists`, and `SAL-03-conversion-repeat-does-not-duplicate` (server/writable).

Regression lane mapping from source §9:

| SAL-03 | `SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change`; `SAL-03-live-conversion-creates-one-opportunity-and-persists`; `SAL-03-conversion-repeat-does-not-duplicate` | Yes | Yes | Conversion transaction/idempotency API test |

</details>

### SAL-05

**Seeded customer and vehicle edits fail with missing IDs (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D1
- Source: FOCUSED SAL-05

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 1. Source severity: Medium.

Acceptance: Fixture users see a product-level demo refusal/disabled explanation; no implementation-only ID error. Live unchanged and changed edits succeed with a valid server ID, persist after reload, and stale versions are rejected without overwriting newer data.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

**Observed.** Saving unchanged Ahmed Al-Rashid and vehicle RUH 4821 records produces “This record has no id, so it cannot be saved”.

**Current-source diagnosis.** `app/src/screens/registry/CustomerForm.tsx` and `app/src/screens/registry/VehicleForm.tsx` require `rowId`; generated rows in `app/src/data/generated/tables.ts` lack usable persistence IDs. This is an honest low-level guard surfacing in the wrong vocabulary.

**Implementation.** Apply D1 before the row-ID guard leaks: disable/refuse fixture edit with “demo data; saving needs the API”, not “record has no id”. Keep the low-level guard as defence in depth. Do not invent production ULIDs for generated fixtures merely to simulate persistence. Live edit must use the server `_id`/ULID and verify version conflicts still refuse safely.

**Files.** The two forms above, `app/src/screens/registry/writes.tsx`, `app/src/data/generated/tables.ts` (read-only evidence; do not hand-edit generated output), `app/src/data/repository/mock.ts`, and existing customer/vehicle E2E specs.

**Owner/dependencies.** Frontend/data engineer; D1; Backend only for live edit/readback issues.

**Acceptance.** Fixture users see a product-level demo refusal/disabled explanation; no implementation-only ID error. Live unchanged and changed edits succeed with a valid server ID, persist after reload, and stale versions are rejected without overwriting newer data.

**Regression.** `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy` and `SAL-05-live-customer-vehicle-edit-persists-by-server-id`.

Regression lane mapping from source §9:

| SAL-05 | `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy`; `SAL-05-live-customer-vehicle-edit-persists-by-server-id` | Yes | Yes | Optimistic-version edit coverage |

</details>

### SAL-17

**Registration consent has no legal links (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-17

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: Both legal links are keyboard accessible and navigate to the named documents; consent remains required; clicking a link does not check the box; no nested interactive control.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/auth/Register.tsx` uses a single checkbox/button label containing “I agree to the Terms & Privacy Policy” without links; `app/src/screens/auth/CustomerRegister.tsx` has the same pattern.
- **Fix:** Separate the checkbox control and its accessible label from real links to `/terms-conditions` and `/privacy-policy`. Link activation must not toggle consent. Preserve required validation, keyboard order, Arabic/RTL, and both registration flows where applicable.
- **Files:** Both registration screens, localization catalogs, `app/e2e/auth.spec.ts`, and the proposed Batch 3 regression spec.
- **Owner/dependencies:** Auth/accessibility engineer; Legal only if wording changes beyond adding links.
- **Acceptance:** Both legal links are keyboard accessible and navigate to the named documents; consent remains required; clicking a link does not check the box; no nested interactive control.
- **Regression:** `SAL-17-staff-and-customer-registration-expose-working-legal-links`.

Regression lane mapping from source §9:

| SAL-17 | `SAL-17-staff-and-customer-registration-expose-working-legal-links` | Yes | Deploy smoke | Validation/keyboard unit if present |

</details>

<a id="section-09"></a>

## 09 — Inventory, procurement & suppliers

Parts requests/quotes, purchase orders, receiving, stock movement and supplier communications/performance.

| ID | Priority | Task |
|---|---|---|
| [BOARD-016](#board-016) | P2 | Port and verify Inventory |
| [BOARD-017](#board-017) | P2 | Port and verify PartsQuotes |
| [BOARD-018](#board-018) | P2 | Port and verify PurchaseOrder |
| [BOARD-019](#board-019) | P2 | Port and verify Suppliers |
| [BOARD-020](#board-020) | P2 | Port and verify SupplierBills |
| [BOARD-051](#board-051) | P2 | Port and verify PartsRequest |
| [BOARD-069](#board-069) | P2 | Port and verify PartDetail |
| [BOARD-070](#board-070) | P2 | Port and verify GoodsReceipt |
| [LIVE-D10](#live-d10) | P2 | Supplier performance has no visible supporting records |
| [API-031](#api-031) | P2 | Supplier messaging |
| [API-041](#api-041) | P2 | Inventory movement ledger |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T04](#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T13](#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](#set-001) | 05 — Design system, navigation & localization |
| [SET-002](#set-002) | 05 — Design system, navigation & localization |
| [SET-004](#set-004) | 05 — Design system, navigation & localization |
| [SET-006](#set-006) | 05 — Design system, navigation & localization |
| [SET-007](#set-007) | 05 — Design system, navigation & localization |
| [SET-010](#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](#board-077) | 05 — Design system, navigation & localization |

### BOARD-016

**Port and verify Inventory**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-016

Candidate: `Inventory` `/inventory`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-017

**Port and verify PartsQuotes**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-017

Candidate: `PartsNetwork.Quotations`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-018

**Port and verify PurchaseOrder**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-018

Candidate: `PurchaseOrder` `/purchase-order`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-019

**Port and verify Suppliers**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-019

Candidate: `Suppliers` `/suppliers`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-020

**Port and verify SupplierBills**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-020

Candidate: `Accounts-Payable` `/accounts-payable`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-051

**Port and verify PartsRequest**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-051

Candidate: `PartsNetwork.SendRequest`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-069

**Port and verify PartDetail**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-069

Candidate: inventory. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-070

**Port and verify GoodsReceipt**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-070

Candidate: purchasing. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### LIVE-D10

**Supplier performance has no visible supporting records**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D10

- /supplier-portal shows no orders/deliveries, zero revenue, and 0.0 rating, yet 2.4-day average delivery, 96% on-time rate, and 98% fulfillment.
- Expected: explain sample metrics or show unavailable rather than unsupported performance claims.
- Priority: P2. No conclusion about hidden historical data is possible from this view alone.

Acceptance: Trace supplier metrics to supporting records; distinguish explained historical/sample metrics from unavailable data; empty-state metrics do not imply unsupported performance.

- [ ] Evidence and closure disposition recorded.

### API-031

**Supplier messaging**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /supplier-portal. Related board tasks (coordinate; identity must be confirmed): BOARD-019.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-041

**Inventory movement ledger**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /inventory-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

<a id="section-10"></a>

## 10 — Finance, dashboards & reporting

Invoices/payments, claims, bank matching, accounting, dashboard reconciliation and report/export correctness.

| ID | Priority | Task |
|---|---|---|
| [BOARD-040](#board-040) | P1 | Port and verify Main |
| [BOARD-041](#board-041) | P1 | Port and verify Dashboard |
| [BOARD-021](#board-021) | P2 | Port and verify Invoices |
| [BOARD-022](#board-022) | P2 | Port and verify InvoiceDetail |
| [BOARD-023](#board-023) | P2 | Port and verify Receivables |
| [BOARD-024](#board-024) | P2 | Port and verify Expenses |
| [BOARD-025](#board-025) | P2 | Port and verify BankRecon |
| [BOARD-046](#board-046) | P2 | Port and verify Quotes |
| [BOARD-047](#board-047) | P2 | Port and verify QuoteNew |
| [BOARD-052](#board-052) | P2 | Port and verify RecordPayment |
| [BOARD-053](#board-053) | P2 | Port and verify ProfitLoss |
| [BOARD-071](#board-071) | P2 | Port and verify DailyClose |
| [BOARD-026](#board-026) | P2 | Port and verify ReportsHome |
| [BOARD-027](#board-027) | P2 | Port and verify Claims |
| [BOARD-054](#board-054) | P2 | Port and verify ReportExport |
| [BOARD-055](#board-055) | P2 | Port and verify ClaimDetail |
| [BOARD-064](#board-064) | P2 | Port and verify CustomerPay |
| [BOARD-068](#board-068) | P2 | Port and verify RevenueReport |
| [BOARD-072](#board-072) | P2 | Port and verify ClaimSubmit |
| [BOARD-073](#board-073) | P2 | Port and verify ClaimSettlement |
| [BOARD-075](#board-075) | P2 | Port and verify FleetInvoice |
| [LIVE-D01](#live-d01) | P2 | Job counts formatted as currency |
| [LIVE-D02](#live-d02) | P2 | Active-job totals disagree |
| [LIVE-D03](#live-d03) | P2 | Rejected expense included in approved/pending breakdown |
| [LIVE-D11](#live-d11) | P2 | Receipt and invoice demonstration records disagree |
| [API-001](#api-001) | P1 | Dashboard live KPIs |
| [API-008](#api-008) | P1 | Bank import and matching |
| [API-022](#api-022) | P2 | Vehicle cost aggregation |
| [API-023](#api-023) | P2 | Insurance reporting |
| [API-024](#api-024) | P2 | Loan reporting |
| [API-032](#api-032) | P2 | Financial statement export |
| [API-033](#api-033) | P2 | Financial report export |
| [API-034](#api-034) | P2 | Executive report export |
| [API-035](#api-035) | P2 | Operational report export |
| [API-036](#api-036) | P2 | BI export |
| [API-037](#api-037) | P2 | Saved custom report definitions |
| [API-038](#api-038) | P2 | Sales period/paid/balance aggregation |
| [API-039](#api-039) | P2 | Tax return aggregation and net/VAT values |
| [API-040](#api-040) | P2 | Workshop trend/QC/bay aggregation |
| [API-045](#api-045) | P2 | Report analytics period aggregation |
| [SAL-07](#sal-07) | P1 | Paid invoices expose payment and cancellation (Medium) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T04](#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T13](#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](#set-001) | 05 — Design system, navigation & localization |
| [SET-002](#set-002) | 05 — Design system, navigation & localization |
| [SET-003](#set-003) | 05 — Design system, navigation & localization |
| [SET-004](#set-004) | 05 — Design system, navigation & localization |
| [SET-006](#set-006) | 05 — Design system, navigation & localization |
| [SET-007](#set-007) | 05 — Design system, navigation & localization |
| [SET-010](#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](#board-077) | 05 — Design system, navigation & localization |
| [SAL-PARITY](#sal-parity) | 14 — QA, operations, documentation & release |

### BOARD-040

**Port and verify Main**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; SET-003; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-040

Candidate: `Dashboard-Main` / `Dashboard-Home` / `Dashboard`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-041

**Port and verify Dashboard**

- Priority / suggested owner: P1 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 2
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; SET-003; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-041

Candidate: `Dashboard-Main` / `Dashboard-Home` / `Dashboard`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-021

**Port and verify Invoices**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-021

Candidate: `Invoices` `/invoices`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations. Verify applicable ZATCA constraints on the affected invoice surface.

- [ ] Evidence and closure disposition recorded.

### BOARD-022

**Port and verify InvoiceDetail**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-022

Candidate: `InvoiceDetail` `/invoice-detail`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations. Verify applicable ZATCA constraints on the affected invoice surface.

- [ ] Evidence and closure disposition recorded.

### BOARD-023

**Port and verify Receivables**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-023

Candidate: `Accounts-Receivable`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-024

**Port and verify Expenses**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-024

Candidate: `Expenses` `/expenses`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-025

**Port and verify BankRecon**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-025

Candidate: `BankReconciliation`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-046

**Port and verify Quotes**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-046

Candidate: `Estimates` `/estimates`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-047

**Port and verify QuoteNew**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-047

Candidate: `Estimates` `/estimates`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-052

**Port and verify RecordPayment**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-052

Candidate: `Payments` `/payments`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-053

**Port and verify ProfitLoss**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-053

Candidate: `FinancialStatements`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-071

**Port and verify DailyClose**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 4
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-071

Candidate: finance. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-026

**Port and verify ReportsHome**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-026

Candidate: `Reports` `/reports`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-027

**Port and verify Claims**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-027

Candidate: `Insurance-Claims` `/insurance-claims`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-054

**Port and verify ReportExport**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-054

Candidate: `UI.ExportCenter`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-055

**Port and verify ClaimDetail**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-055

Candidate: `Insurance-Claims` detail. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-064

**Port and verify CustomerPay**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-064

Candidate: `CustomerApp.Wallet`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-068

**Port and verify RevenueReport**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-068

Candidate: reports. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-072

**Port and verify ClaimSubmit**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-072

Candidate: insurance. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-073

**Port and verify ClaimSettlement**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-073

Candidate: insurance. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-075

**Port and verify FleetInvoice**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-075

Candidate: fleet. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations. Verify applicable ZATCA constraints on the affected invoice surface.

- [ ] Evidence and closure disposition recorded.

### LIVE-D01

**Job counts formatted as currency**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18; SAL-PARITY; REM-T05
- Source: LIVE §D01; FOCUSED SAL-09

- Page: https://www.salisauto.app/bidashboard
- Under jobs by service, each category has one job but is labeled **SAR 1.00**.
- Expected: a job count, without a currency prefix or monetary formatting.
- Priority: P2. Confirmed display defect.

Acceptance: Render job counts as integers without SAR/currency; verify monetary series still use currency formatting. Focused SAL-09: A service with multiple jobs displays its integer count with no SAR/decimals; financial charts retain currency; Arabic formatting remains coherent.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>



### Source finding SAL-09 — Jobs by Service counts render as currency (Medium)

- **Evidence/source:** Every value is SAR 1.00. `app/src/screens/accounting/Reports.tsx` constructs integer counts and `app/src/components/ui/Charts.tsx` renders every Donut segment through `Money`. This root cause is confirmed by inspection.
- **Fix:** Add an explicit count formatter/value-kind API to Donut, or use a count-specific chart component. Preserve currency formatting for financial Donuts; do not strip SAR globally.
- **Files:** Both files above and `app/e2e/dashboard.spec.ts` or the proposed Batch 2 spec.
- **Owner/dependencies:** Frontend reporting engineer; QA.
- **Acceptance:** A service with multiple jobs displays its integer count with no SAR/decimals; financial charts retain currency; Arabic formatting remains coherent.
- **Regression:** `SAL-09-service-donut-formats-counts-not-money` with one multi-job fixture and one currency-Donut control case.

Regression lane mapping from source §9:

| SAL-09 | `SAL-09-service-donut-formats-counts-not-money` | Yes | Not required | Donut count and currency unit cases |

</details>

### LIVE-D02

**Active-job totals disagree**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D02

- Executive Reports and BI Dashboard label **5** jobs active/in the workshop.
- Workshop Reports says **3** active.
- Job Cards contains 2 in progress, 1 pending, 1 completed, and 1 delivered.
- URLs: /executive-reports, /bidashboard, /workshop-reports, /job-cards.
- Expected: a consistent definition of active jobs, with completed/delivered treatment explicit.
- Priority: P2. Confirmed inconsistency; business definition needs agreement.

Acceptance: Agree active-job lifecycle/status definition and reuse it across executive, BI, workshop reports and job list; totals reconcile under identical filters, with completed/delivered treatment tested.

- [ ] Evidence and closure disposition recorded.

### LIVE-D03

**Rejected expense included in approved/pending breakdown**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D03

- /expenses lists marketing expense EXP-0041 for **SAR 6,500** as rejected.
- /financial-reports includes Marketing **SAR 6,500** in a breakdown described as approved and pending claims.
- Expected: exclude rejected claims or correct the scope label.
- Priority: P2. Confirmed display/data-scope inconsistency.

Acceptance: Exclude rejected claims from approved/pending breakdown or correct the stated scope; test status changes and category totals.

- [ ] Evidence and closure disposition recorded.

### LIVE-D11

**Receipt and invoice demonstration records disagree**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D11

- /receipts has RCP-2026-0311 for the full SAR 1,840 against INV-2026-0142, marked reconciled.
- /invoices still shows INV-2026-0142 unpaid, with no balance value.
- /receipts associates INV-2026-0139 with Layla, while /invoices associates that invoice with Mohammed Hassan.
- Expected: consistent invoice/customer/payment linkage in sample records.
- Priority: P2. Persistence/payment reconciliation was not exercised.

Acceptance: Reconcile receipt/invoice/customer IDs and settlement balances across sample records; test real API payment linkage separately and preserve transactional financial invariants.

- [ ] Evidence and closure disposition recorded.

### API-001

**Dashboard live KPIs**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /dashboard. Related board tasks (coordinate; identity must be confirmed): BOARD-040, BOARD-041.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-008

**Bank import and matching**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /bank-reconciliation. Related board tasks (coordinate; identity must be confirmed): BOARD-025.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-022

**Vehicle cost aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /vehicle-cost-report. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-023

**Insurance reporting**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /insurance-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-024

**Loan reporting**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /loan-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-032

**Financial statement export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /financial-statements. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-033

**Financial report export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /financial-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-034

**Executive report export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /executive-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-035

**Operational report export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /operational-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-036

**BI export**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /bidashboard. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Download and inspect contents, filtering, localization and access scope; verify the print control separately.

- [ ] Evidence and closure disposition recorded.

### API-037

**Saved custom report definitions**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /custom-reports. Related board tasks (coordinate; identity must be confirmed): BOARD-054.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-038

**Sales period/paid/balance aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /sales-reports. Related board tasks (coordinate; identity must be confirmed): BOARD-068.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-039

**Tax return aggregation and net/VAT values**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /tax-management. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-040

**Workshop trend/QC/bay aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /workshop-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-045

**Report analytics period aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /reports-analytics. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### SAL-07

**Paid invoices expose payment and cancellation (Medium)**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; REM-T05
- Source: FOCUSED SAL-07

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 2. Source severity: Medium.

Acceptance: No forbidden actions in list/detail; direct API cancellation/payment of a paid invoice is refused and state remains paid with balance zero and unchanged payment count.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** Paid INV-2026-0140 and INV-2026-0138 expose both actions. `app/src/screens/finance/InvoiceActions.tsx` computes cancel as permission plus `!cancelled`, while pay uses `paymentBlockedReason`. The shared contract in `packages/contract/src/entities/invoice.ts` marks `paid` and `cancelled` final. `server/src/routes/invoices.ts` applies lifecycle/immutability checks, and `settleInvoice` checks payment eligibility, but direct paid-cancel/paid-payment attempts still need explicit regression evidence.
- **Fix:** Define one lifecycle eligibility function for pay/issue/cancel, driven by status and balance, and reuse it in list and detail. Paid, cancelled, and credited/final states expose neither payment nor cancellation. Preserve legal draft cancellation and valid unpaid/partial payment. Add direct API attempts against paid invoices and assert no ledger/payment/status change.
- **Files:** `app/src/screens/finance/InvoiceActions.tsx`, its payment helper/API module, `packages/contract/src/entities/invoice.ts` (reuse, not casually redefine), `server/src/routes/invoices.ts`, `server/tests/invoice-payment-flow.test.ts`, `app/e2e/invoices.spec.ts`, `app/e2e/live/invoice-paid.spec.ts`.
- **Owner/dependencies:** Full-stack finance engineer; Backend and QA; no payment gateway calls.
- **Acceptance:** No forbidden actions in list/detail; direct API cancellation/payment of a paid invoice is refused and state remains paid with balance zero and unchanged payment count.
- **Regression:** `SAL-07-paid-invoice-has-no-pay-or-cancel-action`, `SAL-07-paid-invoice-direct-cancel-and-payment-are-refused`, and extend the live paid-invoice scenario to assert Cancel is absent/refused.

Regression lane mapping from source §9:

| SAL-07 | `SAL-07-paid-invoice-has-no-pay-or-cancel-action`; `SAL-07-paid-invoice-direct-cancel-and-payment-are-refused` | Yes | Extend `invoice-paid` | Direct API state/payment-count assertions |

</details>

<a id="section-11"></a>

## 11 — Administration, HR & templates

Workshop/advanced settings, staff/branches, payroll, subscriptions, knowledge articles and document templates.

| ID | Priority | Task |
|---|---|---|
| [BOARD-031](#board-031) | P2 | Port and verify Staff |
| [BOARD-032](#board-032) | P2 | Port and verify ShiftRoster |
| [BOARD-033](#board-033) | P2 | Port and verify LeaveRequests |
| [BOARD-034](#board-034) | P2 | Port and verify SettingsHome |
| [BOARD-035](#board-035) | P2 | Port and verify SettingsTemplates |
| [BOARD-036](#board-036) | P2 | Port and verify SettingsZatca |
| [BOARD-061](#board-061) | P2 | Port and verify PayrollPrep |
| [API-006](#api-006) | P1 | Workshop settings |
| [API-007](#api-007) | P1 | Advanced settings |
| [API-021](#api-021) | P2 | HR payroll summary |
| [API-025](#api-025) | P2 | Subscription data |
| [API-028](#api-028) | P2 | Branch creation |
| [API-029](#api-029) | P2 | Staff and team creation |
| [API-030](#api-030) | P2 | Knowledge article creation |
| [SAL-01](#sal-01) | P1 | Template creation crashes the screen (High) |
| [SAL-24](#sal-24) | P3 | Brand Identity link resolves to 404 (Low) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T04](#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T13](#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](#set-001) | 05 — Design system, navigation & localization |
| [SET-002](#set-002) | 05 — Design system, navigation & localization |
| [SET-004](#set-004) | 05 — Design system, navigation & localization |
| [SET-006](#set-006) | 05 — Design system, navigation & localization |
| [SET-007](#set-007) | 05 — Design system, navigation & localization |
| [SET-010](#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](#board-077) | 05 — Design system, navigation & localization |
| [SAL-PARITY](#sal-parity) | 14 — QA, operations, documentation & release |
| [SAL-D1](#sal-d1) | 06 — Data provenance & demo-write policy |

### BOARD-031

**Port and verify Staff**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-031

Candidate: `Staff-Directory` `/staff-directory`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-032

**Port and verify ShiftRoster**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-032

Candidate: `Staff-Scheduling` `/staff-scheduling`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-033

**Port and verify LeaveRequests**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-033

Candidate: `Leave-Requests` `/leave-requests`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-034

**Port and verify SettingsHome**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-034

Candidate: `Settings` `/settings`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-035

**Port and verify SettingsTemplates**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-035

Candidate: `Templates` `/templates`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-036

**Port and verify SettingsZatca**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-036

Candidate: `ZATCA-Settings` `/zatca-settings`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations. Verify applicable ZATCA constraints on the affected invoice surface.

- [ ] Evidence and closure disposition recorded.

### BOARD-061

**Port and verify PayrollPrep**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-061

Candidate: `Payroll-Management`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### API-006

**Workshop settings**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /settings. Related board tasks (coordinate; identity must be confirmed): BOARD-034.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-007

**Advanced settings**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /advanced-settings. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-021

**HR payroll summary**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /hrpayroll. Related board tasks (coordinate; identity must be confirmed): BOARD-061.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-025

**Subscription data**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /subscription. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-028

**Branch creation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /branches. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-029

**Staff and team creation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /users-teams; /staff-directory. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-030

**Knowledge article creation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /knowledge-base. Related board tasks (coordinate; identity must be confirmed): BOARD-044.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### SAL-01

**Template creation crashes the screen (High)**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D1
- Source: FOCUSED SAL-01

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 1. Source severity: High.

Acceptance: No `pageerror` or error boundary; placeholder count/list is valid for seed, created, and edited rows; no false success in fixture mode; a live-created template is readable after reload and in a fresh session.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

**Observed.** A valid New template submission reaches “Cannot read properties of undefined (reading length)” and the global error boundary, reproduced twice on the deployed site.

**Current-source diagnosis.** `app/src/screens/admin/Templates.tsx` reads `r.placeholders.length`. `app/src/screens/admin/TemplateFormModal.tsx` submits the form fields but not a derived `placeholders` array. With the current mutable fixture repository, a newly created row can therefore lack `placeholders`; this strongly explains the crash. The same assumption must be checked at every row-normalization boundary, not patched only with an error boundary.

**Implementation.**

1. Reproduce with a template whose body has no placeholders and capture the stack.
2. Normalize repository/presenter rows so `placeholders` is always a valid array, or derive it through one shared function before the row reaches table/mobile rendering. Preserve server-provided values where authoritative.
3. Render defensively at the table boundary as secondary protection; do not hide the global error boundary or swallow exceptions.
4. Apply the D1 fixture policy. On fixture refusal, keep the dialog open with a localized refusal and no success toast. On a writable lane, create must return a complete row and survive reload.
5. Cover desktop and mobile render paths, including a created row with no derived fields.

**Files.** `app/src/screens/admin/Templates.tsx`, `app/src/screens/admin/TemplateFormModal.tsx`, `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`; inspect the document-template API presenter in `server/src/routes` only if the reproduced stack shows the live response is also unnormalized.

**Acceptance.** No `pageerror` or error boundary; placeholder count/list is valid for seed, created, and edited rows; no false success in fixture mode; a live-created template is readable after reload and in a fresh session.

**Regression.** `SAL-01-created-template-without-derived-placeholders-renders` (unit), `SAL-01-fixture-create-is-honest-and-never-crashes` (fixture Playwright), and `SAL-01-live-template-create-reload` (writable Playwright).

Regression lane mapping from source §9:

| SAL-01 | `SAL-01-created-template-without-derived-placeholders-renders`; `SAL-01-fixture-create-is-honest-and-never-crashes`; `SAL-01-live-template-create-reload` | Yes | Yes | Template normalization unit |

</details>

### SAL-24

**Brand Identity link resolves to 404 (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-24

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Low.

Acceptance: Templates contains no dead brand link; any retained destination has the promised brand functionality and never renders 404; Arabic copy remains complete.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/admin/Templates.tsx` links `/brand-identity`; no corresponding route was found in `app/src/routes/index.tsx` or generated screens.
- **Fix:** Link to an existing brand-settings destination only if it actually contains brand controls. Otherwise remove the link and retain the explanatory template text. Register a new screen only if a real implemented screen exists; do not create a placeholder route.
- **Files:** `app/src/screens/admin/Templates.tsx`, `app/src/routes/index.tsx` and registry sources only if a real destination is selected, `app/e2e/navigation.spec.ts`.
- **Owner/dependencies:** Admin/frontend engineer; Product only for destination choice.
- **Acceptance:** Templates contains no dead brand link; any retained destination has the promised brand functionality and never renders 404; Arabic copy remains complete.
- **Regression:** `SAL-24-templates-brand-action-never-resolves-to-404`.

Regression lane mapping from source §9:

| SAL-24 | `SAL-24-templates-brand-action-never-resolves-to-404` | Yes | Deploy smoke | Route registry check if route added |

</details>

<a id="section-12"></a>

## 12 — AI, automation & integrations

AI and voice capabilities, automation, device/OEM/agent status, integration vocabulary and provider evidence.

| ID | Priority | Task |
|---|---|---|
| [LIVE-D05](#live-d05) | P1 | Live-looking diagnostic and agent status conflicts with unavailable integrations |
| [LIVE-D06](#live-d06) | P2 | Expired OEM license shown active |
| [API-011](#api-011) | P1 | AI assistant |
| [API-012](#api-012) | P1 | Prompt library |
| [API-013](#api-013) | P1 | Model settings |
| [API-014](#api-014) | P1 | Automation rules |
| [API-015](#api-015) | P1 | AI automation |
| [API-016](#api-016) | P1 | Damage assessment |
| [API-017](#api-017) | P1 | Fraud assessment |
| [API-018](#api-018) | P1 | Neural prediction |
| [API-019](#api-019) | P1 | Voice commands |
| [API-020](#api-020) | P1 | Voice interface |
| [API-027](#api-027) | P2 | Integration status and 15-provider catalog |
| [API-042](#api-042) | P2 | AI usage aggregation |
| [UNF-010](#unf-010) | P1 | Establish provider evidence ledger and commercial-registry test coverage |
| [SAL-D3](#sal-d3) | P1 | Define integration status vocabulary |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T17](#rem-t17) | 02 — Engineering, CI & test foundations |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [SAL-PARITY](#sal-parity) | 14 — QA, operations, documentation & release |

### LIVE-D05

**Live-looking diagnostic and agent status conflicts with unavailable integrations**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18; SAL-PARITY; REM-T05; SAL-D3
- Source: LIVE §D05; FOCUSED SAL-10

- /obddiagnostics displays two streaming devices and readings, while also saying device commands are not exposed by API.
- /oemintegrations displays connected OEMs and active licenses.
- /agent-dashboard shows four active agents and 3,422 completed tasks; /agent-registry lists deployed agents and success rates.
- /system-integrations says live connection status cannot be determined in this build; /aiassistant cannot operate without API.
- Expected: prominently label these as demonstration readings/statuses and distinguish them from verified live connectivity.
- Priority: P1 for misleading operational status. These observations do not prove any device or agent is actually connected.

Acceptance: Label unverified OBD/OEM/agent readings and statuses as demo; live connected/streaming/deployed claims require real source evidence and truthful failure states. Focused SAL-10: No unqualified cross-page contradiction; fixture mode reports health unknown; live connected counts require current server evidence; licensed/configured counts are explicitly distinct.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>



### Source finding SAL-10 — Integration connection counts contradict (Medium)

- **Evidence/source:** `app/src/screens/admin/OEMIntegrations.tsx` counts configured `oemTools` as connected; `app/src/screens/crm/tasks-agents.tsx` counts live/sandbox integrations; `app/src/screens/admin/SystemIntegrations.tsx` requires live server health evidence. These are different datasets and semantics.
- **Fix:** Resolve D3. Prefer a shared Integration Center status model for runtime health. If licence configuration remains separate, rename counts to “licensed/configured” and show runtime health as “unknown” without API evidence. Never infer connected from active licence.
- **Files:** The three files above and their integration status types/data sources.
- **Owner/dependencies:** Integrations engineer; Product and Backend.
- **Acceptance:** No unqualified cross-page contradiction; fixture mode reports health unknown; live connected counts require current server evidence; licensed/configured counts are explicitly distinct.
- **Regression:** `SAL-10-licensed-is-not-connected` and `SAL-10-integration-health-uses-one-runtime-source`.

Regression lane mapping from source §9:

| SAL-10 | `SAL-10-licensed-is-not-connected`; `SAL-10-integration-health-uses-one-runtime-source` | Yes | Health evidence only | Status selector unit tests |

</details>

### LIVE-D06

**Expired OEM license shown active**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D06

- /oemintegrations: Nissan / Infiniti license expires **2026-11-02**, but displays active/connected on **2026-11-11**.
- Expected: expired or explicitly historical/demo state.
- Priority: P2.

Acceptance: Derive license status using expiry date with agreed timezone/date boundary; test before/on/after expiry and distinguish historical demo dates.

- [ ] Evidence and closure disposition recorded.

### API-011

**AI assistant**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /aiassistant. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-012

**Prompt library**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /prompt-library. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-013

**Model settings**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /model-settings. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-014

**Automation rules**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /automation-rules. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-015

**AI automation**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /ai-automation. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-016

**Damage assessment**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /smart-damage-assessment. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-017

**Fraud assessment**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /ml-fraud-detection. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-018

**Neural prediction**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /neural-network-prediction. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-019

**Voice commands**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /voice-commands. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-020

**Voice interface**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /voice-command-interface. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-027

**Integration status and 15-provider catalog**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /system-integrations; /integrations. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-042

**AI usage aggregation**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /aianalytics. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### UNF-010

**Establish provider evidence ledger and commercial-registry test coverage**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T18; REM-T17
- Source: UNFINISHED §3.1, 3.2, 3.3, 3.4, 3.5, 3.6 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Inventory actual registered adapters/ports and production evidence for each in-scope provider. Test commercial-registry configured behavior where supported and explicit GovAccessNotConfigured refusal otherwise. Separate readiness, legal approval and credential availability; create provider-specific child tasks only for authorized integrations.

- [ ] Evidence and closure disposition recorded.

### SAL-D3

**Define integration status vocabulary**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Decision / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-D3

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: Approve explicit licensed/configured, sandbox, runtime connected and health unknown meanings; identify shared health source and freshness. Active licenses must not imply runtime connectivity.

- [ ] Evidence and closure disposition recorded.

<a id="section-13"></a>

## 13 — Public content, legal & compliance

Public claims/resources/support/pricing, hosting-root policy, government identity and legal/privacy approvals.

| ID | Priority | Task |
|---|---|---|
| [REM-T22](#rem-t22) | P1 | Complete legal, government, payment, and commercial human review |
| [UNF-004](#unf-004) | P0 | Identify TAM and reconcile commercial-registry service identities |
| [UNF-005](#unf-005) | P1 | Reconcile government-access register and GV-01 requirement |
| [UNF-006](#unf-006) | P0 | Resolve payment/ZATCA and PDPL counsel questions |
| [UNF-009](#unf-009) | P1 | Align public privacy, DPA, hosting and font claims |
| [SAL-D4](#sal-d4) | P1 | Approve public claims and hosting root policy |
| [SAL-13](#sal-13) | P2 | Public capability claims exceed deployed experience (Medium) |
| [SAL-14](#sal-14) | P2 | Audit-trail claims conflict (Medium) |
| [SAL-15](#sal-15) | P2 | Bare domain opens the future-concept page (Medium) |
| [SAL-16](#sal-16) | P2 | Find a Garage duplicates main landmarks and IDs (Medium) |
| [SAL-19](#sal-19) | P3 | Resource links do not lead to named resources (Low) |
| [SAL-20](#sal-20) | P3 | Live Chat is only a Contact link (Low) |
| [SAL-21](#sal-21) | P3 | Plan comparison points to nonexistent price figures (Low) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [REM-T19](#rem-t19) | 14 — QA, operations, documentation & release |
| [SAL-PARITY](#sal-parity) | 14 — QA, operations, documentation & release |

### REM-T22

**Complete legal, government, payment, and commercial human review**

- Priority / suggested owner: P1 / Product + legal + compliance
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T19
- Source: REM-A / REM-B §T22; REPO findings (see coverage map); UNFINISHED §1.7

Source owner is a role, not an assigned person. Yes

Acceptance: every regulated/commercial claim is approved or explicitly unresolved; no code-generated document claims legal/provider certification. Revalidate and disposition the additional historical detail in UNFINISHED §1.7.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 Human — product, legal, compliance, finance, and integration owners.
- **Depends on:** T19.
- **Primary scope:** `LEGAL_REVIEW_REQUIRED.md`, `docs/gov-access/`, legal/privacy/ZATCA/VAT docs, market/commercial/financial docs, public verified-claims register.

**Context brief:** Code tests cannot certify legal compliance, provider approval, market sizing, pricing, or financial projections. No live government/payment endpoint may be called without explicit authorization and approved configuration.

**Tasks**

- [ ] Review legal/privacy/ZATCA/VAT statements with qualified reviewers and record decisions.
- [ ] Reconcile every government dependency and open question in `docs/gov-access/REGISTER.md`.
- [ ] Verify payment/provider readiness separately from local mocks and explicit not-configured behavior.
- [ ] Source or label market, competitor, pricing, and financial claims requiring research.
- [ ] Update public claims only after evidence approval; retain `LEGAL_REVIEW_REQUIRED`/`RESEARCH_REQUIRED` where unresolved.

**Verification:** signed/dated review records; `npm run check-claims`; docs checks; government register completeness review.

**Exit criteria:** every regulated/commercial claim is approved or explicitly unresolved; no code-generated document claims legal/provider certification.

**Rollback:** withdraw or qualify unsupported public claims; disable unapproved integration access through configuration, never fabricated success.

</details>

### UNF-004

**Identify TAM and reconcile commercial-registry service identities**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T18
- Source: UNFINISHED §2.3, 3.1 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Resolve G-13 TAM using authoritative owner/provider evidence; distinguish Elm Ertah and Wathq identifiers. Record unknowns without guessing provider existence, and update the register with verified identities.

- [ ] Evidence and closure disposition recorded.

### UNF-005

**Reconcile government-access register and GV-01 requirement**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T02
- Source: UNFINISHED §2.2, 2.4, 2.5 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Re-read current applicable AGENTS.md and schemas before inferring a table mandate. Resolve missing/planned docs and unregistered entries; decide whether GV-01/gov_integrations is required, already implemented or superseded. If required, create scoped contract/schema/migration/test tasks using allocated migration lineage.

- [ ] Evidence and closure disposition recorded.

### UNF-006

**Resolve payment/ZATCA and PDPL counsel questions**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T22
- Source: UNFINISHED §2.6, 2.7 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Track each current open legal question with qualified reviewer and disposition, including payment acceptance, tax mode/discount treatment, retention, attendance/location, floor privacy and marketing consent. Record SDAIA filing evidence if applicable; keep unresolved claims explicitly unapproved.

- [ ] Evidence and closure disposition recorded.

### UNF-009

**Align public privacy, DPA, hosting and font claims**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T22
- Source: UNFINISHED §2.10 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Reconcile Stripe/HyperPay/Moyasar names with actual scope and subprocessors; remove unsupported KSA-hosting assertions and internal-review-file directions from public copy. Verify current font hosting rather than assuming the older observation remains true; record qualified privacy approval.

- [ ] Evidence and closure disposition recorded.

### SAL-D4

**Approve public claims and hosting root policy**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Decision / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-D4

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: Product/Marketing/Security approve capability/audit/resource/support/pricing wording using verified evidence; Release chooses campaign /2030/ versus ordinary landing per supported host. Record approvers/date and required legal/commercial follow-up.

- [ ] Evidence and closure disposition recorded.

### SAL-13

**Public capability claims exceed deployed experience (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-13

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: Every public claim maps to an approved verified capability or is explicitly qualified; claim/native/content gates pass.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/Features.tsx` promotes AI Diagnostics, Real-time Dashboard, and native Mobile Apps while corresponding deployed experiences are unavailable or API-blocked.
- **Fix:** Product/Marketing must compare each statement with the verified release capability matrix. Qualify planned/in-testing capabilities or gate them by verified availability; do not invent technical limitations or fake native downloads. Add Arabic and English copy together.
- **Files:** `app/src/screens/public/Features.tsx`, the relevant Arabic override/catalog sources, and existing public-claim/native gates.
- **Owner/dependencies:** Public-surface engineer; Product/Marketing and native capability owner sign-off.
- **Acceptance:** Every public claim maps to an approved verified capability or is explicitly qualified; claim/native/content gates pass.
- **Regression:** `SAL-13-feature-claims-match-approved-capability-wording`.

Regression lane mapping from source §9:

| SAL-13 | `SAL-13-feature-claims-match-approved-capability-wording` | Yes | Content smoke after deploy | Existing claim/native gates |

</details>

### SAL-14

**Audit-trail claims conflict (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-14

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: No absolute “every change” claim unless verified; FAQ and Security use consistent scope/limitations in both languages.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/Faq.tsx` says every change/refusal is audited; `app/src/screens/public/Security.tsx` says cross-module coverage is still in progress.
- **Fix:** Security/Product approve one precise statement based on the audit matrix. Align FAQ, Security, and repeated claims elsewhere; preserve distinctions between implemented controls, tested coverage, and API-unavailable fixture display.
- **Files:** Both public screens and relevant localization catalogs.
- **Owner/dependencies:** Security content owner; public-surface engineer.
- **Acceptance:** No absolute “every change” claim unless verified; FAQ and Security use consistent scope/limitations in both languages.
- **Regression:** `SAL-14-faq-and-security-audit-scope-agree`.

Regression lane mapping from source §9:

| SAL-14 | `SAL-14-faq-and-security-audit-scope-agree` | Yes | Content smoke after deploy | Approved-copy unit/content check |

</details>

### SAL-15

**Bare domain opens the future-concept page (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-15

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: `/` has one approved destination per host; no redirect loop or stale service-worker route; concept figures remain explicitly illustrative/invented and never become actual product metrics.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** Deployed `/` redirects to `/2030/`; the audit records illustrative figures as explicitly labelled invented. Campaign intent remains unresolved. `app/vercel.json` has the redirect; React routing, root `vercel.json`, `netlify.toml`, and `nginx.conf` do not encode one consistent policy. Static assets exist under `app/public/2030/`.
- **Fix:** Release decides campaign versus normal landing. Change the owning hosting config and React fallback together only as needed; do not delete the campaign assets to repair a redirect. Verify direct `/2030/` access, English/Arabic campaign pages, normal landing, and SPA deep links on every supported host.
- **Files:** `app/vercel.json`, `vercel.json`, `netlify.toml`, `nginx.conf`, `app/src/routes/index.tsx`, `app/public/2030/index.html`, `app/public/2030/ar/index.html`, `app/e2e/redirects.spec.ts`.
- **Owner/dependencies:** Release engineer; Product/Marketing decision; frontend only for React fallback.
- **Acceptance:** `/` has one approved destination per host; no redirect loop or stale service-worker route; concept figures remain explicitly illustrative/invented and never become actual product metrics.
- **Regression:** `SAL-15-root-resolves-to-approved-destination` and `SAL-15-concept-and-product-metrics-remain-distinct`.

Regression lane mapping from source §9:

| SAL-15 | `SAL-15-root-resolves-to-approved-destination`; `SAL-15-concept-and-product-metrics-remain-distinct` | Host-specific | Deploy smoke required | Redirect/config test per host |

</details>

### SAL-16

**Find a Garage duplicates main landmarks and IDs (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-16

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: Exactly one `main`, exactly one `main-content` ID, skip link focuses the shell main, no visual/RTL regression, no new axe violation.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/components/shell/PublicShell.tsx` owns `<main id="main-content">`; `app/src/screens/public/FindGarage.tsx` renders another. This root cause is confirmed.
- **Fix:** Change the inner element to a non-main container while preserving layout. Keep one shell-owned main and one unique skip-link target. Verify skip-link focus, keyboard navigation, mobile layout, and axe.
- **Files:** Both source files, `app/e2e/find-a-garage-tiles.spec.ts`, `app/e2e/a11y.spec.ts`, `app/e2e/axe.spec.ts`.
- **Owner/dependencies:** Accessibility/frontend engineer; no product decision.
- **Acceptance:** Exactly one `main`, exactly one `main-content` ID, skip link focuses the shell main, no visual/RTL regression, no new axe violation.
- **Regression:** `SAL-16-find-garage-has-one-main-and-unique-skip-target`.

Regression lane mapping from source §9:

| SAL-16 | `SAL-16-find-garage-has-one-main-and-unique-skip-target` | Yes | Deploy smoke | Existing axe/a11y suites |

</details>

### SAL-19

**Resource links do not lead to named resources (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-19

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: Each card’s label, href, and destination heading agree; removed resources do not leave dead links; Arabic labels remain accurate.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/Resources.tsx` maps Documentation→FAQ, Webinars→Contact, Case Studies→About, API Reference→Integrations.
- **Fix:** Content chooses dedicated implemented destinations or renames/removes misleading cards. No fabricated documents, webinars, case studies, or API reference. Keep only honest available resources.
- **Files:** `app/src/screens/public/Resources.tsx`, localization catalogs, and the proposed Batch 4 spec.
- **Owner/dependencies:** Content owner; public-surface engineer.
- **Acceptance:** Each card’s label, href, and destination heading agree; removed resources do not leave dead links; Arabic labels remain accurate.
- **Regression:** `SAL-19-resource-card-label-href-and-destination-agree`.

Regression lane mapping from source §9:

| SAL-19 | `SAL-19-resource-card-label-href-and-destination-agree` | Yes | Deploy smoke | Approved resource-map content check |

</details>

### SAL-20

**Live Chat is only a Contact link (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-20

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: No real-time/chat promise without chat; the remaining support action reaches the actual contact/request experience.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/Support.tsx` labels Contact as real-time Live Chat.
- **Fix:** Until chat exists, rename it to Contact/Support request and remove real-time claims. If Product supplies a real implemented chat destination, link to that instead. Do not add a fake chat widget or send external messages in tests.
- **Files:** `app/src/screens/public/Support.tsx` and localization catalogs.
- **Owner/dependencies:** Support/Product content owner; public-surface engineer.
- **Acceptance:** No real-time/chat promise without chat; the remaining support action reaches the actual contact/request experience.
- **Regression:** `SAL-20-support-copy-matches-the-real-destination`.

Regression lane mapping from source §9:

| SAL-20 | `SAL-20-support-copy-matches-the-real-destination` | Yes | Deploy smoke | Content check |

</details>

### SAL-21

**Plan comparison points to nonexistent price figures (Low)**

- Priority / suggested owner: P3 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D4
- Source: FOCUSED SAL-21

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 4. Source severity: Low.

Acceptance: No copy promises unpublished figures; CTA leads to quote/sales/demo action; any published prices come from Commercial rather than test fixtures.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/public/ComparePlans.tsx` says figures live on Pricing; `app/src/screens/public/Pricing.tsx` explicitly publishes no list prices. The Book a demo link uses `/public-portal/book-demo`, which is present in generated screens, so it is not automatically another defect.
- **Fix:** Keep qualitative comparison but replace price references/CTA with Talk to Sales/request quote unless Commercial supplies approved prices. Verify both demo routes intentionally resolve to their implemented experience; do not expand scope without a failure.
- **Files:** Both public screens, localization catalogs, `app/e2e/redirects.spec.ts` if CTA routing changes.
- **Owner/dependencies:** Commercial/Product content owner; public-surface engineer.
- **Acceptance:** No copy promises unpublished figures; CTA leads to quote/sales/demo action; any published prices come from Commercial rather than test fixtures.
- **Regression:** `SAL-21-comparison-never-promises-unpublished-prices` and `SAL-21-sales-cta-resolves-to-approved-destination`.

Regression lane mapping from source §9:

| SAL-21 | `SAL-21-comparison-never-promises-unpublished-prices`; `SAL-21-sales-cta-resolves-to-approved-destination` | Yes | Deploy smoke | Content check |

</details>

<a id="section-14"></a>

## 14 — QA, operations, documentation & release

Cross-product verification, build provenance, staging, native/operational evidence, governance and final certification.

| ID | Priority | Task |
|---|---|---|
| [REM-T19](#rem-t19) | P2 | Regenerate canonical documentation and governance registers |
| [REM-T20](#rem-t20) | P1 | Run browser, golden-path, responsive, accessibility, and RTL evidence |
| [REM-T21](#rem-t21) | P1 | Validate native claims and operational recovery evidence |
| [REM-T26](#rem-t26) | P0 | Regenerate release gates and make the final certification decision |
| [API-026](#api-026) | P2 | Backup and restore evidence display |
| [QA-001](#qa-001) | P1 | Complete route inventory and settled revisits |
| [QA-002](#qa-002) | P1 | Exercise enabled forms, tabs and navigation |
| [QA-003](#qa-003) | P1 | Verify durable workshop golden path |
| [QA-004](#qa-004) | P1 | Verify true role and tenant boundaries |
| [QA-005](#qa-005) | P1 | Complete multilingual responsive and output checks |
| [QA-006](#qa-006) | P1 | Map deployed demo to repository release provenance |
| [UNF-001](#unf-001) | P0 | Release cutover prerequisites and operating ownership |
| [UNF-002](#unf-002) | P0 | Configure API origin and CSP for the release build |
| [UNF-003](#unf-003) | P0 | Reconcile outstanding owner actions and sign-offs |
| [UNF-013](#unf-013) | P1 | Restore staging test connectivity and account configuration |
| [UNF-014](#unf-014) | P1 | Verify operational telemetry and on-call alert delivery |
| [UNF-015](#unf-015) | P1 | Expand backup assurance beyond a local drill |
| [UNF-027](#unf-027) | P1 | Reconcile legacy sprint, phase, risk and defect ledgers |
| [SAL-PARITY](#sal-parity) | P0 | Establish release/source parity before each focused batch |
| [SAL-REGRESSION](#sal-regression) | P1 | Execute focused regression lanes and batch closeout |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T01](#rem-t01) | 02 — Engineering, CI & test foundations |
| [REM-T02](#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T05](#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T06](#rem-t06) | 02 — Engineering, CI & test foundations |
| [REM-T07](#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T08](#rem-t08) | 04 — Security, permissions & isolation |
| [REM-T09](#rem-t09) | 04 — Security, permissions & isolation |
| [REM-T11](#rem-t11) | 04 — Security, permissions & isolation |
| [REM-T12](#rem-t12) | 04 — Security, permissions & isolation |
| [REM-T13](#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T15](#rem-t15) | 03 — Database, migrations & contracts |
| [REM-T16](#rem-t16) | 03 — Database, migrations & contracts |
| [REM-T17](#rem-t17) | 02 — Engineering, CI & test foundations |
| [REM-T18](#rem-t18) | 06 — Data provenance & demo-write policy |
| [REM-T22](#rem-t22) | 13 — Public content, legal & compliance |
| [REM-T25](#rem-t25) | 01 — Repository baseline & recovery |
| [LIVE-D01](#live-d01) | 10 — Finance, dashboards & reporting |
| [LIVE-D05](#live-d05) | 12 — AI, automation & integrations |
| [API-005](#api-005) | 08 — Customers, vehicles & CRM |
| [SAL-01](#sal-01) | 11 — Administration, HR & templates |
| [SAL-02](#sal-02) | 08 — Customers, vehicles & CRM |
| [SAL-03](#sal-03) | 08 — Customers, vehicles & CRM |
| [SAL-05](#sal-05) | 08 — Customers, vehicles & CRM |
| [SAL-07](#sal-07) | 10 — Finance, dashboards & reporting |
| [SAL-08](#sal-08) | 07 — Workshop, jobs & approvals |
| [SAL-11](#sal-11) | 07 — Workshop, jobs & approvals |
| [SAL-12](#sal-12) | 07 — Workshop, jobs & approvals |
| [SAL-13](#sal-13) | 13 — Public content, legal & compliance |
| [SAL-14](#sal-14) | 13 — Public content, legal & compliance |
| [SAL-15](#sal-15) | 13 — Public content, legal & compliance |
| [SAL-16](#sal-16) | 13 — Public content, legal & compliance |
| [SAL-17](#sal-17) | 08 — Customers, vehicles & CRM |
| [SAL-24](#sal-24) | 11 — Administration, HR & templates |
| [SAL-18](#sal-18) | 05 — Design system, navigation & localization |
| [SAL-19](#sal-19) | 13 — Public content, legal & compliance |
| [SAL-20](#sal-20) | 13 — Public content, legal & compliance |
| [SAL-21](#sal-21) | 13 — Public content, legal & compliance |
| [SAL-22](#sal-22) | 07 — Workshop, jobs & approvals |
| [SAL-23](#sal-23) | 07 — Workshop, jobs & approvals |

### REM-T19

**Regenerate canonical documentation and governance registers**

- Priority / suggested owner: P2 / Documentation lead
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T01; REM-T15; REM-T16; REM-T17; REM-T18
- Source: REM-A / REM-B §T19; REPO findings (see coverage map); UNFINISHED §1.3; UNFINISHED §1.9; UNFINISHED §1.10

Source owner is a role, not an assigned person. Yes

Acceptance: docs checks pass; current registers agree or name their differences; generated/authored/archive ownership is explicit; verification claims have evidence. Revalidate and disposition the additional historical detail in UNFINISHED §1.3. Revalidate and disposition the additional historical detail in UNFINISHED §1.9. Revalidate and disposition the additional historical detail in UNFINISHED §1.10.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P2 — documentation lead.
- **Depends on:** T01, T15, T16, T17, T18.
- **Primary scope:** `tools/docs/`, `docs/`, `project-control/` generated registers; exclude `project-control/BASELINE.json`.

**Context brief:** Historical registers were generated at different times; no document was marked VERIFIED. Generated derivation is useful but is not human/test verification.

**Tasks**

- [ ] Define canonical generated, authored, historical, and archive locations and generator inputs.
- [ ] Regenerate all current registers from one named commit and record generation timestamps/provenance.
- [ ] Reconcile cross-register status and identify stale source claims instead of editing generated outputs by hand.
- [ ] Establish a human/test verification record for documents that require it; do not mass-mark generated docs VERIFIED.
- [ ] Preserve the audit’s historical figures as historical, not current measurements.

**Verification:** `node tools/docs/generate.mjs`; `node tools/docs/check.mjs`; rerun generation and confirm no unintended diff; validate register provenance.

**Exit criteria:** docs checks pass; current registers agree or name their differences; generated/authored/archive ownership is explicit; verification claims have evidence.

**Rollback:** regenerate from the last known-good source set; do not manually patch generated JSON/Markdown to conceal drift.

</details>

### REM-T20

**Run browser, golden-path, responsive, accessibility, and RTL evidence**

- Priority / suggested owner: P1 / QA lead
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T08; REM-T09; REM-T11; REM-T12; REM-T13; REM-T14; QA-001; QA-002; QA-003; QA-004; QA-005; QA-006
- Source: REM-A / REM-B §T20; REPO findings (see coverage map); UNFINISHED §1.4

Source owner is a role, not an assigned person. Yes

Acceptance: required browser lanes complete with current-commit evidence; no unexplained golden/ratchet regression; live persistence and role assertions pass. Revalidate and disposition the additional historical detail in UNFINISHED §1.4.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 — QA lead.
- **Depends on:** T08, T09, T11, T12, T13, T14.
- **Primary scope:** `app/e2e/`, Playwright reports, smoke/golden/Arabic/a11y/tablet/RTL/live-E2E evidence, `project-control/GOLDEN_PATHS.json`.

**Context brief:** Static checks do not prove rendered Arabic, responsive geometry, browser accessibility, persistence, or golden workflows. Evidence must belong to the release commit and lane.

**Tasks**

- [ ] Run route smoke and behavior checks on desktop/mobile.
- [ ] Run rendered Arabic desktop/mobile and RTL layout sweeps; feed localization defects back to T13.
- [ ] Run axe shell and inventory sweeps, tablet viewports, and capture fallbacks.
- [ ] Run golden paths and verify record provenance.
- [ ] Run live-API E2E against migrated PostgreSQL with persistence and role assertions; never substitute mock-lane success for live persistence.
- [ ] Stop all temporary servers after local validation and retain reports.

**Verification:** from `app/`: `npm run smoke`; `npm run audit-arabic`; `npm run audit-arabic -- --mobile`; `npm run golden -- --ratchet`; Playwright a11y/tablet/RTL/live commands defined in `.github/workflows/ci.yml`; journey-evidence verification commands.

**Exit criteria:** required browser lanes complete with current-commit evidence; no unexplained golden/ratchet regression; live persistence and role assertions pass.

**Rollback:** fix and rerun the failed lane; never reuse an older green record for a new commit.

</details>

### REM-T21

**Validate native claims and operational recovery evidence**

- Priority / suggested owner: P1 / Mobile + operations leads
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T02; REM-T06; REM-T07
- Source: REM-A / REM-B §T21; REPO findings (see coverage map); UNFINISHED §1.1; UNFINISHED §1.2; UNFINISHED §1.8

Source owner is a role, not an assigned person. Yes

Acceptance: native claims match tested capability; recovery/deploy/alert records are current; residual device/production limits are explicit. Revalidate and disposition the additional historical detail in UNFINISHED §1.1. Revalidate and disposition the additional historical detail in UNFINISHED §1.2. Revalidate and disposition the additional historical detail in UNFINISHED §1.8.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P1 Human + engineering — mobile and operations leads.
- **Depends on:** T02, T06, T07.
- **Primary scope:** `app/android/`, `app/ios/`, Capacitor configuration, `server/scripts/`, backup/restore/deploy/load/alert drill records.

**Context brief:** Static native/store checks pass but four capabilities remain uninstalled. No device, load, deployment, or production recovery validation was performed in the audit.

**Tasks**

- [ ] Review the four native gaps and implement only explicitly approved capabilities; otherwise keep public claims honestly absent.
- [ ] Run available Android/iOS build and device workflows without adding dependencies silently.
- [ ] Execute backup/restore drill on an isolated database and distinguish drill success from production restorability.
- [ ] Run deployment rehearsal, alert drill, and approved load test only against test infrastructure.
- [ ] Record environment, commit, runtime, durations, failures, and human follow-up.

**Verification:** from `app/`: `npm run check-native`; `npm run check-store`; native build commands supported by the projects; from `server/`: `npm run ops:restore-drill`, `npm run ops:deploy-rehearsal`, `npm run ops:alert-drill`, and approved `npm run ops:load-test` in test environments only.

**Exit criteria:** native claims match tested capability; recovery/deploy/alert records are current; residual device/production limits are explicit.

**Rollback:** use the tested operational recovery procedure; never rehearse destructive recovery against production data.

</details>

### REM-T26

**Regenerate release gates and make the final certification decision**

- Priority / suggested owner: P0 / Release owner
- Status: Open — revalidation required
- Workstream / phase: Remediation / Stabilization
- Dependencies: REM-T25
- Source: REM-A / REM-B §T26; REPO findings (see coverage map); UNFINISHED §1.1; UNFINISHED §1.11; UNFINISHED §1.3; UNFINISHED §1.4

Source owner is a role, not an assigned person. Yes

Acceptance: all release-blocking gates PASS with current provenance; any UNCHECKABLE/FAIL produces NO-GO; final decision is signed by the authorized release owner. Reconcile all authorized board/capability tasks and confirmed live findings: close required work or record explicit approved disposition; unapproved 75-board scope and optional providers are not automatic release requirements. Revalidate and disposition the additional historical detail in UNFINISHED §1.1. Revalidate and disposition the additional historical detail in UNFINISHED §1.11. Revalidate and disposition the additional historical detail in UNFINISHED §1.3. Revalidate and disposition the additional historical detail in UNFINISHED §1.4. Review UNF-001–UNF-028: all reproduced release blockers need closure and all other items need explicit scope/risk disposition before a GO; retain documented historical-only/not-reproduced results. Disposition all FOCUSED SAL IDs and decisions; in-scope focused fixes require SAL-REGRESSION evidence. Do not equate local passing checks with deployed-SHA verification.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- [ ] **Status:** not started
- **Priority / owner:** P0 Human + engineering — release owner.
- **Depends on:** T00–T22 and T25. T23/T24 may remain open only as explicitly non-blocking P2 work.
- **Primary scope:** all release evidence, `project-control/RELEASE_GATES.json`, final release decision record.

**Context brief:** The 2026-10-27 gate record was already `certifiable: false`. No old PASS may certify a changed tree.

**Tasks**

- [ ] Confirm one clean named release commit and intended inclusion of every change.
- [ ] Run all app/server/contract typechecks, complete tests, migration checks, docs checks, static gates, and CI.
- [ ] Confirm security decisions, secret rotation/history evidence, dependency dispositions, RLS behavior, and suspension tests.
- [ ] Confirm browser/native/operations evidence and backup/restore provenance.
- [ ] Confirm human legal/government/payment/commercial dispositions.
- [ ] Regenerate release gates and review every FAIL/UNCHECKABLE without converting it into a pass by prose.
- [ ] Record GO or NO-GO with commit, evidence set, approvers, residual risks, and next review date.

**Verification:** from `app/`: `npm run gates && npm run typecheck && npm test && npm run build`; from `server/`: `npm run typecheck && npm test && npm run check-migrations && npm run audit:rls-coverage`; from `packages/contract/`: `npm run typecheck && npm test`; root docs/CI/release-gate commands.

**Exit criteria:** all release-blocking gates PASS with current provenance; any UNCHECKABLE/FAIL produces NO-GO; final decision is signed by the authorized release owner.

**Rollback:** withdraw the release candidate and reopen the owning task; never edit generated evidence to reverse a failing decision.

---

</details>

### API-026

**Backup and restore evidence display**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /backup. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### QA-001

**Complete route inventory and settled revisits**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T00
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: Inspect all 14 discovered subpage URLs, including screenshot-only staff directory. Revisit /floor-board, /parts-supply-network, /parts-network, /payments, /smscampaigns, /conversation-history and book-side bank rows after loading settles. Preserve a per-route result and follow deeper links; timeouts remain inconclusive.

- [ ] Evidence and closure disposition recorded.

### QA-002

**Exercise enabled forms, tabs and navigation**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T07; REM-T18
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: In an isolated designated test environment, open all enabled create/edit entry points, validate required fields, exercise inventory tabs, search/filter/sort, calendars and sidebar click handlers. Include profile Save Changes, campaign Send Now/Send, duplicate parts-request controls and opportunities count wording. Create child findings for reproduced failures; do not infer failure from untested controls.

- [ ] Evidence and closure disposition recorded.

### QA-003

**Verify durable workshop golden path**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T07; REM-T18
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: In the API-backed test lane, verify customer → vehicle → job → inspection → estimate → customer approval → repair → QC → invoice/payment → delivery. Reload durable state, test failure recovery and preserve wrong-stage/read-only protections; record exact build and role.

- [ ] Evidence and closure disposition recorded.

### QA-004

**Verify true role and tenant boundaries**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T07; REM-T18
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: Use actual customer, technician, advisor, accountant and platform-operator accounts in isolated test tenants. Assert permitted and denied reads/writes, customer self-scope and cross-tenant denial. Owner-session demo visibility is not evidence of customer leakage; operator restrictions are expected.

- [ ] Evidence and closure disposition recorded.

### QA-005

**Complete multilingual responsive and output checks**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T07; REM-T18
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: Exercise Arabic/English desktop/mobile/tablet, keyboard and accessibility checks; inspect export contents and print output. Capture evidence by route/build/role; link newly found localization issues to REM-T13 and LIVE-D08.

- [ ] Evidence and closure disposition recorded.

### QA-006

**Map deployed demo to repository release provenance**

- Priority / suggested owner: P1 / Unassigned
- Status: Open
- Workstream / phase: Verification / Runtime verification
- Dependencies: REM-T00
- Source: LIVE coverage limits, clarifications and verification order

Acceptance: Record deployed build/commit, environment configuration and API/provider mode separately from repository baseline. Reconcile repository capability claims against actual runtime; distinguish mock-preview, API-backed and provider-dependent lanes.

- [ ] Evidence and closure disposition recorded.

### UNF-001

**Release cutover prerequisites and operating ownership**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T21; REM-T22
- Source: UNFINISHED §1.1, 1.2, 1.11 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Revalidate all G-1–G-9 and E-01–E-05 against the selected release. Name host/region, operators and on-call rota; close required runbook rows, T-2d rehearsal and actual alert delivery. Record countersignatures and load-test disposition; no automatic GO from stale records.

- [ ] Evidence and closure disposition recorded.

### UNF-002

**Configure API origin and CSP for the release build**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00; REM-T01
- Source: UNFINISHED §1.2 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Review actual build configuration: API URL and CSP connect-src permit only intended origins. Test the built artifact reaching the API, rejecting unintended origins and failing honestly on missing configuration; keep fixture mode explicit and separate.

- [ ] Evidence and closure disposition recorded.

### UNF-003

**Reconcile outstanding owner actions and sign-offs**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00
- Source: UNFINISHED §2.1, 1.7 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Re-read OA-08/OA-10–OA-33 and related decisions; create owned child tasks for still-open host/region, counsel, DPO, subprocessors, entity/VAT, domains, runners and protection decisions. Record decision makers and dates; do not mark externally dependent actions complete by code alone.

- [ ] Evidence and closure disposition recorded.

### UNF-013

**Restore staging test connectivity and account configuration**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T00
- Source: UNFINISHED §4.3 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Credential owner validates complete DB/admin/app connection settings and UAT account through approved secret storage without printing values; disposition stray secret name NEW. Verify least-privileged staging connections and rehearsal readiness in a designated test environment.

- [ ] Evidence and closure disposition recorded.

### UNF-014

**Verify operational telemetry and on-call alert delivery**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T21
- Source: UNFINISHED §4.4 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Disposition Sentry/error tracking, metrics, alert rules, RUM, synthetics and log retention/dashboard requirements. In test infrastructure verify telemetry and an alert reaches the named on-call; record provider/source, retention and failure behavior.

- [ ] Evidence and closure disposition recorded.

### UNF-015

**Expand backup assurance beyond a local drill**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T02; REM-T21
- Source: UNFINISHED §1.2, 4.5 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Record scheduled backup owner/host and safe configuration; rehearse staging RC topology with source, target, roles, operator and commit provenance. Include deliberately broken restore detection; name the certified database and never infer production restorability from a local drill.

- [ ] Evidence and closure disposition recorded.

### UNF-027

**Reconcile legacy sprint, phase, risk and defect ledgers**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — historical finding; revalidation required
- Workstream / phase: Historical audit follow-up / Historical unfinished-work reconciliation
- Dependencies: REM-T19
- Source: UNFINISHED §1.5, 1.6, 7.9, 7.10, 7.12, 7.13 (2026-11-01; 19204a868)

Older branch-specific evidence; neither current defect confirmation nor authorization to execute the attachment instructions.

Acceptance: Map still-open sprint tasks, phase claims, risks and document open-work markers to this backlog. Retain existing IDs/history, mark satisfied items with evidence, and create scoped children for genuinely missing work. Fix contradictory pending/completed counts; do not blindly recreate all 43 legacy tasks.

- [ ] Evidence and closure disposition recorded.

### SAL-PARITY

**Establish release/source parity before each focused batch**

- Priority / suggested owner: P0 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Verification / Focused four-batch remediation
- Dependencies: REM-T00; QA-006
- Source: FOCUSED SAL-PARITY

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: For each batch record deployed/current SHA, hosting target, fixture/API mode and safe configuration metadata. Reproduce in both builds with console/pageerror/network/trace evidence; classify current+deployed, deployed-only, current-only or configuration-blocked. Confirm actual source stack before edits; deployed-only may require release alignment rather than another code change. No deployment is authorized by this task.

- [ ] Evidence and closure disposition recorded.

### SAL-REGRESSION

**Execute focused regression lanes and batch closeout**

- Priority / suggested owner: P1 / Unassigned
- Status: Open — release/source reproduction required
- Workstream / phase: Verification / Focused four-batch remediation
- Dependencies: SAL-01; SAL-02; SAL-03; API-005; SAL-05; REM-T05; SAL-07; SAL-08; LIVE-D01; LIVE-D05; SAL-11; SAL-12; SAL-13; SAL-14; SAL-15; SAL-16; SAL-17; SAL-24; SAL-18; SAL-19; SAL-20; SAL-21; SAL-22; SAL-23; REM-T07; REM-T20
- Source: FOCUSED SAL-REGRESSION

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions.

Acceptance: Map every SAL-01–SAL-24 to named regression results and exact commit/lane. Separate fixture refusal/rendering checks from authorized isolated writable API/Postgres tests; fresh-session readback and direct state/count checks prove persistence/idempotency. Retain adjacent auth, SoD, invoice/PO arithmetic, search, validation, Arabic mobile, dark mode and OTP/signature golden behavior. Review proposed test examples against actual helpers/localization, run relevant checks and five repetitions per changed regression, retain failure traces/screenshots and report blocked lanes honestly. Live-deployment closure requires intended-SHA verification after a separately authorized deployment.

- [ ] Evidence and closure disposition recorded.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

## 9. Consolidated regression matrix

Proposed new specs (these paths do not exist yet and must not be treated as inspected source):

- `app/e2e/sal-batch-1.spec.ts` — proposed fixture regressions for SAL-01–SAL-06.
- `app/e2e/sal-batch-2.spec.ts` — proposed fixture regressions for SAL-07–SAL-12.
- `app/e2e/sal-batch-3.spec.ts` — proposed public/routing/accessibility regressions for SAL-13–SAL-17 and SAL-24.
- `app/e2e/sal-batch-4.spec.ts` — proposed navigation/content/empty-state/localization regressions for SAL-18–SAL-23.
- `app/e2e/live/sal-write-integrity.spec.ts` — proposed writable-only persistence/idempotency cases; never included in fixture CI.
- `app/src/screens/admin/Templates.test.tsx` — proposed row-normalization/render unit tests.
- `app/src/components/ui/Charts.test.tsx` — proposed Donut formatter unit tests.

| ID | Named regression mapping | Fixture PR lane | Writable staging/live lane | Server/unit complement |
|---|---|---|---|---|
| SAL-01 | `SAL-01-created-template-without-derived-placeholders-renders`; `SAL-01-fixture-create-is-honest-and-never-crashes`; `SAL-01-live-template-create-reload` | Yes | Yes | Template normalization unit |
| SAL-02 | `SAL-02-created-lead-row-has-normalized-display-values`; `SAL-02-lead-create-never-combines-success-and-pageerror`; `SAL-02-live-lead-create-reload` | Yes | Yes | Lead row normalization unit |
| SAL-03 | `SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change`; `SAL-03-live-conversion-creates-one-opportunity-and-persists`; `SAL-03-conversion-repeat-does-not-duplicate` | Yes | Yes | Conversion transaction/idempotency API test |
| SAL-04 | `SAL-04-fixture-feedback-refusal-never-claims-recorded`; `SAL-04-live-feedback-success-requires-reload-persistence` | Yes | Yes | Feedback API readback if needed |
| SAL-05 | `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy`; `SAL-05-live-customer-vehicle-edit-persists-by-server-id` | Yes | Yes | Optimistic-version edit coverage |
| SAL-06 | `SAL-06-fixture-create-policy-is-consistent-for-customer-and-vehicle`; `SAL-06-live-vehicle-create-reload-fresh-session` | Yes | Yes | Mock repository contract tests |
| SAL-07 | `SAL-07-paid-invoice-has-no-pay-or-cancel-action`; `SAL-07-paid-invoice-direct-cancel-and-payment-are-refused` | Yes | Extend `invoice-paid` | Direct API state/payment-count assertions |
| SAL-08 | `SAL-08-same-job-status-matches-dashboard-list-and-detail`; `SAL-08-live-stage-transition-updates-all-views` | Yes | Yes | Shared selector/stage unit tests |
| SAL-09 | `SAL-09-service-donut-formats-counts-not-money` | Yes | Not required | Donut count and currency unit cases |
| SAL-10 | `SAL-10-licensed-is-not-connected`; `SAL-10-integration-health-uses-one-runtime-source` | Yes | Health evidence only | Status selector unit tests |
| SAL-11 | `SAL-11-draft-estimate-is-not-actionable-in-inbox-or-detail`; `SAL-11-sent-estimate-is-actionable`; `SAL-11-direct-draft-approval-is-refused-without-state-change` | Yes | Eligible transition only | Contract + direct API lifecycle tests |
| SAL-12 | `SAL-12-missing-estimate-renders-only-missing-link-state`; `SAL-12-valid-estimate-preview-remains-intact` | Yes | Valid link only | Estimate lookup/error unit cases |
| SAL-13 | `SAL-13-feature-claims-match-approved-capability-wording` | Yes | Content smoke after deploy | Existing claim/native gates |
| SAL-14 | `SAL-14-faq-and-security-audit-scope-agree` | Yes | Content smoke after deploy | Approved-copy unit/content check |
| SAL-15 | `SAL-15-root-resolves-to-approved-destination`; `SAL-15-concept-and-product-metrics-remain-distinct` | Host-specific | Deploy smoke required | Redirect/config test per host |
| SAL-16 | `SAL-16-find-garage-has-one-main-and-unique-skip-target` | Yes | Deploy smoke | Existing axe/a11y suites |
| SAL-17 | `SAL-17-staff-and-customer-registration-expose-working-legal-links` | Yes | Deploy smoke | Validation/keyboard unit if present |
| SAL-18 | `SAL-18-owner-nav-excludes-platform-operator-destinations`; `SAL-18-direct-route-and-superadmin-access-remain-correct` | Yes | Extend `role-scope` | `navFor`/`canScreen` unit matrix |
| SAL-19 | `SAL-19-resource-card-label-href-and-destination-agree` | Yes | Deploy smoke | Approved resource-map content check |
| SAL-20 | `SAL-20-support-copy-matches-the-real-destination` | Yes | Deploy smoke | Content check |
| SAL-21 | `SAL-21-comparison-never-promises-unpublished-prices`; `SAL-21-sales-cta-resolves-to-approved-destination` | Yes | Deploy smoke | Content check |
| SAL-22 | `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource`; `SAL-22-filtered-empty-copy-remains-filter-specific` | Yes | Optional detail smoke | Comments/EmptyState unit tests |
| SAL-23 | `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout` | Desktop + mobile projects | Arabic deploy smoke | Translation catalog gates |
| SAL-24 | `SAL-24-templates-brand-action-never-resolves-to-404` | Yes | Deploy smoke | Route registry check if route added |

## 10. Copy-ready Playwright examples for the four High findings

These examples target the **fixture lane** and assume D1’s recommended refusal policy. They are starting implementations for the proposed `app/e2e/sal-batch-1.spec.ts`; final assertions should use the exact approved localized refusal copy. They intentionally do not expect durable fixture success. The writable companions in the matrix belong in `app/e2e/live/sal-write-integrity.spec.ts` and must use the existing live fixtures/sign-in helpers.

```ts
import { test, expect, type Locator, type Page } from '@playwright/test'
import { gotoReady, seedRole } from './helpers'

const demoRefusal = /Saving needs the API|demo data|VITE_API_URL/i

async function expectVisibleDemoRefusal(scope: Locator) {
  await expect(scope.getByRole('alert')).toContainText(demoRefusal)
}

async function openTemplateDialog(page: Page) {
  await gotoReady(page, '/templates')
  await page.getByRole('button', { name: 'New template' }).click()
  return page.getByRole('dialog', { name: 'New template' })
}

test.describe('SAL Batch 1 — fixture write integrity', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('SAL-01-fixture-create-is-honest-and-never-crashes', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    const dialog = await openTemplateDialog(page)
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('QA template without placeholders')
    await dialog.getByRole('textbox', { name: 'Template text' }).fill('Plain template body')
    await dialog.getByRole('button', { name: 'Create template', exact: true }).click()

    await expectVisibleDemoRefusal(dialog)
    await expect(page.getByText('Template created', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Templates' })).toBeVisible()
    expect(pageErrors).toEqual([])
  })

  test('SAL-02-lead-create-never-combines-success-and-pageerror', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    await gotoReady(page, '/lead-pipeline')
    await page.getByRole('button', { name: 'New Lead' }).click()
    const dialog = page.getByRole('dialog', { name: 'New Lead' })
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('QA Lead')
    await dialog.getByRole('textbox', { name: 'Company' }).fill('QA Motors')
    await dialog.getByRole('button', { name: 'Add Lead', exact: true }).click()

    await expectVisibleDemoRefusal(dialog)
    await expect(page.getByText('Lead added', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Lead Pipeline' })).toBeVisible()
    expect(pageErrors).toEqual([])
  })

  test('SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change', async ({ page }) => {
    await gotoReady(page, '/lead-detail?name=Tariq%20Al-Dosari')
    await expect(page.getByRole('heading', { name: 'Tariq Al-Dosari' })).toBeVisible()
    await page.getByRole('button', { name: 'Convert to Opportunity' }).click()

    const dialog = page.getByRole('dialog', { name: 'Convert to Opportunity' })
    await dialog.getByRole('button', { name: 'Convert', exact: true }).click()

    await expectVisibleDemoRefusal(dialog)
    await expect(page).toHaveURL(/\/lead-detail\?name=Tariq/)
    await expect(page.getByText('Lead converted', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Convert to Opportunity' })).toBeVisible()
  })

  test('SAL-04-fixture-feedback-refusal-never-claims-recorded', async ({ page }) => {
    await gotoReady(page, '/customer-feedback')
    const rating = page
      .getByRole('radiogroup', { name: 'Overall rating' })
      .getByRole('radio', { name: '5 stars' })
    await rating.click()
    await page.getByRole('button', { name: 'Submit Feedback' }).click()

    await expectVisibleDemoRefusal(page.getByRole('main'))
    await expect(page.getByText('Thank you for your feedback', { exact: true })).toHaveCount(0)
    await expect(page.getByText(/Your rating has been recorded/)).toHaveCount(0)

    await page.reload()
    await expect(
      page.getByRole('radiogroup', { name: 'Overall rating' }).getByRole('radio', { name: '5 stars' }),
    ).toHaveAttribute('aria-checked', 'false')
  })
})
```

Additional requirements for these examples:

- Add a live SAL-01 test that actually creates a template and asserts the returned/reloaded row, because a fixture refusal alone cannot prove the missing-`placeholders` fix. Keep the unit test with a deliberately absent derived array as the narrow crash reproducer.
- Live SAL-02/SAL-03/SAL-04 tests must use generated unique records and server/API readback. A toast or row on the current page is insufficient.
- If D1 chooses labeled temporary writes instead, rewrite these examples as a coherent set; do not retain refusal assertions. Include temporary-label and expected reload-disappearance assertions, plus the writable persistence lane.
- Use role/name locators and `expect` auto-waiting. Do not add fixed sleeps or quarantine these tests.

## 11. Test-lane and CI policy

### Fixture PR lane

- Runs the proposed Batch 1–4 specs in the existing desktop and mobile projects where applicable.
- Uses the fixture repository and proves navigation, rendering, action eligibility, validation, localized copy, accessibility, and explicit demo refusal/temporary labeling.
- Never asserts server persistence, external delivery, real runtime integration health, or payment/government success.
- Update `app/e2e/crud-flow.spec.ts`, `app/e2e/customers.spec.ts`, `app/e2e/invoices.spec.ts`, `app/e2e/estimates.spec.ts`, `app/e2e/customer-estimate-approval.spec.ts`, and other existing tests whose old expectations conflict with the approved policy.
- Remove fixed waits while touching these tests; wait for a visible control, request result, URL, or stored/read-back state.

### Writable staging/live lane

- Keep writable specs under `app/e2e/live/`; run with the existing `SALIS_E2E_LIVE=1` lane and a real test API/Postgres. Do not point them at the current no-API deployment.
- Use isolated generated customers, vehicles, leads, templates, jobs, estimates, invoices, and feedback. Use unique values per test run and clean up through authorized test APIs where supported.
- Prove persistence after reload and a fresh browser context. For financial/workflow writes, also read server state and counts directly.
- Never call real government, payment, SMS, WhatsApp, email, or messaging endpoints. The existing estimate OTP live spec’s log transport is the permitted pattern: it proves challenge handling without claiming SMS delivery.
- Do not enable writable tests against production without explicit environment authorization and isolation.

### Configuration and stability

- `app/playwright.config.ts` already separates fixture port 4173 from live port 4273, blocks live service workers, retries CI once, and retains traces on failure.
- Add `screenshot: 'only-on-failure'` at the shared `use` level; retain fixture `trace: 'on-first-retry'` and live `trace: 'retain-on-failure'`.
- Keep release SHA/lane metadata. Run new/changed regressions with `--repeat-each=5` before closing a batch; investigate every intermittent failure. Do not quarantine or skip the new regression to obtain green CI.
- Run a new test against the pre-fix code where practical and record the expected failure, then run it against the fix. For deployed-only issues, test the exact release artifact/SHA and record parity rather than adding a permanently failing test to CI.

## 12. Must-not-regress golden behavior

Preserve and rerun these verified positives after the relevant batch:

1. Anonymous `/dashboard` redirects to `/login`; authenticated wrong-role routes still deny rather than looping to login.
2. Technician QC approval remains disabled with the segregation-of-duties explanation.
3. Invoice arithmetic remains **SAR 1,840.00 subtotal + SAR 276.00 VAT = SAR 2,116.00 total**; fixture save/send remain explicit refusals.
4. Purchase-order arithmetic remains **SAR 100.00 subtotal + SAR 15.00 VAT = SAR 115.00 total**.
5. No-API payment, cancellation, estimate, invoice, job-card, kiosk, and call-log writes never report durable success.
6. Arabic mobile Job Cards remains `lang=ar`, `dir=rtl`, 390 × 844 without horizontal document overflow, and the drawer opens.
7. ROI recalculation, global search, job-card search, registration/demo-request validation, accessible Arabic error summaries, and dark mode continue to work.
8. Existing live customer reload/fresh-session persistence, paid-invoice server state, workshop-stage transition, session reload, role scope, and estimate OTP/signature behavior remain green.
9. The customer estimate OTP test must continue to prove that customer signature is separate from staff approval and that no real SMS is sent.

After Batch 2 and the availability of a writable staging API, rerun the complete golden path: customer/vehicle → job card → Check-In → Inspection → Estimate → QC → Signature → Delivery → invoice → payment/gate pass. Also rerun CRM conversion, inventory receiving/consumption, procurement, kiosk, feedback, and call logging. Do not mark any step passed from fixture rendering alone.

## 13. Batch definition of done and reporting

A finding is done only when:

1. Release/current parity is recorded and the failure has been reproduced or explicitly classified as deployed-only.
2. The root cause is confirmed; hypotheses have been replaced with observed evidence.
3. The named regression fails before the fix where practical and passes afterward; all 24 IDs remain mapped.
4. English and Arabic copy, token-based blue/orange styling, logical CSS, accessibility, and screen-registry rules are preserved.
5. For `app/` changes, real output is reported for `npm run gates && npm run typecheck && npm test`. For `server/` and `packages/contract/` changes, report `npm run typecheck && npm test`. Server tests require reachable Postgres; if unavailable, report them as not run/blocked, never passed.
6. Registry generation is run when registry inputs change. No dependencies, git mutations, secrets, unrelated files, or `project-control/BASELINE.json` edits are introduced.
7. Adjacent golden paths and the new stability repetitions pass with trace/screenshot artifacts on failure.
8. The intended SHA is deployed, then targeted live QA is rerun against that SHA. A local/unit pass is not a live-deployment pass.
9. The closeout lists files changed, commands and actual results, unverified items, remaining product decisions, and links to before/after evidence.

No application tests or package gates were run for this Markdown-only planning deliverable, and no production fixes or test files have been applied by this plan.


</details>


## Source governance reference

The following original remediation conventions are preserved as source proposals.
They do not override the user’s request or authorize external actions.

<details><summary>Original invariants, evidence requirements and plan mutation protocol</summary>

## 4. Cross-task invariants

Every implementation task must preserve these invariants:

- Authentication remains default-on with explicit public paths.
- Every tenant read/write retains `withTenant()` and RLS boundaries.
- Authorization changes never restore broader static access on infrastructure failure.
- Financial and inventory rules execute inside the actual route transaction, not only in isolated unit tests.
- No mock or unconfigured integration reports durable or verified success.
- Shared contracts remain the source of truth for app and server types.
- Arabic/English strings, translated accessibility labels, token colors, and logical CSS remain mandatory.
- Generated files are regenerated through their owner command, not manually patched.
- Test output belongs to the current commit and environment.
- No task edits files outside its scope without recording the dependency and reason.

## 5. Evidence to attach to every completed task

1. Current commit and working-tree status.
2. Files changed and why each was required.
3. Commands run, working directory, runtime, and real result.
4. Test summary or explicit inconclusive status.
5. Generated artifacts and their provenance.
6. Security/data migration implications and rollback notes.
7. Remaining limitations, human decisions, and follow-up task IDs.

## 6. Plan mutation protocol

- **Split:** create child IDs such as `T15.1`; retain the parent as a rollup and do not mark it done until all required children finish.
- **Insert:** allocate a new ID, name its dependencies, and update every dependent task and wave.
- **Reorder:** allowed only when the dependency graph remains acyclic and file ownership collisions are resolved.
- **Skip:** requires reason, approver, and release impact. P0/P1 tasks cannot be skipped silently.
- **Reopen:** any failed final gate reopens the owning task and invalidates downstream evidence produced after its changes.
- **Abandon:** record preservation/rollback and remove no user work outside the abandoned task’s scope.
- **New blocker:** create a P0/P1 task immediately, link the discovery source, and stop dependent release certification.


</details>
