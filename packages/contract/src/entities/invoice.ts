/** Invoices — ZATCA-compliant, immutable once issued.
 *
 *  `total = subtotal + tax − discount`, with VAT computed at the ZATCA rate by
 *  the server. The client may display a total; the server decides it. */
import { z } from 'zod'
import { halalas, isoDate, isoDateTime, lineQuantity, nonEmpty, ulid, vatNumber } from '../primitives'
import { appRow } from './common'

export const invoiceStatus = z.enum([
  'draft',
  'pending_clearance',
  'rejected',
  'unpaid',
  'partial',
  'paid',
  'overdue',
  'cancelled',
  'credited',
])
export type InvoiceStatus = z.infer<typeof invoiceStatus>

/** The invoice lifecycle (`MASTER_BUSINESS_RULES.md` §Money; enforced by
 *  `checkTransition('invoice', …)` in `rules/transitions.ts`).
 *
 *  - draft to unpaid is `POST /invoices/:id/issue`: the ZATCA hash chain, the
 *    QR and the ledger posting all happen there, so no edit may perform it.
 *  - draft to cancelled is a plain `PATCH` (the finance screen cancels a draft
 *    by patching its status). Once issued, an invoice is never cancelled here:
 *    that is a credit note, and the issued row stays immutable.
 *  - unpaid, partial and overdue to partial or paid are the payment moves made
 *    by `settleInvoice` (payments and receipts), after `checkPayment`.
 *  - to overdue is reserved for an ageing job. No route performs it yet;
 *    seeded overdue rows exist, and payments against them must keep working.
 *  - unpaid, partial and overdue to credited is `POST /credit-notes/:id/issue`
 *    when the issued credit notes together reach the invoice total
 *    (`applyCreditToInvoice`). A partial credit moves no status; it lowers
 *    the balance through `creditAppliedHalalas`. If the credit and the
 *    payments together settle the invoice without a full credit, the move is
 *    to paid instead (the same edge a payment takes).
 *  - paid, cancelled and credited are final. A paid invoice stays paid when it
 *    is credited, partly or fully: its credit becomes refundable on the credit
 *    note, and `creditedHalalas` shows the reversal.
 *
 *  ZATCA Phase 2 (`docs/26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md` §8) joins
 *  the authority into this table where it gates money:
 *
 *  - draft to pending_clearance is issue for a **standard** (B2B) document
 *    of an onboarded org: the invoice is signed and chained, but it is not a
 *    tax invoice until ZATCA clears it, so it takes no payment, carries no QR
 *    on the wire and posts nothing to the ledger yet.
 *  - pending_clearance to unpaid is the clearance response (the ledger
 *    posting happens then); pending_clearance to rejected is a clearance
 *    refusal. A transport failure is neither: the invoice stays pending and
 *    the durable queue retries it.
 *  - rejected to cancelled voids it. A rejected invoice is a submission
 *    failure, not a customer's refusal, and it is not final: it is cancelled
 *    (it never reached the ledger) and the corrected supply is invoiced anew,
 *    under the next ICV — resubmitting the identical signed document would
 *    only be refused again.
 *  - a **simplified** (B2C) document is shareable at the point of sale and
 *    reported within 24 hours, so its issue is draft to unpaid, as before;
 *    its reporting runs on `zatcaStatus`, which payments do not wait for.
 *
 *  `cleared` and `reported` are facts about the authority, not about money,
 *  so they live on `zatcaStatus` (`INVOICE_ZATCA_TRANSITIONS`), declared
 *  here beside this table and enforced by the same `checkTransition`. A
 *  cleared invoice is `unpaid` + `zatcaStatus = cleared`: putting `cleared`
 *  in this column would have to be un-set by the first payment, and a B2C
 *  invoice paid before it is reported could never record that it was. */
export const INVOICE_STATUS_TRANSITIONS: Readonly<Record<InvoiceStatus, readonly InvoiceStatus[]>> = {
  draft: ['unpaid', 'pending_clearance', 'cancelled'],
  pending_clearance: ['unpaid', 'rejected'],
  rejected: ['cancelled'],
  unpaid: ['partial', 'paid', 'overdue', 'credited'],
  partial: ['paid', 'overdue', 'credited'],
  overdue: ['partial', 'paid', 'credited'],
  paid: [],
  cancelled: [],
  credited: [],
}

/** The status moves this invoice's state allows.
 *
 *  Empty for a state the table does not name, so a legacy or corrupt row
 *  fails closed — it is eligible for nothing rather than for everything. */
function invoiceTargets(status: string): readonly string[] {
  const table = INVOICE_STATUS_TRANSITIONS as Readonly<Record<string, readonly string[]>>
  return Object.prototype.hasOwnProperty.call(table, status) ? table[status] : []
}

/** Whether an invoice in this state can be **issued** — the move that signs
 *  it, chains it to the ZATCA hash chain and opens it for payment
 *  (`POST /invoices/:id/issue`).
 *
 *  Issuing is the move *out of* `draft`, to `unpaid` for a simplified (B2C)
 *  document or `pending_clearance` for a standard (B2B) one, so the only
 *  state an issue may start from is a draft. The check is "is this a draft"
 *  and not "can this reach `unpaid`" because `pending_clearance → unpaid` is
 *  the authority's clearance response, not an issue: the route refuses it
 *  with a 409 (the invoice has already been issued) long before the table is
 *  consulted. */
export function invoiceMayIssue(status: string): boolean {
  return status === 'draft' && invoiceTargets(status).includes('unpaid')
}

/** Whether an invoice in this state can be **cancelled**.
 *
 *  Cancellation is a plain edit — `PATCH /invoices/:id` with
 *  `status: 'cancelled'` — and an edit may only cancel an invoice that has
 *  **not** been issued: an issued invoice is immutable and is reduced by a
 *  credit note instead, which is a document of its own with its own approval.
 *
 *  The table also lists `rejected → cancelled` (a ZATCA submission failure is
 *  voided that way), but no route performs that move: it belongs to the ZATCA
 *  chain, not to a status patch, and the edit refuses it with a 409. It stays
 *  in the table for the action that will own it, and it is deliberately
 *  **not** offered here — a button the API refuses is worse than no button. */
export function invoiceMayCancel(status: string): boolean {
  return status === 'draft' && invoiceTargets(status).includes('cancelled')
}

/** Whether an invoice in this state can **take a payment**.
 *
 *  A payment is the move to `paid`, so the eligible states are exactly those
 *  whose table lists it: `unpaid`, `partial` and `overdue`. `paid`,
 *  `cancelled` and `credited` are final and answer `false` — a settled
 *  invoice exposes neither a payment nor a cancellation — and a draft has to
 *  be issued before it is money.
 *
 *  This is the same set `checkPayment` (`rules/money.ts`) refuses, so the
 *  screen that hides the button and the API that refuses the call agree. */
export function invoiceMayPay(status: string): boolean {
  return invoiceTargets(status).includes('paid')
}

/** The statuses an issued invoice can still be paid from (one source for the
 *  server's Register Payment wizard and the app's modal; finance F1-09). */
export const INVOICE_PAYABLE_STATUSES: readonly InvoiceStatus[] = ['unpaid', 'partial', 'overdue']

/** The statuses an invoice can be credited from: issued and not already
 *  reversed. A paid invoice can be credited, and its credit becomes refundable. */
export const INVOICE_CREDITABLE_STATUSES: readonly InvoiceStatus[] = [...INVOICE_PAYABLE_STATUSES, 'paid']

/** The statuses in which an invoice no longer bills its job card, so the job
 *  may be invoiced again (`drizzle/0184`, the one-live-invoice-per-job rule).
 *
 *  - `cancelled`: a draft that was voided, or a rejected ZATCA submission
 *    voided after the authority refused it. It never reached the ledger.
 *  - `credited`: an issued invoice reversed in full by credit notes. Issued
 *    invoices are immutable, so a full credit followed by a new invoice is the
 *    only lawful way to correct one; keeping the job held by a fully reversed
 *    document would leave no way to bill the corrected supply.
 *
 *  Every other status, a draft included, holds the job: a second draft for the
 *  same job is exactly how one job card came to be billed twice. The partial
 *  unique index `invoices_org_job_card_id_idx` enforces the same set. */
export const INVOICE_JOB_RELEASED_STATUSES: readonly InvoiceStatus[] = ['cancelled', 'credited']

/** Whether an invoice in this state still bills its job card. */
export function invoiceHoldsJobCard(status: string): boolean {
  return !(INVOICE_JOB_RELEASED_STATUSES as readonly string[]).includes(status)
}

/** The statuses that are **not** a sale, and so are left out of revenue
 *  totals: a draft (not issued), a standard document still awaiting or refused
 *  ZATCA clearance (not yet a tax invoice), and a cancelled one. The same set
 *  the sales-target, customer-work and VAT figures already apply; named once
 *  here so `/invoices/summary` and its readers cannot drift from them. */
export const INVOICE_NON_SALE_STATUSES: readonly InvoiceStatus[] = ['draft', 'pending_clearance', 'rejected', 'cancelled']

/** Where a signed document stands with the authority (`invoices.zatca_status`
 *  and `credit_notes.zatca_status`). Null on a document issued without a
 *  Phase-2 CSID (not onboarded: Phase-1 QR only). */
export const zatcaStatus = z.enum(['pending_clearance', 'cleared', 'pending_reporting', 'reported', 'rejected'])
export type ZatcaStatus = z.infer<typeof zatcaStatus>

/** Clearance and reporting outcomes are final: a cleared or reported document
 *  is the authority's record, and a rejected one is corrected by a new
 *  document, never by re-deciding this one. A transport failure is not a
 *  transition — the queue retries from the pending state. pending_clearance
 *  to reported is the one cross-over: when the authority switches clearance
 *  off (Fatoora answers 303), a standard document is reported instead. */
export const INVOICE_ZATCA_TRANSITIONS: Readonly<Record<ZatcaStatus, readonly ZatcaStatus[]>> = {
  pending_clearance: ['cleared', 'reported', 'rejected'],
  pending_reporting: ['reported', 'rejected'],
  cleared: [],
  reported: [],
  rejected: [],
}

/** A ZATCA document profile: standard (B2B, cleared) or simplified (B2C,
 *  reported). A buyer VAT number makes an invoice standard. */
export const zatcaProfile = z.enum(['standard', 'simplified'])
export type ZatcaProfileId = z.infer<typeof zatcaProfile>

/** The buyer's national address — required on a standard (B2B) document. */
export const buyerAddress = z.object({
  street: nonEmpty.max(200),
  buildingNumber: z.string().regex(/^\d{4}$/, 'a building number is four digits'),
  district: nonEmpty.max(120),
  city: nonEmpty.max(120),
  postalCode: z.string().regex(/^\d{5}$/, 'a postal code is five digits'),
  country: z.string().regex(/^[A-Z]{2}$/).default('SA'),
  additionalNumber: z.string().regex(/^\d{4}$/).nullable().optional(),
})
export type BuyerAddress = z.infer<typeof buyerAddress>

export const invoiceLineKind = z.enum(['part', 'labour', 'fee'])

export const invoiceLineCreate = z.object({
  description: nonEmpty.max(300),
  descriptionAr: z.string().max(300).optional(),
  kind: invoiceLineKind,
  /** Exact to three decimals — see `lineQuantity` and `drizzle/0030`. */
  qty: lineQuantity,
  /** Net unit price in halalas. VAT is never sent by the client. */
  unitPriceHalalas: halalas,
  partSku: z.string().max(64).optional(),
  /** The canned job a line was copied from (CC-07), for canned-job commission
   *  rules. Null for a hand-typed line. */
  cannedJobId: ulid.optional(),
  /** The line's tax (`account_taxes`, finance F1-06); omitted means the organization's default sale tax. */
  taxId: ulid.optional(),
  /** An income account overriding the role of the line's kind; omitted means that role's account. */
  incomeAccountId: ulid.optional(),
})

export type InvoiceLineCreate = z.infer<typeof invoiceLineCreate>

export const invoiceCreate = z.object({
  customerId: ulid.optional(),
  customerName: nonEmpty.max(160),
  jobCardId: ulid.optional(),
  /** The approved estimate these lines were copied from. The server checks that
   *  it belongs to the same job card and is not billed already, and refuses a
   *  total above the one approved; a lower one is accepted. */
  estimateId: ulid.optional(),
  vehicleId: ulid.optional(),
  dueDate: isoDate,
  lines: z.array(invoiceLineCreate).min(1).max(500),
  discountHalalas: halalas.default(0),
  /** A percentage of the subtotal, with at most two decimals. The server turns
   *  it into halalas and applies the greater of the two discounts; only the
   *  amount is stored. */
  discountPercent: z.number().min(0).max(100).multipleOf(0.01).optional(),
  /** Left out together, both are filled from the customer's partner record. A
   *  `null` says the buyer has none, so nothing is filled in. */
  buyerVatNumber: vatNumber.nullable().optional(),
  buyerAddress: buyerAddress.nullable().optional(),
  notes: z.string().max(2000).optional(),
})

/** An issued invoice is immutable — the server refuses a patch to one with 409
 *  rather than accepting the fields it happens to allow. The estimate an
 *  invoice bills is fixed when it is raised, and a percentage is settled into
 *  `discountHalalas` then, so neither is here. */
export const invoiceUpdate = invoiceCreate.omit({ estimateId: true, discountPercent: true }).partial().extend({
  status: z.enum(['draft', 'cancelled']).optional(),
})

export type InvoiceCreate = z.infer<typeof invoiceCreate>
export type InvoiceUpdate = z.infer<typeof invoiceUpdate>

/** What `GET /invoices/default-due-date` may be asked: whose invoice it is, so
 *  a customer with a payment term of their own gets that term's date. */
export const invoiceDueDefaultQuery = z.object({ customerId: ulid.optional() })
export type InvoiceDueDefaultQuery = z.infer<typeof invoiceDueDefaultQuery>

/** What `GET /invoices/default-due-date` answers: today on the organization's
 *  calendar, and the due date an invoice raised today gets from the customer's
 *  own payment term, else the organization's default (D-002). Null when neither
 *  is set. */
export const invoiceDueDefault = z.object({
  invoiceDate: isoDate,
  dueDate: isoDate.nullable(),
})
export type InvoiceDueDefault = z.infer<typeof invoiceDueDefault>

/** What `GET /invoices/default-buyer` may be asked: whose details. */
export const invoiceBuyerDefaultQuery = z.object({ customerId: ulid })

/** What it answers: the customer's VAT number and each part of its national
 *  address as recorded, null where the part is missing. */
export const invoiceBuyerDefault = z.object({
  buyerVatNumber: z.string().nullable(),
  street: z.string().nullable(),
  buildingNumber: z.string().nullable(),
  district: z.string().nullable(),
  city: z.string().nullable(),
  postalCode: z.string().nullable(),
  additionalNumber: z.string().nullable(),
})
export type InvoiceBuyerDefault = z.infer<typeof invoiceBuyerDefault>

export const invoiceRow = appRow({
  id: z.string(),
  cust: z.string(),
  /** `"1,840 SAR"`. */
  amount: z.string(),
  /** `"Jul 28, 2026"`. */
  due: z.string(),
  status: invoiceStatus,
  /** Whether the invoice is late: `isInvoiceOverdue`, answered by the server on
   *  the organization's own day. Every screen shows this rather than the stored
   *  status, which nothing moves when a due date goes by. */
  overdue: z.boolean(),
  /** The code of the invoice this one repeats, while both still bill the same
   *  job card (`job_card_duplicate_of`, `drizzle/0184`): it is waiting for a
   *  full credit note. Null otherwise, and always null for a customer. */
  duplicateOf: z.string().nullable(),
  subtotalHalalas: z.number().int().min(0),
  taxHalalas: z.number().int().min(0),
  discountHalalas: z.number().int().min(0),
  totalHalalas: z.number().int().min(0),
  paidHalalas: z.number().int().min(0),
  /** Σ issued credit-note totals against this invoice. */
  creditedHalalas: z.number().int().min(0),
  /** The part of `creditedHalalas` that reduced the receivable (the rest was
   *  refundable, because it had already been paid). */
  creditAppliedHalalas: z.number().int().min(0),
  /** `total − paid − creditApplied`. */
  balanceHalalas: z.number().int(),
  issuedAt: isoDateTime.nullable(),
  qrCode: z.string().nullable(),
  /** The job card this invoice bills, and the approved estimate it was raised
   *  from — the document chain, readable from the invoice end (DF-007). Both
   *  null for an invoice with neither behind it: a parts sale, a fee. */
  jobCardId: ulid.nullable(),
  estimateId: ulid.nullable(),
  /** ZATCA Phase 2: where the signed document stands with the authority, its
   *  profile, UUID and chain position. All null for a Phase-1 invoice. The
   *  QR above is null while a standard invoice awaits clearance or was
   *  rejected — it is not shareable until cleared. */
  zatcaStatus: zatcaStatus.nullable().optional(),
  zatcaProfile: zatcaProfile.nullable().optional(),
  zatcaUuid: z.string().nullable().optional(),
  icv: z.number().int().nullable().optional(),
  /** The buyer as the invoice carries it. A VAT number makes it standard. */
  buyerVatNumber: z.string().nullable().optional(),
  buyerAddress: buyerAddress.nullable().optional(),
  /** Why ZATCA rejected the invoice, in its own words. Empty for any other
   *  invoice, and for the customer it bills. */
  zatcaErrors: z.array(z.string()).optional(),
})

export type InvoiceRow = z.infer<typeof invoiceRow>

export const invoiceLineRow = appRow({
  desc: z.string(),
  ar: z.string(),
  kind: invoiceLineKind,
  qty: z.number(),
  /** Net unit price in **SAR**, as the design's line table renders it. */
  unit: z.number(),
  part: z.string(),
  unitPriceHalalas: z.number().int().min(0),
  invoiceId: ulid,
  /** The line's tax and income-account override (finance F1-06); null = the defaults. */
  taxId: ulid.nullable().optional(),
  incomeAccountId: ulid.nullable().optional(),
})

export type InvoiceLineRow = z.infer<typeof invoiceLineRow>
