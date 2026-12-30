<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/requirements.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/registry.ts + server/src/routes/*.ts (functional behaviour)
       - packages/contract/src/rules/*.ts (business rules)
       - packages/contract/src/rbac.ts (security requirements)
       - server/src/db/schema/ (data requirements)
       - server/drizzle/*.sql (isolation requirements)
       - project-control/MASTER_REGISTRY.json (interface requirements)
-->

# Requirements catalogue

**Status:** GENERATED · **Sources as of:** 2026-12-30 · 458 requirements

## What these requirements are, and what they are not

This is a catalogue of **requirements as built**. Every entry is derived from something the implementation actually does — an endpoint, a rule guard, a database constraint, a permission grant — and carries `IMPLEMENTATION_DERIVED` saying so.

It answers: *what does this system guarantee, and what proves it.* That is the question an auditor, a new engineer and a release gate ask.

It does **not** answer: *what did the business ask for, and did we build it.* That question is answered separately by the elicited baseline in `project-control/REQUIREMENTS_BASELINE.json` — Approved PRD `SA-REQ-PRD-001` and SRS `SA-REQ-SRS-001` traced unit-by-unit to capabilities, golden paths and tests, with disposition marks for deferred exclusions and accepted gaps. The eight documents under `docs/requirements/functional/` remain domain narratives with a document ID each, not itemised requirements; the approval gate is the PRD/SRS pair, not those drafts.

## Identifier scheme

| Prefix | Kind | Derived from |
| --- | --- | --- |
| `FR-<CAPABILITY>-nnn` | Functional — capability level | The capability registry |
| `FR-RULE-<domain>-<fn>` | Functional — rule level | A guard or calculation in `packages/contract/src/rules` |
| `NFR-<area>-nnn` | Non-functional | A gate, ratchet or contract test that measures it |
| `DR-<TABLE>` | Data | A table in the schema |
| `SR-RBAC-<module>` / `SR-SOD-nnn` | Security | The permission matrix and the SOD pairs |

## Functional requirements

| ID | Statement | Capability | Endpoints | Screens | Evidence |
| --- | --- | --- | --- | --- | --- |
| FR-WORKSHOP-001 | The system provides workshop operations through 55 screens and 338 API endpoints, gated by the `jobcards`, `appointments`, `estimates`, `signonbehalf` permission modules. | CAP-WORKSHOP | 338 | 55 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-CUSTOMERS-001 | The system provides customer management through 5 screens and 41 API endpoints, gated by the `customers` permission module. | CAP-CUSTOMERS | 41 | 5 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-VEHICLES-001 | The system provides vehicle management through 19 screens and 139 API endpoints, gated by the `vehicles` permission module. | CAP-VEHICLES | 139 | 19 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-INVENTORY-001 | The system provides parts and inventory through 13 screens and 78 API endpoints, gated by the `inventory` permission module. | CAP-INVENTORY | 78 | 13 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-PROCUREMENT-001 | The system provides procurement through 19 screens and 44 API endpoints, gated by the `procurement` permission module. | CAP-PROCUREMENT | 44 | 19 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-BILLING-001 | The system provides invoicing and payments through 13 screens and 93 API endpoints, gated by the `invoices`, `payments` permission modules. | CAP-BILLING | 93 | 13 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-ACCOUNTING-001 | The system provides accounting and finance through 46 screens and 255 API endpoints, gated by the `accounting`, `insurance`, `expenses` permission modules. | CAP-ACCOUNTING | 255 | 46 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-HR-001 | The system provides hr and payroll through 23 screens and 171 API endpoints, gated by the `hr`, `technicians`, `performance`, `timeclock` permission modules. | CAP-HR | 171 | 23 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-CRM-001 | The system provides crm and sales through 30 screens and 122 API endpoints, gated by the `crm`, `callcenter` permission modules. | CAP-CRM | 122 | 30 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-REPORTING-001 | The system provides reporting and analytics through 18 screens and 5 API endpoints, gated by the `reports`, `execreports` permission modules. | CAP-REPORTING | 5 | 18 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-GOVERNANCE-001 | The system provides approvals, governance and compliance through 8 screens and 72 API endpoints, gated by the `approvals`, `audit`, `compliance`, `quality`, `safety` permission modules. | CAP-GOVERNANCE | 72 | 8 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-PORTALS-001 | The system provides portals and channels through 48 screens and 19 API endpoints, gated by the `portaltech`, `portalcustomer`, `portalsupplier`, `portalprocure`, `portalfleet`, `portalinsurer`, `kiosk` permission modules. | CAP-PORTALS | 19 | 48 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-AI-001 | The system provides ai and automation through 22 screens and 51 API endpoints, gated by the `ai`, `aiadmin` permission modules. | CAP-AI | 51 | 22 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-PLATFORM-001 | The system provides administration and platform through 59 screens and 278 API endpoints, gated by the `admin`, `departments`, `settings`, `superadmin`, `dashboard`, `network`, `ungated`, `platform` permission modules. | CAP-PLATFORM | 278 | 59 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-IDENTITY-001 | The system provides identity and access through 30 screens and 52 API endpoints, with no permission module of its own — the identity plane is pre-authorization, and its routes are gated by the caller holding their own session. | CAP-IDENTITY | 52 | 30 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-WEBSITE-001 | The system provides public website and acquisition through 43 screens and 2 API endpoints, with no permission module of its own — the public website is unauthenticated. | CAP-WEBSITE | 2 | 43 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-CUSTOMERAPP-001 | The system provides customer mobile application through 11 screens and 30 API endpoints, with no permission module of its own — the customer app renders inside the portal's `portalcustomer` module. | CAP-CUSTOMERAPP | 30 | 11 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-DESIGNSYSTEM-001 | The system provides design system and reference surfaces through 28 screens and 0 API endpoints, with no permission module of its own — the design system is not a business surface. | CAP-DESIGNSYSTEM | — | 28 | `project-control/CAPABILITY_REGISTRY.json` |
| FR-RULE-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | — | — | — | `packages/contract/src/rules/approvals.ts` |
| FR-RULE-APPROVALS-checkQcIndependence | A technician cannot pass QC on a repair they performed. | — | — | — | `packages/contract/src/rules/approvals.ts` |
| FR-RULE-APPROVALS-checkSelfApproval | The approver must not be the submitter — the first and most-broken SOD pair, and the one that lets a single person move money on their own say-so. | — | — | — | `packages/contract/src/rules/approvals.ts` |
| FR-RULE-BILLING-checkExplicitAllocations | Why an explicit allocation list is refused, or null. | — | — | — | `packages/contract/src/rules/billing.ts` |
| FR-RULE-BILLING-computeExposure | A partner's exposure from its open cleared invoices. `today` is a YYYY-MM-DD; an invoice is overdue when its due date is before today. | — | — | — | `packages/contract/src/rules/billing.ts` |
| FR-RULE-COMMISSIONS-computeCommission | A rule applied to an invoice: does it match, on which base, and how much? | — | — | — | `packages/contract/src/rules/commissions.ts` |
| FR-RULE-EMPLOYEE-COST-computeCostBreakdown | The whole breakdown: every active line's monthly amount, the total monthly cost, and the billing rate after overhead and markup. Inactive lines are returned with a monthly amount of 0 and count toward nothing. | — | — | — | `packages/contract/src/rules/employee-cost.ts` |
| FR-RULE-FLEET-checkContractUsable | `canUseContract` as a `RuleFailure`, so a route surfaces the reason the way every other rule does and a form shows it on the customer field. `null` when the contract is usable. The message names which half failed — not active, or outside the term — so the refusal reads on its own. | — | — | — | `packages/contract/src/rules/fleet.ts` |
| FR-RULE-HR-checkShiftFree | Is the candidate shift clear of the employee's other shifts? Every shift becomes an absolute minute range from its day, so an overnight shift on the 1st that runs to 06:00 collides with a 05:00 start on the 2nd exactly as it should. Ranges are half-open — `[start, end)` — so a shift ending at 16:00 and one starting at 16:00 *touch* and are allowed, the same bounds the database's `tsrange` exclusion constraint uses, so the rule and the constraint cannot disagree. Pure: the caller passes the employee's name for the sentence and the shifts it could read, and gets the first clash back as the 422 shape. | — | — | — | `packages/contract/src/rules/hr.ts` |
| FR-RULE-INVENTORY-checkMovement | No negative stock unless the part is explicitly backorderable, and never a consumption larger than what is unreserved — unless it consumes a reservation, in which case the reservation is the bound. | — | — | — | `packages/contract/src/rules/inventory.ts` |
| FR-RULE-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | — | — | — | `packages/contract/src/rules/inventory.ts` |
| FR-RULE-INVENTORY-checkReservation | `Reserved ≤ Available`. | — | — | — | `packages/contract/src/rules/inventory.ts` |
| FR-RULE-INVENTORY-checkReservationRelease | A release cannot give back more than is held. | — | — | — | `packages/contract/src/rules/inventory.ts` |
| FR-RULE-JOB-CORE-computeVersionTotals | Requested and approved subtotal / VAT / total for one version. Rework lines contribute 0 to both; rejected and pending lines contribute 0 to the approved side; an adjusted line contributes its approved amount, capped at what it asked for. | — | — | — | `packages/contract/src/rules/job-core.ts` |
| FR-RULE-MONEY-checkCreditQuantity | A requested credit quantity against one invoice line: positive, and at most what is left after the credit notes already issued. Compared in integer thousandths, so `0.1 + 0.2` is never "more than 0.3". The failure names `lines.<index>.qty`, the field in the request body. | — | — | — | `packages/contract/src/rules/money.ts` |
| FR-RULE-MONEY-checkJournalBalanced | Double-entry: debits must equal credits. | — | — | — | `packages/contract/src/rules/money.ts` |
| FR-RULE-MONEY-checkPayment | `Payment.amount ≤ invoice.balance`, and a cancelled invoice takes none. | — | — | — | `packages/contract/src/rules/money.ts` |
| FR-RULE-MONEY-checkRefund | `Refund ≤ amount collected`. Called by `POST /credit-notes/:id/refund` with the invoice's payments net of refunds already made; the route renames the field to its own body field, `amountHalalas`. | — | — | — | `packages/contract/src/rules/money.ts` |
| FR-RULE-MONEY-computeCreditNoteTotals | One credit note's amounts: `creditedTotals(after) − creditedTotals(before)`, component by component, where `before` is what the invoice's issued credit notes have already credited and `after` is that plus this note. Why differencing and not pricing the note on its own. Each note rounded on its own (its own 15 %, its own discount share) drifts by up to a halala per note, so a run of partial credits could sum to more than the invoice — and a per-line quantity cap does not bound money. Differencing telescopes: the notes always sum to `creditedTotals(everything credited so far)`, which is bounded by the header and equals it once everything is credited. Every delta is ≥ 0 by the monotonicity stated on `creditedTotals`. Worked example: lines 3 × 3333 and 1 × 1001, discount 500 (header 11000 / 500 / 1575 / 12075). Crediting 1 × L1, then 2 × L1, then L2 gives totals of 3658, 7318 and 1099 — 12075 exactly. | — | — | — | `packages/contract/src/rules/money.ts` |
| FR-RULE-MONEY-computeInvoiceTotals | `total = subtotal + tax − discount`, with tax computed on the discounted net. Rounding happens at the subtotal and at the tax, not on every line, so a 500-line invoice does not drift by 500 halalas. The arithmetic is exact: each line contributes `qty in thousandths × unit price in halalas` as a BigInt count of milli-halalas, and the sum is divided by 1000 once, half-up. The float version this replaced summed `0.7 × 45` three times to 94.4999… and rounded to 94; the exact sum is 94.5, which rounds to 95. BigInt because `100,000 × 1000 × price` passes 2^53 long before any single total does. | — | — | — | `packages/contract/src/rules/money.ts` |
| FR-RULE-OVERDUE-checkInvoiceDueDate | Why an invoice may not be written or issued with this due date, or null when it may. An invoice is always dated the day it is issued (the ZATCA tax point), and that is never earlier than today. So a due date before `invoiceDate` (today on the organization's calendar) is a due date before the issue date: the customer would owe the money before being billed, and the receivable would enter the ledger already aged. Due today is allowed; a cash sale is. One rule for every way in: the form, `POST /invoices`, an edit of a draft, an invoice raised from an estimate, and issuing a draft that was saved long enough ago for its date to have gone by. The server refuses; it never moves the date itself, because the date is what was agreed with the customer. | — | — | — | `packages/contract/src/rules/overdue.ts` |
| FR-RULE-PAYABLES-checkBillPaidOn | A payment's date lies between the bill's own date and today, both inclusive. Before `billDate` there was nothing to pay: the supplier's tax invoice did not exist, and the ledger would carry a Dr 2000 settling a payable that was only credited later. After `today` it is a payment not yet made, and the entry would sit in a period nobody has reached. All three are plain `YYYY-MM-DD` calendar dates, so the string comparison is the date comparison. No clock here: the caller passes `today` — the server its Riyadh calendar date (`riyadhToday` in `routes/payables.ts`), the screen the same. The field is the route's own body field, `paidOn`. | — | — | — | `packages/contract/src/rules/payables.ts` |
| FR-RULE-PAYABLES-checkBillPayment | A payment against a bill may not exceed what is still owed on it, and must move something. The field is the route's own body field, `amountHalalas`. | — | — | — | `packages/contract/src/rules/payables.ts` |
| FR-RULE-PROCUREMENT-checkPurchaseOrderAmendment | What an edit may change, by the order's status. A draft changes freely. An approved order not yet sent may move its expected delivery date and nothing else: the send step refuses a date that has passed, so without this the order could never be sent, while the supplier, the lines and the money stay what was approved. Every later status changes nothing. `fields` names what the edit carries. | — | — | — | `packages/contract/src/rules/procurement.ts` |
| FR-RULE-PROCUREMENT-checkPurchaseOrderApprovable | A purchase order may only be approved while it is a draft. | — | — | — | `packages/contract/src/rules/procurement.ts` |
| FR-RULE-PROCUREMENT-checkPurchaseOrderExpectedDate | The expected delivery date cannot fall before the order date. An order cannot be expected to arrive before it was placed. The order date is the server's own — it stamps `orderedAt` — so the check is the server's; the form reuses this rule for its inline message rather than deciding a second time. Both dates are `YYYY-MM-DD`, the shape the API carries, and ISO dates order as strings — so this compares days, not instants. An order with no date yet is not checked: there is no order date to be before. | — | — | — | `packages/contract/src/rules/procurement.ts` |
| FR-RULE-PROCUREMENT-checkPurchaseOrderSendable | A purchase order may only be sent to the supplier once it is approved. Sending publishes the order to the supplier's portal, so an unapproved order must never reach a supplier: the ceiling and the segregation of duties around the approval are the controls that keep a commitment honest, and the supplier only sees the order after they have passed. | — | — | — | `packages/contract/src/rules/procurement.ts` |
| FR-RULE-PROCUREMENT-checkPurchaseOrderSendDate | The same rule at the send step, said for the person sending. An order raised as a draft is placed with the supplier when it is sent, so its order date becomes the day it is sent. An expected date that has passed by then is refused, and the person pressing Send did not type either date: "before the order date" would not tell them what went wrong. This sentence says it in their terms. Like the rule above it carries no dates, so the screen can translate it. | — | — | — | `packages/contract/src/rules/procurement.ts` |
| FR-RULE-PROCUREMENT-checkReceive | Receiving quantity ≤ ordered quantity (§5b). An over-receipt is never returned as `ok`: the caller must refuse it or route it to approval. | — | — | — | `packages/contract/src/rules/procurement.ts` |
| FR-RULE-PROMOTIONS-checkDiscountCode | Whether `code` may be applied to a document worth `subtotalHalalas` at `nowIso`, and if not, why — in the order a person would say it. Dates and status first (the code is not running), then the money floor, then the two caps. The failure names `code` because that is the field the request body carries; the caller renames nothing. A caller that wants a different field (a form with `promoCode`) rewrites it once, where it knows the name. | — | — | — | `packages/contract/src/rules/promotions.ts` |
| FR-RULE-TRANSITIONS-checkTransition | The one transition guard. Checks, in order: the target is a known state; the current state is known (a legacy or corrupt row fails closed — nothing may move from a state the table does not recognise); same-state handling; the edit whitelist; the table. | — | — | — | `packages/contract/src/rules/transitions.ts` |
| FR-RULE-WORKSHOP-checkAssignmentResponse | Rejecting an assignment, or asking for a change, needs a reason. Accepting does not: the acceptance *is* the answer. For the other two the reason is the whole content of the response — the assigner's next move (reassign, or answer the question) is decided by it — so a blank or whitespace-only reason is refused here rather than stored as an empty string. The column carries the same rule as a CHECK, so a reason cannot be lost by a path that skips this function. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkBayFree | `checkBayFree` is enforced for workshop. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkCheckInPolicy | Whether `checkin → inspection` may proceed under this garage's policy. Three of the four flags gate the move: - `conditionLog` — the walkaround must have been recorded at all. A condition log with no photo yet still counts as logged; that is what makes it a different switch from the next one. - `requirePhoto` — that walkaround must carry at least one photo. The stricter of the two, and a garage may run either alone. - `lateArrivalApproval` — a car more than `LATE_ARRIVAL_GRACE_MINUTES` past its booked start may only be checked in by someone with approve authority. `addOnSuggestions` is deliberately not a gate: the decision it records ("whether the check-in offers add-on suggestions") is an offer the receiver may decline on the customer's behalf, so blocking a vehicle on it would invent a rule the owner was never asked for. It drives what the check-in screen shows, and is listed here so the shape stays the policy's shape. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkEstimateFresh | An expired estimate cannot be approved. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkGatePassRelease | Whether a gate pass may be issued for a card, given its invoices. `requiresPayment` is the garage's D-221 answer. On, the car leaves only once the card has an issued invoice and none of its issued invoices is still unpaid — the same counting the invoiced → closed gate uses. Off, the pass is released on account (a fleet or an insurer settles later), and this rule never refuses. The stage rule (`delivery` or later) is the route's own and runs before this one. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkInvoiceable | A completed job card is required before invoicing. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkJobCancellable | Whether a card may be cancelled. Money, issued parts and a customer's signature each make it a record to keep, and a running timer must be stopped first; time already logged stays on the cancelled card. A card already cancelled is the caller's to answer, not a failure here. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkJobDeletable | Whether a job card can still be deleted. One rule for the screen, which hides the Delete action, and for the server, which refuses the delete itself, so neither can let through what the other blocks. Board statuses `completed` and `delivered` are checked as well as the stage, so a row whose two columns disagree is still protected. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkPromisedTime | Whether a time may be promised to a customer now. Judged only when the promise is made or changed: one that has since passed is a late job, and stays on the card as it was given. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkStageGates | The business gate on one stage edge, after `checkStageTransition` has said the edge exists. Pure, so the route and the automatic moves share it and it is tested without a database. A gate the garage switched off never fails. The `field` names the gate, so a screen can say which step is missing. | — | — | — | `packages/contract/src/rules/workshop.ts` |
| FR-RULE-WORKSHOP-checkStageTransition | A stage gate cannot be skipped. The table is consulted through the shared lifecycle framework (`rules/transitions.ts`), but the job keeps its own sentences and its `to` field: `POST /jobs/:id/transition` and the app's workshop screens pin these exact messages, and routing them through `checkTransition` would append " closed is final." to the closed case. | — | — | — | `packages/contract/src/rules/workshop.ts` |

## Non-functional requirements

Each one names what measures it. An NFR with nothing measuring it would be an aspiration, and is marked `UNMEASURED` rather than listed as verified.

| ID | Statement | Measured by | Evidence class |
| --- | --- | --- | --- |
| NFR-SEC-001 | Every authenticated endpoint re-checks the permission grant server-side; the frontend matrix hides and disables only. | server/tests/authz-matrix.test.ts, server/tests/rbac-parity.test.ts | CONTRACT_TEST |
| NFR-SEC-002 | A tenant can read no row belonging to another tenant, and a connection with no request context set reads nothing. | server/tests/isolation.test.ts + Postgres RLS with FORCE | CONTRACT_TEST |
| NFR-SEC-003 | The audit log is append-only for every role including the table owner. | server/drizzle/0011_audit_log_statement_immutability.sql | DATABASE_CONSTRAINT |
| NFR-SEC-004 | Segregation of duties is enforced, not advisory: the submitter of a document cannot approve it, and a technician cannot pass QC on their own repair. | server/tests/authz-sod.test.ts | CONTRACT_TEST |
| NFR-FIN-001 | Money is an integer count of halalas end to end; no floating-point or numeric money value reaches a ledger. | schema convention (*_halalas bigint) + server/tests/estimate-money.test.ts | SCHEMA_AND_TEST |
| NFR-FIN-002 | Totals are computed server-side; a client-supplied total is never trusted. | packages/contract/src/rules/money.ts called from the handlers | CODE |
| NFR-REL-001 | A replayed Idempotency-Key returns the stored response and creates no second business effect; the same key with a different body is refused. | server/src/http/idempotency.ts + idempotency_keys unique index | CODE_AND_SCHEMA |
| NFR-REL-002 | Concurrent updates are resolved optimistically on a database-maintained version column; a stale write is refused, not silently applied. | bump_version trigger on every tenant table | DATABASE_CONSTRAINT |
| NFR-A11Y-001 | Colour-contrast violations do not increase. The axe sweep is ratcheted per route and per viewport. | project-control/BASELINE.json axeColourContrastNodes + app/e2e/a11y.spec.ts | RATCHETED_BASELINE |
| NFR-I18N-001 | Arabic and RTL are verified per screen, and RTL hazards are held at zero. | project-control/STATUS.json — arabicVerified 490 of 490, rtlHazards 0 | MEASURED_REGISTRY |
| NFR-UX-001 | Every registered capability renders and has an end-to-end assertion on its content, not merely on its route. | project-control/STATUS.json — contentAsserted 490 of 490 | MEASURED_REGISTRY |
| NFR-PERF-001 | Bundle size and golden-path timings stay within the recorded ratchet. | app/scripts/check-bundle.mjs, app/scripts/golden-paths.mjs | RATCHETED_BASELINE |
| NFR-OPS-001 | The service exposes liveness and readiness probes that are reachable without a token. | GET /health, GET /ready (server/src/routes/health.ts) | CODE |

## Data requirements

| ID | Statement |
| --- | --- |
| DR-ORGANIZATIONS | `organizations` holds 17 columns, is not tenant-scoped and is protected by row-level security. |
| DR-SAAS-PLANS | `saas_plans` holds 15 columns, is not tenant-scoped and is protected by row-level security. |
| DR-PLANS | `plans` holds 7 columns, is not tenant-scoped and is protected by row-level security. |
| DR-TENANT-FEATURE-FLAGS | `tenant_feature_flags` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-BRANCHES | `branches` holds 30 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-USERS | `users` holds 23 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-USER-PREFS | `user_prefs` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DEPARTMENTS | `departments` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ORG-DECISIONS | `org_decisions` holds 11 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DASHBOARD-WIDGET-PREFS | `dashboard_widget_prefs` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ORG-SETTINGS | `org_settings` holds 23 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-USER-SESSIONS | `user_sessions` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-IMPERSONATION-SESSIONS | `impersonation_sessions` holds 22 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-USER-LOGIN-DEVICES | `user_login_devices` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-OTP-CHALLENGES | `otp_challenges` holds 10 columns, is not tenant-scoped and is protected by row-level security. |
| DR-USER-MFA | `user_mfa` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WEBAUTHN-CREDENTIALS | `webauthn_credentials` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CUSTOMER-PINS | `customer_pins` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CUSTOMER-PIN-DEVICES | `customer_pin_devices` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AUTH-CHALLENGES | `auth_challenges` holds 8 columns, is not tenant-scoped and is protected by row-level security. |
| DR-ORG-IDENTITY-PROVIDERS | `org_identity_providers` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-USER-IDENTITIES | `user_identities` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LOGIN-THROTTLE | `login_throttle` holds 6 columns, is not tenant-scoped and is protected by row-level security. |
| DR-ORG-ACCESS-POLICY | `org_access_policy` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-USER-ACCESS-GRANTS | `user_access_grants` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ADMIN-IP-ALLOWLIST | `admin_ip_allowlist` holds 11 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-RBAC-MATRIX | `rbac_matrix` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEETS | `fleets` holds 32 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-CONTRACT-VERSIONS | `fleet_contract_versions` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-CONTRACT-VERSION-TIERS | `fleet_contract_version_tiers` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-SLA-TARGETS | `fleet_sla_targets` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-CONTRACT-VERSION-DECISIONS | `fleet_contract_version_decisions` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DRIVERS | `drivers` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-VEHICLE-DRIVER-DOCUMENTS | `vehicle_driver_documents` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-MAINTENANCE-TEMPLATES | `maintenance_templates` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-VEHICLE-MAINTENANCE-SCHEDULES | `vehicle_maintenance_schedules` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-ESTIMATE-DECISIONS | `fleet_estimate_decisions` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FUEL-LOGS | `fuel_logs` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-SERVICE-REQUESTS | `fleet_service_requests` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-JOB-DETAILS | `fleet_job_details` holds 23 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-RELEASE-OVERRIDES | `fleet_release_overrides` holds 25 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-PICKUP-CHECKS | `fleet_pickup_checks` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-EVENTS | `fleet_events` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-STATEMENTS | `fleet_statements` holds 25 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FLEET-PAYMENT-NOTICES | `fleet_payment_notices` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CUSTOMERS | `customers` holds 22 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CUSTOMER-NOTES | `customer_notes` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-VEHICLES | `vehicles` holds 32 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-VEHICLE-PARTIES | `vehicle_parties` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-VEHICLE-HISTORY-SHARES | `vehicle_history_shares` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-VEHICLE-DOCUMENTS | `vehicle_documents` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DOCUMENT-EXPIRY-SETTINGS | `document_expiry_settings` holds 11 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-EXPIRY-ALERTS | `expiry_alerts` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-VIN-DECODES | `vin_decodes` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ODOMETER-READINGS | `odometer_readings` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SERVICE-REMINDERS | `service_reminders` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TYRE-SETS | `tyre_sets` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TYRES | `tyres` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TYRE-MEASUREMENTS | `tyre_measurements` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SERVICES | `services` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-CARDS | `job_cards` holds 46 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DECLINED-JOBS | `declined_jobs` holds 27 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSPECTION-FINDINGS | `inspection_findings` holds 33 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSPECTION-MEDIA | `inspection_media` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ARRIVAL-SIGNOFFS | `arrival_signoffs` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DELIVERY-SIGNOFFS | `delivery_signoffs` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-GATE-PASSES | `gate_passes` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-HOLDS | `job_holds` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-LINE-PROGRESS | `job_line_progress` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-CARD-NOTES | `job_card_notes` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CANNED-JOBS | `canned_jobs` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CANNED-JOB-LINES | `canned_job_lines` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-QUALITY-CONTROL | `quality_control` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-SERVICE-MOVES | `job_service_moves` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-PART-REQUESTS | `job_part_requests` holds 37 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-ASSIGNMENT-OFFERS | `job_assignment_offers` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-RECEPTION-QUEUE-ENTRIES | `reception_queue_entries` holds 26 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WAITING-ROOM-DISPLAYS | `waiting_room_displays` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WORKSHOP-TOOLS | `workshop_tools` holds 26 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WORKSHOP-TOOL-CHECKOUTS | `workshop_tool_checkouts` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WORKSHOP-TOOL-REQUESTS | `workshop_tool_requests` holds 22 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SERVICE-BAYS | `service_bays` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WORKSHOP-PHOTOS | `workshop_photos` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CHECKLIST-TEMPLATES | `checklist_templates` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-VEHICLE-CHECKLISTS | `vehicle_checklists` holds 23 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-VEHICLE-WALKAROUNDS | `vehicle_walkarounds` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-STORAGE-SLOTS | `storage_slots` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-STORED-ITEMS | `stored_items` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LOANER-VEHICLES | `loaner_vehicles` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LOANER-AGREEMENTS | `loaner_agreements` holds 25 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-TIME-ENTRIES | `job_time_entries` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-PAUSES | `job_pauses` holds 27 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-PAUSE-REASONS | `job_pause_reasons` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-TIMER-SETTINGS | `job_timer_settings` holds 10 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-APPOINTMENTS | `appointments` holds 32 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-APPOINTMENT-SERVICES | `appointment_services` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-APPOINTMENT-SERIES | `appointment_series` holds 31 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-APPOINTMENT-SERIES-EXCEPTIONS | `appointment_series_exceptions` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-APPOINTMENT-REMINDERS | `appointment_reminders` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ESTIMATES | `estimates` holds 33 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ESTIMATE-LINES | `estimate_lines` holds 25 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-APPROVAL-LINES | `approval_lines` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-APPROVAL-LINKS | `approval_links` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-APPROVAL-EVIDENCE | `approval_evidence` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ESTIMATE-VIDEOS | `estimate_videos` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ESTIMATE-VERSIONS | `estimate_versions` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ESTIMATE-APPROVALS | `estimate_approvals` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-QC-ROUNDS | `qc_rounds` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-QC-ROUND-ITEMS | `qc_round_items` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INVOICES | `invoices` holds 46 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INVOICE-SUMMARY-ROLLUP | `invoice_summary_rollup` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INVOICE-LINES | `invoice_lines` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CREDIT-NOTES | `credit_notes` holds 46 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CREDIT-NOTE-LINES | `credit_note_lines` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CREDIT-NOTE-REFUNDS | `credit_note_refunds` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DEBIT-NOTES | `debit_notes` holds 42 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DEBIT-NOTE-LINES | `debit_note_lines` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DEBIT-NOTE-PAYMENTS | `debit_note_payments` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DOCUMENT-SEQUENCES | `document_sequences` holds 6 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ZATCA-EGS-UNITS | `zatca_egs_units` holds 32 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ZATCA-SUBMISSIONS | `zatca_submissions` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PAYMENT-ALLOCATIONS | `payment_allocations` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INVOICE-DISPUTES | `invoice_disputes` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SHORT-PAYS | `short_pays` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PAYMENTS | `payments` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DAILY-CLOSES | `daily_closes` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-RECEIPTS | `receipts` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CARD-ACCOUNTS | `card_accounts` holds 26 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-BRANCH-CARD-ACCOUNTS | `branch_card_accounts` holds 10 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-GATEWAY-PAYMENTS | `gateway_payments` holds 28 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-GATEWAY-REFUNDS | `gateway_refunds` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WEBHOOK-EVENTS | `webhook_events` holds 6 columns, is not tenant-scoped and has **no row-level-security policy**. |
| DR-PAYMENT-TOKENS | `payment_tokens` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CHART-OF-ACCOUNTS | `chart_of_accounts` holds 23 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ACCOUNT-GROUPS | `account_groups` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ACCOUNT-JOURNALS | `account_journals` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-COMPANY-ACCOUNTING-SETTINGS | `company_accounting_settings` holds 35 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOURNAL-SEQUENCES | `journal_sequences` holds 5 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FISCAL-PERIODS | `fiscal_periods` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOURNAL-ENTRIES | `journal_entries` holds 25 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOURNAL-LINES | `journal_lines` holds 24 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOURNAL-ENTRY-PAYMENT-STATE | `journal_entry_payment_state` holds 6 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOURNAL-LINE-RECONCILE-STATE | `journal_line_reconcile_state` holds 6 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PAYMENT-TERMS | `payment_terms` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTNERS | `partners` holds 47 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-YEAR-END-CLOSES | `year_end_closes` holds 22 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ACCOUNT-TAXES | `account_taxes` holds 22 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TAX-GRIDS | `tax_grids` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ACCOUNT-TAX-GRIDS | `account_tax_grids` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PAYMENT-METHOD-LINES | `payment_method_lines` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ACCOUNT-PAYMENTS | `account_payments` holds 24 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOURNAL-LINE-PARTIAL-RECONCILES | `journal_line_partial_reconciles` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ODOO-EXTERNAL-IDS | `odoo_external_ids` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-BUDGETS | `budgets` holds 23 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-EXPENSES | `expenses` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-BANK-STATEMENTS | `bank_statements` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SAVED-REPORTS | `saved_reports` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LOAN-CONTRACTS | `loan_contracts` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LOAN-REPAYMENTS | `loan_repayments` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-EQUIPMENT-WARRANTIES | `equipment_warranties` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CONTRACTS | `contracts` holds 26 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-BANK-ACCOUNTS | `bank_accounts` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS | `parts` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INVENTORY-MOVEMENTS | `inventory_movements` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PART-BRANCH-STOCK | `part_branch_stock` holds 5 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REORDER-RULES | `reorder_rules` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WAREHOUSE-ZONES | `warehouse_zones` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-CATALOG-LOOKUPS | `parts_catalog_lookups` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PART-CATALOG-REFERENCES | `part_catalog_references` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CUSTOMER-PART-WARRANTIES | `customer_part_warranties` holds 28 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PART-WARRANTY-CLAIMS | `part_warranty_claims` holds 24 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SUPPLIERS | `suppliers` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REQUISITIONS | `requisitions` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REQUISITION-LINES | `requisition_lines` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PURCHASE-ORDERS | `purchase_orders` holds 24 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PURCHASE-ORDER-LINES | `purchase_order_lines` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SUPPLIER-BILLS | `supplier_bills` holds 31 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SUPPLIER-BILL-PAYMENTS | `supplier_bill_payments` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-REQUESTS | `parts_requests` holds 27 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-LINE-PRICES | `parts_line_prices` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-RFQS | `rfqs` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-RFQ-SUPPLIERS | `rfq_suppliers` holds 11 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SUPPLIER-QUOTES | `supplier_quotes` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-CUSTOMER-APPROVALS | `parts_customer_approvals` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-GOODS-RECEIPTS | `goods_receipts` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-GOODS-RECEIPT-LINES | `goods_receipt_lines` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SUPPLIER-INVOICE-LINES | `supplier_invoice_lines` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SUPPLIER-RETURNS | `supplier_returns` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SUPPLIER-CREDIT-NOTES-EXPECTED | `supplier_credit_notes_expected` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-NETWORK-MEMBERS | `parts_network_members` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-NETWORK-REQUESTS | `parts_network_requests` holds 27 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-NETWORK-QUOTATIONS | `parts_network_quotations` holds 23 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-NETWORK-ORDERS | `parts_network_orders` holds 26 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-NETWORK-REQUEST-LINES | `parts_network_request_lines` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-NETWORK-QUOTATION-LINES | `parts_network_quotation_lines` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PARTS-NETWORK-ORDER-LINES | `parts_network_order_lines` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TECHNICIANS | `technicians` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-EMPLOYEES | `employees` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PAYROLL-RUNS | `payroll_runs` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PAYROLL-LINES | `payroll_lines` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TIMESHEETS | `timesheets` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LEAVE-REQUESTS | `leave_requests` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TRAINING-COURSES | `training_courses` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TRAINING-ENROLMENTS | `training_enrolments` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TIME-CLOCK-ENTRIES | `time_clock_entries` holds 44 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TIME-CLOCK-POLICIES | `time_clock_policies` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TECHNICIAN-PROFILES | `technician_profiles` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-STAFF-SCHEDULES | `staff_schedules` holds 24 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PERFORMANCE-CRITERIA | `performance_criteria` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PERFORMANCE-REVIEWS | `performance_reviews` holds 23 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-COMMISSION-RULES | `commission_rules` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-COMMISSION-LINES | `commission_lines` holds 25 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-EMPLOYEE-COST-PROFILES | `employee_cost_profiles` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-EMPLOYEE-COST-LINES | `employee_cost_lines` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SHIFT-TEMPLATES | `shift_templates` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ROTATION-PATTERNS | `rotation_patterns` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ROTATION-PATTERN-DAYS | `rotation_pattern_days` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ROTATION-ASSIGNMENTS | `rotation_assignments` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CERTIFICATE-TYPES | `certificate_types` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-EMPLOYEE-CERTIFICATES | `employee_certificates` holds 24 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TRAINING-SESSIONS | `training_sessions` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LEADS | `leads` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-OPPORTUNITIES | `opportunities` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CAMPAIGNS | `campaigns` holds 26 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CAMPAIGN-MESSAGES | `campaign_messages` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CAMPAIGN-SETTINGS | `campaign_settings` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SEGMENTS | `segments` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CRM-TASKS | `crm_tasks` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PUBLIC-LEADS | `public_leads` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CUSTOMER-FEEDBACK | `customer_feedback` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SALES-TARGETS | `sales_targets` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SALES-PLAYBOOK-ENTRIES | `sales_playbook_entries` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CALL-LOGS | `call_logs` holds 31 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-MARKETING-CONSENT-RECORDS | `marketing_consent_records` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LOYALTY-SETTINGS | `loyalty_settings` holds 10 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LOYALTY-TIERS | `loyalty_tiers` holds 11 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-LOYALTY-ENTRIES | `loyalty_entries` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REFERRAL-CODES | `referral_codes` holds 11 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REFERRALS | `referrals` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-MARKETING-AUTOMATION-RULES | `marketing_automation_rules` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-MARKETING-AUTOMATION-RUNS | `marketing_automation_runs` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DISCOUNT-CODES | `discount_codes` holds 23 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DISCOUNT-CODE-REDEMPTIONS | `discount_code_redemptions` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-NOTIFICATIONS | `notifications` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DEVICE-TOKENS | `device_tokens` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-NOTIFICATION-PREFERENCES | `notification_preferences` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PORTAL-CONTACT-PREFS | `portal_contact_prefs` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PORTAL-MESSAGES | `portal_messages` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-MESSAGE-DELIVERIES | `message_deliveries` holds 13 columns, is not tenant-scoped and has **no row-level-security policy**. |
| DR-CUSTOMER-NOTIFICATIONS | `customer_notifications` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CUSTOMER-NOTIFICATION-PREFERENCES | `customer_notification_preferences` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CHAT-THREADS | `chat_threads` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CHAT-MESSAGES | `chat_messages` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-POLICIES | `insurance_policies` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-CLAIMS | `insurance_claims` holds 51 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DAMAGE-ASSESSMENTS | `damage_assessments` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-INCIDENTS | `insurance_incidents` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-INCIDENT-PARTIES | `insurance_incident_parties` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-CASE-EVENTS | `insurance_case_events` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-REPAIR-AUTHORIZATIONS | `insurance_repair_authorizations` holds 22 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-CLAIM-SUPPLEMENTS | `insurance_claim_supplements` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-PROVIDERS | `insurance_providers` holds 25 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REPAIR-CASES | `repair_cases` holds 57 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REPAIR-CASE-LINES | `repair_case_lines` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REPAIR-CASE-PHOTOS | `repair_case_photos` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REPAIR-CASE-DECISIONS | `repair_case_decisions` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-CLAIM-DECISIONS | `insurance_claim_decisions` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INSURANCE-REMITTANCES | `insurance_remittances` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TOW-PROVIDERS | `tow_providers` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TOW-TRUCKS | `tow_trucks` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-TOW-REQUESTS | `tow_requests` holds 32 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-COMPLIANCE-OBLIGATIONS | `compliance_obligations` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-QUALITY-NONCONFORMITIES | `quality_nonconformities` holds 24 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WASTE-DISPOSALS | `waste_disposals` holds 22 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SAFETY-INCIDENTS | `safety_incidents` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CALIBRATION-EQUIPMENT | `calibration_equipment` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CALIBRATION-RECORDS | `calibration_records` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-OBD-DEVICES | `obd_devices` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-OBD-DTC-READINGS | `obd_dtc_readings` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DTC-CODES | `dtc_codes` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-OEM-TOOLS | `oem_tools` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-KB-PROCEDURES | `kb_procedures` holds 28 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-JOB-GUIDE-STEPS | `job_guide_steps` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DIAG-STAGES | `diag_stages` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DIAG-FINDINGS | `diag_findings` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DIAG-PARTS | `diag_parts` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DIAG-LABOUR | `diag_labour` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DIAG-COPIES | `diag_copies` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AI-AGENTS | `ai_agents` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CONVERSATIONS | `conversations` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AI-ORG-SETTINGS | `ai_org_settings` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AI-PROMPT-TEMPLATES | `ai_prompt_templates` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AI-THREADS | `ai_threads` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AI-MESSAGES | `ai_messages` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AI-OUTPUTS | `ai_outputs` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AI-PENDING-ACTIONS | `ai_pending_actions` holds 20 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AUTOMATION-RULES | `automation_rules` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AUTOMATION-EVENTS | `automation_events` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-AUTOMATION-RUNS | `automation_runs` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WORKFLOW-BUILDER | `workflow_builder` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WORKFLOW-RUNS | `workflow_runs` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WORKFLOW-RUN-STEPS | `workflow_run_steps` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-WORKFLOW-DEFINITIONS | `workflow_definitions` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DOCUMENT-TEMPLATES | `document_templates` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DOCUMENTS | `documents` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-BRAND-PROFILES | `brand_profiles` holds 31 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-BRAND-BRANCH-DETAILS | `brand_branch_details` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-BRANDED-DOCUMENTS | `branded_documents` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FRANCHISE-UNITS | `franchise_units` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-GARAGE-APPLICATIONS | `garage_applications` holds 42 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ORGANIZATION-ACTIVITIES | `organization_activities` holds 11 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ORGANIZATION-LICENCES | `organization_licences` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ORGANIZATION-REPRESENTATIVES | `organization_representatives` holds 21 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ORGANIZATION-VERIFICATION-STATES | `organization_verification_states` holds 17 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-REGISTRATION-FORM-DEFINITIONS | `registration_form_definitions` holds 8 columns, is not tenant-scoped and is protected by row-level security. |
| DR-SUPPLIER-APPLICATIONS | `supplier_applications` holds 13 columns, is not tenant-scoped and is protected by row-level security. |
| DR-SUBSCRIPTION-REQUESTS | `subscription_requests` holds 12 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INTEGRATIONS | `integrations` holds 35 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-INTEGRATION-EVENTS | `integration_events` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-FEATURE-FLAGS | `feature_flags` holds 13 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SUPPORT-TICKETS | `support_tickets` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-SYSTEM-HEALTH | `system_health` holds 8 columns, is not tenant-scoped and is protected by row-level security. |
| DR-AUDIT-LOG | `audit_log` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-IDEMPOTENCY-KEYS | `idempotency_keys` holds 8 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-BACKUP-DRILL-RESULTS | `backup_drill_results` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-EMERGING-TECHNOLOGIES | `emerging_technologies` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-NEXT-GEN-TECHNOLOGIES | `next_gen_technologies` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-RETENTION-POLICIES | `retention_policies` holds 16 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-RETENTION-RUNS | `retention_runs` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-RETENTION-RUN-ITEMS | `retention_run_items` holds 15 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-RETENTION-ERASURES | `retention_erasures` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ERASURE-REQUESTS | `erasure_requests` holds 25 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-ERASURE-REQUEST-ITEMS | `erasure_request_items` holds 14 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-CONSENT-RECORDS | `consent_records` holds 18 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-PDPL-REQUEST-SETTINGS | `pdpl_request_settings` holds 10 columns, is tenant-scoped on `org_id` and is protected by row-level security. |
| DR-DATA-SUBJECT-REQUESTS | `data_subject_requests` holds 19 columns, is tenant-scoped on `org_id` and is protected by row-level security. |

## Security requirements

| ID | Statement |
| --- | --- |
| SR-RBAC-DASHBOARD | Access to `dashboard` is granted to 13 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-JOBCARDS | Access to `jobcards` is granted to 12 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-APPOINTMENTS | Access to `appointments` is granted to 9 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-ESTIMATES | Access to `estimates` is granted to 11 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-CUSTOMERS | Access to `customers` is granted to 9 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-VEHICLES | Access to `vehicles` is granted to 11 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-INVENTORY | Access to `inventory` is granted to 9 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-PROCUREMENT | Access to `procurement` is granted to 8 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-INVOICES | Access to `invoices` is granted to 9 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-PAYMENTS | Access to `payments` is granted to 7 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-ACCOUNTING | Access to `accounting` is granted to 5 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-HR | Access to `hr` is granted to 6 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-TECHNICIANS | Access to `technicians` is granted to 9 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-CRM | Access to `crm` is granted to 6 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-CALLCENTER | Access to `callcenter` is granted to 7 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-REPORTS | Access to `reports` is granted to 10 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-APPROVALS | Access to `approvals` is granted to 9 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-KIOSK | Access to `kiosk` is granted to 7 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-EXECREPORTS | Access to `execreports` is granted to 5 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-PORTALTECH | Access to `portaltech` is granted to 7 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-PORTALCUSTOMER | Access to `portalcustomer` is granted to 8 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-PORTALSUPPLIER | Access to `portalsupplier` is granted to 7 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-PORTALPROCURE | Access to `portalprocure` is granted to 7 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-PORTALFLEET | Access to `portalfleet` is granted to 4 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-PORTALINSURER | Access to `portalinsurer` is granted to 4 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-INSURANCE | Access to `insurance` is granted to 6 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-EXPENSES | Access to `expenses` is granted to 5 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-AI | Access to `ai` is granted to 6 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-AIADMIN | Access to `aiadmin` is granted to 3 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-ADMIN | Access to `admin` is granted to 4 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-DEPARTMENTS | Access to `departments` is granted to 6 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-SETTINGS | Access to `settings` is granted to 4 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-SUPERADMIN | Access to `superadmin` is granted to 3 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-AUDIT | Access to `audit` is granted to 5 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-NETWORK | Access to `network` is granted to 7 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-COMPLIANCE | Access to `compliance` is granted to 4 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-QUALITY | Access to `quality` is granted to 5 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-SAFETY | Access to `safety` is granted to 5 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-TIMECLOCK | Access to `timeclock` is granted to 6 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-PERFORMANCE | Access to `performance` is granted to 4 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-IMPERSONATION | Access to `impersonation` is granted to 2 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-RECEIVING | Access to `receiving` is granted to 5 of 17 roles, with the grants in the RBAC matrix. |
| SR-RBAC-SIGNONBEHALF | Access to `signonbehalf` is granted to 4 of 17 roles, with the grants in the RBAC matrix. |
| SR-SOD-001 | "Raise purchase order" and "Approve purchase order" must not be performed by the same person (risk: high). |
| SR-SOD-002 | "Create supplier" and "Approve supplier payment" must not be performed by the same person (risk: high). |
| SR-SOD-003 | "Post journal entry" and "Approve journal entry" must not be performed by the same person (risk: high). |
| SR-SOD-004 | "Perform repair" and "Pass quality check" must not be performed by the same person (risk: high). |
| SR-SOD-005 | "Issue stock" and "Adjust stock count" must not be performed by the same person (risk: medium). |
| SR-SOD-006 | "Create employee" and "Approve payroll run" must not be performed by the same person (risk: medium). |
