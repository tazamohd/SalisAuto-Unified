# SALIS AUTO — Focused Bug-Fix and Regression Plan

## 1. Purpose and delivery boundary

This plan converts the completed live-site audit into four implementation batches covering **all 24 findings, SAL-01 through SAL-24**. It is a planning deliverable only: it does not authorize production writes, external-provider calls, or a deployment.

Each finding has an observed result, a source-level hypothesis or parity note, implementation steps, an owner, dependencies, acceptance criteria, and at least one named regression. Root causes marked as hypotheses must be confirmed by reproduction before editing; the audit evidence is not a substitute for a current-source stack trace.

### Evidence base

- `qa-reports/SALIS-AUTO-LIVE-QA-REPORT.md`
- `qa-reports/SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json`
- `qa-reports/SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json`
- `qa-reports/full-site-audit.mjs`
- `qa-reports/targeted-flow-audit.mjs`
- `qa-reports/build-qa-report.mjs`

The final audit covers 177 matrix entries, 418 generic button interactions, 72 dialog passes, 7 standalone form passes, 17 tab-state visits, and 17 targeted scenarios. Forty-five routes exposed API/no-data notices. The deployed site is a fixture/demo build without a writable API. **An explicit no-API refusal is an honest boundary, not proof of persistence.**

## 2. Release/source parity gate — complete before every batch

The deployed release and this branch are not always equivalent. Fixing the current tree without establishing parity could either miss the deployed defect or revert newer correct behavior.

Known differences and conflicts:

1. `app/src/data/repository/mock.ts` currently implements mutable, session-local create/update/delete operations and resets them on reload. In contrast, `app/src/data/http/repository.test.ts` expects mock create/update/delete to throw `RepositoryError`. Several screen comments also say fixture writes refuse. This is a current-tree contract conflict; no assumption is made that those tests currently pass.
2. Deployed lead conversion is a silent no-op, while current `app/src/screens/crm/LeadDetail.tsx` opens `app/src/screens/crm/ConvertLeadModal.tsx` and calls the conversion API.
3. Deployed `/` resolves to `/2030/`; current React routing in `app/src/routes/index.tsx` points `/` to `/public-portal/landing`, but `app/vercel.json` redirects `/` to `/2030/`. Root `vercel.json`, `netlify.toml`, and `nginx.conf` do not make the same decision. Hosting therefore changes the result.
4. Current `app/src/screens/workshop/JobDetail.tsx` and `app/src/screens/workshop/JobCards.tsx` do not contain all the deployed literals associated with SAL-22 and SAL-23. Those findings need release-SHA reproduction before choosing an edit.
5. Current navigation filtering in `app/src/data/rbac.ts` already calls the same `canScreen` predicate used by `app/src/routes/RequireAccess.tsx`; SAL-18 may consequently be deployed-only or configuration-specific.

For each batch:

1. Record the deployed release SHA, current branch SHA, build mode, API base configuration **without exposing secrets**, and hosting platform.
2. Reproduce the finding against the deployed artifact and the exact current branch. Capture browser console, `pageerror`, network refusal, and screenshot/trace where relevant.
3. Classify it as **current and deployed**, **deployed-only**, **current-only**, or **not reproducible pending configuration**.
4. Fix the still-valid root cause. For deployed-only findings, first determine whether the correct action is to deploy the newer intended SHA rather than write another code fix.
5. Put the release SHA in test metadata and the final verification report. Do not report a fix as live-verified while a different SHA is deployed.

## 3. Decisions that must be explicit

### D1 — Demo-write contract (Batch 1 gate)

**Recommended default: fixture writes refuse centrally and honestly.** The repository already has a test describing that contract, and it avoids success copy that implies durability.

- Implement one policy in `app/src/data/repository/mock.ts`; do not scatter special cases across screens.
- Fixture create/update/delete/bulk variants must follow the same policy.
- Success toasts, success panels, navigation, and row insertion occur only after an accepted write resolves.
- Rewrite existing fixture CRUD tests that currently expect temporary success. Do not add new refusal tests beside old success tests and leave the suite contradictory.
- If Product instead chooses temporary demo writes, every affected success toast and inserted row must say **“temporary demo session only”**, and reload disappearance must be an explicitly tested outcome. A temporary row must never produce “recorded”, “saved”, or equivalent durable-success wording. This alternative requires a deliberate, repository-wide change to `app/src/data/http/repository.test.ts`, not a silent test deletion.

The examples in §9 assume the recommended refusal policy. Writable persistence assertions belong only in the live/staging lane.

### D2 — Estimate approval eligibility (Batch 2 gate)

The current shared contract explicitly permits `draft → approved`; `packages/contract/src/entities/estimate.ts` documents that choice, and `server/tests/estimate-lifecycle.test.ts` approves a draft. SAL-11 therefore cannot be fixed only by hiding buttons.

**Recommended workflow: only `sent` estimates are eligible for staff Approve/Decline in the inbox and detail views; drafts must first be submitted.** If Product confirms a different lifecycle, encode that lifecycle instead. Update the contract, server routes/tests, fixture selector, and both screens together. Never claim a UI-only change tightened server enforcement.

### D3 — Integration vocabulary (Batch 2 gate)

Product and Engineering must distinguish **licensed/configured**, **sandbox**, **runtime connected**, and **health unknown**. Do not equate an active licence with a live connection. Either consume one Integration Center status model everywhere or label each dataset’s different meaning explicitly.

### D4 — Public claims and campaign routing (Batch 3 gate)

Product/Marketing/Security must approve capability, audit, resource, support, and pricing wording against verified capabilities. Release must decide whether `/2030/` is an intentional campaign root or whether `/` must open the normal product landing page. Encode the chosen behavior consistently for each supported hosting target.

## 4. Execution order and ownership

| Batch | Findings | Primary owner | Required collaborators | Exit condition |
|---|---|---|---|---|
| 1 — Runtime and write integrity | SAL-01–SAL-06 | Frontend/data-layer engineer | QA, Product for D1, Backend for writable verification | No crash/no-op/false durable success; one coherent fixture policy; writable records persist |
| 2 — Lifecycle and shared truth | SAL-07–SAL-12 | Workflow/full-stack engineer | Backend, QA, Product for D2/D3 | Entity state and action eligibility agree across UI, contract, API, and reports |
| 3 — Public truth, routing, and access | SAL-13–SAL-17, SAL-24 | Frontend/public-surface engineer | Release, Product/Marketing, Security, Accessibility | Approved copy/routing, valid landmarks and legal links, no broken internal destination |
| 4 — Navigation and product polish | SAL-18–SAL-23 | Frontend engineer | RBAC owner, Content/Support/Commercial, Arabic reviewer, QA | Role-correct navigation, honest destinations/copy, contextual empty states, Arabic mobile parity |

Batches 1 and 2 should not be merged into one large change: Batch 1 establishes the write contract on which Batch 2 lifecycle tests depend. Batch 3’s `/2030/` decision is independent of Batch 4 navigation work. SAL-24 is grouped with Batch 3 because it is a public/internal routing integrity fix even though its source link is in Templates.

---

## 5. Batch 1 — Runtime failures, conversion, and write integrity

### SAL-01 — Template creation crashes the screen (High)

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

### SAL-02 — Lead creation throws after a success toast (High)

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

### SAL-03 — Convert to Opportunity is a silent no-op (High)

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

### SAL-04 — Feedback claims recording but resets after reload (High)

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

### SAL-05 — Seeded customer and vehicle edits fail with missing IDs (Medium)

**Observed.** Saving unchanged Ahmed Al-Rashid and vehicle RUH 4821 records produces “This record has no id, so it cannot be saved”.

**Current-source diagnosis.** `app/src/screens/registry/CustomerForm.tsx` and `app/src/screens/registry/VehicleForm.tsx` require `rowId`; generated rows in `app/src/data/generated/tables.ts` lack usable persistence IDs. This is an honest low-level guard surfacing in the wrong vocabulary.

**Implementation.** Apply D1 before the row-ID guard leaks: disable/refuse fixture edit with “demo data; saving needs the API”, not “record has no id”. Keep the low-level guard as defence in depth. Do not invent production ULIDs for generated fixtures merely to simulate persistence. Live edit must use the server `_id`/ULID and verify version conflicts still refuse safely.

**Files.** The two forms above, `app/src/screens/registry/writes.tsx`, `app/src/data/generated/tables.ts` (read-only evidence; do not hand-edit generated output), `app/src/data/repository/mock.ts`, and existing customer/vehicle E2E specs.

**Owner/dependencies.** Frontend/data engineer; D1; Backend only for live edit/readback issues.

**Acceptance.** Fixture users see a product-level demo refusal/disabled explanation; no implementation-only ID error. Live unchanged and changed edits succeed with a valid server ID, persist after reload, and stale versions are rejected without overwriting newer data.

**Regression.** `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy` and `SAL-05-live-customer-vehicle-edit-persists-by-server-id`.

### SAL-06 — Customer and vehicle create success is temporary (Medium)

**Observed.** Add Customer and Add Vehicle show success and insert rows, but both disappear after reload.

**Current-source diagnosis.** This is the direct consequence of session-local writes in `app/src/data/repository/mock.ts` combined with generic “added” success in the registry forms. The dialogs disclose demo mode, but the outcome wording still implies persistence.

**Implementation.** Implement D1 once, then update customer/vehicle forms and all generic CRUD call sites to follow it. Rewrite the temporary in-memory create/edit/delete assertions in `app/e2e/crud-flow.spec.ts` and related specs. Replace fixed `waitForTimeout(500)` calls with observable expectations. Extend the existing live customer persistence pattern to vehicle and ensure fresh-session readback.

**Files.** `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`, `app/src/screens/registry/CustomerForm.tsx`, `app/src/screens/registry/VehicleForm.tsx`, `app/e2e/crud-flow.spec.ts`, `app/e2e/customers.spec.ts`, `app/e2e/live/customer-persistence.spec.ts`, and the proposed live write-integrity spec listed in §8.

**Owner/dependencies.** Frontend/data engineer and QA; D1; writable staging API for persistence proof.

**Acceptance.** One repository-wide policy; no contradictory tests; no unqualified temporary success; live customer and vehicle creates persist after reload and fresh session.

**Regression.** `SAL-06-fixture-create-policy-is-consistent-for-customer-and-vehicle`, `SAL-06-live-vehicle-create-reload-fresh-session`, and the existing live customer persistence scenario retained as a must-pass adjacent test.

---

## 6. Batch 2 — Lifecycle eligibility and shared operational truth

### SAL-07 — Paid invoices expose payment and cancellation (Medium)

- **Evidence/source:** Paid INV-2026-0140 and INV-2026-0138 expose both actions. `app/src/screens/finance/InvoiceActions.tsx` computes cancel as permission plus `!cancelled`, while pay uses `paymentBlockedReason`. The shared contract in `packages/contract/src/entities/invoice.ts` marks `paid` and `cancelled` final. `server/src/routes/invoices.ts` applies lifecycle/immutability checks, and `settleInvoice` checks payment eligibility, but direct paid-cancel/paid-payment attempts still need explicit regression evidence.
- **Fix:** Define one lifecycle eligibility function for pay/issue/cancel, driven by status and balance, and reuse it in list and detail. Paid, cancelled, and credited/final states expose neither payment nor cancellation. Preserve legal draft cancellation and valid unpaid/partial payment. Add direct API attempts against paid invoices and assert no ledger/payment/status change.
- **Files:** `app/src/screens/finance/InvoiceActions.tsx`, its payment helper/API module, `packages/contract/src/entities/invoice.ts` (reuse, not casually redefine), `server/src/routes/invoices.ts`, `server/tests/invoice-payment-flow.test.ts`, `app/e2e/invoices.spec.ts`, `app/e2e/live/invoice-paid.spec.ts`.
- **Owner/dependencies:** Full-stack finance engineer; Backend and QA; no payment gateway calls.
- **Acceptance:** No forbidden actions in list/detail; direct API cancellation/payment of a paid invoice is refused and state remains paid with balance zero and unchanged payment count.
- **Regression:** `SAL-07-paid-invoice-has-no-pay-or-cancel-action`, `SAL-07-paid-invoice-direct-cancel-and-payment-are-refused`, and extend the live paid-invoice scenario to assert Cancel is absent/refused.

### SAL-08 — Dashboard and Job Cards status data disagree (Medium)

- **Evidence/source:** Dashboard showed active jobs at Check-In while Job Cards showed other stages. Current `app/src/screens/dashboard/OperationalDashboard.tsx` and `app/src/screens/workshop/JobCards.tsx` both read `jobs`, but dashboard aggregation uses `app/src/screens/dashboard/kpis.tsx` and workshop display uses `app/src/screens/workshop/stages.ts`. Aggregation/vocabulary drift or a stale deployed artifact is a hypothesis, not yet a proven entity mismatch.
- **Fix:** Capture the same job’s ID/code, raw `st`, raw `stage`, and displayed label on both routes. Reuse one query/selectors and one stage vocabulary; do not fix aggregate labels alone. If pagination causes disagreement, use a server-backed aggregate rather than treating page 1 as the organization total.
- **Files:** The four files above, `app/src/data/useCollection.ts`, and `app/e2e/live/workshop-stage.spec.ts`.
- **Owner/dependencies:** Workshop/dashboard engineer; Backend if aggregate endpoint/pagination is implicated.
- **Acceptance:** The same job shows the same canonical status on Dashboard, Job Cards, and detail before and after a transition; aggregate counts reconcile to the same scope.
- **Regression:** `SAL-08-same-job-status-matches-dashboard-list-and-detail` and `SAL-08-live-stage-transition-updates-all-views`.

### SAL-09 — Jobs by Service counts render as currency (Medium)

- **Evidence/source:** Every value is SAR 1.00. `app/src/screens/accounting/Reports.tsx` constructs integer counts and `app/src/components/ui/Charts.tsx` renders every Donut segment through `Money`. This root cause is confirmed by inspection.
- **Fix:** Add an explicit count formatter/value-kind API to Donut, or use a count-specific chart component. Preserve currency formatting for financial Donuts; do not strip SAR globally.
- **Files:** Both files above and `app/e2e/dashboard.spec.ts` or the proposed Batch 2 spec.
- **Owner/dependencies:** Frontend reporting engineer; QA.
- **Acceptance:** A service with multiple jobs displays its integer count with no SAR/decimals; financial charts retain currency; Arabic formatting remains coherent.
- **Regression:** `SAL-09-service-donut-formats-counts-not-money` with one multi-job fixture and one currency-Donut control case.

### SAL-10 — Integration connection counts contradict (Medium)

- **Evidence/source:** `app/src/screens/admin/OEMIntegrations.tsx` counts configured `oemTools` as connected; `app/src/screens/crm/tasks-agents.tsx` counts live/sandbox integrations; `app/src/screens/admin/SystemIntegrations.tsx` requires live server health evidence. These are different datasets and semantics.
- **Fix:** Resolve D3. Prefer a shared Integration Center status model for runtime health. If licence configuration remains separate, rename counts to “licensed/configured” and show runtime health as “unknown” without API evidence. Never infer connected from active licence.
- **Files:** The three files above and their integration status types/data sources.
- **Owner/dependencies:** Integrations engineer; Product and Backend.
- **Acceptance:** No unqualified cross-page contradiction; fixture mode reports health unknown; live connected counts require current server evidence; licensed/configured counts are explicitly distinct.
- **Regression:** `SAL-10-licensed-is-not-connected` and `SAL-10-integration-health-uses-one-runtime-source`.

### SAL-11 — Draft estimates expose approval actions (Medium)

- **Evidence/source:** `app/src/screens/workshop/ApprovalInbox.tsx` includes every non-approved/non-rejected estimate; `app/src/screens/workshop/EstimateDetail.tsx` permits anything not decided. The shared contract and existing server test currently allow draft approval, so this requires D2 rather than a button-only change.
- **Fix:** Encode the approved eligibility rule in the contract/shared helper and mirror it in inbox, detail, server approve/reject routes, and tests. Under the recommended policy, only `sent` is actionable; drafts require submit/send; approved/rejected remain read-only; expired estimates follow the contract.
- **Files:** Both screens, `packages/contract/src/entities/estimate.ts`, `packages/contract/src/rules/transitions.ts` if helper exposure changes, `server/src/routes/estimates.ts`, `server/tests/estimate-lifecycle.test.ts`, `app/e2e/estimates.spec.ts`, `app/e2e/customer-estimate-approval.spec.ts`.
- **Owner/dependencies:** Full-stack workflow engineer; Product approval of D2; Backend/QA.
- **Acceptance:** Draft has no Approve/Decline in inbox/detail under the recommended policy; submitted eligible work does; direct API draft approval is refused; final states stay read-only; no fixture write is represented as success.
- **Regression:** `SAL-11-draft-estimate-is-not-actionable-in-inbox-or-detail`, `SAL-11-sent-estimate-is-actionable`, and `SAL-11-direct-draft-approval-is-refused-without-state-change`.

### SAL-12 — Customer approval shows work without an estimate (Medium)

- **Evidence/source:** `/customer-approval` without `?estimate=` presents generic recommended work while saying no estimate is attached. `app/src/screens/workshop/CustomerApproval.tsx` deliberately retains this legacy branch using `approvalLines` fixtures.
- **Fix:** Replace the no-ID branch with one missing/invalid-link state: no customer, vehicle, generic work lines, totals, or approval controls. Keep valid estimate preview and OTP boundary behavior unchanged. Rewrite existing tests that currently pin generic lines; do not weaken valid-link coverage.
- **Files:** `app/src/screens/workshop/CustomerApproval.tsx`, `app/e2e/customer-estimate-approval.spec.ts`, `app/e2e/live/estimate-approval.spec.ts`, and the workshop approval-gap unit test referenced by the screen comment, located during implementation.
- **Owner/dependencies:** Workshop frontend engineer; QA; Backend only if valid-link errors are ambiguous.
- **Acceptance:** Missing ID produces only a clear recovery message; no fixture business detail leaks; valid ID still renders exact server lines/totals; invalid ID is not treated as valid.
- **Regression:** `SAL-12-missing-estimate-renders-only-missing-link-state` and `SAL-12-valid-estimate-preview-remains-intact`.

---

## 7. Batch 3 — Public claims, deployment routing, landmarks, and legal links

### SAL-13 — Public capability claims exceed deployed experience (Medium)

- **Evidence/source:** `app/src/screens/public/Features.tsx` promotes AI Diagnostics, Real-time Dashboard, and native Mobile Apps while corresponding deployed experiences are unavailable or API-blocked.
- **Fix:** Product/Marketing must compare each statement with the verified release capability matrix. Qualify planned/in-testing capabilities or gate them by verified availability; do not invent technical limitations or fake native downloads. Add Arabic and English copy together.
- **Files:** `app/src/screens/public/Features.tsx`, the relevant Arabic override/catalog sources, and existing public-claim/native gates.
- **Owner/dependencies:** Public-surface engineer; Product/Marketing and native capability owner sign-off.
- **Acceptance:** Every public claim maps to an approved verified capability or is explicitly qualified; claim/native/content gates pass.
- **Regression:** `SAL-13-feature-claims-match-approved-capability-wording`.

### SAL-14 — Audit-trail claims conflict (Medium)

- **Evidence/source:** `app/src/screens/public/Faq.tsx` says every change/refusal is audited; `app/src/screens/public/Security.tsx` says cross-module coverage is still in progress.
- **Fix:** Security/Product approve one precise statement based on the audit matrix. Align FAQ, Security, and repeated claims elsewhere; preserve distinctions between implemented controls, tested coverage, and API-unavailable fixture display.
- **Files:** Both public screens and relevant localization catalogs.
- **Owner/dependencies:** Security content owner; public-surface engineer.
- **Acceptance:** No absolute “every change” claim unless verified; FAQ and Security use consistent scope/limitations in both languages.
- **Regression:** `SAL-14-faq-and-security-audit-scope-agree`.

### SAL-15 — Bare domain opens the future-concept page (Medium)

- **Evidence/source:** Deployed `/` redirects to `/2030/`; the audit records illustrative figures as explicitly labelled invented. Campaign intent remains unresolved. `app/vercel.json` has the redirect; React routing, root `vercel.json`, `netlify.toml`, and `nginx.conf` do not encode one consistent policy. Static assets exist under `app/public/2030/`.
- **Fix:** Release decides campaign versus normal landing. Change the owning hosting config and React fallback together only as needed; do not delete the campaign assets to repair a redirect. Verify direct `/2030/` access, English/Arabic campaign pages, normal landing, and SPA deep links on every supported host.
- **Files:** `app/vercel.json`, `vercel.json`, `netlify.toml`, `nginx.conf`, `app/src/routes/index.tsx`, `app/public/2030/index.html`, `app/public/2030/ar/index.html`, `app/e2e/redirects.spec.ts`.
- **Owner/dependencies:** Release engineer; Product/Marketing decision; frontend only for React fallback.
- **Acceptance:** `/` has one approved destination per host; no redirect loop or stale service-worker route; concept figures remain explicitly illustrative/invented and never become actual product metrics.
- **Regression:** `SAL-15-root-resolves-to-approved-destination` and `SAL-15-concept-and-product-metrics-remain-distinct`.

### SAL-16 — Find a Garage duplicates main landmarks and IDs (Medium)

- **Evidence/source:** `app/src/components/shell/PublicShell.tsx` owns `<main id="main-content">`; `app/src/screens/public/FindGarage.tsx` renders another. This root cause is confirmed.
- **Fix:** Change the inner element to a non-main container while preserving layout. Keep one shell-owned main and one unique skip-link target. Verify skip-link focus, keyboard navigation, mobile layout, and axe.
- **Files:** Both source files, `app/e2e/find-a-garage-tiles.spec.ts`, `app/e2e/a11y.spec.ts`, `app/e2e/axe.spec.ts`.
- **Owner/dependencies:** Accessibility/frontend engineer; no product decision.
- **Acceptance:** Exactly one `main`, exactly one `main-content` ID, skip link focuses the shell main, no visual/RTL regression, no new axe violation.
- **Regression:** `SAL-16-find-garage-has-one-main-and-unique-skip-target`.

### SAL-17 — Registration consent has no legal links (Medium)

- **Evidence/source:** `app/src/screens/auth/Register.tsx` uses a single checkbox/button label containing “I agree to the Terms & Privacy Policy” without links; `app/src/screens/auth/CustomerRegister.tsx` has the same pattern.
- **Fix:** Separate the checkbox control and its accessible label from real links to `/terms-conditions` and `/privacy-policy`. Link activation must not toggle consent. Preserve required validation, keyboard order, Arabic/RTL, and both registration flows where applicable.
- **Files:** Both registration screens, localization catalogs, `app/e2e/auth.spec.ts`, and the proposed Batch 3 regression spec.
- **Owner/dependencies:** Auth/accessibility engineer; Legal only if wording changes beyond adding links.
- **Acceptance:** Both legal links are keyboard accessible and navigate to the named documents; consent remains required; clicking a link does not check the box; no nested interactive control.
- **Regression:** `SAL-17-staff-and-customer-registration-expose-working-legal-links`.

### SAL-24 — Brand Identity link resolves to 404 (Low)

- **Evidence/source:** `app/src/screens/admin/Templates.tsx` links `/brand-identity`; no corresponding route was found in `app/src/routes/index.tsx` or generated screens.
- **Fix:** Link to an existing brand-settings destination only if it actually contains brand controls. Otherwise remove the link and retain the explanatory template text. Register a new screen only if a real implemented screen exists; do not create a placeholder route.
- **Files:** `app/src/screens/admin/Templates.tsx`, `app/src/routes/index.tsx` and registry sources only if a real destination is selected, `app/e2e/navigation.spec.ts`.
- **Owner/dependencies:** Admin/frontend engineer; Product only for destination choice.
- **Acceptance:** Templates contains no dead brand link; any retained destination has the promised brand functionality and never renders 404; Arabic copy remains complete.
- **Regression:** `SAL-24-templates-brand-action-never-resolves-to-404`.

---

## 8. Batch 4 — Role-aware navigation, honest destinations, empty states, and Arabic

### SAL-18 — Owner sees inaccessible admin destinations (Low)

- **Evidence/source:** Owner navigation exposes Organizations and Super Admin but direct routes deny access. Current `app/src/components/shell/Sidebar.tsx` consumes `useSession().nav`; `app/src/providers/SessionProvider.tsx` calls `navFor`; `app/src/data/rbac.ts` filters with `canScreen`, the same predicate used by `app/src/routes/RequireAccess.tsx`. This may already differ from the deployed build.
- **Fix:** Reproduce first. If current, correct the source-of-truth role/module/screen mapping so owner lacks those nav items and superadmin retains them. Preserve direct-route denial independently. Do not hand-edit `app/src/data/generated/nav.ts` or `app/src/data/generated/rbac.ts`; update their generation inputs and run `npm run registry` when those inputs change.
- **Files:** `app/src/components/shell/Sidebar.tsx`, `app/src/providers/SessionProvider.tsx`, `app/src/data/rbac.ts`, `app/src/routes/RequireAccess.tsx`, generated nav/RBAC sources, `app/scripts/build-registry.mjs`, `app/e2e/navigation.spec.ts`, `app/e2e/live/role-scope.spec.ts`.
- **Owner/dependencies:** RBAC/frontend engineer; Backend authorization owner.
- **Acceptance:** Owner sees neither destination and direct access remains denied; superadmin sees and opens them; tenant grant overrides behave consistently; no authorization decision relies on hiding alone.
- **Regression:** `SAL-18-owner-nav-excludes-platform-operator-destinations` and `SAL-18-direct-route-and-superadmin-access-remain-correct`.

### SAL-19 — Resource links do not lead to named resources (Low)

- **Evidence/source:** `app/src/screens/public/Resources.tsx` maps Documentation→FAQ, Webinars→Contact, Case Studies→About, API Reference→Integrations.
- **Fix:** Content chooses dedicated implemented destinations or renames/removes misleading cards. No fabricated documents, webinars, case studies, or API reference. Keep only honest available resources.
- **Files:** `app/src/screens/public/Resources.tsx`, localization catalogs, and the proposed Batch 4 spec.
- **Owner/dependencies:** Content owner; public-surface engineer.
- **Acceptance:** Each card’s label, href, and destination heading agree; removed resources do not leave dead links; Arabic labels remain accurate.
- **Regression:** `SAL-19-resource-card-label-href-and-destination-agree`.

### SAL-20 — Live Chat is only a Contact link (Low)

- **Evidence/source:** `app/src/screens/public/Support.tsx` labels Contact as real-time Live Chat.
- **Fix:** Until chat exists, rename it to Contact/Support request and remove real-time claims. If Product supplies a real implemented chat destination, link to that instead. Do not add a fake chat widget or send external messages in tests.
- **Files:** `app/src/screens/public/Support.tsx` and localization catalogs.
- **Owner/dependencies:** Support/Product content owner; public-surface engineer.
- **Acceptance:** No real-time/chat promise without chat; the remaining support action reaches the actual contact/request experience.
- **Regression:** `SAL-20-support-copy-matches-the-real-destination`.

### SAL-21 — Plan comparison points to nonexistent price figures (Low)

- **Evidence/source:** `app/src/screens/public/ComparePlans.tsx` says figures live on Pricing; `app/src/screens/public/Pricing.tsx` explicitly publishes no list prices. The Book a demo link uses `/public-portal/book-demo`, which is present in generated screens, so it is not automatically another defect.
- **Fix:** Keep qualitative comparison but replace price references/CTA with Talk to Sales/request quote unless Commercial supplies approved prices. Verify both demo routes intentionally resolve to their implemented experience; do not expand scope without a failure.
- **Files:** Both public screens, localization catalogs, `app/e2e/redirects.spec.ts` if CTA routing changes.
- **Owner/dependencies:** Commercial/Product content owner; public-surface engineer.
- **Acceptance:** No copy promises unpublished figures; CTA leads to quote/sales/demo action; any published prices come from Commercial rather than test fixtures.
- **Regression:** `SAL-21-comparison-never-promises-unpublished-prices` and `SAL-21-sales-cta-resolves-to-approved-destination`.

### SAL-22 — Empty job-card sections use filter copy (Low)

- **Evidence/source:** Deployed Work items and Technician notes say “Nothing matches the current filters” with no filter active. `app/src/components/ui/States.tsx` uses that as EmptyState’s default. Current `app/src/screens/workshop/JobDetail.tsx` instead has Parts Used copy and passes demo comments to `app/src/components/ui/Comments.tsx`; therefore the exact deployed component must be located before editing.
- **Fix:** Pass explicit no-filter copy for each empty section, e.g. no work items and no technician notes. Add an optional localized empty state to Comments only if the current component needs it. Retain filter-specific copy only when filters are active; do not change the shared default blindly for every screen.
- **Files:** `app/src/screens/workshop/JobDetail.tsx`, `app/src/components/ui/Comments.tsx`, `app/src/components/ui/States.tsx`, and the exact release-SHA component found during reproduction.
- **Owner/dependencies:** Workshop frontend engineer; Arabic reviewer.
- **Acceptance:** Empty detail sections explain the actual empty resource; filtered lists still use filter copy; no invented notes/work items are introduced to make the state disappear.
- **Regression:** `SAL-22-unfiltered-job-detail-empty-copy-names-the-resource` and `SAL-22-filtered-empty-copy-remains-filter-specific`.

### SAL-23 — Arabic mobile Job Cards placeholder remains English (Low)

- **Evidence/source:** At 390 × 844 Arabic/RTL, deployed placeholder is “Card number, plate or customer”. Current `app/src/screens/workshop/JobCards.tsx` uses `t('Search job cards...')`, and `app/src/data/ar-overrides-2.ts` contains its Arabic translation. The deployed literal was not found in current `app`; this may be deployed-only or come from another release component.
- **Fix:** Reproduce against release/current and update the actual owner of the literal. Reuse the translated current key if behavior is equivalent; otherwise add both English and Arabic strings through the normal catalog. Do not translate only placeholder text while leaving its accessible label English.
- **Files:** `app/src/screens/workshop/JobCards.tsx`, `app/src/data/ar-overrides-2.ts`, generated Arabic catalogs only through their source process, `app/e2e/rtl.spec.ts`, `app/e2e/rtl-layout.spec.ts`.
- **Owner/dependencies:** Frontend localization engineer; Arabic reviewer; release parity check.
- **Acceptance:** Arabic placeholder and accessible name are Arabic; `lang=ar`, `dir=rtl`, document width remains 390 px with no horizontal overflow; drawer opens; search still filters.
- **Regression:** `SAL-23-arabic-mobile-job-search-placeholder-label-and-layout`.

---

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
