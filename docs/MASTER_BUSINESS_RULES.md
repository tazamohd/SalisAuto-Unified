# SALIS AUTO — Business Rules

A rule belongs in one place, on the server, with the screen repeating it only as
a courtesy. A rule that lives only in a component is a rule that a second
component will contradict.

**Last reviewed:** 2026-12-27 against `origin/main` 85d44303d

**Status** says what the server does today. "Enforced" means the named function,
or a database policy, refuses the write in every flow listed. "Screen only" means
a direct API call is not stopped. Most rules are pure functions in
`packages/contract/src/rules/`; the rest are named where they live.
`project-control/BUSINESS_RULES.json` is the generated list of the contract's
rule functions. It says where each is defined, not which service calls it.

---

## Money

| Rule | Status |
|---|---|
| `Invoice.total = subtotal − discount + tax`, tax on the discounted net | **enforced** — `computeInvoiceTotals`, on estimates, invoices and debit notes |
| VAT on a sales document is computed by the server at the ZATCA rate, never taken from the client | **enforced** — `VAT_RATE_BPS`. A supplier's bill carries the VAT typed from the supplier's document |
| Amounts stored as integer halalas; formatted only at the boundary | **enforced** — `bigint` halala columns |
| `Payment.amount ≤ invoice.balance` | **enforced** — `checkPayment`, for payments and receipts recorded on an invoice and card checkouts. A payment registered in Accounting may be larger: the excess stays on the customer's account |
| A cancelled invoice cannot take a normal payment | **enforced** — `checkPayment`; Accounting refuses it through `INVOICE_PAYABLE_STATUSES` |
| `Refund ≤ amount collected` | **enforced** — `checkRefund`, for invoice and debit-note refunds. Card money never applied to an invoice is refunded up to what the card was charged |
| Journal entry debits = credits | **enforced** — `checkJournalBalanced` in `accounting/posting.ts`, and a database constraint (migration 0031) |
| Rounding is half-up to the halala, once at the subtotal and once at the tax, never per line | **enforced** — `computeInvoiceTotals` |

No sales total is computed in the browser and trusted. The client may
display a total; the server decides it.

---

## Approvals

| Rule | Status |
|---|---|
| A value above the role's SAR ceiling must escalate | **enforced** — `requireApproval()` (`security/permissions.ts`), where a service calls it: estimates, invoice issue, credit and debit notes, refunds, requisitions, purchase orders, expenses, supplier bills, budgets, insurance claims and repair cases |
| Ceilings: owner ∞ · superadmin ∞ · manager 50,000 · accountant 25,000 · procurement 20,000 · HR 15,000 · storekeeper 10,000 · advisor 5,000 · other staff, suppliers and customers 0 | **enforced** — `ROLE_META` in `packages/contract/src/rbac.ts` |
| The screen states the ceiling up front rather than failing on submit | in the approval inbox and the requisition and purchase-order screens |
| A purchase order cannot exceed its approver's ceiling | **enforced** — `approvePurchaseOrder` in `procurement.service.ts` |
| Approval writes an audit record naming actor, role, amount and reason | **partly** — `writeAudit` always records actor and role. The amount is in the row for estimates, requisitions and purchase orders but not, for example, expenses, and the reason is optional |

## Segregation of duties

| Rule | Status |
|---|---|
| The technician who performed a repair cannot pass its QC | **enforced** — `transitionJob` in `workshop.service.ts`: `checkQcIndependence` for the assigned technician, `requireSodClear` for anyone the audit log shows did the repair |
| Whoever issued stock of a part cannot adjust its count | **enforced** — `requireSodClear` in `bookMovement` |
| The approver must not be the submitter | **enforced** where the service calls `requireDifferentApprover`: estimates, requisitions, purchase orders, expenses, supplier bills, budgets, fleet contracts, insurance claims, repair cases, inspection findings, part requests and approval-chain steps |
| A leave request cannot be approved by its submitter | planned — `leave.service.ts` has no such check |
| The other declared `SOD` pairs (supplier and supplier payment, posting and approving a journal, employee and payroll) | planned — `security/sod.ts` lists them as unobservable |

## Field-level redaction

`FIELD_RULES` hides named fields from named roles. **Verify reachability before
trusting one**: the Branch P&L rule turned out unreachable, because module RBAC
already denies `execreports` to every role the rule hides it from. It is kept as
documented defence-in-depth, so widening `execreports` cannot silently expose
P&L figures — but it was never doing the work it appeared to do. Every other rule
must be checked the same way rather than assumed.

---

## Workshop

| Rule | Status |
|---|---|
| An inspection cannot be submitted half-complete — the estimate is built on it | **screen only** — `WorkshopInspection`. The server holds the move to estimate only while findings await a supervisor's check |
| A stage gate cannot be skipped | **enforced** — `checkStageTransition` for the order of stages. The business gates in `checkStageGates` are on by default, and a garage can switch each one off |
| QC must pass before delivery | **enforced** — only `qc` leads to `delivery`, and it needs the job-card approval grant. The recorded pass is the `qcRecorded` gate, on by default |
| An invoice linked to a job card needs that job card at delivery or later | **enforced** — `checkInvoiceable`, for a new invoice and one raised from an estimate |
| An invoice with no job card (parts-only sale, fee) is allowed | current behaviour; the decision is open in ADR-011 |
| An expired estimate cannot be approved | **enforced** — `checkEstimateFresh` for the shop's approval and every customer signature; the public approval link makes its own date check |
| An appointment cannot double-book a bay | **enforced** — `checkBayFree` under the lock in `db/bay-lock.ts`, for staff, customer and recurring bookings |

## Inventory

| Rule | Status |
|---|---|
| `OnHand = Opening + Received + TransferIn − Consumed − TransferOut ± Adjustments − Damaged` | **enforced** — `movementDelta` in `bookMovement`; purchase-order receipts add to on-hand in `receivePurchaseOrder` |
| `Reserved ≤ OnHand` when stock is reserved; consumption from a reservation ≤ the reservation | **enforced** — `checkReservation`, `checkMovement` |
| No negative stock where the part is not backorderable | **enforced** — `checkMovement` |
| No double consumption, double receiving or duplicate transfer | **enforced** — a mandatory `Idempotency-Key` on stock movements and purchase-order receipts; a part request can be issued only once |
| No duplicate reservation on retry | planned — `POST /inventory/:id/reservation` takes no idempotency key, so a retry adds to the reservation |
| Receiving quantity ≤ ordered quantity; over-receipt needs approval | **enforced** — `checkReceive`; an over-receipt needs the explicit flag and the procurement approval grant |

## Tenancy

| Rule | Status |
|---|---|
| A user cannot cross an organization boundary | **enforced** — RLS |
| A branch-scoped user cannot reach another branch | **enforced** — RLS (`r_branch`). Rows with no branch are shared by all, and cross-branch stock shows quantities only |
| A technician (`own` scope) sees only the jobs assigned to them, and those jobs' customers, vehicles and estimates | **enforced** — RLS, `server/tests/technician-scope.test.ts` |
| A customer (`self` scope) sees only their own records, at every branch | **enforced** — RLS, migration 0217 |
| A cross-tenant read returns 404, never 403 — a 403 confirms the record exists | **enforced** — `server/tests/isolation.test.ts` |

## HR

| Rule | Status |
|---|---|
| A payroll period cannot be reopened after posting | **enforced** — `payroll.service.ts`; the `payrollRuns` writer also refuses to edit or delete a posted run |
| Leave cannot overlap an approved leave for the same employee | planned — neither the leave service, its writer nor the database checks it |

---

## How a rule gets added

1. Write it here, in one sentence, in the language the business uses.
2. Encode it in `packages/contract/src/rules/` as a pure function.
3. Call it from the server handler — that is the enforcement point.
4. Call it from the form for the inline message — that is the courtesy.
5. Write the unit test, including the boundary and the failing case.
6. If it protects money or stock, add the concurrency and idempotency cases too.

A rule in prose and nowhere else is documentation of an intention.
