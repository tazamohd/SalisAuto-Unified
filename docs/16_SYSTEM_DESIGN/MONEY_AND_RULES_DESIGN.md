<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/design.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - packages/contract/src/rules/*.ts
       - server/src/db/schema.ts
-->

# Money and business-rule design

**Status:** GENERATED · **Sources as of:** 2026-09-26

## Money is an integer count of halalas

Every money column is `bigint` named `*_halalas`. 39 tables carry money; 71 columns in total. There is no `numeric` money column and no floating-point money anywhere.

The reason is narrow and sufficient: a `numeric` rounding surprise must not be able to reach a ledger. An integer count of the smallest unit has no rounding behaviour to be surprised by.

## The arithmetic

| Property | Design |
| --- | --- |
| VAT rate | Basis points (`VAT_RATE_BPS = 1500`), so the rate itself is exact |
| Order | `total = subtotal + tax − discount`, with tax computed on the **discounted net** |
| Rounding | Half-up, applied once at the subtotal and once at the tax — **never per line**, so a 500-line invoice does not drift by 500 halalas |
| Discount clamping | Clamped to `[0, subtotal]`; a discount cannot exceed what is being discounted or go negative |
| Authority | Computed server-side. A client-sent total is never trusted, on any endpoint |

## Rules live in one place and are called from two

The rule functions are in `packages/contract/src/rules/`. The **server handler** calls them — that is the enforcement point. The **form** calls them too, for the inline message — that is the courtesy.

A rule that lives only in a component is a rule a second component will contradict. A rule that lives only in a handler gives the user no feedback until they submit. Both callers, one definition.

## The rule catalogue

| ID | Rule | Kind | Domain | Enforced in |
| --- | --- | --- | --- | --- |
| BR-APPROVALS-checkApprovalCeiling | A value above the role's ceiling must escalate rather than be approved. | GUARD | approvals | `approvals.ts` |
| BR-APPROVALS-checkQcIndependence | A technician cannot pass QC on a repair they performed. | GUARD | approvals | `approvals.ts` |
| BR-APPROVALS-checkSelfApproval | The approver must not be the submitter — the first and most-broken SOD pair, and the one that lets a single person move money on their own say-so. | GUARD | approvals | `approvals.ts` |
| BR-APPROVALS-SOD_PAIRS | The declared conflicting-duty pairs, exposed so a screen can explain one. | CONSTANT | approvals | `approvals.ts` |
| BR-HR-payrollLineNetHalalas | A payroll line's net pay: earnings plus allowances, less deductions. Every input is integer halalas, so the result is too — no rounding, no float. | HELPER | hr | `hr.ts` |
| BR-HR-sumPayrollLines | `sumPayrollLines` | HELPER | hr | `hr.ts` |
| BR-INVENTORY-checkMovement | No negative stock unless the part is explicitly backorderable, and never a consumption larger than what is unreserved — unless it consumes a reservation, in which case the reservation is the bound. | GUARD | inventory | `inventory.ts` |
| BR-INVENTORY-checkReceipt | Receiving quantity ≤ ordered quantity; over-receipt needs approval. | GUARD | inventory | `inventory.ts` |
| BR-INVENTORY-checkReservation | `Reserved ≤ Available`. | GUARD | inventory | `inventory.ts` |
| BR-INVENTORY-checkReservationRelease | A release cannot give back more than is held. | GUARD | inventory | `inventory.ts` |
| BR-INVENTORY-movementDelta | The sign a movement type applies to on-hand quantity. For a transfer this is the sign of the *debit* row. The route writes the paired credit row (+qty against the destination branch) in the same transaction, so the org's books conserve; this function answers "what does the requested row do", which is also the feasibility question the guard below asks. | HELPER | inventory | `inventory.ts` |
| BR-LOANS-amortisedInstalmentHalalas | The level monthly instalment that amortises `principalHalalas` over `termMonths` at `rateBps` annual, as an integer count of halalas. A zero-rate loan divides the principal evenly, rounded half-up; the schedule then absorbs any remainder in the final instalment. Otherwise the standard annuity formula `P·i / (1 − (1+i)^−n)` gives the payment, with `i` the monthly rate. The `Math.pow` is the one floating-point step, and its product with the principal is rounded to a whole halala before it is ever used — nothing fractional is returned or stored. | HELPER | loans | `loans.ts` |
| BR-LOANS-buildRepaymentPlan | The full amortised schedule for a loan. Each month: interest is computed on the running balance in integer halalas, the principal portion is the instalment minus that interest, and the balance is reduced by the principal portion. The final instalment is set to clear the balance exactly (`balance + interest`), so the amounts collect precisely `principalHalalas + Σ interest` with no drift, and no instalment ever amortises more principal than remains. | HELPER | loans | `loans.ts` |
| BR-LOANS-monthlyInterestHalalas | One month's interest on an outstanding balance, in integer halalas: `balance · rateBps / (10000 · 12)`, rounded half-up at the last halala. | HELPER | loans | `loans.ts` |
| BR-MONEY-applyCreditToInvoice | How an issued credit note settles against its invoice. The credit first reduces what the customer still owes; whatever exceeds that was already paid and becomes a refund the workshop owes back: outstanding = total − paid − creditApplied (before this note) applied = min(creditTotal, outstanding) refundable = creditTotal − applied The invoice's next status: - credited, when the issued credits now equal the total and the invoice is unpaid, partial or overdue — it has been reversed in full; - else paid, when nothing is outstanding any more (payments and credit together settle it) and it was not already paid; - else unchanged. A partial credit on an open invoice lowers its balance and leaves its status. A paid invoice stays paid however much of it is credited — paid is final, and its credit is entirely refundable. | HELPER | money | `money.ts` |
| BR-MONEY-checkCreditQuantity | A requested credit quantity against one invoice line: positive, and at most what is left after the credit notes already issued. Compared in integer thousandths, so `0.1 + 0.2` is never "more than 0.3". The failure names `lines.<index>.qty`, the field in the request body. | GUARD | money | `money.ts` |
| BR-MONEY-checkJournalBalanced | Double-entry: debits must equal credits. | GUARD | money | `money.ts` |
| BR-MONEY-checkPayment | `Payment.amount ≤ invoice.balance`, and a cancelled invoice takes none. | GUARD | money | `money.ts` |
| BR-MONEY-checkRefund | `Refund ≤ amount collected`. Called by `POST /credit-notes/:id/refund` with the invoice's payments net of refunds already made; the route renames the field to its own body field, `amountHalalas`. | GUARD | money | `money.ts` |
| BR-MONEY-computeCreditNoteTotals | One credit note's amounts: `creditedTotals(after) − creditedTotals(before)`, component by component, where `before` is what the invoice's issued credit notes have already credited and `after` is that plus this note. Why differencing and not pricing the note on its own. Each note rounded on its own (its own 15 %, its own discount share) drifts by up to a halala per note, so a run of partial credits could sum to more than the invoice — and a per-line quantity cap does not bound money. Differencing telescopes: the notes always sum to `creditedTotals(everything credited so far)`, which is bounded by the header and equals it once everything is credited. Every delta is ≥ 0 by the monotonicity stated on `creditedTotals`. Worked example: lines 3 × 3333 and 1 × 1001, discount 500 (header 11000 / 500 / 1575 / 12075). Crediting 1 × L1, then 2 × L1, then L2 gives totals of 3658, 7318 and 1099 — 12075 exactly. | CALCULATION | money | `money.ts` |
| BR-MONEY-computeInvoiceTotals | `total = subtotal + tax − discount`, with tax computed on the discounted net. Rounding happens at the subtotal and at the tax, not on every line, so a 500-line invoice does not drift by 500 halalas. The arithmetic is exact: each line contributes `qty in thousandths × unit price in halalas` as a BigInt count of milli-halalas, and the sum is divided by 1000 once, half-up. The float version this replaced summed `0.7 × 45` three times to 94.4999… and rounded to 94; the exact sum is 94.5, which rounds to 95. BigInt because `100,000 × 1000 × price` passes 2^53 long before any single total does. | CALCULATION | money | `money.ts` |
| BR-MONEY-creditedTotals | The credited amounts for CUMULATIVE credited quantities against one invoice header — "if these quantities of the invoice's lines had been credited in total, how much subtotal, discount, VAT and total is that?". Every component is derived from the invoice's own stored figures, never recomputed at the VAT rate: the VAT reversed is a proportional share of the VAT actually charged, and the discount a proportional share of the discount actually given. With S, D, Tx the invoice subtotal, discount and tax and N = S − D its net: s = Σ(qtyMilli × price) / 1000, half-up once (as computeInvoiceTotals) d = D × s / S, half-up (0 when S = 0) n = s − d t = Tx × n / N, half-up (0 when N = 0) total = n + t Bounds. `credited` holds quantities of the invoice's own lines at its own prices, so when every line is credited in full s = S exactly (the route refuses an invoice whose lines do not reconcile with its header), which gives d = D, n = N and t = Tx: the header, to the halala. For s < S each component is at most the header's. Monotonicity. d rises by at most 1 for each halala of s because D ≤ S, so n = s − d never falls as s rises; t is a non-decreasing function of n. So every component is non-decreasing in the credited quantities. | HELPER | money | `money.ts` |
| BR-MONEY-lineAmountHalalas | One line's value in halalas — `qty × unit price`, exact, rounded half-up once. For displaying a line or valuing a single line on its own; an invoice subtotal is NOT the sum of these (see `computeInvoiceTotals`). | HELPER | money | `money.ts` |
| BR-MONEY-ok | `ok` | HELPER | money | `money.ts` |
| BR-MONEY-quantityToMilli | A line quantity as an integer count of thousandths. Quantities are exact to three decimals (`lineQuantity`, `numeric(12,3)`), so this is a lossless change of unit for every stored value; it also removes the float noise a decimal quantity carries in IEEE-754 (`0.7` → `700`, not `699.999…`). A finer input is rounded to the thousandth here — the boundary schema has already refused one, so that only happens for a caller that skipped it. | HELPER | money | `money.ts` |
| BR-MONEY-roundHalfUp | Half-up rounding at the last halala, applied once — never per line. (The invoice subtotal itself is rounded in integer arithmetic by `divHalfUp` below, with the same away-from-zero rule; this float form remains for the loan schedule and other callers whose inputs are already fractional.) | HELPER | money | `money.ts` |
| BR-MONEY-VAT_RATE_BPS | ZATCA standard rate. Stored as basis points so the rate itself is exact. | CONSTANT | money | `money.ts` |
| BR-PROCUREMENT-checkPurchaseOrderApprovable | A purchase order may only be approved while it is a draft. | GUARD | procurement | `procurement.ts` |
| BR-PROCUREMENT-checkReceive | Receiving quantity ≤ ordered quantity (§5b). An over-receipt is never returned as `ok`: the caller must refuse it or route it to approval. | GUARD | procurement | `procurement.ts` |
| BR-PROCUREMENT-purchaseOrderTotals | `subtotal + VAT`, summed from the lines by the server. Never sent by the client — a purchase order's total is decided here. | HELPER | procurement | `procurement.ts` |
| BR-PROCUREMENT-requisitionEstimatedTotalHalalas | The VAT-exclusive estimated value of a requisition's lines. | HELPER | procurement | `procurement.ts` |
| BR-TRANSITIONS-allowedTransitions | The states `from` may move to; empty for a terminal or unknown state. | HELPER | transitions | `transitions.ts` |
| BR-TRANSITIONS-checkTransition | The one transition guard. Checks, in order: the target is a known state; the current state is known (a legacy or corrupt row fails closed — nothing may move from a state the table does not recognise); same-state handling; the edit whitelist; the table. | GUARD | transitions | `transitions.ts` |
| BR-TRANSITIONS-isTerminalStatus | A declared state with no way out. | HELPER | transitions | `transitions.ts` |
| BR-TRANSITIONS-isTransitionAllowed | `true` iff the table lists `to` among `from`'s targets. No same-state allowance: a state never lists itself. | HELPER | transitions | `transitions.ts` |
| BR-WORKSHOP-checkBayFree | `checkBayFree` | GUARD | workshop | `workshop.ts` |
| BR-WORKSHOP-checkEstimateFresh | An expired estimate cannot be approved. | GUARD | workshop | `workshop.ts` |
| BR-WORKSHOP-checkInvoiceable | A completed job card is required before invoicing. | GUARD | workshop | `workshop.ts` |
| BR-WORKSHOP-checkStageTransition | A stage gate cannot be skipped. The table is consulted through the shared lifecycle framework (`rules/transitions.ts`), but the job keeps its own sentences and its `to` field: `POST /jobs/:id/transition` and the app's workshop screens pin these exact messages, and routing them through `checkTransition` would append " closed is final." to the closed case. | GUARD | workshop | `workshop.ts` |
| BR-WORKSHOP-overlaps | An appointment cannot double-book a bay. Half-open intervals, so a job ending at 10:30 and one starting at 10:30 do not collide. | HELPER | workshop | `workshop.ts` |

## Money rule detail

| Function | Statement |
| --- | --- |
| `applyCreditToInvoice` | How an issued credit note settles against its invoice. The credit first reduces what the customer still owes; whatever exceeds that was already paid and becomes a refund the workshop owes back: outstanding = total − paid − creditApplied (before this note) applied = min(creditTotal, outstanding) refundable = creditTotal − applied The invoice's next status: - credited, when the issued credits now equal the total and the invoice is unpaid, partial or overdue — it has been reversed in full; - else paid, when nothing is outstanding any more (payments and credit together settle it) and it was not already paid; - else unchanged. A partial credit on an open invoice lowers its balance and leaves its status. A paid invoice stays paid however much of it is credited — paid is final, and its credit is entirely refundable. |
| `checkCreditQuantity` | A requested credit quantity against one invoice line: positive, and at most what is left after the credit notes already issued. Compared in integer thousandths, so `0.1 + 0.2` is never "more than 0.3". The failure names `lines.<index>.qty`, the field in the request body. |
| `checkJournalBalanced` | Double-entry: debits must equal credits. |
| `checkPayment` | `Payment.amount ≤ invoice.balance`, and a cancelled invoice takes none. |
| `checkRefund` | `Refund ≤ amount collected`. Called by `POST /credit-notes/:id/refund` with the invoice's payments net of refunds already made; the route renames the field to its own body field, `amountHalalas`. |
| `computeCreditNoteTotals` | One credit note's amounts: `creditedTotals(after) − creditedTotals(before)`, component by component, where `before` is what the invoice's issued credit notes have already credited and `after` is that plus this note. Why differencing and not pricing the note on its own. Each note rounded on its own (its own 15 %, its own discount share) drifts by up to a halala per note, so a run of partial credits could sum to more than the invoice — and a per-line quantity cap does not bound money. Differencing telescopes: the notes always sum to `creditedTotals(everything credited so far)`, which is bounded by the header and equals it once everything is credited. Every delta is ≥ 0 by the monotonicity stated on `creditedTotals`. Worked example: lines 3 × 3333 and 1 × 1001, discount 500 (header 11000 / 500 / 1575 / 12075). Crediting 1 × L1, then 2 × L1, then L2 gives totals of 3658, 7318 and 1099 — 12075 exactly. |
| `computeInvoiceTotals` | `total = subtotal + tax − discount`, with tax computed on the discounted net. Rounding happens at the subtotal and at the tax, not on every line, so a 500-line invoice does not drift by 500 halalas. The arithmetic is exact: each line contributes `qty in thousandths × unit price in halalas` as a BigInt count of milli-halalas, and the sum is divided by 1000 once, half-up. The float version this replaced summed `0.7 × 45` three times to 94.4999… and rounded to 94; the exact sum is 94.5, which rounds to 95. BigInt because `100,000 × 1000 × price` passes 2^53 long before any single total does. |
| `creditedTotals` | The credited amounts for CUMULATIVE credited quantities against one invoice header — "if these quantities of the invoice's lines had been credited in total, how much subtotal, discount, VAT and total is that?". Every component is derived from the invoice's own stored figures, never recomputed at the VAT rate: the VAT reversed is a proportional share of the VAT actually charged, and the discount a proportional share of the discount actually given. With S, D, Tx the invoice subtotal, discount and tax and N = S − D its net: s = Σ(qtyMilli × price) / 1000, half-up once (as computeInvoiceTotals) d = D × s / S, half-up (0 when S = 0) n = s − d t = Tx × n / N, half-up (0 when N = 0) total = n + t Bounds. `credited` holds quantities of the invoice's own lines at its own prices, so when every line is credited in full s = S exactly (the route refuses an invoice whose lines do not reconcile with its header), which gives d = D, n = N and t = Tx: the header, to the halala. For s < S each component is at most the header's. Monotonicity. d rises by at most 1 for each halala of s because D ≤ S, so n = s − d never falls as s rises; t is a non-decreasing function of n. So every component is non-decreasing in the credited quantities. |
| `lineAmountHalalas` | One line's value in halalas — `qty × unit price`, exact, rounded half-up once. For displaying a line or valuing a single line on its own; an invoice subtotal is NOT the sum of these (see `computeInvoiceTotals`). |
| `ok` | — |
| `quantityToMilli` | A line quantity as an integer count of thousandths. Quantities are exact to three decimals (`lineQuantity`, `numeric(12,3)`), so this is a lossless change of unit for every stored value; it also removes the float noise a decimal quantity carries in IEEE-754 (`0.7` → `700`, not `699.999…`). A finer input is rounded to the thousandth here — the boundary schema has already refused one, so that only happens for a caller that skipped it. |
| `roundHalfUp` | Half-up rounding at the last halala, applied once — never per line. (The invoice subtotal itself is rounded in integer arithmetic by `divHalfUp` below, with the same away-from-zero rule; this float form remains for the loan schedule and other callers whose inputs are already fractional.) |
| `VAT_RATE_BPS` | ZATCA standard rate. Stored as basis points so the rate itself is exact. |

## Where a rule is missing

0 of 31 lifecycles have no declared transition table, so the legality of a status change on an invoice, a purchase order or a claim rests on whatever the route handler checks. For documents that move money that is a control gap, and it is listed in the gap report as one.
