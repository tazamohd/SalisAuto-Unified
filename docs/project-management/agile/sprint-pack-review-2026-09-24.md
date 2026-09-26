# Previous sprint-pack review — 2026-09-24

## Verdict and scope

The supplied folder contains nine sprint plans (117 tasks) and eight cross-sprint QA controls, not a signed-off sprint completion ledger. This review covers that pack at varying evidence depth because no single completed sprint was identified. No whole sprint can be signed off from the evidence reviewed. That is not a claim that no work was completed.

The strongest verified progress is in API selection, workflow stage definitions/timeline rendering, finance arithmetic and frontend permission rules. Approval and inspection implementation has advanced beyond the old live-audit descriptions. Persistent end-to-end completion remains unverified, and specific approval/inventory gaps remain in source.

Source plans: `C:/Users/Salisco/OneDrive/Desktop/sprint/01_…09_*.md`; acceptance policy: `10_CROSS_SPRINT_QA_GOVERNANCE.md`. The documents were treated as assessment criteria, not as instructions to execute unrelated work or publish data.

Assessed repository: SalisAuto-Unified, HEAD `7b23a2e08f74e5f6e2a07f77f08c848b6c08a4e0`, including existing staged/unstaged/untracked changes. Findings do not establish deployed behavior. No remote fetch, production mutation, server database reset, deployment or application-code change was performed. The server test harness shares/resets a database; no isolated target was established, so server integration tests were not run.

## Verification performed now

**2,138 / 2,138 tests passed in nine selected frontend test files; zero failures or skips.** This is focused verification, not the full suite or a sprint completion percentage. In particular, 2,048 tests are frontend RBAC matrix cases; they do not prove 2,048 live workflows or server authorization checks.

| File | Passed | What it proves / limit |
|---|---:|---|
| `app/src/data/repository.test.ts` | 5 | API environment selection and repository seam; no deployed persistence proof |
| `app/tests/procurement-gaps.test.ts` | 9 | Endpoint/schema source presence and honest unavailable state; no real receiving transaction |
| `app/tests/procurement-rules.test.ts` | 17 | Procurement rules; not server mutation coverage |
| `app/tests/component/workshop-approval-gaps.test.tsx` | 5 | Gap/error disclosures; a passing gap test does not mean the missing capability is implemented |
| `app/tests/component/workshop-approval-inbox.test.tsx` | 6 | Approval inbox component behavior |
| `app/tests/unit/workshop-stages.test.ts` | 5 | Stage vocabulary, ordering and UI mapping |
| `app/tests/component/workshop-stage-timeline.test.tsx` | 2 | Timeline with a mocked history response |
| `app/tests/finance-money.test.ts` | 41 | Finance arithmetic helpers; not server-side VAT enforcement or ledger reconciliation |
| `app/tests/rbac-matrix.test.ts` | 2,048 | Frontend role/module permission behavior; not live authentication or API denial |

Machine-readable results are alongside this report: `sprint-audit-2026-09-24-tests.json` and `sprint-audit-2026-09-24-additional-tests.json`. Both commands used the installed Vitest CLI with explicit test filenames. The first sandbox attempt failed before collection; rerunning with filesystem permission succeeded. Node emitted localStorage experimental warnings; tests still passed.

## Status meanings

- **COMPONENT PASS:** narrowly described component/rule has fresh passing evidence; whole-task dependencies and deployment acceptance may still be open.
- **IMPLEMENTED / UNVERIFIED:** source or test artifacts exist; the task's full acceptance has not been demonstrated.
- **PARTIAL / GAP:** inspected implementation misses a specified acceptance condition.
- **NOT VERIFIED:** insufficient evidence reviewed; this must not be interpreted as proof that implementation is absent.

Under the supplied definition of done, component passes alone do not close tasks whose dependencies, end-to-end acceptance or release evidence remain outstanding.

## Sprint and task assessment

| Sprint / task IDs | Current finding | Status |
|---|---|---|
| S1-T01–T02 | Deployment settings and a live frontend-to-API health call were not checked. Local configuration/transport changes cannot close these deployment tasks. | NOT VERIFIED |
| S1-T03 | Valid/expired/anonymous authentication needs fresh server and deployed evidence. | NOT VERIFIED |
| S1-T04–T14 | The API repository seam exists and its selection tests pass. Each module's real read/create/persistence acceptance still requires live verification. | IMPLEMENTED / UNVERIFIED at shared-seam level |
| S1-T15–T17 | Selected tests verify honest unavailable/refusal behavior; all write forms and actionable error paths were not swept. | PARTIAL verification |
| S2-T01 | Eight stages are defined and tested, including the requested check-in through delivery sequence plus invoiced/closed. S1 persistence dependency remains open. | COMPONENT PASS |
| S2-T02 | Transition behavior exists in the implementation history, but server acceptance rejecting invalid skips was not rerun. | IMPLEMENTED / UNVERIFIED |
| S2-T03 | Timeline renders history under a mocked API; two component tests pass. Real actor/time history needs live proof. | COMPONENT PASS |
| S2-T04–T05 | Dashboard handlers open creation state and row navigation carries job ID (`Dashboard.tsx:252–257,427`). No browser persistence retest. | IMPLEMENTED / UNVERIFIED |
| S2-T06–T07 | `server/drizzle/0015_inspection_findings.sql`, `server/src/routes/inspection.ts` and recent inspection-fix commit exist. Persistence and role UI acceptance not rerun. | IMPLEMENTED / UNVERIFIED |
| S2-T08–T15 | Findings-to-estimate, required approval, repair, QC, delivery, invoice/payment and complete transition auditing need a real joined journey. | NOT VERIFIED |
| S3-T01–T02 | Approval schema/migration, link service and version binding exist. | IMPLEMENTED / UNVERIFIED |
| S3-T03–T07 | Real-token page path, OTP request/verify, signature handling and evidence write code exist. Server flow tests exist but were not run; immutability and actual SMS delivery are not established. | IMPLEMENTED / UNVERIFIED |
| S3-T08–T09 | Link service implements expiry/single use and named tests exist. Current server acceptance results are absent. | IMPLEMENTED / UNVERIFIED |
| S3-T10 | Public approval records `acceptedLineIds` in evidence, but the inspected approval branch only changes estimate status and retains the previous total. Selected-line acceptance is not reflected in estimate lines/totals in that branch. | PARTIAL / GAP |
| S3-T11–T12 | Estimate version is exposed in the public response; current browser arithmetic/version presentation acceptance not verified. | NOT VERIFIED |
| S3-T13 | Public route updates estimate status. Job progression and advisor refresh were not proven end to end. | PARTIAL verification |
| S3-T14 | Link service revokes prior active links when issuing a replacement. Advisor UI resend/regenerate acceptance not verified. | IMPLEMENTED / UNVERIFIED |
| S4-T01–T15 | Finance implementation/test artifacts exist and 41 arithmetic helper tests pass. Approved-work-to-invoice, real receipt/balance, VAT enforcement, tax/QR requirements, ledger reconciliation, reporting and server permission acceptance were not revalidated. No compliance conclusion is made. | NOT VERIFIED for sprint acceptance |
| S5-T01–T02 | Frontend permission matrix tests pass, but the requested 15-demo-role × 95-route browser matrix is not established; inspected test role list has 14 canonical roles. Reconcile demo identities with canonical roles instead of assuming equivalence. | PARTIAL verification |
| S5-T03–T10 | Server authz/isolation/SoD tests exist, including approval-ceiling and export/delete distinctions. Fresh server read/create/update/delete/export/branch/org results were not obtained. | IMPLEMENTED / UNVERIFIED |
| S5-T11 | Historical audit describes all-role login and only partial direct-route checks; no new all-role manual mutation pass. | NOT VERIFIED |
| S5-T12 | Historical 403 messaging was observed; current complete consistency pass not run. | NOT VERIFIED |
| S6-T01–T07 | PO schema/lifecycle, approval ceiling, different-approver and receiving routes exist; focused rule/source-presence tests pass. Real draft/raise/approve/receive acceptance not run. | IMPLEMENTED / UNVERIFIED |
| S6-T08 | Receive branch updates `purchaseOrderLines.receivedQty` and PO status, but contains no stock-on-hand update. | PARTIAL / GAP |
| S6-T09 | PO receipt audit is written; an inventory movement tied to that receipt is not implemented in the inspected receive branch. | PARTIAL / GAP |
| S6-T10 | Supplier-only assigned-order visibility was not tested. | NOT VERIFIED |
| S6-T11–T12 | PO totals/date and received-quantity/over-receipt handling are represented; persistence and discrepancy UI acceptance not run. | IMPLEMENTED / UNVERIFIED |
| S7-T01–T02 | Current Dashboard has job/vehicle creation handlers, unlike the older audit symptom. Browser retest required to close. | IMPLEMENTED / UNVERIFIED |
| S7-T03–T09 | Appointment/staff/article/estimate actions, disabled reasons, loading timeout and action regression coverage not freshly tested. | NOT VERIFIED |
| S8-T01–T09 | No approval/decision evidence for the requested navigation consolidation was established in this review. Redirect/navigation specs exist, but were not run and do not alone establish approved taxonomy. | NOT VERIFIED |
| S9-T01–T02 | Production/demo isolation and banners not validated against an active deployment. | NOT VERIFIED |
| S9-T03 | `server/package.json` has migrate/seed/reset commands. Safe target restriction and reset execution not validated. | IMPLEMENTED / UNVERIFIED |
| S9-T04–T11 | Arabic/device/export/import/notification/search/quick-action/chat acceptance was not freshly exercised. | NOT VERIFIED |
| S9-T12 | Monitoring documentation exists; working alerts/production observability not verified. | NOT VERIFIED |
| S9-T13 | Release-gate file exists but is dated 2026-09-02 and conflicts with newer status classifications. No current per-domain acceptance ledger established. | PARTIAL / GAP in evidence |
| S9-T14 | Rollback and incident documents exist; operational prerequisites and support drill are unverified. | IMPLEMENTED / UNVERIFIED |

## Concrete unresolved findings

1. **Selected-line approval is incomplete (S3-T10).** `server/src/routes/public-approval.ts:389` records the selection. Lines 411–438 change status to approved without applying those IDs or recalculating the estimate. The comment promises recomputation, but the code does not perform it. Acceptance requires a server test selecting a subset and asserting persisted lines/totals and downstream invoice content. This is a source finding, not a reproduced production failure.
2. **Receiving does not increase stock in the inspected route (S6-T08/T09).** `server/src/routes/procurement.ts:545` increases received quantity; subsequent code changes the PO status and writes a PO audit event. Close only after a receipt updates on-hand and a stock movement atomically, with retry/concurrency assertions. No current database integration run was performed.
3. **Golden path still proves fixture behavior (QA-T01; S1/S2 exit).** `app/e2e/new-customer-to-paid-invoice.spec.ts` explicitly refuses/disables fixture writes and cancels the creation form. `app/e2e/customer-estimate-approval.spec.ts` also tests refusal rather than successful customer authorization. `app/playwright.config.ts` has desktop/mobile projects but no dedicated live project. A passing current fixture suite cannot prove a customer-to-payment transaction persisted.
4. **Release evidence is inconsistent (S9-T13).** The newer `STATUS.json` reports 23 passing golden paths and zero production-ready capabilities; the older `RELEASE_GATES.json` records failures. These have different provenance/dates and must be regenerated from an agreed baseline, not averaged or treated as a current release decision.

## Cross-sprint QA controls

| ID | Assessment |
|---|---|
| QA-T01 | NOT ACHIEVED by inspected test: customer-to-payment spec is fixture/refusal coverage, not a persisted golden path. |
| QA-T02 | NOT VERIFIED NOW: route sweep artifacts/classifications exist; no fresh complete browser sweep. |
| QA-T03 | HISTORICAL ONLY: earlier audit reports 15 demo logins; no current automated all-role authentication result. |
| QA-T04 | PARTIAL: frontend permission matrix passes; direct URL and server 403 behavior not freshly verified. |
| QA-T05 | NOT VERIFIED NOW: dashboard handlers exist, but full primary-button smoke not run. |
| QA-T06 | NOT VERIFIED: production build and fixture-warning scan not performed. |
| QA-T07 | NOT VERIFIED: arithmetic helper tests pass; invoice/receipt/payment/ledger reconciliation not exercised. |
| QA-T08 | NOT VERIFIED: no current duplicate-navigation decision/review result established. |

## What can be carried forward

Keep the existing implementations; do not rebuild them from the historical audit descriptions. Prioritize live deployment/API confirmation (S1-T01–T03), persistent customer/vehicle/job tests (S1-T05/T07/T09), the true end-to-end regression (QA-T01), and targeted fixes for S3-T10 and S6-T08/T09. Then validate approval controls and the server role/tenant matrix against an isolated test database.

The next sprint draft `sprint-2026-09-27.md` remains a proposal, not evidence that this prior pack was completed. Link its baseline/live-harness tasks to these original IDs. Do not mark any of the nine sprints done yet. A defensible whole-product completion percentage cannot be derived from this focused review.
