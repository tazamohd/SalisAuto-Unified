# 06 — Data provenance & demo-write policy

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

One repository-wide data/write policy, fixture/API selection, screen wiring and truthful data claims.

**4 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | P0 | Remove fake persistence and restore repository parity |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | P2 | Verify live-API and unwired-screen classifications |
| [LIVE-D04](06-data-provenance-and-demo-policy.md#live-d04) | P1 | Demo records described as real server records |
| [SAL-D1](06-data-provenance-and-demo-policy.md#sal-d1) | P1 | Confirm one demo-write contract |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T04](02-engineering-ci-and-test-foundations.md#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T06](02-engineering-ci-and-test-foundations.md#rem-t06) | 02 — Engineering, CI & test foundations |
| [REM-T14](05-design-system-navigation-and-localization.md#rem-t14) | 05 — Design system, navigation & localization |
| [SAL-PARITY](14-qa-operations-documentation-and-release.md#sal-parity) | 14 — QA, operations, documentation & release |

## Full original task cards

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

