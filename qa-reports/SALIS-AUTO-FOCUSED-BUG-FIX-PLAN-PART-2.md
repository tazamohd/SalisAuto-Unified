# SALIS AUTO — Bug-Fix Plan Part 2: Lifecycle Eligibility and Shared Operational Truth

## 1. Purpose, scope, and evidence

This is **Part 2 of 4** of the focused SALIS AUTO bug-fix and regression plan. It is a standalone implementation brief for **SAL-07, SAL-08, SAL-09, SAL-10, SAL-11, and SAL-12**.

It is a planning deliverable only: it does not authorize production writes, external-provider calls, or a deployment. The unchanged master plan is `qa-reports/SALIS-AUTO-FOCUSED-BUG-FIX-PLAN.md`.

Each finding has an observed result, a source-level hypothesis or parity note, implementation steps, an owner, dependencies, acceptance criteria, and at least one named regression. Root causes marked as hypotheses must be confirmed by reproduction before editing; audit evidence is not a substitute for a current-source stack trace.

### Evidence base

- `qa-reports/SALIS-AUTO-LIVE-QA-REPORT.md`
- `qa-reports/SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json`
- `qa-reports/SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json`
- `qa-reports/full-site-audit.mjs`
- `qa-reports/targeted-flow-audit.mjs`
- `qa-reports/build-qa-report.mjs`

The final audit covers 177 matrix entries, 418 generic button interactions, 72 dialog passes, 7 standalone form passes, 17 tab-state visits, and 17 targeted scenarios. Forty-five routes exposed API/no-data notices. The deployed site is a fixture/demo build without a writable API. **An explicit no-API refusal is an honest boundary, not proof of persistence.**

## 2. Release/source parity gate — complete before this batch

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

### D2 — Estimate approval eligibility (Batch 2 gate)

The current shared contract explicitly permits `draft → approved`; `packages/contract/src/entities/estimate.ts` documents that choice, and `server/tests/estimate-lifecycle.test.ts` approves a draft. SAL-11 therefore cannot be fixed only by hiding buttons.

**Recommended workflow: only `sent` estimates are eligible for staff Approve/Decline in the inbox and detail views; drafts must first be submitted.** If Product confirms a different lifecycle, encode that lifecycle instead. Update the contract, server routes/tests, fixture selector, and both screens together. Never claim a UI-only change tightened server enforcement.

### D3 — Integration vocabulary (Batch 2 gate)

Product and Engineering must distinguish **licensed/configured**, **sandbox**, **runtime connected**, and **health unknown**. Do not equate an active licence with a live connection. Either consume one Integration Center status model everywhere or label each dataset’s different meaning explicitly.

## 4. Execution scope and ownership

| Batch | Findings | Primary owner | Required collaborators | Exit condition |
|---|---|---|---|---|
| 2 — Lifecycle and shared truth | SAL-07–SAL-12 | Workflow/full-stack engineer | Backend, QA, Product for D2/D3 | Entity state and action eligibility agree across UI, contract, API, and reports |

Batch 2 depends on Batch 1's coherent write contract. Keep the batches as separate changes.

## 5. Batch 2 — Lifecycle eligibility and shared operational truth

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

## 6. Regression matrix

Proposed new specs (these paths do not exist yet and must not be treated as inspected source):

- `app/e2e/sal-batch-2.spec.ts` — proposed fixture regressions for SAL-07–SAL-12.
- `app/e2e/live/sal-write-integrity.spec.ts` — proposed writable-only persistence/idempotency cases; never included in fixture CI.
- `app/src/components/ui/Charts.test.tsx` — proposed Donut formatter unit tests.

| ID | Named regression mapping | Fixture PR lane | Writable staging/live lane | Server/unit complement |
|---|---|---|---|---|
| SAL-07 | `SAL-07-paid-invoice-has-no-pay-or-cancel-action`; `SAL-07-paid-invoice-direct-cancel-and-payment-are-refused` | Yes | Extend `invoice-paid` | Direct API state/payment-count assertions |
| SAL-08 | `SAL-08-same-job-status-matches-dashboard-list-and-detail`; `SAL-08-live-stage-transition-updates-all-views` | Yes | Yes | Shared selector/stage unit tests |
| SAL-09 | `SAL-09-service-donut-formats-counts-not-money` | Yes | Not required | Donut count and currency unit cases |
| SAL-10 | `SAL-10-licensed-is-not-connected`; `SAL-10-integration-health-uses-one-runtime-source` | Yes | Health evidence only | Status selector unit tests |
| SAL-11 | `SAL-11-draft-estimate-is-not-actionable-in-inbox-or-detail`; `SAL-11-sent-estimate-is-actionable`; `SAL-11-direct-draft-approval-is-refused-without-state-change` | Yes | Eligible transition only | Contract + direct API lifecycle tests |
| SAL-12 | `SAL-12-missing-estimate-renders-only-missing-link-state`; `SAL-12-valid-estimate-preview-remains-intact` | Yes | Valid link only | Estimate lookup/error unit cases |

## 7. Test-lane and CI policy

### Fixture PR lane

- Runs this part's proposed Batch 2 spec in the existing desktop and mobile projects where applicable.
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

## 8. Must-not-regress golden behavior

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

## 9. Batch definition of done and reporting

A finding is done only when:

1. Release/current parity is recorded and the failure has been reproduced or explicitly classified as deployed-only.
2. The root cause is confirmed; hypotheses have been replaced with observed evidence.
3. The named regression fails before the fix where practical and passes afterward; every ID in this part remains mapped; together the four parts retain all 24 IDs.
4. English and Arabic copy, token-based blue/orange styling, logical CSS, accessibility, and screen-registry rules are preserved.
5. For `app/` changes, real output is reported for `npm run gates && npm run typecheck && npm test`. For `server/` and `packages/contract/` changes, report `npm run typecheck && npm test`. Server tests require reachable Postgres; if unavailable, report them as not run/blocked, never passed.
6. Registry generation is run when registry inputs change. No dependencies, git mutations, secrets, unrelated files, or `project-control/BASELINE.json` edits are introduced.
7. Adjacent golden paths and the new stability repetitions pass with trace/screenshot artifacts on failure.
8. The intended SHA is deployed, then targeted live QA is rerun against that SHA. A local/unit pass is not a live-deployment pass.
9. The closeout lists files changed, commands and actual results, unverified items, remaining product decisions, and links to before/after evidence.

No application tests or package gates were run for this Markdown-only planning deliverable, and no production fixes or test files have been applied by this plan.
