/** The customer's own work: every query behind the open job cards, the
 *  approval link and the invoice the customer may pay.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so the
 *  `r_self` policies already narrow a self-scoped caller to their own rows —
 *  and returns rows, or `undefined` when nothing matched. The
 *  `customer_id = …` predicates are for the planner and for reading, never a
 *  replacement for RLS.
 */
import { and, desc, eq, gt, inArray, isNull, ne, notInArray } from 'drizzle-orm'
import { approvalLinks, estimates, invoices, jobCards } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Invoice states the customer sees: issued documents only. A draft, a
 *  cancelled invoice or one still awaiting clearance is the workshop's. */
const HIDDEN_INVOICE_STATUSES = ['draft', 'cancelled', 'rejected', 'pending_clearance'] as const

/** An approval link still open on the customer's estimate that is not yet
 *  decided. */
function openLinkOf(customerId: string) {
  return [
    eq(estimates.customerId, customerId),
    isNull(estimates.deletedAt),
    notInArray(estimates.status, ['approved', 'rejected']),
    isNull(approvalLinks.usedAt),
    isNull(approvalLinks.deletedAt),
    gt(approvalLinks.expiresAt, new Date()),
  ]
}

/* ──────────────────────────────────────────────────────────── job cards */

export function openJobCards(tx: Tx, customerId: string) {
  return tx
    .select({
      id: jobCards.id,
      code: jobCards.code,
      vehicleLabel: jobCards.vehicleLabel,
      stage: jobCards.stage,
    })
    .from(jobCards)
    .where(and(eq(jobCards.customerId, customerId), isNull(jobCards.deletedAt), ne(jobCards.stage, 'closed')))
    .orderBy(desc(jobCards.createdAt))
    .limit(50)
}

export async function findJobCard(
  tx: Tx,
  id: string,
  customerId: string,
): Promise<{ id: string; stage: string } | undefined> {
  const [row] = await tx
    .select({ id: jobCards.id, stage: jobCards.stage })
    .from(jobCards)
    .where(and(eq(jobCards.id, id), eq(jobCards.customerId, customerId), isNull(jobCards.deletedAt)))
    .limit(1)
  return row
}

/* ─────────────────────────────────────────────────────── approval links */

export function openApprovalLinks(tx: Tx, jobIds: string[], customerId: string) {
  return tx
    .select({
      jobCardId: estimates.jobCardId,
      estimateId: estimates.id,
      estimateCode: estimates.code,
      expiresAt: approvalLinks.expiresAt,
    })
    .from(approvalLinks)
    .innerJoin(estimates, eq(estimates.id, approvalLinks.estimateId))
    .where(and(inArray(estimates.jobCardId, jobIds), ...openLinkOf(customerId)))
    .orderBy(desc(approvalLinks.createdAt))
}

export async function latestOpenApprovalLink(
  tx: Tx,
  jobCardId: string,
  customerId: string,
): Promise<{ estimateId: string } | undefined> {
  const [row] = await tx
    .select({ estimateId: estimates.id })
    .from(approvalLinks)
    .innerJoin(estimates, eq(estimates.id, approvalLinks.estimateId))
    .where(and(eq(estimates.jobCardId, jobCardId), ...openLinkOf(customerId)))
    .orderBy(desc(approvalLinks.createdAt))
    .limit(1)
  return row
}

/* ───────────────────────────────────────────────────────────── invoices */

export function visibleInvoicesForJobs(tx: Tx, jobIds: string[], customerId: string) {
  return tx
    .select({
      id: invoices.id,
      code: invoices.code,
      jobCardId: invoices.jobCardId,
      status: invoices.status,
      totalHalalas: invoices.totalHalalas,
      paidHalalas: invoices.paidHalalas,
      creditAppliedHalalas: invoices.creditAppliedHalalas,
    })
    .from(invoices)
    .where(
      and(
        inArray(invoices.jobCardId, jobIds),
        eq(invoices.customerId, customerId),
        isNull(invoices.deletedAt),
        notInArray(invoices.status, [...HIDDEN_INVOICE_STATUSES]),
      ),
    )
    .orderBy(desc(invoices.createdAt))
}

export async function findVisibleInvoice(tx: Tx, id: string, customerId: string) {
  const [row] = await tx
    .select({
      id: invoices.id,
      code: invoices.code,
      branchId: invoices.branchId,
      totalHalalas: invoices.totalHalalas,
      paidHalalas: invoices.paidHalalas,
      creditAppliedHalalas: invoices.creditAppliedHalalas,
    })
    .from(invoices)
    .where(
      and(
        eq(invoices.id, id),
        eq(invoices.customerId, customerId),
        isNull(invoices.deletedAt),
        notInArray(invoices.status, [...HIDDEN_INVOICE_STATUSES]),
      ),
    )
    .limit(1)
  return row
}
