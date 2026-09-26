# ADR-011: Can an invoice exist without a job card? (DF-002)

**Status:** NORMATIVE · **Owner:** Product owner · **Date:** 2026-09-25

**Decision status:** PROPOSED. The product owner decides. This record sets out the options and a recommendation. It does not decide.

## Context

DF-002 in [`DOCUMENTATION_FINDINGS.json`](../../project-control/DOCUMENTATION_FINDINGS.json) found that `checkInvoiceable` was never called. That rule says a job must reach delivery before it can be invoiced. It is now called, but only on half of the paths. The finding was closed with a *remaining* note: whether an invoice may exist without a job card at all is a product decision, not a bug. This ADR is where that decision is made.

What the code does today:

| Fact | Where |
|---|---|
| `jobCardId` is optional on an invoice, and nullable in the schema. | [`entities/invoice.ts`](../../packages/contract/src/entities/invoice.ts) (`invoiceCreate`) |
| An invoice line has one of three kinds: `part`, `labour` or `fee`. | `invoiceLineKind` in the same file |
| `POST /invoices` runs `checkInvoiceable` **only when a job card is named**. With no job card, it runs no workshop check at all. | [`routes/invoices.ts`](../../server/src/routes/invoices.ts), the DF-002 block in the create handler |
| `POST /estimates/:id/invoice` copies `estimate.jobCardId` onto the invoice but **never runs `checkInvoiceable`**. `POST /invoices/:id/issue` does not check the job stage either. So an approved estimate for a job still at `estimate` or `repair` can be invoiced and issued, which bypasses the rule DF-002 put in place. | [`routes/invoices.ts`](../../server/src/routes/invoices.ts), the estimate-to-invoice and issue handlers |
| Issuing an invoice posts to the ledger (receivables, revenue, VAT payable) but moves **no stock**. A `part` line on an invoice with no job card sells a part without drawing it from inventory. | [`routes/invoices.ts`](../../server/src/routes/invoices.ts), the issue handler |
| The app's invoice screen has **no job-card picker**, and its starter lines include `labour` lines. Every invoice raised from that screen has no job card. | `app/src/screens/finance/InvoiceCreate.tsx` |
| Several server suites raise job-card-less invoices with `labour` lines as their fixture: document chain, ledger posting, ledger invariants, line quantity, payment idempotency and money transitions. | `server/tests/` |

The estimate path is a defect whatever this ADR decides. Once an estimate names a job card, the job card's gate should apply. The fix is small: when `estimate.jobCardId` is set, run the same block the create handler runs. It belongs to the owner of the money routes and should not wait for this decision. The document-chain fixtures name no job card, so the fix does not affect them.

Real cases for an invoice with no job card:

- **Counter sale.** A customer buys parts over the counter and no car enters the workshop.
- **Fee.** A storage fee, a call-out charge, or a missed-appointment fee.
- **Legacy or migrated invoices.** Rows brought in from a previous system.

## Options

### A. Keep the current behaviour

An invoice may name a job card or not. When it names one, `checkInvoiceable` applies.

- Nothing changes and nothing breaks.
- The gate protects nothing. Anyone who wants to invoice labour before QC just leaves out the job card. A labour line on an invoice with no job card is labour nobody can trace to a car, a technician or a QC pass.
- Counter sales keep leaking stock. The part is sold but inventory never moves.

### B. Require a job card on every invoice

- Labour always traces to a job, and the workshop gate always applies.
- Counter sales and fees would need synthetic job cards. A synthetic job cannot pass QC honestly. It would have to be walked through the stage machine, or the machine would need a bypass, and either one weakens the control this ADR is meant to protect. Synthetic jobs also inflate the workshop KPIs: jobs opened, throughput and time on the ramp.
- It breaks the app's invoice screen and every fixture listed above.

### C. A typed invoice origin (recommended)

Add an `origin` to the invoice: `job`, `counter_sale` or `fee`.

| Origin | Job card | Allowed line kinds | At issue |
|---|---|---|---|
| `job` | required, and `checkInvoiceable` applies on every path (create, from estimate, issue) | `part`, `labour`, `fee` | ledger posting, as today |
| `counter_sale` | forbidden | `part` only | ledger posting, **plus a stock `out` movement per part line** in the same transaction |
| `fee` | forbidden | `fee` only | ledger posting |

- Labour always has a job behind it, so the workshop gate cannot be avoided by omitting the job card.
- Counter sales stop leaking stock.
- Fees and counter sales need no synthetic jobs, so the workshop KPIs stay clean.
- It needs a column, a migration, a contract change, a screen change (an origin selector, and the job-card picker the screen lacks), and fixture updates.

## Recommendation

**Choose C, phased so that each step can be released on its own:**

1. **Phase 1: close the bypasses.**
   - Run `checkInvoiceable` on the estimate-to-invoice path. This is the defect described above, and it does not depend on this decision.
   - Refuse `labour` lines on an invoice with no job card, with a 422 on `lines`.
   - Fixture impact: the server suites listed above must either name a job card that has reached delivery or change their labour lines to `fee`. The app's invoice screen must drop its starter labour lines or gain a job-card picker.
2. **Phase 2: counter-sale stock issue.**
   - Introduce `origin` with the rules in the table above.
   - Record a stock `out` movement at issue for each `part` line on a `counter_sale`, refused when stock would go negative.
   - Existing rows are backfilled as `job` where `job_card_id` is set, and `fee` otherwise. The backfill is `UNVERIFIED` against production data. Run an audit query first: some historical job-card-less invoices may carry part lines that would be better classed as counter sales.

## Consequences

- **If A is chosen:** record it as ACCEPTED. The estimate-path fix still ships. The stock leak is accepted as a known gap and must be listed in the gap report.
- **If C is chosen:** Phase 1 changes what the app's invoice screen may submit. It must ship together with the screen change, or the screen will start failing on its default lines.
- **Either way,** the remaining note on DF-002 is closed by the decision, not by the code.

## Follow-up

- The estimate-to-invoice `checkInvoiceable` fix goes to the owner of the money routes now, whatever is decided here.
- The product owner decides between A, B and C and changes the decision status above to ACCEPTED.
- If C is chosen, the migration number is reserved by the integrator, and the phase-1 fixture changes are made in the same change as the rule.

## Evidence

- [`DOCUMENTATION_FINDINGS.json`](../../project-control/DOCUMENTATION_FINDINGS.json): DF-002 and its remaining note.
- [`routes/invoices.ts`](../../server/src/routes/invoices.ts): the create handler's DF-002 block, and the estimate-to-invoice and issue handlers.
- [`entities/invoice.ts`](../../packages/contract/src/entities/invoice.ts): `invoiceCreate`, `invoiceLineKind`.
- [`rules/workshop.ts`](../../packages/contract/src/rules/workshop.ts): `checkInvoiceable`.
