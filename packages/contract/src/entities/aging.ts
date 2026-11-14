/** Aging, both sides of the ledger, and the partner ledger behind it
 *  (finance F2-09).
 *
 *  **One vocabulary, two sides.** The buckets are `AP_AGING_BUCKETS` from
 *  `supplierBill.ts` — the same five, with the same boundaries, read by the
 *  same `apAgingBucket` rule. Receivables do not get a second set: "what is
 *  owed" has one answer in this product, whichever direction the money runs,
 *  and the server computes both sides from one SQL CASE
 *  (`server/src/accounting/aging.ts`) so the two can never drift.
 *
 *  **Why aging is document-based while the partner ledger is line-based.**
 *  Aging asks "how late is this document", which only a document has: an
 *  invoice and a supplier bill each carry their own `dueDate`, and a journal
 *  line does not (its `dateMaturity` is set on a payable or receivable line
 *  but is not the document's own term). The partner ledger asks "what has
 *  moved on this partner's account", which only the lines can answer — a
 *  payment allocated across three invoices is three lines and one document.
 *  So the two reports read different tables on purpose, and neither is a
 *  rewrite of the other. */
import { z } from 'zod'
import { AP_AGING_BUCKETS } from './supplierBill'
import { isoDate, ulid } from '../primitives'

/** Which side of the ledger an aging report covers: money owed *to* the
 *  workshop (customer invoices) or *by* it (supplier bills). */
export const agingSide = z.enum(['receivable', 'payable'])
export type AgingSide = z.infer<typeof agingSide>

/** The five buckets, as a parser. The array is `supplierBill.ts`'s, not a copy
 *  of it, so a change there reaches this report and its screens. */
export const agingBucket = z.enum(AP_AGING_BUCKETS)
export type AgingBucket = z.infer<typeof agingBucket>

/** A `YYYY-MM-DD` that is also a day that exists.
 *
 *  `isoDate` checks the shape and nothing else, so `2026-02-30` passes it,
 *  reaches the report as a `::date` cast and comes back as a driver error —
 *  an HTTP 500 where the caller should have had a 400 naming the field. The
 *  two routes that already guard against it do so with a local `realDate`
 *  helper (`routes/payables.ts`, `routes/daily-close.ts`) and
 *  `finance-reports.ts` does it in `parseRange`; a query parsed by this
 *  entity gets it from the entity instead, so no route has to remember.
 *
 *  Round-tripping through UTC is what catches it: `Date.parse` rolls 30
 *  February forward to 2 March, so a value that comes back different was
 *  never a real day. Read as UTC midnight so no zone can shift the answer. */
const calendarDay = isoDate.refine((value) => {
  const parsed = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === value
}, 'expected a real calendar day')

export const agingQuery = z.object({
  side: agingSide,
  /** The date the report is taken as of; the server defaults it to its own
   *  Riyadh calendar date rather than the browser's. */
  asOf: calendarDay.optional(),
})
export type AgingQuery = z.infer<typeof agingQuery>

export const agingBucketTotal = z.object({
  bucket: agingBucket,
  count: z.number().int().nonnegative(),
  balanceHalalas: z.number().int(),
})
export type AgingBucketTotal = z.infer<typeof agingBucketTotal>

/** One counterparty's row: the five buckets and their total.
 *
 *  `partnerId` is null for a document raised against a name with no customer
 *  or supplier record behind it — a walk-in sale, a one-off purchase. Those
 *  are not folded into one "unknown" row: each keeps its own name, because the
 *  person chasing the money needs the name, not a bucket of them. */
export const agingPartnerRow = z.object({
  partnerId: ulid.nullable(),
  partnerName: z.string(),
  buckets: z.array(agingBucketTotal),
  totalHalalas: z.number().int(),
})
export type AgingPartnerRow = z.infer<typeof agingPartnerRow>

export const agingReport = z.object({
  side: agingSide,
  asOf: isoDate,
  /** Every open document's balance, whichever bucket it fell in. */
  totalHalalas: z.number().int(),
  openCount: z.number().int().nonnegative(),
  buckets: z.array(agingBucketTotal),
  /** Worst first: the partners carrying the oldest money at the top, because
   *  that is the order the collections call is made in. */
  partners: z.array(agingPartnerRow),
})
export type AgingReport = z.infer<typeof agingReport>

/* ── the partner ledger ── */

export const partnerLedgerQuery = z.object({
  partnerId: ulid,
  /** Inclusive. Lines before `from` are not dropped — they are summed into
   *  `openingBalanceHalalas`, so the running balance is the real one and not a
   *  balance that starts at zero in the middle of a partner's history. */
  from: calendarDay.optional(),
  to: calendarDay.optional(),
  /** One account only, when the partner has movement on more than one
   *  reconcilable account (receivable and payable both). Omitted, every
   *  reconcilable account the partner has lines on is included. */
  accountId: ulid.optional(),
})
export type PartnerLedgerQuery = z.infer<typeof partnerLedgerQuery>

export const partnerLedgerRow = z.object({
  lineId: ulid,
  entryId: ulid,
  entryCode: z.string(),
  entryDate: isoDate,
  journalCode: z.string().nullable(),
  accountCode: z.string(),
  accountName: z.string(),
  ref: z.string().nullable(),
  narration: z.string().nullable(),
  debitHalalas: z.number().int(),
  creditHalalas: z.number().int(),
  /** The running balance *including* this line, opening balance included. */
  balanceHalalas: z.number().int(),
  /** What is still unmatched on this line, from
   *  `journal_line_reconcile_state` — Odoo's `amount_residual`. Zero means the
   *  line is fully settled. */
  residualHalalas: z.number().int(),
  /** Odoo's `matching_number`: the group a settled line was matched in, so an
   *  invoice and the payment that cleared it can be seen together. */
  matchingNumber: z.string().nullable(),
})
export type PartnerLedgerRow = z.infer<typeof partnerLedgerRow>

export const partnerLedgerReport = z.object({
  partnerId: ulid,
  partnerName: z.string(),
  from: isoDate.nullable(),
  to: isoDate.nullable(),
  openingBalanceHalalas: z.number().int(),
  closingBalanceHalalas: z.number().int(),
  /** What is still unmatched across every line in the window — the partner's
   *  open position, which is not the same as the closing balance when earlier
   *  lines are still unsettled. */
  residualHalalas: z.number().int(),
  rows: z.array(partnerLedgerRow),
})
export type PartnerLedgerReport = z.infer<typeof partnerLedgerReport>
