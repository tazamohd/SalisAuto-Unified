/** Fleet portal: every query behind the fleet manager's overview, their
 *  estimate decisions, and the staff's portal settings for a fleet.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS is the boundary on
 *  what a manager can read (`drizzle/0164`, `0228`); the fleet predicates here are the
 *  planner's hint and a redundant second lock, never the boundary.
 */
import { and, asc, desc, eq, gte, inArray, isNull, ne, notInArray, sql } from 'drizzle-orm'
import { CUSTOMER_VISIBLE_REVIEW_STATUSES, type FleetPortalDecisionKind } from '@salis/contract'
import { DEFAULT_ORG_TIMEZONE } from '../../db/org-timezone'
import {
  appointments,
  customers,
  estimateLines,
  estimates,
  fleetEstimateDecisions,
  fleets,
  inspectionFindings,
  inspectionMedia,
  invoices,
  jobCards,
  jobHolds,
  portalContactPrefs,
  users,
  vehicles,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { HIDDEN_INVOICE_STATUSES } from '../customer-work/customer-work.repository'

export type EstimateRow = typeof estimates.$inferSelect
export type DecisionRow = typeof fleetEstimateDecisions.$inferSelect

/** A job card whose vehicle is still in the workshop: `completed` is a car
 *  that is ready and not yet handed over (`STATUS_FOR_STAGE`). */
const LIVE_JOB_STATUSES = ['pending', 'in_progress', 'completed'] as const

/** A booking that is still going to happen. */
const COMING_BOOKING_STATUSES = ['awaiting', 'confirmed'] as const

export interface FleetRow {
  id: string
  name: string
  monthlyBudgetHalalas: number | null
  autoApprovalLimitHalalas: number | null
}

/** The manager's fleet, by RLS: `app_fleet()` is the one fleet they hold, and
 *  `fleets.r_self` lets them read exactly that row. */
export async function findOwnFleet(tx: Tx): Promise<FleetRow | undefined> {
  const [row] = await tx
    .select({
      id: fleets.id,
      name: fleets.name,
      monthlyBudgetHalalas: fleets.monthlyBudgetHalalas,
      autoApprovalLimitHalalas: fleets.autoApprovalLimitHalalas,
    })
    .from(fleets)
    .where(and(eq(fleets.id, sql`(select app_fleet())`), isNull(fleets.deletedAt)))
    .limit(1)
  return row
}

/** The fleet's customers, as a subquery for `inArray`. */
const fleetCustomerIds = (tx: Tx, fleetId: string) =>
  tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.fleetId, fleetId), isNull(customers.deletedAt)))

/** This month's start in the org's calendar, as a timestamptz. */
const monthStart = sql`(date_trunc('month', now() at time zone ${DEFAULT_ORG_TIMEZONE}) at time zone ${DEFAULT_ORG_TIMEZONE})`

/* ──────────────────────────────────────────────────────────────── budget */

/** What the shop approved this month for the fleet's customers (a numeric
 *  sum, as the driver returns it). */
export async function sumSpentThisMonth(tx: Tx, fleetId: string): Promise<string | undefined> {
  const [spent] = await tx
    .select({ total: sql<string>`coalesce(sum(${estimates.totalHalalas}), 0)` })
    .from(estimates)
    .where(
      and(
        isNull(estimates.deletedAt),
        eq(estimates.status, 'approved'),
        sql`${estimates.approvedAt} >= ${monthStart}`,
        inArray(estimates.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
  return spent?.total
}

/** What the fleet approved this month that the shop has not yet. */
export async function sumPendingThisMonth(tx: Tx, fleetId: string): Promise<string | undefined> {
  const [pending] = await tx
    .select({ total: sql<string>`coalesce(sum(${fleetEstimateDecisions.totalHalalas}), 0)` })
    .from(fleetEstimateDecisions)
    .innerJoin(estimates, eq(estimates.id, fleetEstimateDecisions.estimateId))
    .where(
      and(
        eq(fleetEstimateDecisions.fleetId, fleetId),
        eq(fleetEstimateDecisions.decision, 'approved'),
        isNull(fleetEstimateDecisions.deletedAt),
        sql`${fleetEstimateDecisions.decidedAt} >= ${monthStart}`,
        sql`${estimates.status} not in ('approved', 'rejected')`,
      ),
    )
  return pending?.total
}

/* ────────────────────────────────────────────────────────────── overview */

/** Estimates the workshop has sent to the fleet's customers, newest first,
 *  with the plate and the complaint of the card behind each. */
export function listSentEstimates(tx: Tx, fleetId: string) {
  return tx
    .select({ estimate: estimates, plate: vehicles.plate, complaint: jobCards.complaint })
    .from(estimates)
    .leftJoin(vehicles, eq(vehicles.id, estimates.vehicleId))
    .leftJoin(jobCards, eq(jobCards.id, estimates.jobCardId))
    .where(
      and(
        isNull(estimates.deletedAt),
        eq(estimates.status, 'sent'),
        inArray(estimates.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
    .orderBy(desc(estimates.createdAt))
}

/** Every decision and question the fleet has recorded on these estimates,
 *  oldest first. */
export function listDecisionsOn(tx: Tx, fleetId: string, estimateIds: string[]): Promise<DecisionRow[]> {
  return tx
    .select()
    .from(fleetEstimateDecisions)
    .where(
      and(
        eq(fleetEstimateDecisions.fleetId, fleetId),
        inArray(fleetEstimateDecisions.estimateId, estimateIds),
        isNull(fleetEstimateDecisions.deletedAt),
      ),
    )
    .orderBy(asc(fleetEstimateDecisions.decidedAt), asc(fleetEstimateDecisions.id))
}

/** The workshop's answers of the last 30 days, newest first, on estimates other
 *  than these. */
export function listRecentAnswers(tx: Tx, fleetId: string, exceptEstimateIds: string[]) {
  return tx
    .select({
      question: fleetEstimateDecisions,
      code: estimates.code,
      vehicleLabel: estimates.vehicleLabel,
      plate: vehicles.plate,
    })
    .from(fleetEstimateDecisions)
    .innerJoin(estimates, eq(estimates.id, fleetEstimateDecisions.estimateId))
    .leftJoin(vehicles, eq(vehicles.id, estimates.vehicleId))
    .where(
      and(
        eq(fleetEstimateDecisions.fleetId, fleetId),
        eq(fleetEstimateDecisions.decision, 'question'),
        sql`${fleetEstimateDecisions.answeredAt} >= now() - interval '30 days'`,
        isNull(fleetEstimateDecisions.deletedAt),
        isNull(estimates.deletedAt),
        exceptEstimateIds.length ? notInArray(fleetEstimateDecisions.estimateId, exceptEstimateIds) : undefined,
      ),
    )
    .orderBy(desc(fleetEstimateDecisions.answeredAt), desc(fleetEstimateDecisions.id))
}

/** The final decisions on estimates of these job cards, oldest first. */
export function listFinalDecisionsForJobs(tx: Tx, fleetId: string, jobCardIds: string[]) {
  return tx
    .select({ jobCardId: estimates.jobCardId, decision: fleetEstimateDecisions.decision })
    .from(fleetEstimateDecisions)
    .innerJoin(estimates, eq(estimates.id, fleetEstimateDecisions.estimateId))
    .where(
      and(
        eq(fleetEstimateDecisions.fleetId, fleetId),
        inArray(fleetEstimateDecisions.decision, ['approved', 'declined']),
        isNull(fleetEstimateDecisions.deletedAt),
        isNull(estimates.deletedAt),
        inArray(estimates.jobCardId, jobCardIds),
      ),
    )
    .orderBy(asc(fleetEstimateDecisions.decidedAt))
}

/** Which of these cards wait for parts now. */
export function listPartsHolds(tx: Tx, jobCardIds: string[]) {
  return tx
    .select({ jobCardId: jobHolds.jobCardId })
    .from(jobHolds)
    .where(
      and(
        inArray(jobHolds.jobCardId, jobCardIds),
        eq(jobHolds.reason, 'parts'),
        isNull(jobHolds.releasedAt),
        isNull(jobHolds.deletedAt),
      ),
    )
}

/** A released photo: one taken when a finding was found, on a finding an
 *  advisor released to the customer. RLS holds the release (0131) and the
 *  fleet (0228); this says it again for the planner. */
const releasedPhoto = and(
  eq(inspectionMedia.kind, 'photo'),
  eq(inspectionMedia.stage, 'before'),
  isNull(inspectionMedia.deletedAt),
  isNull(inspectionFindings.deletedAt),
  ne(inspectionFindings.severity, 'na'),
  inArray(inspectionFindings.reviewStatus, [...CUSTOMER_VISIBLE_REVIEW_STATUSES]),
)

export function listReleasedPhotos(tx: Tx, jobCardIds: string[]) {
  return tx
    .select({ id: inspectionMedia.id, jobCardId: inspectionMedia.jobCardId })
    .from(inspectionMedia)
    .innerJoin(inspectionFindings, eq(inspectionFindings.id, inspectionMedia.findingId))
    .where(and(inArray(inspectionMedia.jobCardId, jobCardIds), releasedPhoto))
    .orderBy(asc(inspectionMedia.createdAt), asc(inspectionMedia.id))
}

/** Where one released photo of the fleet's cars is stored. */
export async function findReleasedPhoto(tx: Tx, fleetId: string, mediaId: string) {
  const [row] = await tx
    .select({
      storageKey: inspectionMedia.storageKey,
      orgId: inspectionMedia.orgId,
      mimeType: inspectionMedia.mimeType,
    })
    .from(inspectionMedia)
    .innerJoin(inspectionFindings, eq(inspectionFindings.id, inspectionMedia.findingId))
    .innerJoin(jobCards, eq(jobCards.id, inspectionMedia.jobCardId))
    .where(
      and(eq(inspectionMedia.id, mediaId), releasedPhoto, inArray(jobCards.customerId, fleetCustomerIds(tx, fleetId))),
    )
    .limit(1)
  return row
}

/** The fleet's issued invoices with something left to pay, oldest due first. */
export function listUnpaidInvoices(tx: Tx, fleetId: string) {
  const balance = sql<string>`${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas}`
  return tx
    .select({
      id: invoices.id,
      code: invoices.code,
      customerName: invoices.customerName,
      dueDate: invoices.dueDate,
      balance,
    })
    .from(invoices)
    .where(
      and(
        isNull(invoices.deletedAt),
        notInArray(invoices.status, [...HIDDEN_INVOICE_STATUSES]),
        sql`${balance} > 0`,
        inArray(invoices.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
    .orderBy(asc(invoices.dueDate), asc(invoices.code))
}

/** The fleet's bookings from `from` on, in the order they happen. */
export function listComingBookings(tx: Tx, fleetId: string, from: string) {
  return tx
    .select({
      id: appointments.id,
      date: appointments.scheduledDate,
      vehicleLabel: appointments.vehicleLabel,
      plate: appointments.plate,
      startMinute: appointments.startMinute,
      serviceLabel: appointments.serviceLabel,
    })
    .from(appointments)
    .where(
      and(
        isNull(appointments.deletedAt),
        inArray(appointments.status, [...COMING_BOOKING_STATUSES]),
        gte(appointments.scheduledDate, from),
        inArray(appointments.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
    .orderBy(asc(appointments.scheduledDate), asc(appointments.startMinute), asc(appointments.id))
}

export function listEstimateLines(tx: Tx, estimateIds: string[]) {
  return tx
    .select()
    .from(estimateLines)
    .where(and(inArray(estimateLines.estimateId, estimateIds), isNull(estimateLines.deletedAt)))
    .orderBy(estimateLines.sort)
}

/** The fleet's vehicles still in the workshop, newest job first. */
export function listLiveJobs(tx: Tx, fleetId: string) {
  return tx
    .select({
      id: jobCards.id,
      vehicleId: jobCards.vehicleId,
      vehicleLabel: jobCards.vehicleLabel,
      plate: vehicles.plate,
      customerName: jobCards.customerName,
      complaint: jobCards.complaint,
      status: jobCards.status,
      stage: jobCards.stage,
      promisedAt: jobCards.promisedAt,
    })
    .from(jobCards)
    .leftJoin(vehicles, eq(vehicles.id, jobCards.vehicleId))
    .where(
      and(
        isNull(jobCards.deletedAt),
        inArray(jobCards.status, [...LIVE_JOB_STATUSES]),
        inArray(jobCards.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
    .orderBy(desc(jobCards.createdAt))
}

/* ─────────────────────────────────────────────────────────────── decide */

/** One of the fleet's customers' estimates by id. */
export async function findFleetEstimate(tx: Tx, fleetId: string, estimateId: string): Promise<EstimateRow | undefined> {
  const [estimate] = await tx
    .select()
    .from(estimates)
    .where(
      and(
        eq(estimates.id, estimateId),
        isNull(estimates.deletedAt),
        inArray(estimates.customerId, fleetCustomerIds(tx, fleetId)),
      ),
    )
    .limit(1)
  return estimate
}

/** The decision of one of these kinds already on this estimate, if any. */
export async function findDecisionOfKinds(
  tx: Tx,
  estimateId: string,
  kinds: readonly FleetPortalDecisionKind[],
): Promise<DecisionRow | undefined> {
  const [row] = await tx
    .select()
    .from(fleetEstimateDecisions)
    .where(
      and(
        eq(fleetEstimateDecisions.estimateId, estimateId),
        inArray(fleetEstimateDecisions.decision, [...kinds]),
        isNull(fleetEstimateDecisions.deletedAt),
      ),
    )
    .limit(1)
  return row
}

/** Inserts a decision; `undefined` when the unique index of `drizzle/0163`
 *  already holds a final decision for the estimate. */
export async function insertDecisionIfAbsent(
  tx: Tx,
  values: typeof fleetEstimateDecisions.$inferInsert,
): Promise<DecisionRow | undefined> {
  const inserted = await tx.insert(fleetEstimateDecisions).values(values).onConflictDoNothing().returning()
  return inserted[0]
}

/* ───────────────────────────────────────────── the workshop's answer */

/** An estimate as the calling staff member's own scope sees it. */
export async function findStaffEstimate(tx: Tx, estimateId: string) {
  const [row] = await tx
    .select({
      id: estimates.id,
      code: estimates.code,
      status: estimates.status,
      totalHalalas: estimates.totalHalalas,
      customerId: estimates.customerId,
      jobCardId: estimates.jobCardId,
    })
    .from(estimates)
    .where(and(eq(estimates.id, estimateId), isNull(estimates.deletedAt)))
    .limit(1)
  return row
}

/** The fleet a customer belongs to, and whether anybody manages it here. */
export async function findCustomerFleet(tx: Tx, orgId: string, customerId: string) {
  const [row] = await tx
    .select({
      id: fleets.id,
      name: fleets.name,
      autoApprovalLimitHalalas: fleets.autoApprovalLimitHalalas,
      managed: sql<boolean>`exists (
        select 1 from ${customers} m
         where m.org_id = ${fleets.orgId} and m.fleet_id = ${fleets.id}
           and m.fleet_portal_manager and m.deleted_at is null)`,
    })
    .from(fleets)
    .innerJoin(customers, and(eq(customers.orgId, fleets.orgId), eq(customers.fleetId, fleets.id)))
    .where(and(eq(fleets.orgId, orgId), eq(customers.id, customerId), isNull(fleets.deletedAt)))
    .limit(1)
  return row
}

/** Everything the fleet said about one estimate, oldest first. */
export function listDecisionsForEstimate(tx: Tx, estimateId: string): Promise<DecisionRow[]> {
  return tx
    .select()
    .from(fleetEstimateDecisions)
    .where(and(eq(fleetEstimateDecisions.estimateId, estimateId), isNull(fleetEstimateDecisions.deletedAt)))
    .orderBy(asc(fleetEstimateDecisions.decidedAt), asc(fleetEstimateDecisions.id))
}

export async function findQuestion(tx: Tx, estimateId: string, questionId: string): Promise<DecisionRow | undefined> {
  const [row] = await tx
    .select()
    .from(fleetEstimateDecisions)
    .where(
      and(
        eq(fleetEstimateDecisions.id, questionId),
        eq(fleetEstimateDecisions.estimateId, estimateId),
        eq(fleetEstimateDecisions.decision, 'question'),
        isNull(fleetEstimateDecisions.deletedAt),
      ),
    )
    .limit(1)
  return row
}

/** Writes the answer; `undefined` when the question already has one. */
export async function answerQuestionOnce(
  tx: Tx,
  questionId: string,
  answer: string,
  userId: string,
): Promise<DecisionRow | undefined> {
  const [row] = await tx
    .update(fleetEstimateDecisions)
    .set({ answer, answeredBy: userId, answeredAt: sql`now()`, updatedBy: userId, updatedAt: sql`now()` })
    .where(and(eq(fleetEstimateDecisions.id, questionId), isNull(fleetEstimateDecisions.answeredAt)))
    .returning()
  return row
}

export function listUserNames(tx: Tx, orgId: string, userIds: string[]) {
  return tx
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.orgId, orgId), inArray(users.id, userIds)))
}

/** The customer a question's author signs in as, while they still manage the
 *  fleet, and the language they chose. */
export async function findAsker(tx: Tx, orgId: string, userId: string, fleetId: string) {
  const [row] = await tx
    .select({ id: customers.id, language: portalContactPrefs.preferredLanguage })
    .from(users)
    .innerJoin(customers, and(eq(customers.orgId, users.orgId), eq(customers.id, users.customerId)))
    .leftJoin(portalContactPrefs, and(eq(portalContactPrefs.userId, users.id), isNull(portalContactPrefs.deletedAt)))
    .where(
      and(
        eq(users.orgId, orgId),
        eq(users.id, userId),
        eq(customers.fleetId, fleetId),
        eq(customers.fleetPortalManager, true),
        isNull(customers.deletedAt),
      ),
    )
    .limit(1)
  return row
}

/* ───────────────────────────────────────────────────────────── settings */

export async function findFleetSettings(tx: Tx, fleetId: string) {
  const [fleet] = await tx
    .select({
      id: fleets.id,
      monthlyBudgetHalalas: fleets.monthlyBudgetHalalas,
      autoApprovalLimitHalalas: fleets.autoApprovalLimitHalalas,
    })
    .from(fleets)
    .where(and(eq(fleets.id, fleetId), isNull(fleets.deletedAt)))
    .limit(1)
  return fleet
}

export function listManagerIds(tx: Tx, fleetId: string) {
  return tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.fleetId, fleetId), eq(customers.fleetPortalManager, true), isNull(customers.deletedAt)))
}

/** Which of these customer ids are live customers of the fleet. */
export function listFleetMembersAmong(tx: Tx, fleetId: string, customerIds: string[]) {
  return tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.fleetId, fleetId), isNull(customers.deletedAt), inArray(customers.id, customerIds)))
}

export async function updateFleetLimits(
  tx: Tx,
  fleetId: string,
  values: { monthlyBudgetHalalas?: number | null; autoApprovalLimitHalalas?: number | null; updatedBy: string },
): Promise<void> {
  await tx.update(fleets).set(values).where(eq(fleets.id, fleetId))
}

/** Clears the manager flag from everyone on the fleet who holds it. */
export async function demoteAllManagers(tx: Tx, fleetId: string, updatedBy: string): Promise<void> {
  await tx
    .update(customers)
    .set({ fleetPortalManager: false, updatedBy })
    .where(and(eq(customers.fleetId, fleetId), eq(customers.fleetPortalManager, true)))
}

export async function promoteManagers(tx: Tx, fleetId: string, customerIds: string[], updatedBy: string): Promise<void> {
  await tx
    .update(customers)
    .set({ fleetPortalManager: true, updatedBy })
    .where(and(eq(customers.fleetId, fleetId), inArray(customers.id, customerIds)))
}

export async function demoteManager(tx: Tx, fleetId: string, customerId: string, updatedBy: string): Promise<void> {
  await tx
    .update(customers)
    .set({ fleetPortalManager: false, updatedBy })
    .where(and(eq(customers.fleetId, fleetId), eq(customers.id, customerId)))
}

/** Everything the fleet has decided, newest first. */
export function listFleetDecisions(tx: Tx, fleetId: string): Promise<DecisionRow[]> {
  return tx
    .select()
    .from(fleetEstimateDecisions)
    .where(and(eq(fleetEstimateDecisions.fleetId, fleetId), isNull(fleetEstimateDecisions.deletedAt)))
    .orderBy(desc(fleetEstimateDecisions.decidedAt))
}
