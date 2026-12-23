/** FIX-009 · the authoritative total of a job card, for the job-card list.
 *
 *  A job card has no money of its own: what it costs lives on the documents
 *  raised against it. The owner's decision of 2026-12-19 fixes which document
 *  speaks for the job, in this order:
 *
 *  1. **Its live invoices.** Every invoice that names the job card and is not
 *     `cancelled` or `rejected` (`JOB_TOTAL_DEAD_INVOICE_STATUSES`) bills it,
 *     so the total is their sum, each taken net of the credit notes issued
 *     against it (`total_halalas − credited_halalas`). A draft counts: it is
 *     the figure the job is about to be billed at.
 *     A fully credited invoice therefore still counts, as zero, and hides
 *     the estimate behind it: the job was billed and the bill was reversed.
 *     Debit notes against an invoice are not added — the figure is what the
 *     invoices say.
 *  2. **Else its approved estimate.** The most recently approved one. Earlier
 *     approved estimates are not added in: a changed quote after approval is
 *     a new estimate (`ESTIMATE_STATUS_TRANSITIONS`), so summing them would
 *     count the same work twice.
 *  3. **Else nothing.** A job with neither has no total, and the list says so
 *     rather than showing zero.
 *
 *  Money is integer halalas of Saudi riyals, the only currency the books
 *  keep; the figure is computed by the server and never in the browser.
 *
 *  **Who sees it.** A total is read only by a role that may read the document
 *  it comes from: invoice totals need `invoices:v`, estimate totals
 *  `estimates:v` and the "Estimate prices" field not hidden from the role
 *  (`FIELD_RULES`). QC holds neither grant; technician holds `estimates:v`
 *  but estimate prices are hidden from it — so both get no totals at all.
 *  Parts sees an approved estimate's figure and never an invoice's. A job
 *  card the caller cannot read (another tenant's, or one an own-scoped user
 *  is not assigned to) has no total. The job row itself never carries
 *  money. */
import { z } from 'zod'
import type { InvoiceStatus } from './invoice'

/** Invoice states that bill nothing: never issued, or refused by the
 *  authority and closed. */
export const JOB_TOTAL_DEAD_INVOICE_STATUSES = ['cancelled', 'rejected'] as const satisfies readonly InvoiceStatus[]

/** Where a job's total came from. */
export const jobTotalSource = z.enum(['invoice', 'estimate'])
export type JobTotalSource = z.infer<typeof jobTotalSource>

/** The most job cards one request may ask about — the list reads one page. */
export const JOB_TOTALS_MAX_IDS = 100

/** `GET /job-totals?ids=a,b,c` — job-card row ids, comma-separated. */
export const jobTotalsQuery = z
  .object({
    ids: z
      .string()
      .transform((raw) => [...new Set(raw.split(',').map((id) => id.trim()).filter(Boolean))])
      .pipe(
        z
          .array(z.string().regex(/^[0-9A-Za-z]{1,32}$/, 'Each id must be a job card id.'))
          .min(1, 'Name at least one job card.')
          .max(JOB_TOTALS_MAX_IDS, `Ask for at most ${JOB_TOTALS_MAX_IDS} job cards at a time.`),
      ),
  })
  .strict()
export type JobTotalsQuery = z.infer<typeof jobTotalsQuery>

export const jobTotal = z
  .object({
    jobCardId: z.string(),
    source: jobTotalSource,
    /** Halalas. Never negative: a credit can reduce an invoice to nothing,
     *  not below it. */
    totalHalalas: z.number().int().nonnegative(),
    /** How many documents the figure is taken from: the live invoices summed,
     *  or 1 for an estimate. */
    documentCount: z.number().int().positive(),
  })
  .strict()
export type JobTotal = z.infer<typeof jobTotal>

export const jobTotalsResponse = z
  .object({
    /** Whether the caller may read invoice totals and estimate totals. A
     *  job with no entry below is "not invoiced" to a caller who sees only
     *  invoices, and "not quoted" to one who sees estimates. */
    invoicesVisible: z.boolean(),
    estimatesVisible: z.boolean(),
    /** One entry per asked job card that has a total; a job with none is
     *  absent, never present with a zero. */
    totals: z.array(jobTotal),
  })
  .strict()
export type JobTotalsResponse = z.infer<typeof jobTotalsResponse>

/** What a job's subtotal is made of. `otherHalalas` is what is neither a part
 *  nor labour — an invoice's fee lines. The three add up to the subtotal to
 *  the halala. */
export const jobTotalSplit = z
  .object({
    partsHalalas: z.number().int().nonnegative(),
    labourHalalas: z.number().int().nonnegative(),
    otherHalalas: z.number().int().nonnegative(),
  })
  .strict()
export type JobTotalSplit = z.infer<typeof jobTotalSplit>

/** BOARD-007 · one job card's total with the figures it is made of, for the
 *  job card itself. `totalHalalas`, `source` and `documentCount` follow the
 *  same definition as `jobTotal`, so the list and the card cannot disagree:
 *  subtotal − discount + VAT − credited = total. */
export const jobTotalBreakdown = jobTotal
  .extend({
    /** Null when the documents' lines do not account for their subtotal (a
     *  document with a stored figure and no lines): the split is then not
     *  known, which is not the same as zero. */
    split: jobTotalSplit.nullable(),
    subtotalHalalas: z.number().int().nonnegative(),
    discountHalalas: z.number().int().nonnegative(),
    taxHalalas: z.number().int().nonnegative(),
    creditedHalalas: z.number().int().nonnegative(),
  })
  .strict()
export type JobTotalBreakdown = z.infer<typeof jobTotalBreakdown>

/** `GET /job-totals/:id`. `total` is null for a job card with no document the
 *  caller may read; the two flags say which kinds were looked at. */
export const jobTotalBreakdownResponse = z
  .object({
    invoicesVisible: z.boolean(),
    estimatesVisible: z.boolean(),
    total: jobTotalBreakdown.nullable(),
  })
  .strict()
export type JobTotalBreakdownResponse = z.infer<typeof jobTotalBreakdownResponse>

export const jobTotalParams = z.object({ id: z.string().regex(/^[0-9A-Za-z]{1,32}$/, 'The id must be a job card id.') }).strict()
