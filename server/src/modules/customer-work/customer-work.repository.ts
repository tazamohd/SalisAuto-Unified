/** The customer's own work: every query behind the open job cards, the
 *  approval link and the invoice the customer may pay.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so the
 *  `r_self` policies already narrow a self-scoped caller to their own rows —
 *  and returns rows, or `undefined` when nothing matched. The
 *  `customer_id = …` predicates are for the planner and for reading, never a
 *  replacement for RLS.
 */
import { and, asc, desc, eq, gt, inArray, isNull, ne, notInArray, sql } from 'drizzle-orm'
import { CUSTOMER_VISIBLE_REVIEW_STATUSES } from '@salis/contract'
import {
  approvalLinks,
  auditLog,
  branches,
  estimateLines,
  estimates,
  inspectionFindings,
  inspectionMedia,
  invoices,
  jobCards,
  serviceBays,
  technicians,
  users,
  vehicles,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Invoice states the customer sees: issued documents only. A draft, a
 *  cancelled invoice or one still awaiting clearance is the workshop's. */
export const HIDDEN_INVOICE_STATUSES = ['draft', 'cancelled', 'rejected', 'pending_clearance'] as const

/** An approval link still open on the customer's estimate that is not yet
 *  decided. A link bound to an earlier version of the estimate does not count:
 *  the advisor is still changing it and has not sent it again. */
function openLinkOf(customerId: string) {
  return [
    eq(estimates.customerId, customerId),
    isNull(estimates.deletedAt),
    notInArray(estimates.status, ['approved', 'rejected']),
    isNull(approvalLinks.usedAt),
    isNull(approvalLinks.deletedAt),
    gt(approvalLinks.expiresAt, new Date()),
    eq(approvalLinks.estimateVersion, estimates.version),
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
    .where(and(eq(jobCards.customerId, customerId), isNull(jobCards.deletedAt), ne(jobCards.stage, 'closed'), ne(jobCards.status, 'cancelled')))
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

/* ───────────────────────────────────────────────────────── one job card */

export async function findTrackedJob(tx: Tx, id: string, customerId: string) {
  const [row] = await tx
    .select({
      id: jobCards.id,
      orgId: jobCards.orgId,
      code: jobCards.code,
      branchId: jobCards.branchId,
      vehicleId: jobCards.vehicleId,
      vehicleLabel: jobCards.vehicleLabel,
      stage: jobCards.stage,
      createdAt: jobCards.createdAt,
      createdBy: jobCards.createdBy,
      odometerKm: jobCards.odometerKm,
      fuelEighths: jobCards.fuelEighths,
      promisedAt: jobCards.promisedAt,
      etaAt: jobCards.etaAt,
      etaPaused: jobCards.etaPaused,
      bayId: jobCards.bayId,
      technicianId: jobCards.assignedTechId,
    })
    .from(jobCards)
    .where(and(eq(jobCards.id, id), eq(jobCards.customerId, customerId), isNull(jobCards.deletedAt)))
    .limit(1)
  return row
}

/** A job `findTrackedJob` has already confirmed is this customer's own. */
export type TrackedJob = NonNullable<Awaited<ReturnType<typeof findTrackedJob>>>

/** When the job moved between stages, oldest first. Only the stage names leave
 *  the audit row: its reason and the rest of its contents are the workshop's.
 *
 *  `audit_log` has no `r_self` policy: RLS holds this read to the tenant, not
 *  to the customer. It takes the job row rather than an id so that it can only
 *  follow the lookup that decided whose job it is. */
export function listStageMoves(tx: Tx, job: TrackedJob) {
  return tx
    .select({
      from: sql<string | null>`${auditLog.before}->>'stage'`,
      to: sql<string | null>`${auditLog.after}->>'stage'`,
      at: auditLog.ts,
      actorId: auditLog.actorId,
    })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.orgId, job.orgId),
        eq(auditLog.entity, 'job_card'),
        eq(auditLog.entityId, job.id),
        eq(auditLog.action, 'transition'),
      ),
    )
    .orderBy(asc(auditLog.ts), asc(auditLog.id))
}

export async function findPlate(tx: Tx, vehicleId: string): Promise<string | null> {
  const [row] = await tx
    .select({ plate: vehicles.plate })
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), isNull(vehicles.deletedAt)))
    .limit(1)
  return row?.plate ?? null
}

/** The findings an advisor has released on this job. */
export function listReleasedFindings(tx: Tx, jobCardId: string) {
  return tx
    .select({
      id: inspectionFindings.id,
      item: inspectionFindings.item,
      itemAr: inspectionFindings.itemAr,
      severity: inspectionFindings.severity,
    })
    .from(inspectionFindings)
    .where(
      and(
        eq(inspectionFindings.jobCardId, jobCardId),
        inArray(inspectionFindings.reviewStatus, [...CUSTOMER_VISIBLE_REVIEW_STATUSES]),
        ne(inspectionFindings.severity, 'na'),
        isNull(inspectionFindings.deletedAt),
      ),
    )
}

/** The photos taken when these findings were found. */
export function listFindingPhotos(tx: Tx, findingIds: string[]) {
  return tx
    .select({ id: inspectionMedia.id, findingId: inspectionMedia.findingId })
    .from(inspectionMedia)
    .where(
      and(
        inArray(inspectionMedia.findingId, findingIds),
        eq(inspectionMedia.kind, 'photo'),
        eq(inspectionMedia.stage, 'before'),
        isNull(inspectionMedia.deletedAt),
      ),
    )
    .orderBy(asc(inspectionMedia.createdAt), asc(inspectionMedia.id))
}

export function listApprovedEstimates(tx: Tx, jobCardId: string, customerId: string) {
  return tx
    .select({ id: estimates.id, totalHalalas: estimates.totalHalalas })
    .from(estimates)
    .where(
      and(
        eq(estimates.jobCardId, jobCardId),
        eq(estimates.customerId, customerId),
        eq(estimates.status, 'approved'),
        isNull(estimates.deletedAt),
      ),
    )
    .orderBy(asc(estimates.createdAt))
}

export function listEstimateItems(tx: Tx, estimateIds: string[]) {
  return tx
    .select({
      estimateId: estimateLines.estimateId,
      kind: estimateLines.kind,
      description: estimateLines.description,
      descriptionAr: estimateLines.descriptionAr,
    })
    .from(estimateLines)
    .where(and(inArray(estimateLines.estimateId, estimateIds), isNull(estimateLines.deletedAt)))
    .orderBy(asc(estimateLines.sort))
}

/** Who sent this job's approval links, newest first. */
export function listLinkIssuers(tx: Tx, jobCardId: string) {
  return tx
    .select({ issuerId: approvalLinks.createdBy })
    .from(approvalLinks)
    .innerJoin(estimates, eq(estimates.id, approvalLinks.estimateId))
    .where(and(eq(estimates.jobCardId, jobCardId), isNull(approvalLinks.deletedAt)))
    .orderBy(desc(approvalLinks.createdAt))
}

export async function findBranch(tx: Tx, id: string) {
  const [row] = await tx
    .select({ name: branches.name, nameAr: branches.nameAr, phone: branches.phone })
    .from(branches)
    .where(and(eq(branches.id, id), isNull(branches.deletedAt)))
    .limit(1)
  return row
}

export async function findBay(tx: Tx, id: string) {
  const [row] = await tx
    .select({ name: serviceBays.name, nameAr: serviceBays.nameAr })
    .from(serviceBays)
    .where(and(eq(serviceBays.id, id), isNull(serviceBays.deletedAt)))
    .limit(1)
  return row
}

export async function findTechnician(tx: Tx, id: string) {
  const [row] = await tx
    .select({ name: technicians.name })
    .from(technicians)
    .where(and(eq(technicians.id, id), isNull(technicians.deletedAt)))
    .limit(1)
  return row
}

export function listUsers(tx: Tx, ids: string[]) {
  return tx
    .select({ id: users.id, name: users.name, role: users.role })
    .from(users)
    .where(and(inArray(users.id, ids), isNull(users.deletedAt)))
}

/* ─────────────────────────────────────────────────────── approval links */

export function openApprovalLinks(tx: Tx, jobIds: string[], customerId: string) {
  return tx
    .select({
      jobCardId: estimates.jobCardId,
      estimateId: estimates.id,
      estimateCode: estimates.code,
      totalHalalas: estimates.totalHalalas,
      sentAt: approvalLinks.createdAt,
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
): Promise<{ estimateId: string; issuerId: string | null } | undefined> {
  const [row] = await tx
    .select({ estimateId: estimates.id, issuerId: approvalLinks.createdBy })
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
      dueDate: invoices.dueDate,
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
