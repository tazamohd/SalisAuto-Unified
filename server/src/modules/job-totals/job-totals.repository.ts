/** FIX-009 · the queries behind a job card's total.
 *
 *  Both take the caller's `tx` from `withTenant()`, so row-level security has
 *  already narrowed them to the caller's organization: a job-card id from
 *  another tenant finds no documents and simply has no total.
 *
 *  Both also count only documents of job cards the caller can read
 *  (`readableJobIds`). `invoices` and `estimates` carry tenant and branch
 *  policies but no assigned-technician one — that policy is on `job_cards`
 *  alone, and adding it to the documents would recurse — so an own-scoped
 *  caller would otherwise get the total of a job they are not assigned to.
 *  This narrows on top of RLS; it replaces no policy (the same approach as
 *  `ownScopeNarrow` in `collections.repository.ts`). */
import { and, desc, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm'
import { JOB_TOTAL_DEAD_INVOICE_STATUSES } from '@salis/contract'
import { estimateLines, estimates, invoiceLines, invoices, jobCards } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** The live job cards the caller's RLS lets them read. */
const readableJobIds = (tx: Tx) => tx.select({ id: jobCards.id }).from(jobCards).where(isNull(jobCards.deletedAt))

/** A Postgres `numeric`/`bigint` aggregate, which arrives as text, as a JS
 *  integer — refused rather than rounded past 2^53. */
function exactInteger(text: string): number {
  const value = Number(text)
  if (!Number.isSafeInteger(value)) throw new Error(`Aggregate ${text} is not a safe integer.`)
  return value
}

export interface InvoicedJobRow {
  jobCardId: string
  /** Σ (total − credited) over the job's live invoices, in halalas. */
  netHalalas: number
  invoiceCount: number
}

/** One row per job card that has at least one live invoice. */
export async function liveInvoiceSums(tx: Tx, jobCardIds: readonly string[]): Promise<InvoicedJobRow[]> {
  const rows = await tx
    .select({
      jobCardId: invoices.jobCardId,
      netHalalas: sql<string>`coalesce(sum(${invoices.totalHalalas} - ${invoices.creditedHalalas}), 0)`,
      invoiceCount: sql<string>`count(*)`,
    })
    .from(invoices)
    .where(
      and(
        inArray(invoices.jobCardId, [...jobCardIds]),
        inArray(invoices.jobCardId, readableJobIds(tx)),
        notInArray(invoices.status, [...JOB_TOTAL_DEAD_INVOICE_STATUSES]),
        isNull(invoices.deletedAt),
      ),
    )
    .groupBy(invoices.jobCardId)
  return rows.map((row) => ({
    jobCardId: String(row.jobCardId),
    netHalalas: exactInteger(row.netHalalas),
    invoiceCount: exactInteger(row.invoiceCount),
  }))
}

export interface ApprovedEstimateRow {
  jobCardId: string
  totalHalalas: number
}

/** Each job card's most recently approved estimate. */
export async function latestApprovedEstimates(
  tx: Tx,
  jobCardIds: readonly string[],
): Promise<ApprovedEstimateRow[]> {
  const rows = await tx
    .selectDistinctOn([estimates.jobCardId], {
      jobCardId: estimates.jobCardId,
      totalHalalas: estimates.totalHalalas,
    })
    .from(estimates)
    .where(
      and(
        inArray(estimates.jobCardId, [...jobCardIds]),
        inArray(estimates.jobCardId, readableJobIds(tx)),
        eq(estimates.status, 'approved'),
        isNull(estimates.deletedAt),
      ),
    )
    .orderBy(estimates.jobCardId, sql`${estimates.approvedAt} desc nulls last`, desc(estimates.createdAt))
  return rows.map((row) => ({ jobCardId: String(row.jobCardId), totalHalalas: Number(row.totalHalalas) }))
}

/** Whether the caller's RLS lets them read this job card. */
export async function jobReadable(tx: Tx, jobCardId: string): Promise<boolean> {
  const rows = await tx
    .select({ id: jobCards.id })
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt)))
    .limit(1)
  return rows.length > 0
}

/** One document's stored figures, and its lines' exact value by kind in
 *  thousandths of a halala (quantities keep three decimals), so the service
 *  rounds once. `lineCount` tells "no lines" from "lines worth nothing". */
export interface DocumentFigures {
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  creditedHalalas: number
  totalHalalas: number
  lineCount: number
  partsMilli: bigint
  labourMilli: bigint
}

interface LineSums {
  documentId: string
  lineCount: string
  partsMilli: string
  labourMilli: string
}

function withLines<T extends { id: string }>(documents: readonly T[], sums: readonly LineSums[]) {
  const byDocument = new Map(sums.map((row) => [row.documentId, row]))
  return documents.map(({ id, ...figures }) => {
    const lines = byDocument.get(id)
    return {
      ...figures,
      lineCount: exactInteger(lines?.lineCount ?? '0'),
      partsMilli: BigInt(lines?.partsMilli ?? '0'),
      labourMilli: BigInt(lines?.labourMilli ?? '0'),
    }
  })
}

/** The job card's live invoices, by the rule `liveInvoiceSums` applies. */
export async function liveInvoiceFigures(tx: Tx, jobCardId: string): Promise<DocumentFigures[]> {
  const documents = await tx
    .select({
      id: invoices.id,
      subtotalHalalas: invoices.subtotalHalalas,
      discountHalalas: invoices.discountHalalas,
      taxHalalas: invoices.taxHalalas,
      creditedHalalas: invoices.creditedHalalas,
      totalHalalas: invoices.totalHalalas,
    })
    .from(invoices)
    .where(
      and(
        eq(invoices.jobCardId, jobCardId),
        inArray(invoices.jobCardId, readableJobIds(tx)),
        notInArray(invoices.status, [...JOB_TOTAL_DEAD_INVOICE_STATUSES]),
        isNull(invoices.deletedAt),
      ),
    )
  if (documents.length === 0) return []
  const value = sql`${invoiceLines.qty} * 1000 * ${invoiceLines.unitPriceHalalas}`
  const sums = await tx
    .select({
      documentId: invoiceLines.invoiceId,
      lineCount: sql<string>`count(*)`,
      partsMilli: sql<string>`coalesce(sum(${value}) filter (where ${invoiceLines.kind} = 'part'), 0)::bigint`,
      labourMilli: sql<string>`coalesce(sum(${value}) filter (where ${invoiceLines.kind} = 'labour'), 0)::bigint`,
    })
    .from(invoiceLines)
    .where(and(inArray(invoiceLines.invoiceId, documents.map((row) => row.id)), isNull(invoiceLines.deletedAt)))
    .groupBy(invoiceLines.invoiceId)
  return withLines(documents, sums)
}

/** The job card's most recently approved estimate, by the rule
 *  `latestApprovedEstimates` applies. */
export async function latestApprovedEstimateFigures(tx: Tx, jobCardId: string): Promise<DocumentFigures[]> {
  const documents = await tx
    .select({
      id: estimates.id,
      subtotalHalalas: estimates.subtotalHalalas,
      discountHalalas: estimates.discountHalalas,
      taxHalalas: estimates.taxHalalas,
      totalHalalas: estimates.totalHalalas,
    })
    .from(estimates)
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        inArray(estimates.jobCardId, readableJobIds(tx)),
        eq(estimates.status, 'approved'),
        isNull(estimates.deletedAt),
      ),
    )
    .orderBy(sql`${estimates.approvedAt} desc nulls last`, desc(estimates.createdAt))
    .limit(1)
  if (documents.length === 0) return []
  const value = sql`${estimateLines.qty} * 1000 * ${estimateLines.unitPriceHalalas}`
  const sums = await tx
    .select({
      documentId: estimateLines.estimateId,
      lineCount: sql<string>`count(*)`,
      partsMilli: sql<string>`coalesce(sum(${value}) filter (where ${estimateLines.kind} = 'part'), 0)::bigint`,
      labourMilli: sql<string>`coalesce(sum(${value}) filter (where ${estimateLines.kind} = 'labour'), 0)::bigint`,
    })
    .from(estimateLines)
    .where(and(inArray(estimateLines.estimateId, documents.map((row) => row.id)), isNull(estimateLines.deletedAt)))
    .groupBy(estimateLines.estimateId)
  return withLines(documents.map((row) => ({ ...row, creditedHalalas: 0 })), sums)
}
