# SALIS AUTO — Business Rules

Every rule here is encoded once in `packages/contract/src/rules/`, enforced
server-side, surfaced as client validation, and covered by a unit test. A rule
that lives only in a component is a rule that a second component will contradict.

**Last reviewed:** 2026-12-24 against `origin/main` be6a3010

**Status** marks what is enforced today. "Enforced" means a function in
`packages/contract/src/rules/` that a server service calls before it writes.
The full generated register, one row per rule function with where it is
enforced, is `project-control/BUSINESS_RULES.json`; where this page and that
file disagree, the file is right.

---

## Money

| Rule | Status |
|---|---|
| `Invoice.total = subtotal + tax − discount` | **enforced** — `computeInvoiceTotals`, server-side |
| VAT computed at the ZATCA rate, never stored from the client | **enforced** — `VAT_RATE_BPS` |
| Amounts stored as integer halalas; formatted only at the boundary | **enforced** — `bigint` halala columns |
| `Payment.amount ≤ invoice.balance` | **enforced** — `checkPayment` |
| A cancelled invoice cannot take a normal payment | **enforced** — `checkPayment` |
| `Refund ≤ amount collected` | **enforced** — `checkRefund` |
| Journal entry debits = credits | **enforced** — `checkJournalBalanced` in `accounting/posting.ts` |
| Rounding is half-up at the last halala, applied once | **enforced** — `roundHalfUp` |

No financial value is computed in the browser and trusted. The client may
display a total; the server decides it.

---

## Approvals

| Rule | Status |
|---|---|
| A value above the role's SAR ceiling must escalate | **enforced** — `canApprove()` |
| Ceilings: owner ∞ · superadmin ∞ · manager 50,000 · accountant 25,000 · HR 15,000 · storekeeper 10,000 · advisor 5,000 · all others 0 | **enforced** |
| The screen states the ceiling up front rather than failing on submit | **enforced** on estimates |
| A purchase order cannot exceed its approver's ceiling | **enforced** — `procurement.service.ts` |
| Approval writes an audit record naming actor, role, amount and reason | planned |

## Segregation of duties

| Rule | Status |
|---|---|
| The technician who performed a repair cannot pass its QC | **enforced** — `WorkshopQC` |
| The approver must not be the submitter | **enforced** where the service calls `requireDifferentApprover` (estimates, expenses, budgets, fleets, inspection, insurance claims) |
| A leave request cannot be approved by its submitter | planned — `leave.service.ts` checks only `hr:a`; `server/tests/hr.test.ts` approves with the submitting token |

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
| An inspection cannot be submitted half-complete — the estimate is built on it | **enforced** |
| A stage gate cannot be skipped | **enforced** in the six-stage loop |
| QC must pass before delivery | **enforced** |
| An invoice linked to a job card needs that job card completed | **enforced** — `checkInvoiceable` |
| An invoice with no job card (parts-only sale, fee) is allowed | current behaviour; open product decision DF-002 |
| An expired estimate cannot be approved | **enforced** — `checkEstimateFresh` |
| An appointment cannot double-book a bay | **enforced** — `checkBayFree`, `db/bay-lock.ts` |

## Inventory

| Rule | Status |
|---|---|
| `OnHand = Opening + Received + TransferIn − Consumed − TransferOut ± Adjustments − Damaged` | **enforced** — `movementDelta` |
| `Reserved ≤ Available`; consumption ≤ reservation | **enforced** — `checkReservation`, `checkMovement` |
| No negative stock where the part is not backorderable | **enforced** — `checkMovement` |
| No double consumption, double receiving or duplicate transfer | **enforced** — mandatory `Idempotency-Key` on stock movements (`routes/inventory.ts`) |
| No duplicate reservation on retry | planned — `POST /inventory/:id/reservation` takes no idempotency key, so a retry adds to the reservation |
| Receiving quantity ≤ ordered quantity; over-receipt needs approval | **enforced** — `checkReceive` |

## Tenancy

| Rule | Status |
|---|---|
| A user cannot cross an organization boundary | **enforced** — RLS |
| A branch-scoped user cannot reach another branch | **enforced** — RLS |
| An `own`-scoped user sees only their own records | **enforced** — RLS |
| A cross-tenant read returns 404, never 403 — a 403 confirms the record exists | **enforced** — `server/tests/isolation.test.ts` |

## HR

| Rule | Status |
|---|---|
| A payroll period cannot be reopened after posting | **enforced** — `payroll.service.ts` |
| Leave cannot overlap an approved leave for the same employee | planned — no overlap check found in `modules/leave` on 2026-12-24 |

---

## How a rule gets added

1. Write it here, in one sentence, in the language the business uses.
2. Encode it in `packages/contract/src/rules/` as a pure function.
3. Call it from the server handler — that is the enforcement point.
4. Call it from the form for the inline message — that is the courtesy.
5. Write the unit test, including the boundary and the failing case.
6. If it protects money or stock, add the concurrency and idempotency cases too.

A rule in prose and nowhere else is documentation of an intention.
