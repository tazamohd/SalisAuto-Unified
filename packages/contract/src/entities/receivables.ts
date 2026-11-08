/** Receivables and payables as an accountant sees them — Phase 2 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *  Five things, and one decision behind each.
 *
 *  **Payment terms.** Three stock terms, deliberately not configurable: on
 *  receipt, 15 days, 30 days. Odoo makes a payment term a record with its own
 *  form, multiple lines and percentage splits; that machinery exists to express
 *  "30% now, 70% at 60 days", which is not a workshop's arrangement with a
 *  retail customer. A term here is one number of days, and its only job is to
 *  derive the due date. `invoices.due_date` **already existed** and is already
 *  `NOT NULL` (`drizzle/0000_init.sql`), so this phase does not add a column
 *  for the date — it adds the *reason* for the date, and derives the existing
 *  column from it.
 *
 *  **The term is nullable on the invoice, and null means something.** Every
 *  invoice written before this phase has a due date somebody typed, not one a
 *  term produced. Stamping those rows with a term would be inventing a fact
 *  about history. So `paymentTerm` is null on them, the screens read that as
 *  "entered directly", and there is deliberately **no CHECK tying `due_date`
 *  to the term**: such a constraint would be validated against every
 *  historical invoice in every tenant and could fail the migration outright.
 *  (That exact bug shipped in Phase 1 and had to be removed — see the top of
 *  `drizzle/0149_chart_of_accounts_writable.sql`.)
 *
 *  **Aging has five buckets on both sides, and they are `AP_AGING_BUCKETS`.**
 *  The payables side already computed five (`current`, `d1_30`, `d31_60`,
 *  `d61_90`, `d90_plus`) in SQL in `routes/payables.ts`, with the same
 *  boundaries mirrored as a pure function in `rules/payables.ts` and a test
 *  holding the two together. The plan's "0/30/60/90+" was shorthand. A
 *  four-bucket receivables shape beside a five-bucket payables shape would
 *  mean two vocabularies for one question, so the receivables side reuses
 *  `AP_AGING_BUCKETS` — re-exported here as `AGING_BUCKETS` under a name that
 *  does not read as payables-only — and `apAgingBucket` is the one function
 *  that decides a bucket for either side.
 *
 *  **A payment may be received before it is applied.** `payments.invoice_id`
 *  has been nullable since `drizzle/0137` for exactly this case and nothing
 *  ever wrote such a row. A customer payment now records the money once and
 *  carries an allocated total; each allocation settles one invoice through the
 *  same `settleInvoice` the counter already uses, so there is one writer of an
 *  invoice's paid total and one shape of posting.
 *
 *  **An internal transfer is one posting type.** Cash to bank or bank to cash,
 *  between two accounts in the organization's own liquid-funds block. It moves
 *  no receivable and no payable, which is why it is the smallest thing here.
 */
import { z } from 'zod'
import { halalas, isoDate, nonEmpty, ulid } from '../primitives'
import { AP_AGING_BUCKETS, type ApAgingBucket } from './supplierBill'
import { paymentMethod } from './payment'

/* ------------------------------------------------------------ payment terms */

/** The three stock terms. Not a table, not configurable, and not extended by a
 *  tenant: a fourth term is a product decision, not a settings row. */
export const PAYMENT_TERMS = ['on_receipt', 'net_15', 'net_30'] as const
export const paymentTerm = z.enum(PAYMENT_TERMS)
export type PaymentTerm = (typeof PAYMENT_TERMS)[number]

/** Days from the invoice's own date to its due date, per term. `on_receipt` is
 *  zero days — due the day it is raised, not "immediately", because a due date
 *  is a date. */
export const PAYMENT_TERM_DAYS: Readonly<Record<PaymentTerm, number>> = {
  on_receipt: 0,
  net_15: 15,
  net_30: 30,
}

/** The English label of a term, for a screen that has no translation table to
 *  hand. The Arabic lives in the app's own catalogue. */
export const PAYMENT_TERM_LABEL: Readonly<Record<PaymentTerm, string>> = {
  on_receipt: 'Due on receipt',
  net_15: '15 days',
  net_30: '30 days',
}

const DAY_MS = 86_400_000

/** The due date a term produces from an invoice date, both `YYYY-MM-DD`.
 *
 *  Read as UTC midnights and added in whole days, so no daylight-saving shift
 *  anywhere can make a 30-day term land on day 29 or 31. This is the single
 *  definition of the derivation: the server calls it when it stamps
 *  `invoices.due_date`, and the invoice form calls a transcription of it so the
 *  date the user sees before submitting is the date the server will store.
 *
 *  Throws on an unparseable date rather than returning one: a due date derived
 *  from nonsense is worse than a refusal, because nothing downstream would
 *  ever question it. */
export function dueDateFor(invoiceDate: string, term: PaymentTerm): string {
  const base = Date.parse(`${invoiceDate}T00:00:00Z`)
  if (Number.isNaN(base)) {
    throw new RangeError(`"${invoiceDate}" is not a YYYY-MM-DD date, so no due date can be derived from it.`)
  }
  return new Date(base + PAYMENT_TERM_DAYS[term] * DAY_MS).toISOString().slice(0, 10)
}

/* -------------------------------------------------------------------- aging */

/** The aging buckets, for receivables and payables alike — the same five the
 *  payables summary has always computed. Re-exported rather than redefined:
 *  one list means one vocabulary, and `apAgingBucket` in `rules/payables.ts`
 *  remains the one function that places a document in a bucket. */
export const AGING_BUCKETS = AP_AGING_BUCKETS
export type AgingBucket = ApAgingBucket

/** Which ledger the aging report is about. `both` returns the two side by
 *  side, which is what the report drawer renders. */
export const agingSide = z.enum(['receivable', 'payable', 'both'])
export type AgingSide = z.infer<typeof agingSide>

/* ----------------------------------------------------------- partner ledger */

/** A partner is a customer or a supplier. One endpoint serves both because the
 *  question is the same one — "what has passed between us, and what is the
 *  balance now?" — and two endpoints would mean two running-balance
 *  implementations to keep in step. */
export const partnerKind = z.enum(['customer', 'supplier'])
export type PartnerKind = z.infer<typeof partnerKind>

/** What a partner-ledger line is: the document that created the obligation, or
 *  the money that discharged it. */
export const partnerLedgerEntryKind = z.enum(['invoice', 'payment', 'credit_note', 'supplier_bill', 'supplier_payment'])
export type PartnerLedgerEntryKind = z.infer<typeof partnerLedgerEntryKind>

/* ------------------------------------------------------- payment allocation */

/** One slice of a received payment applied to one invoice. */
export const paymentAllocationLine = z
  .object({
    invoiceId: nonEmpty.max(32),
    amountHalalas: halalas.refine((v) => v > 0, 'an allocation must be greater than zero'),
  })
  .strict()
export type PaymentAllocationLine = z.infer<typeof paymentAllocationLine>

/** Money received from a customer, with however much of it is already known to
 *  belong to specific invoices.
 *
 *  `allocations` may be empty — that is the whole point of recording the
 *  payment separately. Twenty is a screen limit, not an accounting one: past
 *  twenty rows the allocation form stops being usable on a phone, and a
 *  customer settling more than twenty invoices at once can do it in two
 *  payments or in a second allocation against the same one. */
export const customerPaymentCreate = z
  .object({
    customerId: ulid.optional(),
    customerName: nonEmpty.max(160),
    amountHalalas: halalas.refine((v) => v > 0, 'a payment must be greater than zero'),
    method: paymentMethod,
    receivedOn: isoDate.optional(),
    reference: z.string().trim().max(64).optional(),
    note: z.string().trim().max(500).optional(),
    allocations: z.array(paymentAllocationLine).max(20).default([]),
  })
  .strict()
export type CustomerPaymentCreate = z.infer<typeof customerPaymentCreate>

/** Applying some of an already-recorded payment to invoices. At least one
 *  line: an allocation of nothing is not an action. */
export const paymentAllocationCreate = z
  .object({
    allocations: z.array(paymentAllocationLine).min(1).max(20),
    allocatedOn: isoDate.optional(),
  })
  .strict()
export type PaymentAllocationCreate = z.infer<typeof paymentAllocationCreate>

/* --------------------------------------------------------- internal transfer */

/** A four-digit chart-of-accounts code, as `supplierBill` spells it. */
const accountCode = z.string().regex(/^\d{4}$/, 'expected a four-digit account code')

/** Cash to bank, or bank to cash.
 *
 *  Both accounts must be live Asset accounts in the organization's liquid-funds
 *  block — the codes below `1100 Accounts Receivable`, which is where the
 *  seeded chart puts `1000 Cash & Bank`. The server enforces that; the schema
 *  only enforces the shape and that the two are not the same account, because
 *  a transfer to itself posts a debit and a credit that cancel and records a
 *  movement that did not happen. */
export const internalTransferCreate = z
  .object({
    fromAccountCode: accountCode,
    toAccountCode: accountCode,
    amountHalalas: halalas.refine((v) => v > 0, 'a transfer must be greater than zero'),
    transferDate: isoDate.optional(),
    reference: z.string().trim().max(64).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((value) => value.fromAccountCode !== value.toAccountCode, {
    message: 'A transfer needs two different accounts — money cannot move to where it already is.',
    path: ['toAccountCode'],
  })
export type InternalTransferCreate = z.infer<typeof internalTransferCreate>

/** The lowest and highest code of the liquid-funds block. Stated here so the
 *  server's refusal and the form's account picker agree on which accounts a
 *  transfer may touch. */
export const LIQUID_FUNDS_CODE_RANGE = { first: '1000', last: '1099' } as const

/** True when `code` is in the liquid-funds block. Four-digit codes compare
 *  correctly as strings, which is why the range is stated as strings. */
export function isLiquidFundsCode(code: string): boolean {
  return (
    /^\d{4}$/.test(code) &&
    code >= LIQUID_FUNDS_CODE_RANGE.first &&
    code <= LIQUID_FUNDS_CODE_RANGE.last
  )
}
