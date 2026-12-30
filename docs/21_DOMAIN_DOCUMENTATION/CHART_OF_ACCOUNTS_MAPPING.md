# Chart of accounts mapping: business event -> ledger

**Status:** NORMATIVE · **Owner:** Finance / accounting domain · **Scope:** every journal entry the request path writes; `server/src/accounting/posting.ts` is the only writer.

This document says which business events post to the general ledger, to which accounts, for what amount, and which events deliberately post nothing. The code must match it. A change to a posting rule changes this document in the same commit. The tests that pin it are `server/tests/ledger-posting.test.ts` (invoice, payment, goods receipt), `server/tests/gl-coverage.test.ts` (payroll, insurance claims, expenses, bank match), `server/tests/supplier-bills.test.ts` (supplier bills: post, pay, void) and `server/tests/stock-posting.test.ts` (stock movements: value, accounts, transfers, unvalued movements).

## 1. Rules

1. **One writer.** Every entry goes through `postJournalEntry` in `server/src/accounting/posting.ts`. Routes added after invoices, payments and goods receipts call it through `postOnce`, which adds the replay and zero-value checks below. No route inserts into `journal_entries` or `journal_lines` by hand.
2. **Balanced, twice over.** `checkJournalBalanced` (contract rules) refuses an entry whose debits do not equal its credits, or that has fewer than two non-zero lines, before anything is written. The deferred constraint trigger from migration 0031 (`journal_lines_balanced`) checks the same thing again at COMMIT.
3. **Integer halalas.** Every amount is a `bigint` count of halalas. SAR 18.40 is `1840`. Raw-SQL reads of money are wrapped in `Number()`.
4. **Same transaction as the status change.** A posting runs inside the `withTenant` transaction that moves the document's status, after the version-checked update. If the posting throws, the status change rolls back. A document can never be in the posted state without its entry.
5. **Idempotent by (source, sourceId).** Each event has its own `source` string and uses the document's id as `sourceId`. The document row is locked `FOR UPDATE` and its status machine answers a replay with 409, which is the primary guard. `postOnce` then checks `alreadyPosted(source, sourceId)` inside the same transaction and posts nothing if an entry exists. That check still holds if a status is reset by hand. One document can carry two events (approval and settlement) because each event has a different `source`.
6. **Natural-balance sign convention.** `chart_of_accounts.balance_halalas` is a positive natural balance. Assets and Expense accounts increase with a debit. Liabilities, Equity and Revenue accounts increase with a credit. `DEBIT_POSITIVE` in `posting.ts` and the trial balance in `server/src/routes/finance-reports.ts` both match on the exact class strings `Assets`, `Liabilities`, `Equity`, `Revenue`, `Expense`.
7. **Zero events post nothing.** An event whose lines are all zero (an empty payroll run, a SAR 0 approval) writes no entry. It is not an error.

## 2. Accounts

"Seeded" accounts come from the chart of accounts the organization starts with. "Provisioned" accounts (marked \*) are listed in `PROVISIONED_ACCOUNTS` in `posting.ts`. `ensureProvisionedAccounts` creates them the first time a posting names them: zero opening balance, `branch_id` NULL (organization-level), `INSERT … ON CONFLICT (org_id, code) DO NOTHING`. Only catalogue codes are ever auto-created. A missing seeded account still fails the posting with a 422 naming the code.

| Code | Name | Class | Origin |
|---|---|---|---|
| 1000 | Cash & Bank | Assets | seeded |
| 1100 | Accounts Receivable | Assets | seeded |
| 1150\* | Insurance Claims Receivable | Assets | provisioned on first use |
| 1200 | Inventory | Assets | seeded |
| 1300 | Fixed Assets | Assets | seeded |
| 1400\* | Input VAT Recoverable | Assets | provisioned on first use (supplier bill posting) |
| 2000 | Accounts Payable | Liabilities | seeded |
| 2100 | VAT Payable | Liabilities | seeded |
| 2150\* | Insurance Settlements Held | Liabilities | provisioned on first use |
| 2200\* | Salaries Payable | Liabilities | provisioned on first use |
| 2210\* | Payroll Deductions Payable | Liabilities | provisioned on first use |
| 3000 | Owner's Equity | Equity | seeded |
| 4000 | Service Revenue | Revenue | seeded |
| 5000 | Cost of Services | Expense | seeded |
| 6000 | Operating Expenses | Expense | seeded |
| 6100\* | Salaries & Wages | Expense | provisioned on first use |

The provisioned accounts are not added to the seed. The seed never runs in production, so a seed-only account would be missing from every real organization. Two tests also compare the seeded chart to its fixture row by row.

## 3. Events that post

| Event | Route | `source` | `sourceId` | Entry date | Dr | Cr | Amount |
|---|---|---|---|---|---|---|---|
| Invoice issued | `POST /invoices/:id/issue` | `invoice` | invoice id | the day it was issued, in the organization's time zone | 1100 total | 4000 net, 2100 VAT | invoice total = net + VAT |
| Payment / receipt | `POST /invoices/:id/payments`, `POST /receipts` | `payment` | payment id | paid-on date | 1000 | 1100 | amount paid |
| Goods received | `POST /procurement/purchase-orders/:id/receive` | `goods_receipt` | goods-receipt id | today (UTC) | 1200 stocked value, 6000 unstocked value | 2000 | value received |
| Payroll run posted | `POST /payroll/runs/:id/post` | `payroll_run` | run id | last day of the period (UTC); today if the period is not a calendar month | 6100 gross + allowances | 2200 net, 2210 deductions | the totals frozen onto the run |
| Insurance claim approved | `POST /insurance-claims/:id/approve` | `insurance_claim_approval` | claim id | today (UTC) | 1150 | 2150 | approved amount |
| Insurance claim paid | `POST /insurance-claims/:id/pay` | `insurance_claim_settlement` | claim id | today (UTC) | 1000 | 1150 | approved amount |
| Expense approved | `POST /accounting/expenses/:id/approve` | `expense_approval` | expense id | the expense's own date | 6000 | 2000 | expense amount |
| Expense paid | `POST /accounting/expenses/:id/pay` | `expense_payment` | expense id | today (UTC) | 2000 | 1000 | expense amount |
| Supplier bill posted | `POST /accounting/supplier-bills/:id/post` | `supplier_bill` | bill id | the bill date (the supplier's tax point) | the bill's expense account for net − accrual cleared; 1400 VAT | 2000 VAT + net − accrual cleared | bill gross, less the part of the net a goods receipt already credited to 2000 |
| Supplier bill paid | `POST /accounting/supplier-bills/:id/payments` | `supplier_bill_payment` | payment id | paid-on date | 2000 | 1000 | amount paid |
| Supplier bill voided after posting | `POST /accounting/supplier-bills/:id/void` | `supplier_bill_void` | bill id | today (UTC) | exact mirror of the `supplier_bill` entry | exact mirror of the `supplier_bill` entry | the posted amounts |
| Stock movement recorded | `POST /inventory/:id/movement` (and the issue an approved part request books) | `inventory_movement` | the `inventory_movements` row id | today (UTC) | per movement type, see below | per movement type, see below | quantity × unit cost |

Notes on the treatments:

- **Payroll.** A payroll run balances by its line invariant: gross + allowances = net + deductions. Deductions (withholdings such as GOSI) go to their own liability because they are owed to a third party, not to the employee. A run whose deductions exceed its pay (negative net) is refused with 422 and stays a draft. Dating at period end is accrual: the cost belongs to the month worked.
- **Insurance claims.** A claim relates to a repair whose revenue and receivable were already recognised against the customer when its invoice was issued. Crediting revenue at approval would count the repair twice. Crediting 1100 would move ledger receivables without moving any invoice's paid amount, and nothing links a claim to an invoice (only to a job card). So the approved amount is held in 2150 for the customer until it is applied to their invoice (see gaps). An approved claim cannot be rejected, so no reversal exists.
- **Expenses.** Approval credits Accounts Payable, not cash, because an expense has a vendor. Recording the bill and paying it are separate events, as they are for goods receipts. Every category posts to 6000, and no input-VAT line is split out.
- **Supplier bills** (BLK-013, Batch 4 pack S; `server/src/routes/payables.ts`). A goods receipt already credits 2000 with the received net value, so a bill linked to that purchase order must not credit 2000 for the same goods again. At posting, under the purchase-order row lock, the route measures the order's received value (Σ received quantity × unit price over its lines) less what other posted, part-paid or paid bills on the order have already cleared. A linked bill whose net fits in that remainder **clears** it (`accrual_cleared_halalas` = net) and posts only its VAT to 1400 / 2000; a bill whose net exceeds it is refused with 422 (tolerance 0 — freight or other extra charges go on a separate bill with no purchase order). An unlinked bill posts Dr its expense account (an Expense-class account, default 6000) for the whole net. A linked, fully cleared, zero-VAT bill posts nothing. Posting is `accounting:a`, checked against the role's ceiling on the gross, and refused to whoever recorded the bill or edited the draft — the recorder and last-editor columns plus every `create`/`update` row in the audit log (segregation of duties: whoever wrote the figures does not approve them). Paying follows the customer-refund precedent: `payments:c` plus `accounting:v`, under the `approvals` ceiling on the bill's cumulative paid total (accountant SAR 25,000, manager SAR 50,000 within its branch, owner unlimited), and requires an `Idempotency-Key`. Voiding a posted bill is `accounting:a` under the ceiling on the gross, allowed only while nothing has been paid, and posts the mirror read back from the ledger — so a cleared accrual returns to 2000 and becomes available to the next bill on the order.
- **Stock movements** (`server/src/accounting/stock-posting.ts`; the rule is `stockMovementPosting` in the contract, so both sides of the wire read it). A movement is a quantity until it is valued, and a valued movement is a double entry: stock is an asset, so every movement that changes what the organization holds moves an asset and something else by the same amount. Without this the stock ledger and the trial balance describe two different organizations — the quantity is right and the value is missing.

  | Movement type | Dr | Cr |
  |---|---|---|
  | `in` — received | 1200 | 2000 |
  | `out` — consumed on a job | 5000 | 1200 |
  | `return` — back onto the shelf | 1200 | 5000 |
  | `damage` — written off | 6000 | 1200 |
  | `adjust` — counted up | 1200 | 6000 |
  | `adjust_down` — counted down | 6000 | 1200 |

  A receipt credits 2000 rather than a separate goods-received-not-invoiced account, the same treatment the goods receipt already gives (see the known gap on GRNI). 5000 "Cost of Services" is the chart's only cost-of-sales account, and parts consumed on a job are cost of sales. A count difference and a write-off both land in 6000: the chart has no inventory-variance account, and the difference is what it is.

  **Valuation.** A unit is worth the cost the books already carry (`parts.cost_halalas`), unless the movement states its own cost (`unitCostHalalas`). A stated cost is accepted only on the movements that bring stock *in* — `in`, `return` and `adjust` — because there the price is a fact about the movement. Stock that *leaves* the shelf is released at the recorded cost, so the person issuing it cannot choose the cost of sales.

  **Chart provisioning.** A tenant with no chart of accounts yet gets the base chart provisioned before the movement is posted, the way an opening balance does it: the operator's first stock movement should be the thing that opens the books rather than something that has to be preceded by a hidden seed.

  **Permission.** The posting carries no accounting permission of its own: it is the accounting consequence of an event the caller was already allowed to record (`inventory:e`). Requiring `accounting:a` to move stock would leave the books wrong for stock a storekeeper legitimately moved — and the parts role could already change what the stock is worth by setting a part's price and cost.

  **A movement issued against a job** (`routes/part-requests.ts`) books through the same path with an `out` movement, so a part issued on a job relieves inventory and hits cost of sales exactly as a counter issue does.

## 4. Events that deliberately post nothing

| Event | Why |
|---|---|
| Bank statement match (`POST /bank-statements/:id/match`) | A match is a reconciliation fact, not an economic event. The chart has one cash account, 1000 "Cash & Bank", which the receipt's payment already debited. Posting on the match would double-count cash. A cash-on-hand to bank reclassification needs two accounts, and there is one. A line matched with no `receiptId` (bank fee, direct debit) has no book entry to move. |
| Insurance claim submitted | A submission is a request, not a receivable. |
| Insurance claim rejected | Rejection is only possible before approval, when nothing has been recognised. |
| Payroll run created or edited, payroll lines added or edited | A draft run has no accounting effect. Only posting freezes and recognises it. |
| Expense rejected | Not built. When it is, it posts nothing, for the same reason as a claim rejection. |
| Supplier bill recorded or edited as a draft; draft supplier bill voided | A draft has not been recognised. Only posting puts it on the books, so voiding a draft moves nothing. |
| Stock transfer (`type: transfer`) | The stock leaves one branch and arrives at another inside the same organization, so what the organization holds does not change; an entry would only move value between two of its own rows. The two ledger rows are still written — the debit and the paired credit — so the quantity stays honest across branches. |
| A stock movement whose cost is not known | An unknown cost is not a zero cost. The movement is recorded and the stock is right, and nothing is posted: a zero-valued entry would leave the books looking right and the stock wrong. The cost can be recorded on the part (`PATCH /inventory/:id`, `costHalalas`) or stated on the movement (`unitCostHalalas`) and the movement will reach the books. |

## 5. Catch-up for pre-ledger approvals

Some documents reached `approved` before approvals posted: the seeded approved insurance claim, the seeded approved expenses, and anything approved on an older build. Settling one of them first posts the missing recognition entry (claim: Dr 1150 / Cr 2150; expense: Dr 6000 / Cr 2000), in the same transaction, and then the settlement. Without this step, the settlement would drive 1150 or 2000 below zero with nothing behind it. For a document whose approval did post, the catch-up finds the existing entry and does nothing.

The seeded payroll run for `2026-07` is already `posted` and has no entry. It is **not** backfilled. There is no later event on a posted run to hang a catch-up on, and a migration that invents historical entries would move balances nobody booked.

## 6. Known gaps (non-normative)

- **Payroll payout.** The run's status machine stops at `posted`, so there is no payout event. When one exists it posts Dr 2200 / Cr 1000 for the net pay, and paying the withholdings onward posts Dr 2210 / Cr 1000.
- **Applying an insurance settlement to the repair invoice.** This needs a link from claim to invoice and a payment row on the invoice. It posts Dr 2150 / Cr 1100 so that the invoice subledger and ledger receivables move together. Until then, 2150 accumulates.
- **Split cash and bank.** If 1000 splits into cash-on-hand (1010) and bank (1020), matching a statement line to a receipt paid in cash posts Dr 1020 / Cr 1010, `source` `bank_match`, `sourceId` the statement line id. Unlinked matches still post nothing. The match route also does not yet verify that `receiptId` names a real receipt.
- **Per-category expense accounts.** Expenses have no account column, so every category posts to 6000. A "Salaries" category in particular should not share 6100 with payroll until the expense carries an explicit account.
- **Input VAT** is captured on supplier bills (1400, and the VAT return's input VAT by bill date). Expenses recorded without a supplier bill still post gross and carry no VAT split.
- **Under-billed receipts leave a residual accrual in 2000.** Goods received and never billed (or billed for less than their received value) stay credited to 2000 with no bill behind them. The Accounts Payable screen therefore reports *bills outstanding*, not the 2000 balance, which also holds approved expenses.
- **No separate GRNI account.** A goods-received-not-invoiced account (receipts Cr 2050; bills Dr 2050 / Cr 2000) would keep 2000 equal to the bills subledger, but it changes the pinned goods-receipt posting and reclassifies historical 2000 balances, so it needs accounting sign-off. Until then a PO-linked bill clears the receipt accrual in 2000 as described in §3.
- **Voided bills in a filed period.** A void removes the bill's VAT from its bill-date period entirely. If that period's return was already filed, the correction is an amendment decision (or a reversal in the void period, as credit notes do), not modelled yet.
- **Credit-note postings are missing from §3.** `POST /credit-notes/:id/issue` posts `credit_note` (Dr 4000 net, Dr 2100 VAT / Cr 1100 applied, Cr 2300\* refundable) and `POST /credit-notes/:id/refund` posts `credit_note_refund` (Dr 2300 / Cr 1000); 2300 Customer Refunds Payable is provisioned by `routes/invoices.ts`. They are pinned by `server/tests/credit-notes.test.ts` and belong in the tables above.
- **No database uniqueness on (org_id, source, source_id).** Replay safety is currently the row lock, the status guard and `alreadyPosted`. The follow-up is a partial unique index: `CREATE UNIQUE INDEX journal_entries_source_uniq ON journal_entries (org_id, source, source_id) WHERE source IS NOT NULL AND deleted_at IS NULL`. Today's data satisfies it.
- **Period close.** There are no closing entries, so the trial balance's `differenceHalalas` equals the unclosed net income (revenue minus expense), not zero. Every event above is balanced, so none of them changes that difference. `gl-coverage.test.ts` asserts exactly that invariance.
