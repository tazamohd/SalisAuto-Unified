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
import { calendarDay, isoDate, ulid } from '../primitives'

/** Which side of the ledger an aging report covers: money owed *to* the
 *  workshop (customer invoices) or *by* it (supplier bills). */
export const agingSide = z.enum(['receivable', 'payable'])
export type AgingSide = z.infer<typeof agingSide>

/** The five buckets, as a parser. The array is `supplierBill.ts`'s, not a copy
 *  of it, so a change there reaches this report and its screens. */
export const agingBucket = z.enum(AP_AGING_BUCKETS)
export type AgingBucket = z.infer<typeof agingBucket>

export const agingQuery = z.object({
  side: agingSide,
  /** The date the report is taken as of; the server defaults it to the
   *  organization's own calendar day (Asia/Riyadh when it has set no zone),
   *  never the browser's. */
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
