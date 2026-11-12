# 11 — Administration, HR & templates

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Workshop/advanced settings, staff/branches, payroll, subscriptions, knowledge articles and document templates.

**16 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [BOARD-031](11-administration-hr-and-templates.md#board-031) | P2 | Port and verify Staff |
| [BOARD-032](11-administration-hr-and-templates.md#board-032) | P2 | Port and verify ShiftRoster |
| [BOARD-033](11-administration-hr-and-templates.md#board-033) | P2 | Port and verify LeaveRequests |
| [BOARD-034](11-administration-hr-and-templates.md#board-034) | P2 | Port and verify SettingsHome |
| [BOARD-035](11-administration-hr-and-templates.md#board-035) | P2 | Port and verify SettingsTemplates |
| [BOARD-036](11-administration-hr-and-templates.md#board-036) | P2 | Port and verify SettingsZatca |
| [BOARD-061](11-administration-hr-and-templates.md#board-061) | P2 | Port and verify PayrollPrep |
| [API-006](11-administration-hr-and-templates.md#api-006) | P1 | Workshop settings |
| [API-007](11-administration-hr-and-templates.md#api-007) | P1 | Advanced settings |
| [API-021](11-administration-hr-and-templates.md#api-021) | P2 | HR payroll summary |
| [API-025](11-administration-hr-and-templates.md#api-025) | P2 | Subscription data |
| [API-028](11-administration-hr-and-templates.md#api-028) | P2 | Branch creation |
| [API-029](11-administration-hr-and-templates.md#api-029) | P2 | Staff and team creation |
| [API-030](11-administration-hr-and-templates.md#api-030) | P2 | Knowledge article creation |
| [SAL-01](11-administration-hr-and-templates.md#sal-01) | P1 | Template creation crashes the screen (High) |
| [SAL-24](11-administration-hr-and-templates.md#sal-24) | P3 | Brand Identity link resolves to 404 (Low) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T04](02-engineering-ci-and-test-foundations.md#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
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
| [SAL-PARITY](14-qa-operations-documentation-and-release.md#sal-parity) | 14 — QA, operations, documentation & release |
| [SAL-D1](06-data-provenance-and-demo-policy.md#sal-d1) | 06 — Data provenance & demo-write policy |

## Full original task cards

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

