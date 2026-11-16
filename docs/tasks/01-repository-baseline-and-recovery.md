# 01 — Repository baseline & recovery

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Authoritative tree, preservation, repository integrity, cleanup ownership and unmerged work.

**6 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | P0 | Preserve and rebaseline the authoritative working tree |
| [REM-T25](01-repository-baseline-and-recovery.md#rem-t25) | P2 | Establish repository ownership and safely remove accidental clutter |
| [UNF-008](01-repository-baseline-and-recovery.md#unf-008) | P2 | Disposition the zero-byte key-shaped artifact |
| [UNF-017](01-repository-baseline-and-recovery.md#unf-017) | P1 | Check repository object integrity and preserve recovery options |
| [UNF-018](01-repository-baseline-and-recovery.md#unf-018) | P1 | Triage historical database dump and repository slimming proposal |
| [UNF-025](01-repository-baseline-and-recovery.md#unf-025) | P1 | Reconcile unmerged branches, worktrees and stashes |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T01](02-engineering-ci-and-test-foundations.md#rem-t01) | 02 — Engineering, CI & test foundations |
| [REM-T10](04-security-permissions-and-isolation.md#rem-t10) | 04 — Security, permissions & isolation |
| [REM-T19](14-qa-operations-documentation-and-release.md#rem-t19) | 14 — QA, operations, documentation & release |

## Full original task cards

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

