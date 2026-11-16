# 03 — Database, migrations & contracts

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Migration lineage, referential integrity, lifecycle contracts and request-validation boundaries.

**5 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [REM-T02](03-database-migrations-and-contracts.md#rem-t02) | P0 | Reconcile migration journals, snapshots, and upgrade lineage |
| [REM-T15](03-database-migrations-and-contracts.md#rem-t15) | P2 | Disposition convention-only relationships and referential integrity |
| [REM-T16](03-database-migrations-and-contracts.md#rem-t16) | P2 | Disposition undeclared lifecycle transitions |
| [UNF-019](03-database-migrations-and-contracts.md#unf-019) | P1 | Repair non-monotonic migration timestamps and DEF-094 evidence |
| [UNF-020](03-database-migrations-and-contracts.md#unf-020) | P2 | Audit shared-contract request validation boundaries |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T03](02-engineering-ci-and-test-foundations.md#rem-t03) | 02 — Engineering, CI & test foundations |
| [REM-T07](02-engineering-ci-and-test-foundations.md#rem-t07) | 02 — Engineering, CI & test foundations |

## Full original task cards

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

