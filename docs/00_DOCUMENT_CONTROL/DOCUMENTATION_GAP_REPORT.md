<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/control.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - every extractor
       - the docs/ tree
-->

# Documentation gap report

**Sources as of:** 2026-12-30

This report exists to be read before anything else in the set is relied on. It is generated, so it cannot be quietly improved by editing it.

## Headline

| Measure | Value |
| --- | --- |
| Required documents | 37 present of 37 |
| Documents generated from source | 139 |
| Documents authored by hand | 738 |
| Documents marked VERIFIED | **0** — see "What is not verified" below |
| Entities documented | 334 of 334 |
| Relationships documented | 1061 (558 FK-backed, 503 convention only) |
| Endpoints documented | 1784 of 1784 |
| Endpoints with a linked test | 1780 of 1784 |
| Business rules documented | 280, each naming its enforcing function |
| Lifecycles with a declared transition table | 76 of 118 |
| Screens registered and mapped to a capability | 490 of 490 |
| Screens wired to the live API | 369 of 490 |
| Product screens still to connect (no backend collection, or reading fixtures) | 9 of 490 |
| Test suites catalogued | 1515 containing 14593 cases |
| Capabilities with no linked test suite | 1 |
| Canonical registers at least 3 days behind the newest | 6 of 9 |
| Direct contradictions between registers | 2 |

## What is not verified

**No document in this set is marked VERIFIED, and that is deliberate.**

VERIFIED would mean a person or a test run confirmed the document against the implementation on a stated date. This generator can confirm that a document was *derived* from source — which is why the generated ones cannot drift — but derivation is not verification. A generated document faithfully reproduces a parse of the code; whether that parse captures what the code *means* is a human judgement.

Marking documents VERIFIED because a generator wrote them is precisely the self-certification this system was built to avoid.

## Gaps in the implementation that the documentation records

### 1. Referential integrity is not in the database

503 of 1061 relationships have no foreign key. Orphaned references are possible and the database will not refuse them. This is an architectural position, not an oversight, but it is load-bearing and undocumented elsewhere.

### 2. 76 of 118 lifecycles declare their legal transitions

`appointment.APPOINTMENT_STATUS_TRANSITIONS`, `budget.BUDGET_TRANSITIONS`, `call-log.CALL_LOG_STATUS_TRANSITIONS`, `commission.COMMISSION_LINE_STATUS_TRANSITIONS`, `compliance.COMPLIANCE_OBLIGATION_TRANSITIONS`, `compliance.NONCONFORMITY_TRANSITIONS`, `compliance.WASTE_DISPOSAL_TRANSITIONS`, `compliance.SAFETY_INCIDENT_TRANSITIONS`, `compliance.CALIBRATION_EQUIPMENT_TRANSITIONS`, `compliance.CONTRACT_TRANSITIONS`, `creditNote.CREDIT_NOTE_STATUS_TRANSITIONS`, `crm-loyalty.REFERRAL_STATUS_TRANSITIONS`, `crm.CRM_TASK_STATUS_TRANSITIONS`, `daily-close.DAILY_CLOSE_STATUS_TRANSITIONS`, `debitNote.DEBIT_NOTE_STATUS_TRANSITIONS`, `declined-job.DECLINED_JOB_STATUS_TRANSITIONS`, `driver.DRIVER_STATUS_TRANSITIONS`, `erasure-request.ERASURE_REQUEST_STATUS_TRANSITIONS`, `estimate.ESTIMATE_STATUS_TRANSITIONS`, `fleet.FLEET_CONTRACT_STATUS_TRANSITIONS`, `fleet.FLEET_VERSION_STATUS_TRANSITIONS`, `hr.EMPLOYMENT_STATUS_TRANSITIONS`, `hr.PAYROLL_RUN_STATUS_TRANSITIONS`, `hr.TIMESHEET_STATUS_TRANSITIONS`, `hr.LEAVE_STATUS_TRANSITIONS`, `inspection.INSPECTION_MEDIA_STAGE_TRANSITIONS`, `inspection.INSPECTION_FINDING_REVIEW_TRANSITIONS`, `insurance.INSURANCE_POLICY_STATUS_TRANSITIONS`, `insurance.INSURANCE_CLAIM_STATUS_TRANSITIONS`, `insurance.INSURANCE_REPAIR_AUTH_STATUS_TRANSITIONS`, `insurance.INSURANCE_SUPPLEMENT_STATUS_TRANSITIONS`, `invoice.INVOICE_STATUS_TRANSITIONS`, `invoice.INVOICE_ZATCA_TRANSITIONS`, `job-part-request.JOB_PART_REQUEST_STATUS_TRANSITIONS`, `job-timer.JOB_TIMER_STATUS_TRANSITIONS`, `jobCard.JOB_STATUS_TRANSITIONS`, `jobCard.JOB_STAGE_TRANSITIONS`, `jobCard.JOB_ASSIGNMENT_STATUS_TRANSITIONS`, `ledger.FISCAL_PERIOD_STATUS_TRANSITIONS`, `loan.LOAN_CONTRACT_STATUS_TRANSITIONS`, `loan.LOAN_REPAYMENT_STATUS_TRANSITIONS`, `organization.ORGANIZATION_STATUS_TRANSITIONS`, `partWarranty.PART_WARRANTY_STATUS_TRANSITIONS`, `partWarranty.PART_WARRANTY_CLAIM_TRANSITIONS`, `parts-network.PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS`, `parts-network.PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS`, `parts-network.PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS`, `parts-network.PARTS_NETWORK_ORDER_STATUS_TRANSITIONS`, `payment-token.PAYMENT_TOKEN_STATUS_TRANSITIONS`, `pdpl.DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS`, `procurement.SUPPLIER_STATUS_TRANSITIONS`, `procurement.REQUISITION_STATUS_TRANSITIONS`, `procurement.PURCHASE_ORDER_STATUS_TRANSITIONS`, `promotion.DISCOUNT_CODE_STATUS_TRANSITIONS`, `registration.VERIFICATION_STATUS_TRANSITIONS`, `reorder.REORDER_RULE_TRANSITIONS`, `repair-case.REPAIR_CASE_STAGE_TRANSITIONS`, `service-reminder.SERVICE_REMINDER_STATUS_TRANSITIONS`, `staff.PERFORMANCE_REVIEW_STATUS_TRANSITIONS`, `subscription.SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS`, `supplierBill.SUPPLIER_BILL_STATUS_TRANSITIONS`, `time-clock.TIME_CLOCK_STATUS_TRANSITIONS`, `towing.TOW_TRANSITIONS`, `training.TRAINING_COURSE_STATUS_TRANSITIONS`, `training.TRAINING_ENROLMENT_STATUS_TRANSITIONS`, `vehicle.VEHICLE_STATUS_TRANSITIONS`, `warehouse.WAREHOUSE_ZONE_STATUS_TRANSITIONS`, `warranty.WARRANTY_STATUS_TRANSITIONS`, `workflow.WORKFLOW_TRANSITIONS`, `workshop-floor.RECEPTION_QUEUE_TRANSITIONS`, `workshop-ops.STORED_ITEM_STATUS_TRANSITIONS`, `workshop-ops.LOANER_AGREEMENT_STATUS_TRANSITIONS`, `workshop-tool.TOOL_STATUS_TRANSITIONS`, `workshop-tool.TOOL_REQUEST_STATUS_TRANSITIONS`, `zatca-admin.ZATCA_UNIT_STATUS_TRANSITIONS`, `zatca-admin.ZATCA_SUBMISSION_STATUS_TRANSITIONS` have transition tables that a guard enforces. The other 42 lifecycles declare a state enum only; their legal moves are whatever the route handlers check. Those are listed individually in `docs/12_UML_BPMN_MODELS/STATE_MACHINES.md`.

### 3. Authenticated endpoints and their stated gates

**0 state no gate this parser can find** — each needs a human to confirm whether it is deliberate.

_None._

**28 are deliberate self-service**: non-public routes of the auth plane, which act on the caller's own session or account (profile, password, sessions, role switch) and are gated by holding that session rather than by a module grant.

| Method | Path | Declared in |
| --- | --- | --- |
| GET | `/api/v1/auth/2fa` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/confirm` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/disable` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/2fa/recovery-codes` | `server/src/auth/factor-routes.ts` |
| GET | `/api/v1/auth/biometric/credentials` | `server/src/auth/factor-routes.ts` |
| DELETE | `/api/v1/auth/biometric/credentials/:id` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/enrol/verify` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/biometric/punch-challenge` | `server/src/auth/factor-routes.ts` |
| POST | `/api/v1/auth/change-password` | `server/src/auth/routes.ts` |
| DELETE | `/api/v1/auth/customer/pin` | `server/src/auth/customer-pin-routes.ts` |
| GET | `/api/v1/auth/customer/pin` | `server/src/auth/customer-pin-routes.ts` |
| PUT | `/api/v1/auth/customer/pin` | `server/src/auth/customer-pin-routes.ts` |
| GET | `/api/v1/auth/customer/pin/devices` | `server/src/auth/customer-pin-routes.ts` |
| POST | `/api/v1/auth/customer/pin/devices` | `server/src/auth/customer-pin-routes.ts` |
| DELETE | `/api/v1/auth/customer/pin/devices/:id` | `server/src/auth/customer-pin-routes.ts` |
| POST | `/api/v1/auth/customer/pin/request-otp` | `server/src/auth/customer-pin-routes.ts` |
| POST | `/api/v1/auth/delete-account` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/impersonation/end` | `server/src/routes/platform-impersonation.ts` |
| GET | `/api/v1/auth/me` | `server/src/auth/routes.ts` |
| PATCH | `/api/v1/auth/me` | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/sessions` | `server/src/auth/routes.ts` |
| DELETE | `/api/v1/auth/sessions/:id` | `server/src/auth/routes.ts` |
| POST | `/api/v1/auth/sessions/revoke-all` | `server/src/auth/routes.ts` |
| GET | `/api/v1/auth/sign-in-number` | `server/src/auth/sign-in-number-routes.ts` |
| POST | `/api/v1/auth/sign-in-number/confirm` | `server/src/auth/sign-in-number-routes.ts` |
| POST | `/api/v1/auth/sign-in-number/remove` | `server/src/auth/sign-in-number-routes.ts` |
| POST | `/api/v1/auth/sign-in-number/request-code` | `server/src/auth/sign-in-number-routes.ts` |
| POST | `/api/v1/auth/switch-role` | `server/src/auth/routes.ts` |

**36 are tenant- or session-scoped rather than grant-gated**: they open no module gate but run inside `withTenant`, so row-level security narrows every row to the caller's organization (the shell reads: `/organization`, the feature-flag read, the push-token devices); a scope refusal names its audience (`org-settings/effective`); the impersonation banner's end route is gated by the session token naming the impersonation it runs under; and one helper (`assertOwnBranch`, named per row in the parser output) carries a local gate whose module is not statically resolvable.

| Method | Path | Declared in |
| --- | --- | --- |
| POST | `/api/v1/auth/impersonation/end` | `server/src/routes/platform-impersonation.ts` |
| POST | `/api/v1/bank-statements/import` | `server/src/routes/bank.ts` |
| DELETE | `/api/v1/devices/push-token` | `server/src/routes/push.ts` |
| POST | `/api/v1/devices/push-token` | `server/src/routes/push.ts` |
| GET | `/api/v1/devices/push-tokens` | `server/src/routes/push.ts` |
| POST | `/api/v1/estimates/:id/passkey-sign` | `server/src/routes/estimate-signing.ts` |
| POST | `/api/v1/estimates/:id/passkey-sign/options` | `server/src/routes/estimate-signing.ts` |
| POST | `/api/v1/estimates/:id/sign-with-pin` | `server/src/routes/estimate-signing.ts` |
| GET | `/api/v1/feature-flags` | `server/src/routes/feature-flags.ts` |
| POST | `/api/v1/jobs/:id/cancel` | `server/src/routes/workshop.ts` |
| GET | `/api/v1/notification-preferences` | `server/src/routes/push.ts` |
| PUT | `/api/v1/notification-preferences/:category` | `server/src/routes/push.ts` |
| GET | `/api/v1/org-settings/effective` | `server/src/routes/org-settings.ts` |
| GET | `/api/v1/organization` | `server/src/routes/organization.ts` |
| GET | `/api/v1/portal/fleet/approvals` | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/approvals/:versionId` | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/approvals/:versionId/decision` | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/garages` | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/home` | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/invoices/:id/disputes` | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/payments` | `server/src/routes/fleet-flow.ts` |
| PUT | `/api/v1/portal/fleet/pickup-code` | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/service-requests` | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/service-requests` | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/service-requests/:id/cancel` | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/settings` | `server/src/routes/fleet-flow.ts` |
| PUT | `/api/v1/portal/fleet/settings` | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/statements` | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/statements/:id` | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/fleet/vehicles` | `server/src/routes/fleet-flow.ts` |
| POST | `/api/v1/portal/fleet/walk-ins/:jobCardId/decision` | `server/src/routes/fleet-flow.ts` |
| GET | `/api/v1/portal/insurer/claims` | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/portal/insurer/claims/:id` | `server/src/routes/insurance-flow.ts` |
| POST | `/api/v1/portal/insurer/claims/:id/decision` | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/portal/insurer/claims/:id/photos/:mediaId` | `server/src/routes/insurance-flow.ts` |
| GET | `/api/v1/security/summary` | `server/src/routes/security.ts` |

The named helper guards (`requirePlatformOperator`, `requireAnyPermission`, `requireStaticPermission`, `requirePersona`, `requireImpersonationOperator`, the customer-app helpers, `refuseNonStaff`, the file-local guard wrappers with their resolvable grants, the provider webhooks' HMAC signatures) are recognised and excluded from the first table, so each row there states no gate this parser can find in the handler. An endpoint may still guard through a mechanism the parser does not follow; each needs a human to confirm whether it is deliberate.

### 4. 4 endpoints have no test matched to them

Matching is by normalised path — parameters and literal ids wildcarded — and by HTTP method where the spec states one. A test that reaches an endpoint through a golden path or a wrapper that hides the path still does not match, so the number over-reports and is still the right one to drive down.

### 5. 121 of 490 screens are not wired to the live API

Measured per screen in `project-control/MASTER_REGISTRY.json` (the same run writes the `STATUS.json` rollup), not asserted here. Of those, 1 are product screens with no backend collection yet. They show an honest empty state naming the missing collection (NO_BACKEND, BLK-013). 8 still render design fixtures (MOCK_ONLY, BLK-004). The other 112 are unwired by design: 52 content-only screens (auth, public, static RBAC matrix, identity and native-build pages with no collection to read), 28 reference-only, 1 old addresses that redirect to another screen, and 31 waiting on an external service. 490 of 490 have a content assertion.

## Implementation findings surfaced by documenting the system

Documenting a system end to end is an unusually good way to find things wrong with it, because it forces someone to follow every chain to its end rather than to the point where it stops being interesting. Each of these was verified against the source before it was written down, and each names the command that confirms it.

They are recorded in `project-control/DOCUMENTATION_FINDINGS.json`, which this toolchain owns. They are deliberately **not** appended to `project-control/FINDINGS.json`: that register belongs to engineering, and a documentation generator writing into it would make its provenance unclear and its regeneration destructive.

_None._

The four findings that shared one shape — **a rule exists, is tested, and does not run** — are now closed. `checkInvoiceable` and `checkJournalBalanced` were both defined, both unit-tested, and called by no handler. A suite that exercises a rule function directly proves the function is correct and proves nothing about whether anything calls it; that is a gap no amount of coverage closes, and it is why the traceability matrix links endpoints to tests rather than rules to tests.

### Resolved

| ID | Finding | How it was closed |
| --- | --- | --- |
| DF-001 | No API path writes to the general ledger | server/src/accounting/posting.ts posts through one function, and three events now call it: invoice issue (Dr receivables, Cr revenue, Cr VAT payable), payment capture (Dr cash, Cr receivables) and goods receipt (Dr inventory and operating expenses, Cr accounts payable). Account balances move with the lines, inside the same transaction as the business write. Migration 0015 adds the journal_lines table the ledger needed to be double-entry at all. Payroll posting is still absent — it has no route that completes a run. |
| DF-002 | checkInvoiceable is never called by the server | routes/invoices.ts calls it when an invoice names a job card, refusing one raised against a job that has not reached delivery. |
| DF-003 | checkJournalBalanced is never called by the server | postJournalEntry runs it over the lines before writing anything and fails the transaction when they do not balance. The rule needed lines to be called with at all, which is why migration 0015 had to come first. The misleading comment in routes/finance-reports.ts now states the narrower claim that is actually true: posted entries are checked, the seeded ones have no lines and are not. |
| DF-004 | Goods receipt does not move stock | Receiving now locks the part by SKU, raises on_hand and writes an inventory_movements row referencing the purchase order. The route header had recorded a deliberate decision not to do this, on the grounds that booking stock for the lines that resolve and silently skipping the rest would be half-wired — a fair objection. It is answered by making the skip loud rather than by leaving stock unmoved: every received line comes back as stocked, with the part and new on-hand, or notStocked, with the reason, in both the response and the audit row. |
| DF-005 | The approval inbox carries estimates only | routes/approvals.ts carries four sources: estimates ('sent'), requisitions ('submitted'), purchase orders ('draft') and insurance claims ('submitted'/'under_review') — every document with a ceiling-gated approve endpoint behind it. Each source folds in only when the caller holds view on that source's own module, each row carries the caller's standing computed server-side, and each names the endpoint that decides it (approvePath / rejectPath), so a mixed queue cannot post a requisition to /estimates/:id/approve. A byKind roll-up sits beside byModule, because requisitions and purchase orders share the procurement module. The ApprovalInbox screen renders the mixed queue and actions each row against its own path. |
| DF-006 | Bulk export is not audited | The export route writes an audit row with action 'export', inside the same transaction that gathered the rows, so there is no state in which the data left and the record of it did not. It records the actor, the collection, the row count that actually left, the total in scope, whether the egress cap truncated it, and the narrowing (q, sort, filter, includeDeleted) — because which rows left is as much the question as how many. entityId is null: an export acts on a set, not a record. A refused export writes nothing, which is correct — requirePermission throws before the transaction opens and nothing was disclosed. |
| DF-007 | The document chain is broken at three joins | All three joins are endpoints, and migration 0016 adds the columns they write. POST /estimates/:id/invoice raises a draft invoice from an approved estimate, copying the lines from the database rather than the request, recomputing the totals with the same function the estimate used and refusing when they no longer match what was approved; invoices.estimate_id carries a partial unique index, so one estimate bills once even under a race. POST /estimates/:id/customer-sign writes the customer's signature back to the estimate (customer_signed_at, channel, challenge id) and keeps what they signed in approval_evidence; it takes the signature and a code verified by POST /estimates/:id/verify-approval-otp together, and a code on its own signs nothing. POST /appointments/:id/job-card opens a job card from a kept appointment, copying the customer, vehicle and booked technician across and closing the booking out; job_cards.appointment_id carries the same kind of partial unique index. |
| DF-008 | The API registry under-reported the surface by 69 endpoints | Fixed. Recorded because it is the failure mode this toolchain exists to prevent, and because it shows the limit of the approach: a parser reports what it can match, and what it cannot match is invisible rather than flagged. The Mermaid, capability-coverage and schema-completeness checks in docs:check exist for that reason. |

One of them is closed only in part, and says so rather than reading as finished:

| ID | What remains |
| --- | --- |
| DF-002 | Only half the rule. It cannot run when no job card is named, and jobCardId is optional in the contract and nullable in the schema. An invoice with no job card behind it — a parts-only sale, a fee — is a real case, so requiring one is a product decision rather than a bug fix, and is left open deliberately rather than closed quietly. |
| DF-005 | Payroll runs are deliberately not a source, and the finding named them. POST /payroll/runs/:id/post is gated on hr:e and documented in routes/payroll.ts as 'an edit of the run, not an approval against a ceiling'. There is no approve endpoint, no ceiling and no submitter check, so a payroll row would carry an approval standing the server does not enforce and an action the client could not take. Modelling payroll posting as an approval is a product decision, not a bug fix; a test pins the absence so it stays a decision. |
| DF-007 | The OTP verification deliberately does NOT move estimates.status to 'approved', which is what the finding's wording asked for. 'approved' means the shop authorised the spend, and POST /estimates/:id/approve gates that on the role's SAR ceiling and on segregation of duties. A code typed from a customer's phone must not route around either, so the customer's acceptance is persisted as its own first-class fact on the row beside the internal decision rather than as a substitute for it. That makes the signature readable without trawling audit_log, which was the gap, without weakening an approval gate. Separately, the CustomerApproval screen is still not wired to these endpoints. |

## The canonical registers disagree with each other

The registries under `project-control/` are each generated at their own time by their own tooling, and nothing makes them agree. The newest is `MASTER_REGISTRY.json` at 2026-12-30; 6 registers are at least 3 days behind it.

| Register | Generated | Days behind the newest |
| --- | --- | --- |
| `project-control/FINDINGS.json` | 2026-09-22 | 99 |
| `project-control/DEPENDENCIES.json` | 2026-09-25 | 96 |
| `project-control/BASELINE.json` | 2026-09-26 | 95 |
| `project-control/GOLDEN_PATHS.json` | 2026-12-22 | 8 |
| `project-control/RELEASE_GATES.json` | 2026-12-22 | 8 |
| `project-control/RISK_REGISTER.json` | 2026-12-27 | 3 |

Staleness alone would be tolerable. These are direct contradictions — one register quoting another's numbers from an earlier state, and reading as authoritative while disagreeing with the register it cites:

| Claim | Current reality |
| --- | --- |
| RELEASE_GATES.json gate RB-01 quotes 0 open blockers | BLOCKERS.json currently holds 2 |
| RELEASE_GATES.json gate RB-02 quotes 0 open blockers | BLOCKERS.json currently holds 2 |

A contradiction between two canonical registers is worse than a single stale document, because it carries the authority of two sources. It is reported rather than resolved here: picking a winner would hide the disagreement, which is the fact a reader most needs. Regenerating the stale registers is the fix, and it belongs to their owners rather than to the documentation toolchain.

## Gaps in the documentation itself

### Requirements are as-built, not as-elicited

The generated requirements catalogue is reverse-engineered from the implementation and says so on every row. The elicited baseline is imported separately as `project-control/REQUIREMENTS_BASELINE.json` — Approved PRD `SA-REQ-PRD-001` and SRS `SA-REQ-SRS-001` traced to capabilities, golden paths and tests with disposition marks — and PR-15 in the release generator decides from that artefact. What remains open: the eight functional FR narratives are still Draft, owner countersignature is PENDING, and the catalogue itself is still as-built.

### Market and financial claims need evidence

Market sizing, competitor positioning, pricing and financial projections are business inputs, not properties of the code. Anything in `02_MARKET_BUSINESS_RESEARCH/` and `24_COMMERCIAL_FINANCIAL/` that is not sourced is marked `RESEARCH_REQUIRED`, and nothing in this set fabricates a figure to fill the space.

### Legal conclusions need a lawyer

ZATCA, VAT and privacy material states *system requirements* — what the software does and must do. Where the question is whether that satisfies a legal obligation, it is marked `LEGAL_REVIEW_REQUIRED` rather than answered.

### 116 documents are thin

Under 1.2 kB: a heading and a sentence or two. Some are legitimately short (an index, an ADR with a one-line decision); others are placeholders. They are listed so the difference can be judged rather than assumed.

| Document | Bytes |
| --- | --- |
| `docs/15_C4_ARCHITECTURE_DIAGRAMS/README.md` | 1093 |
| `docs/17_API_INTEGRATION/endpoints/audit.md` | 998 |
| `docs/17_API_INTEGRATION/endpoints/portalsupplier.md` | 826 |
| `docs/17_API_INTEGRATION/endpoints/signonbehalf.md` | 837 |
| `docs/17_API_INTEGRATION/endpoints/superadmin.md` | 923 |
| `docs/32_METRICS_KPI_REPORTING/README.md` | 1190 |
| `docs/33_MASTER_DIAGRAM_LIBRARY/ERD/INVENTORY_ERD.md` | 1020 |
| `docs/project-management/pmp/New folder/00_GOVERNANCE/DECISION_AUTHORITY.md` | 836 |
| `docs/project-management/pmp/New folder/00_GOVERNANCE/GOVERNANCE_MODEL.md` | 805 |
| `docs/project-management/pmp/New folder/00_GOVERNANCE/SUCCESS_CRITERIA.md` | 1100 |
| `docs/project-management/pmp/New folder/01_SCOPE/ASSUMPTIONS.md` | 608 |
| `docs/project-management/pmp/New folder/01_SCOPE/CONSTRAINTS.md` | 1162 |
| `docs/project-management/pmp/New folder/01_SCOPE/DELIVERABLES.md` | 741 |
| `docs/project-management/pmp/New folder/01_SCOPE/OUT_OF_SCOPE.md` | 537 |
| `docs/project-management/pmp/New folder/01_SCOPE/PROJECT_SCOPE.md` | 931 |
| `docs/project-management/pmp/New folder/01_SCOPE/REQUIREMENTS_TRACEABILITY.md` | 697 |
| `docs/project-management/pmp/New folder/02_PLANNING/CRITICAL_PATH.md` | 699 |
| `docs/project-management/pmp/New folder/02_PLANNING/DEPENDENCY_PLAN.md` | 706 |
| `docs/project-management/pmp/New folder/02_PLANNING/MASTER_PROJECT_PLAN.md` | 880 |
| `docs/project-management/pmp/New folder/02_PLANNING/MILESTONES.md` | 686 |
| `docs/project-management/pmp/New folder/02_PLANNING/RELEASE_PLAN.md` | 662 |
| `docs/project-management/pmp/New folder/02_PLANNING/ROADMAP.md` | 956 |
| `docs/project-management/pmp/New folder/02_PLANNING/WORK_BREAKDOWN_STRUCTURE.md` | 765 |
| `docs/project-management/pmp/New folder/03_SPRINTS/BACKLOG.md` | 558 |
| `docs/project-management/pmp/New folder/03_SPRINTS/CURRENT_SPRINT.md` | 526 |
| `docs/project-management/pmp/New folder/03_SPRINTS/SPRINT_001/RETROSPECTIVE.md` | 496 |
| `docs/project-management/pmp/New folder/03_SPRINTS/SPRINT_001/REVIEW.md` | 471 |
| `docs/project-management/pmp/New folder/03_SPRINTS/SPRINT_001/SPRINT_PLAN.md` | 495 |
| `docs/project-management/pmp/New folder/03_SPRINTS/SPRINT_001/TASKS.md` | 384 |
| `docs/project-management/pmp/New folder/03_SPRINTS/SPRINT_MASTER_PLAN.md` | 476 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/ACCOUNTING_FINANCE.md` | 830 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/AI_AUTOMATION.md` | 891 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/ARABIC_RTL.md` | 846 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/CRM_CUSTOMERS.md` | 806 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/DOCUMENTATION.md` | 809 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/FLEET_INSURANCE_LOANS.md` | 822 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/FOUNDATION.md` | 988 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/HR_PAYROLL.md` | 781 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/MOBILE.md` | 754 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/PARTS_INVENTORY.md` | 833 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/PORTALS.md` | 748 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/PROCUREMENT.md` | 780 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/SECURITY.md` | 861 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/TESTING_QA.md` | 807 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/WEBSITE.md` | 751 |
| `docs/project-management/pmp/New folder/04_WORKSTREAMS/WORKSHOP_MINI_ERP.md` | 857 |
| `docs/project-management/pmp/New folder/05_TASK_MANAGEMENT/ACTIVE_TASKS.md` | 399 |
| `docs/project-management/pmp/New folder/05_TASK_MANAGEMENT/BLOCKED_TASKS.md` | 439 |
| `docs/project-management/pmp/New folder/05_TASK_MANAGEMENT/COMPLETED_TASKS.md` | 404 |
| `docs/project-management/pmp/New folder/05_TASK_MANAGEMENT/MASTER_TASK_REGISTER.md` | 460 |

_…and 66 more, in `DOCUMENTATION_REGISTRY.json` where `substantive` is false._

## Missing required documents

_None — every required document is present._

## Recommended next actions, in order

1. **Establish a requirements baseline.** Everything else in this set traces to the implementation; nothing traces to a stated business need. This is the largest structural gap.
2. **Declare transition tables for the remaining 42 lifecycles**, or document in each domain document where the transition is guarded. An invoice or a purchase order moving between states unguarded is a financial-control gap, not a documentation one.
3. **Confirm the 63 endpoints with no stated guard.** Each is either guarded through a helper (fix the documentation) or genuinely open (fix the code).
4. **Drive the 4 test-unmatched endpoints down**, starting with the write endpoints that move money or stock.
5. **Decide the foreign-key position explicitly.** Either add constraints or record an ADR saying integrity is the application's job and why.
6. **Connect the remaining 9 product screens to the API** (1 with no backend collection, 8 still on design fixtures). This is the bulk of the product work still outstanding. The other 112 unwired screens read no collection by design.
7. **Complete the documentation migration** in `DOCUMENTATION_MIGRATION_MANIFEST.md`, one section per change so each move is reviewable.
