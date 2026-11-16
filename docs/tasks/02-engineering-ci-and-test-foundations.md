# 02 — Engineering, CI & test foundations

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Missing tooling, compiler blockers, complete package suites, endpoint tests and maintainability.

**12 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [REM-T01](02-engineering-ci-and-test-foundations.md#rem-t01) | P0 | Restore CI, lockfile, and documentation tooling |
| [REM-T03](02-engineering-ci-and-test-foundations.md#rem-t03) | P0 | Classify and repair server compilation blockers |
| [REM-T04](02-engineering-ci-and-test-foundations.md#rem-t04) | P0 | Restore frontend type correctness by contract cluster |
| [REM-T06](02-engineering-ci-and-test-foundations.md#rem-t06) | P0 | Drive the complete frontend suite to green |
| [REM-T07](02-engineering-ci-and-test-foundations.md#rem-t07) | P0 | Complete the backend suite and stabilize worker teardown |
| [REM-T17](02-engineering-ci-and-test-foundations.md#rem-t17) | P2 | Close or explicitly disposition unmatched endpoint tests |
| [REM-T23](02-engineering-ci-and-test-foundations.md#rem-t23) | P2 | Modularize oversized hand-written server modules incrementally |
| [REM-T24](02-engineering-ci-and-test-foundations.md#rem-t24) | P2 | Triage TODO/FIXME markers and explicit `any` occurrences |
| [UNF-011](02-engineering-ci-and-test-foundations.md#unf-011) | P0 | Diagnose hosted CI startup failures |
| [UNF-016](02-engineering-ci-and-test-foundations.md#unf-016) | P1 | Wire and validate currently required build and runtime gates |
| [UNF-023](02-engineering-ci-and-test-foundations.md#unf-023) | P2 | Make shared component test selectors intentional |
| [UNF-028](02-engineering-ci-and-test-foundations.md#unf-028) | P1 | Make conditional E2E and Arabic completeness checks meaningful |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](03-database-migrations-and-contracts.md#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T08](04-security-permissions-and-isolation.md#rem-t08) | 04 — Security, permissions & isolation |
| [REM-T09](04-security-permissions-and-isolation.md#rem-t09) | 04 — Security, permissions & isolation |
| [REM-T11](04-security-permissions-and-isolation.md#rem-t11) | 04 — Security, permissions & isolation |
| [REM-T12](04-security-permissions-and-isolation.md#rem-t12) | 04 — Security, permissions & isolation |
| [REM-T13](05-design-system-navigation-and-localization.md#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T15](03-database-migrations-and-contracts.md#rem-t15) | 03 — Database, migrations & contracts |
| [REM-T16](03-database-migrations-and-contracts.md#rem-t16) | 03 — Database, migrations & contracts |
| [REM-T20](14-qa-operations-documentation-and-release.md#rem-t20) | 14 — QA, operations, documentation & release |

## Full original task cards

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

