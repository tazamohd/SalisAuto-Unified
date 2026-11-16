# 05 — Design system, navigation & localization

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Board authorization/source decisions, shared UI, shell/navigation, registry mapping and Arabic completeness.

**23 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [REM-T13](05-design-system-navigation-and-localization.md#rem-t13) | P1 | Restore Arabic literal and text-prop completeness |
| [REM-T14](05-design-system-navigation-and-localization.md#rem-t14) | P1 | Restore UX states and remove pending-route placeholders |
| [SET-001](05-design-system-navigation-and-localization.md#set-001) | P0 | Confirm authorized board scope |
| [SET-002](05-design-system-navigation-and-localization.md#set-002) | P0 | Decide design-source precedence |
| [SET-003](05-design-system-navigation-and-localization.md#set-003) | P0 | Select dashboard direction and resolve Main/Dashboard |
| [SET-004](05-design-system-navigation-and-localization.md#set-004) | P0 | Archive an immutable design source |
| [SET-006](05-design-system-navigation-and-localization.md#set-006) | P0 | Resolve board identities and route ownership |
| [SET-007](05-design-system-navigation-and-localization.md#set-007) | P1 | Add versioned mappings and coverage checks |
| [SET-010](05-design-system-navigation-and-localization.md#set-010) | P1 | Audit shared tokens and bilingual primitives |
| [FIX-001](05-design-system-navigation-and-localization.md#fix-001) | P1 | Resolve sidebar role-filtered navigation deviation |
| [FIX-002](05-design-system-navigation-and-localization.md#fix-002) | P1 | Implement live sidebar counts or record approved exclusion |
| [FIX-003](05-design-system-navigation-and-localization.md#fix-003) | P1 | Resolve branch badge versus switcher |
| [FIX-005](05-design-system-navigation-and-localization.md#fix-005) | P1 | Integrate shared breadcrumbs |
| [FIX-014](05-design-system-navigation-and-localization.md#fix-014) | P1 | Audit all historical commit deferrals |
| [BOARD-076](05-design-system-navigation-and-localization.md#board-076) | P1 | Port and verify Sidebar |
| [BOARD-077](05-design-system-navigation-and-localization.md#board-077) | P1 | Port and verify Stepper |
| [BOARD-039](05-design-system-navigation-and-localization.md#board-039) | P2 | Port and verify States |
| [BOARD-065](05-design-system-navigation-and-localization.md#board-065) | P2 | Port and verify SystemStates |
| [LIVE-D08](05-design-system-navigation-and-localization.md#live-d08) | P2 | Mixed localization |
| [UNF-021](05-design-system-navigation-and-localization.md#unf-021) | P3 | Obtain Arabic-speaking owner terminology review |
| [UNF-022](05-design-system-navigation-and-localization.md#unf-022) | P1 | Resolve feature-layout definitions and stale route mappings |
| [UNF-024](05-design-system-navigation-and-localization.md#unf-024) | P1 | Repair registry attribution and overstated capability metadata |
| [SAL-18](05-design-system-navigation-and-localization.md#sal-18) | P3 | Owner sees inaccessible admin destinations (Low) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](03-database-migrations-and-contracts.md#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T03](02-engineering-ci-and-test-foundations.md#rem-t03) | 02 — Engineering, CI & test foundations |
| [REM-T04](02-engineering-ci-and-test-foundations.md#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T06](02-engineering-ci-and-test-foundations.md#rem-t06) | 02 — Engineering, CI & test foundations |
| [REM-T07](02-engineering-ci-and-test-foundations.md#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | 06 — Data provenance & demo-write policy |
| [SAL-PARITY](14-qa-operations-documentation-and-release.md#sal-parity) | 14 — QA, operations, documentation & release |

## Full original task cards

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

