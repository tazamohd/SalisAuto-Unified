# 04 — Security, permissions & isolation

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Authorization, suspension, credentials, dependency risks, RLS, consent boundaries and audit access.

**10 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [REM-T08](04-security-permissions-and-isolation.md#rem-t08) | P1 | Make authorization-policy failure behavior safe |
| [REM-T09](04-security-permissions-and-isolation.md#rem-t09) | P1 | Enforce tenant suspension on existing sessions |
| [REM-T10](04-security-permissions-and-isolation.md#rem-t10) | P1 | Verify/rotate documented credentials and scan history |
| [REM-T11](04-security-permissions-and-isolation.md#rem-t11) | P1 | Remediate production dependency advisories |
| [REM-T12](04-security-permissions-and-isolation.md#rem-t12) | P1 | Repair RLS audit and expand behavioral isolation evidence |
| [BOARD-062](04-security-permissions-and-isolation.md#board-062) | P2 | Port and verify SettingsRoles |
| [API-010](04-security-permissions-and-isolation.md#api-010) | P1 | Audit event history |
| [UNF-007](04-security-permissions-and-isolation.md#unf-007) | P0 | Revalidate security evidence gaps beyond known audit findings |
| [UNF-012](04-security-permissions-and-isolation.md#unf-012) | P1 | Establish effective main-branch merge protection |
| [UNF-026](04-security-permissions-and-isolation.md#unf-026) | P0 | Verify staff write-deny for notification preferences and consent |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](03-database-migrations-and-contracts.md#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T04](02-engineering-ci-and-test-foundations.md#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T06](02-engineering-ci-and-test-foundations.md#rem-t06) | 02 — Engineering, CI & test foundations |
| [REM-T07](02-engineering-ci-and-test-foundations.md#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T13](05-design-system-navigation-and-localization.md#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](05-design-system-navigation-and-localization.md#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](05-design-system-navigation-and-localization.md#set-001) | 05 — Design system, navigation & localization |
| [SET-002](05-design-system-navigation-and-localization.md#set-002) | 05 — Design system, navigation & localization |
| [SET-004](05-design-system-navigation-and-localization.md#set-004) | 05 — Design system, navigation & localization |
| [SET-006](05-design-system-navigation-and-localization.md#set-006) | 05 — Design system, navigation & localization |
| [SET-007](05-design-system-navigation-and-localization.md#set-007) | 05 — Design system, navigation & localization |
| [SET-010](05-design-system-navigation-and-localization.md#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](05-design-system-navigation-and-localization.md#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](05-design-system-navigation-and-localization.md#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](05-design-system-navigation-and-localization.md#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](05-design-system-navigation-and-localization.md#board-077) | 05 — Design system, navigation & localization |

## Full original task cards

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

