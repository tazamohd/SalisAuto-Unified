/** The fleet manager's portal (C5, F1–F3). Every function takes the caller's
 *  fleet, already resolved through `app_fleet()` (`callerFleet`), and runs its
 *  reads under the system's context filtered to that fleet: a row of another
 *  fleet is never read, and an id that belongs to one answers 404. */
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type {
  ApprovalChannel,
  FleetApprovalDecision,
  FleetApprovalDetail,
  FleetApprovalKind,
  FleetApprovalQueueItem,
  FleetApprovalResult,
  FleetCheckInView,
  FleetDisputeCreate,
  FleetGarage,
  FleetHistoryEntry,
  FleetPaymentNoticeCreate,
  FleetPaymentNoticeView,
  FleetPortalHome,
  FleetPortalTerms,
  FleetPortalTermsView,
  FleetRegisterVehicle,
  FleetServiceRequestCreate,
  FleetServiceRequestView,
  FleetStatementInvoice,
  FleetStatementSummary,
  FleetStatementView,
  FleetVehicleInService,
  FleetVehicleStage,
  FleetWalkInDecision,
  InvoiceDisputeView,
  LineType,
  PayerDecision,
} from '@salis/contract'
import {
  billingStatusOf,
  canCancelServiceRequest,
  fleetAutoApproval,
  fleetLineSplit,
  fleetPaymentAmount,
  overdueOf,
  planFleetDecision,
  supplementReminderDue,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import {
  branches,
  creditNotes,
  customers,
  estimateApprovals,
  estimateVersions,
  fleetJobDetails,
  fleetPaymentNotices,
  fleets,
  fleetServiceRequests,
  fleetStatements,
  invoiceDisputes,
  invoices,
  jobCards,
  jobPartRequests,
  partners,
  users,
  vehicles,
} from '../../db/schema'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import { paymentRail } from '../../gov/ports/payment-rails'
import { decideLines, loadVersion, requestRevision } from '../jobcore/versions'
import { fleetError, hashPickupCode, iso, payerVisibleInvoice, today, type FleetRow } from './common'

type Meta = Partial<RequestMeta>
type JobRow = typeof jobCards.$inferSelect

/* ── shared reads ── */

export async function branchNames(tx: Tx): Promise<Map<string, { name: string; nameAr: string | null }>> {
  const rows = await tx.select({ id: branches.id, name: branches.name, nameAr: branches.nameAr }).from(branches).where(isNull(branches.deletedAt))
  return new Map(rows.map((r) => [r.id, { name: r.name, nameAr: r.nameAr ?? null }]))
}

const garageOf = (names: Map<string, { name: string }>, branchId: string | null) => (branchId ? (names.get(branchId)?.name ?? '') : '')

/** The fleet's job cards: payer `fleet`, billed to the fleet's partner. */
export async function jobsOfFleet(tx: Tx, fleet: FleetRow, live = true): Promise<JobRow[]> {
  if (!fleet.partnerId) return []
  return tx
    .select()
    .from(jobCards)
    .where(
      and(
        eq(jobCards.payerType, 'fleet'),
        eq(jobCards.payerPartnerId, fleet.partnerId),
        isNull(jobCards.deletedAt),
        live ? ne(jobCards.stage, 'closed') : undefined,
        live ? ne(jobCards.status, 'cancelled') : undefined,
      ),
    )
    .orderBy(desc(jobCards.createdAt))
}

async function jobOfFleet(tx: Tx, fleet: FleetRow, jobCardId: string): Promise<JobRow> {
  if (!fleet.partnerId) throw notFound('Job card')
  const [job] = await tx
    .select()
    .from(jobCards)
    .where(and(eq(jobCards.id, jobCardId), eq(jobCards.payerPartnerId, fleet.partnerId), isNull(jobCards.deletedAt)))
    .limit(1)
  if (!job) throw notFound('Job card')
  return job
}

async function plateOf(tx: Tx, vehicleId: string | null): Promise<string> {
  if (!vehicleId) return ''
  const [v] = await tx.select({ plate: vehicles.plate }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1)
  return v?.plate ?? ''
}

async function platesOf(tx: Tx, ids: (string | null)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((i): i is string => Boolean(i)))]
  if (wanted.length === 0) return new Map()
  const rows = await tx.select({ id: vehicles.id, plate: vehicles.plate }).from(vehicles).where(inArray(vehicles.id, wanted))
  return new Map(rows.map((r) => [r.id, r.plate]))
}

/** The sent versions waiting for the fleet, on the given jobs. */
async function sentVersionsOf(tx: Tx, jobIds: string[]) {
  if (jobIds.length === 0) return []
  return tx
    .select()
    .from(estimateVersions)
    .where(and(inArray(estimateVersions.jobCardId, jobIds), eq(estimateVersions.status, 'sent'), isNull(estimateVersions.deletedAt)))
    .orderBy(asc(estimateVersions.sentAt))
}

/** What the fleet owes now: every issued, uncancelled invoice of its partner. */
async function owedOf(tx: Tx, partner: { customerId: string | null } | null): Promise<number> {
  if (!partner?.customerId) return 0
  const [row] = await tx
    .select({ owed: sql<string>`coalesce(sum(${invoices.totalHalalas} - ${invoices.paidHalalas} - ${invoices.creditAppliedHalalas}), 0)` })
    .from(invoices)
    .where(
      and(
        eq(invoices.customerId, partner.customerId),
        isNull(invoices.deletedAt),
        sql`${invoices.issuedAt} is not null`,
        sql`${invoices.status} <> 'cancelled'`,
        payerVisibleInvoice(),
      ),
    )
  return Number(row?.owed ?? 0)
}

async function partnerOf(tx: Tx, fleet: FleetRow) {
  if (!fleet.partnerId) return null
  const [p] = await tx.select().from(partners).where(eq(partners.id, fleet.partnerId)).limit(1)
  return p ?? null
}

/* ── F1 home ── */

function stageOf(job: JobRow, walkIn: string | null, awaiting: boolean, waitingPart: boolean): FleetVehicleStage {
  if (walkIn === 'awaiting_fleet_confirmation') return 'awaiting_fleet_confirmation'
  if (awaiting) return 'awaiting_approval'
  if (job.stage === 'repair') return waitingPart ? 'waiting_part' : 'in_repair'
  if (job.stage === 'qc') return 'qc'
  if (job.stage === 'delivery' || job.stage === 'invoiced') return 'ready_for_pickup'
  return 'checked_in'
}

export async function portalHome(tx: Tx, fleet: FleetRow): Promise<FleetPortalHome> {
  const jobs = await jobsOfFleet(tx, fleet)
  const ids = jobs.map((j) => j.id)
  const names = await branchNames(tx)
  const plates = await platesOf(tx, jobs.map((j) => j.vehicleId))
  const details = ids.length
    ? await tx.select().from(fleetJobDetails).where(and(inArray(fleetJobDetails.jobCardId, ids), isNull(fleetJobDetails.deletedAt)))
    : []
  const walkInOf = new Map(details.map((d) => [d.jobCardId, d]))
  const sent = await sentVersionsOf(tx, ids)
  const sentOf = new Map<string, string>()
  for (const v of sent) if (v.jobCardId && !sentOf.has(v.jobCardId)) sentOf.set(v.jobCardId, v.id)
  const waiting = ids.length
    ? await tx
        .select({ jobCardId: jobPartRequests.jobCardId })
        .from(jobPartRequests)
        .where(and(inArray(jobPartRequests.jobCardId, ids), inArray(jobPartRequests.status, ['requested', 'approved']), isNull(jobPartRequests.deletedAt)))
    : []
  const waitingSet = new Set(waiting.map((w) => w.jobCardId))

  const vehiclesInService: FleetVehicleInService[] = jobs.map((job) => {
    const walkIn = walkInOf.get(job.id)?.walkInStatus ?? null
    const stage = stageOf(job, walkIn, sentOf.has(job.id), waitingSet.has(job.id))
    const action: FleetVehicleInService['action'] =
      stage === 'awaiting_fleet_confirmation' ? 'confirm_walk_in' : stage === 'awaiting_approval' ? 'review_approval' : stage === 'ready_for_pickup' ? 'pickup' : null
    return {
      jobCardId: job.id,
      jobCode: job.code,
      plate: plates.get(job.vehicleId ?? '') ?? '',
      vehicleLabel: job.vehicleLabel,
      branchId: job.branchId ?? '',
      garageName: garageOf(names, job.branchId),
      stage,
      action,
      versionId: action === 'review_approval' ? (sentOf.get(job.id) ?? null) : null,
    }
  }).filter((v) => v.branchId !== '')
  const counts = new Map<string, number>()
  for (const v of vehiclesInService) counts.set(v.branchId, (counts.get(v.branchId) ?? 0) + 1)
  const partner = await partnerOf(tx, fleet)
  return {
    fleet: { id: fleet.id, name: fleet.name },
    kpis: {
      inGarage: vehiclesInService.length,
      awaitingApproval: vehiclesInService.filter((v) => v.stage === 'awaiting_approval').length,
      readyForPickup: vehiclesInService.filter((v) => v.stage === 'ready_for_pickup').length,
      owedHalalas: await owedOf(tx, partner),
      creditLimitHalalas: partner?.creditLimitHalalas ?? null,
    },
    vehicles: vehiclesInService,
    garages: [...counts.entries()].map(([branchId, count]) => ({ branchId, name: garageOf(names, branchId), count })),
    walkIns: details
      .filter((d) => d.walkInStatus !== null)
      .map((d) => {
        const job = jobs.find((j) => j.id === d.jobCardId)!
        return {
          jobCardId: d.jobCardId,
          jobCode: job.code,
          plate: plates.get(job.vehicleId ?? '') ?? '',
          vehicleLabel: job.vehicleLabel,
          garageName: garageOf(names, job.branchId),
          arrivedAt: iso(d.createdAt) as string,
          status: d.walkInStatus as FleetPortalHome['walkIns'][number]['status'],
        }
      }),
  }
}

/** The fleet register: vehicles whose owner of record is on the fleet. */
export async function registerVehicles(tx: Tx, fleet: FleetRow): Promise<FleetRegisterVehicle[]> {
  const rows = await tx
    .select({ id: vehicles.id, plate: vehicles.plate, label: vehicles.makeModel, vin: vehicles.vin })
    .from(vehicles)
    .innerJoin(customers, eq(customers.id, vehicles.customerId))
    .where(and(eq(customers.fleetId, fleet.id), isNull(vehicles.deletedAt), isNull(customers.deletedAt)))
    .orderBy(asc(vehicles.plate))
  return rows.map((r) => ({ vehicleId: r.id, plate: r.plate, vehicleLabel: r.label, vin: r.vin ?? null }))
}

export async function garages(tx: Tx): Promise<FleetGarage[]> {
  const rows = await tx.select({ id: branches.id, name: branches.name, nameAr: branches.nameAr }).from(branches).where(isNull(branches.deletedAt)).orderBy(asc(branches.name))
  return rows.map((r) => ({ branchId: r.id, name: r.name, nameAr: r.nameAr ?? null }))
}

/* ── F1 service requests ── */

type RequestRow = typeof fleetServiceRequests.$inferSelect

async function requestView(tx: Tx, row: RequestRow): Promise<FleetServiceRequestView> {
  const [v] = await tx.select({ plate: vehicles.plate, label: vehicles.makeModel }).from(vehicles).where(eq(vehicles.id, row.vehicleId)).limit(1)
  const names = await branchNames(tx)
  return {
    id: row.id,
    code: row.code,
    vehicleId: row.vehicleId,
    plate: v?.plate ?? '',
    vehicleLabel: v?.label ?? '',
    branchId: row.branchId ?? '',
    garageName: garageOf(names, row.branchId),
    serviceType: row.serviceType as FleetServiceRequestView['serviceType'],
    complaint: row.complaint,
    preferredDate: String(row.preferredDate),
    poNumber: row.poNumber ?? null,
    driverName: row.driverName,
    status: row.status as FleetServiceRequestView['status'],
    jobCardId: row.jobCardId ?? null,
    cancellable: canCancelServiceRequest(row.status as FleetServiceRequestView['status']),
    createdAt: iso(row.createdAt) as string,
    cancelledAt: iso(row.cancelledAt),
  }
}

export async function createServiceRequest(
  tx: Tx,
  principal: Principal,
  fleet: FleetRow,
  body: FleetServiceRequestCreate,
  meta: Meta,
): Promise<FleetServiceRequestView> {
  const onFleet = (await registerVehicles(tx, fleet)).some((v) => v.vehicleId === body.vehicleId)
  if (!onFleet) throw fleetError('not_found', 'vehicleNotOnFleet', 'vehicleId')
  const [branch] = await tx.select({ id: branches.id }).from(branches).where(and(eq(branches.id, body.branchId), isNull(branches.deletedAt))).limit(1)
  if (!branch) throw notFound('Branch')
  if (fleet.poRequired && !body.poNumber) throw fleetError('rule_violated', 'poRequired', 'poNumber')
  const id = ulid()
  const [row] = await tx
    .insert(fleetServiceRequests)
    .values({
      id,
      orgId: principal.orgId,
      branchId: body.branchId,
      code: await nextDocumentCode(tx, 'REQ', { yearly: true }),
      fleetId: fleet.id,
      vehicleId: body.vehicleId,
      serviceType: body.serviceType,
      complaint: body.complaint,
      preferredDate: body.preferredDate,
      poNumber: body.poNumber ?? null,
      driverName: body.driverName,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'fleet_service_request', entityId: id, after: row, ...meta })
  return requestView(tx, row!)
}

export async function listServiceRequests(tx: Tx, fleet: FleetRow, status?: string): Promise<FleetServiceRequestView[]> {
  const rows = await tx
    .select()
    .from(fleetServiceRequests)
    .where(
      and(
        eq(fleetServiceRequests.fleetId, fleet.id),
        isNull(fleetServiceRequests.deletedAt),
        status ? eq(fleetServiceRequests.status, status) : undefined,
      ),
    )
    .orderBy(desc(fleetServiceRequests.createdAt))
  const out: FleetServiceRequestView[] = []
  for (const r of rows) out.push(await requestView(tx, r))
  return out
}

export async function cancelServiceRequest(
  tx: Tx,
  principal: Principal,
  fleet: FleetRow,
  id: string,
  reason: string | undefined,
  meta: Meta,
): Promise<FleetServiceRequestView> {
  const [row] = await tx
    .select()
    .from(fleetServiceRequests)
    .where(and(eq(fleetServiceRequests.id, id), eq(fleetServiceRequests.fleetId, fleet.id), isNull(fleetServiceRequests.deletedAt)))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Service request')
  if (!canCancelServiceRequest(row.status as 'requested')) throw fleetError('conflict', 'requestNotCancellable', 'status')
  const [after] = await tx
    .update(fleetServiceRequests)
    .set({ status: 'cancelled', cancelledAt: sql`now()`, cancelReason: reason ?? null, updatedBy: principal.userId })
    .where(eq(fleetServiceRequests.id, row.id))
    .returning()
  await writeAudit(tx, { actor: principal, action: 'cancel', entity: 'fleet_service_request', entityId: row.id, before: row, after, ...meta })
  return requestView(tx, after!)
}

/* ── F1 walk-in ── */

export async function decideWalkIn(
  tx: Tx,
  principal: Principal,
  fleet: FleetRow,
  jobCardId: string,
  body: FleetWalkInDecision,
  meta: Meta,
): Promise<FleetCheckInView> {
  const [details] = await tx
    .select()
    .from(fleetJobDetails)
    .where(and(eq(fleetJobDetails.jobCardId, jobCardId), eq(fleetJobDetails.fleetId, fleet.id), isNull(fleetJobDetails.deletedAt)))
    .limit(1)
    .for('update')
  if (!details || details.walkInStatus === null) throw notFound('Walk-in')
  if (details.walkInStatus !== 'awaiting_fleet_confirmation') throw fleetError('conflict', 'walkInDecided', 'decision')
  const po = body.poNumber ?? details.poNumber ?? null
  if (body.decision === 'confirm' && fleet.poRequired && !po) throw fleetError('rule_violated', 'poRequired', 'poNumber')
  const status = body.decision === 'confirm' ? 'confirmed' : 'declined'
  await tx
    .update(fleetJobDetails)
    .set({
      walkInStatus: status,
      walkInDecidedBy: principal.userId,
      walkInDecidedAt: sql`now()`,
      walkInNote: body.note ?? null,
      poNumber: po,
      updatedBy: principal.userId,
    })
    .where(eq(fleetJobDetails.id, details.id))
  const job = await jobOfFleet(tx, fleet, jobCardId)
  if (status === 'declined') {
    /* Declined: the car is the driver's own business — the card goes retail
     * before anything was estimated for the fleet. */
    await tx
      .update(jobCards)
      .set({ payerType: 'retail', payerPartnerId: null, awaitingFleetConfirmation: false, updatedBy: principal.userId })
      .where(eq(jobCards.id, job.id))
  }
  await writeAudit(tx, {
    actor: principal,
    action: status === 'confirmed' ? 'approve' : 'decline',
    entity: 'job_card',
    entityId: job.id,
    after: { kind: 'fleet_walk_in_decision', decision: status, poNumber: po, note: body.note ?? null },
    ...meta,
  })
  return {
    jobCardId: job.id,
    jobCode: job.code,
    status: status === 'confirmed' ? 'checked_in' : 'retail',
    serviceRequestId: null,
    fleetId: status === 'confirmed' ? fleet.id : null,
    fleetNotified: false,
  }
}

/* ── F2 approvals ── */

type VersionRow = typeof estimateVersions.$inferSelect

function queueItem(
  version: VersionRow,
  job: JobRow,
  plate: string,
  garageName: string,
  fleet: FleetRow,
  totalHalalas: number,
  now: Date,
): FleetApprovalQueueItem {
  const auto = fleetAutoApproval({
    supplementary: version.supplementary,
    totalInclVatHalalas: totalHalalas,
    autoApprovalLimitHalalas: fleet.autoApprovalEnabled ? (fleet.autoApprovalLimitHalalas ?? null) : null,
  })
  const sentAt = iso(version.sentAt ?? version.createdAt) as string
  return {
    versionId: version.id,
    estimateId: version.estimateId,
    jobCardId: job.id,
    jobCode: job.code,
    plate,
    vehicleLabel: job.vehicleLabel,
    garageName,
    kind: version.supplementary ? 'supplement' : 'estimate',
    versionNo: version.versionNo,
    totalHalalas,
    aboveLimit: auto !== 'auto_approved',
    sentAt,
    reminderDue: version.supplementary && supplementReminderDue(sentAt, now),
  }
}

export async function approvalQueue(tx: Tx, fleet: FleetRow, kind?: FleetApprovalKind): Promise<FleetApprovalQueueItem[]> {
  const jobs = await jobsOfFleet(tx, fleet)
  const byId = new Map(jobs.map((j) => [j.id, j]))
  const names = await branchNames(tx)
  const plates = await platesOf(tx, jobs.map((j) => j.vehicleId))
  const now = new Date()
  const out: FleetApprovalQueueItem[] = []
  for (const v of await sentVersionsOf(tx, jobs.map((j) => j.id))) {
    const job = byId.get(v.jobCardId as string)!
    const loaded = await loadVersion(tx, v.id)
    const item = queueItem(v, job, plates.get(job.vehicleId ?? '') ?? '', garageOf(names, job.branchId), fleet, loaded.totals.requested.totalHalalas, now)
    if (!kind || item.kind === kind) out.push(item)
  }
  return out
}

async function versionOfFleet(tx: Tx, fleet: FleetRow, versionId: string, forUpdate = false): Promise<{ version: VersionRow; job: JobRow }> {
  const q = tx.select().from(estimateVersions).where(and(eq(estimateVersions.id, versionId), isNull(estimateVersions.deletedAt))).limit(1)
  const [version] = forUpdate ? await q.for('update') : await q
  if (!version?.jobCardId) throw notFound('Estimate version')
  const job = await jobOfFleet(tx, fleet, version.jobCardId).catch(() => {
    throw notFound('Estimate version')
  })
  if (job.payerType !== 'fleet') throw notFound('Estimate version')
  return { version, job }
}

async function historyOf(tx: Tx, estimateId: string): Promise<FleetHistoryEntry[]> {
  const versions = await tx
    .select()
    .from(estimateVersions)
    .where(and(eq(estimateVersions.estimateId, estimateId), isNull(estimateVersions.deletedAt)))
    .orderBy(asc(estimateVersions.versionNo))
  const ids = versions.map((v) => v.id)
  const approvals = ids.length
    ? await tx.select().from(estimateApprovals).where(and(inArray(estimateApprovals.versionId, ids), isNull(estimateApprovals.deletedAt))).orderBy(asc(estimateApprovals.at))
    : []
  const userIds = [...new Set(approvals.map((a) => a.userId))]
  const people = userIds.length ? await tx.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, userIds)) : []
  const nameOf = new Map(people.map((p) => [p.id, p.name]))
  const out: FleetHistoryEntry[] = []
  for (const v of versions) {
    if (v.versionNo > 1 && !v.supplementary) {
      out.push({ at: iso(v.createdAt) as string, action: 'new_version', versionNo: v.versionNo, actorName: null, channel: null, note: v.note ?? null })
    }
    if (v.sentAt) {
      out.push({ at: iso(v.sentAt) as string, action: v.supplementary ? 'supplement_sent' : 'sent', versionNo: v.versionNo, actorName: null, channel: null, note: null })
    }
    const lines = (await loadVersion(tx, v.id)).lines
    for (const a of approvals.filter((x) => x.versionId === v.id)) {
      const decided = lines.filter((l) => a.lineIds.includes(l.id))
      const allRejected = decided.length > 0 && decided.every((l) => l.decision === 'rejected')
      out.push({
        at: iso(a.at) as string,
        action: a.channel === 'auto' ? 'auto_approved' : allRejected ? 'rejected' : 'approved',
        versionNo: v.versionNo,
        actorName: nameOf.get(a.userId) ?? null,
        channel: a.channel as ApprovalChannel,
        note: a.note ?? null,
      })
    }
    if (v.status === 'revision_requested' || (v.status === 'superseded' && !v.decidedAt && v.sentAt)) {
      out.push({ at: iso(v.updatedAt) as string, action: 'revision_requested', versionNo: v.versionNo, actorName: null, channel: 'portal', note: null })
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at))
}

export async function approvalDetail(tx: Tx, fleet: FleetRow, versionId: string): Promise<FleetApprovalDetail> {
  const { version, job } = await versionOfFleet(tx, fleet, versionId)
  const loaded = await loadVersion(tx, version.id)
  const names = await branchNames(tx)
  const item = queueItem(version, job, await plateOf(tx, job.vehicleId), garageOf(names, job.branchId), fleet, loaded.totals.requested.totalHalalas, new Date())
  const siblings = await tx
    .select({ id: estimateVersions.id, versionNo: estimateVersions.versionNo, status: estimateVersions.status, supplementary: estimateVersions.supplementary })
    .from(estimateVersions)
    .where(and(eq(estimateVersions.estimateId, version.estimateId), isNull(estimateVersions.deletedAt)))
    .orderBy(asc(estimateVersions.versionNo))
  return {
    item,
    garageNote: version.note ?? null,
    lines: loaded.lines
      .filter((l) => !l.rework)
      .map((l) => ({
        lineId: l.id,
        description: l.description,
        descriptionAr: l.descriptionAr,
        type: l.type as LineType,
        qty: l.qty,
        ...fleetLineSplit({ type: l.type as LineType, qty: l.qty, unitHalalas: l.unitHalalas }),
        photoMediaIds: [],
        recommended: l.recommendNextVisit,
        decision: l.decision,
        reason: l.reason,
      })),
    totals: loaded.totals,
    autoApprovalLimitHalalas: fleet.autoApprovalEnabled ? (fleet.autoApprovalLimitHalalas ?? null) : null,
    versions: siblings.map((s) => ({ versionId: s.id, versionNo: s.versionNo, status: s.status as FleetApprovalDetail['versions'][number]['status'], supplementary: s.supplementary })),
    history: await historyOf(tx, version.estimateId),
  }
}

export async function decideApproval(
  tx: Tx,
  principal: Principal,
  fleet: FleetRow,
  versionId: string,
  body: FleetApprovalDecision,
  meta: Meta,
): Promise<FleetApprovalResult> {
  const { version } = await versionOfFleet(tx, fleet, versionId, true)
  const current = await loadVersion(tx, version.id)
  const facts = current.lines.map((l) => ({
    id: l.id,
    type: l.type as LineType,
    qty: l.qty,
    unitHalalas: l.unitHalalas,
    decision: l.decision as PayerDecision,
    rework: l.rework,
  }))
  const result = (v: typeof current, replayed: boolean): FleetApprovalResult => ({
    versionId: v.id,
    action: body.action,
    decidedAt: v.decidedAt ?? iso(new Date()) as string,
    approvedLineIds: v.lines.filter((l) => !l.rework && (l.decision === 'approved' || l.decision === 'adjusted')).map((l) => l.id),
    rejectedLineIds: v.lines.filter((l) => !l.rework && l.decision === 'rejected').map((l) => l.id),
    totals: v.totals,
    replayed,
  })

  if (version.status !== 'sent') {
    /* The same decision arriving again (a double tap, a retried request)
     * answers what was recorded; anything else is not the fleet's to make. */
    const live = current.lines.filter((l) => !l.rework)
    const approved = new Set(live.filter((l) => l.decision === 'approved').map((l) => l.id))
    const same =
      (body.action === 'ask_revision' && version.status === 'revision_requested') ||
      (body.action === 'reject_all' && version.status === 'decided' && approved.size === 0) ||
      (body.action === 'approve_selected' &&
        version.status === 'decided' &&
        approved.size === body.lineIds.length &&
        body.lineIds.every((id) => approved.has(id)))
    if (same) return result(current, true)
    throw fleetError('conflict', 'versionNotAwaiting', 'versionId')
  }

  if (body.action === 'ask_revision') {
    const after = await requestRevision(tx, principal, version.id, body.note as string, meta)
    return result(after, false)
  }
  const plan = planFleetDecision(facts, body.action, body.lineIds)
  if (!plan) throw fleetError('rule_violated', 'lineNotInVersion', 'lineIds')
  if (plan.approve.length === 0 && plan.reject.length === 0) throw fleetError('conflict', 'versionNotAwaiting', 'versionId')
  const reason = body.note ?? 'Not approved by the fleet'
  const after = await decideLines(
    tx,
    principal,
    version.id,
    {
      decisions: [
        ...plan.approve.map((lineId) => ({ lineId, decision: 'approved' as const })),
        ...plan.reject.map((lineId) => ({
          lineId,
          decision: 'rejected' as const,
          reason,
          recommendNextVisit: body.action === 'approve_selected',
        })),
      ],
    },
    { channel: 'portal', payerFleetId: fleet.id, note: body.note ?? null },
    meta,
  )
  return result(after, false)
}

/* ── settings and pickup code ── */

export async function termsView(tx: Tx, fleet: FleetRow): Promise<FleetPortalTermsView> {
  const [who] = fleet.termsUpdatedBy ? await tx.select({ name: users.name }).from(users).where(eq(users.id, fleet.termsUpdatedBy)).limit(1) : []
  return {
    autoApprovalEnabled: fleet.autoApprovalEnabled,
    autoApprovalLimitHalalas: fleet.autoApprovalLimitHalalas ?? null,
    poRequired: fleet.poRequired,
    pickupCodeSet: Boolean(fleet.pickupCodeHash),
    pickupCodeRotatedAt: iso(fleet.pickupCodeRotatedAt),
    updatedBy: who?.name ?? null,
    updatedAt: iso(fleet.termsUpdatedAt),
  }
}

async function reloadFleet(tx: Tx, id: string): Promise<FleetRow> {
  const [row] = await tx.select().from(fleets).where(eq(fleets.id, id)).limit(1)
  return row!
}

export async function setTerms(tx: Tx, principal: Principal, fleet: FleetRow, body: FleetPortalTerms, meta: Meta): Promise<FleetPortalTermsView> {
  await tx
    .update(fleets)
    .set({
      autoApprovalEnabled: body.autoApprovalEnabled,
      autoApprovalLimitHalalas: body.autoApprovalLimitHalalas,
      autoApprovalSetBy: body.autoApprovalEnabled ? principal.userId : fleet.autoApprovalSetBy,
      poRequired: body.poRequired,
      termsUpdatedBy: principal.userId,
      termsUpdatedAt: sql`now()`,
      updatedBy: principal.userId,
    })
    .where(eq(fleets.id, fleet.id))
  const after = await reloadFleet(tx, fleet.id)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'fleet',
    entityId: fleet.id,
    before: { autoApprovalEnabled: fleet.autoApprovalEnabled, autoApprovalLimitHalalas: fleet.autoApprovalLimitHalalas, poRequired: fleet.poRequired },
    after: { kind: 'fleet_terms', ...body },
    ...meta,
  })
  return termsView(tx, after)
}

export async function setPickupCode(tx: Tx, principal: Principal, fleet: FleetRow, code: string, meta: Meta): Promise<FleetPortalTermsView> {
  await tx
    .update(fleets)
    .set({ pickupCodeHash: hashPickupCode(code), pickupCodeRotatedAt: sql`now()`, termsUpdatedBy: principal.userId, termsUpdatedAt: sql`now()`, updatedBy: principal.userId })
    .where(eq(fleets.id, fleet.id))
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'fleet',
    entityId: fleet.id,
    after: { kind: 'fleet_pickup_code_rotated' },
    ...meta,
  })
  return termsView(tx, await reloadFleet(tx, fleet.id))
}

/* ── F3 statements ── */

type StatementRow = typeof fleetStatements.$inferSelect

function paymentStatusOf(inv: typeof invoices.$inferSelect, todayIso: string): FleetStatementInvoice['paymentStatus'] {
  const balance = inv.totalHalalas - inv.paidHalalas - inv.creditAppliedHalalas
  if (inv.status === 'credited' || (inv.creditedHalalas > 0 && balance <= 0 && inv.paidHalalas === 0)) return 'credited'
  if (balance <= 0) return 'paid'
  if (String(inv.dueDate) < todayIso) return 'overdue'
  return inv.paidHalalas > 0 ? 'partial' : 'unpaid'
}

export async function statementInvoices(tx: Tx, row: StatementRow): Promise<FleetStatementInvoice[]> {
  const ids = (row.invoiceIds as string[]) ?? []
  if (ids.length === 0) return []
  const rows = await tx.select().from(invoices).where(and(inArray(invoices.id, ids), payerVisibleInvoice())).orderBy(asc(invoices.issuedAt))
  const jobIds = rows.map((r) => r.jobCardId).filter((j): j is string => Boolean(j))
  const jobs = jobIds.length ? await tx.select().from(jobCards).where(inArray(jobCards.id, jobIds)) : []
  const jobOf = new Map(jobs.map((j) => [j.id, j]))
  const plates = await platesOf(tx, rows.map((r) => r.vehicleId))
  const names = await branchNames(tx)
  const cns = await tx.select({ invoiceId: creditNotes.invoiceId, code: creditNotes.code }).from(creditNotes).where(and(inArray(creditNotes.invoiceId, ids), isNull(creditNotes.deletedAt)))
  const disputes = await tx.select().from(invoiceDisputes).where(and(inArray(invoiceDisputes.invoiceId, ids), isNull(invoiceDisputes.deletedAt))).orderBy(desc(invoiceDisputes.createdAt))
  const t = today()
  return rows.map((inv) => {
    const job = inv.jobCardId ? jobOf.get(inv.jobCardId) : undefined
    const dispute = disputes.find((d) => d.invoiceId === inv.id)
    return {
      invoiceId: inv.id,
      code: inv.code,
      issueDate: (iso(inv.issuedAt) ?? iso(inv.createdAt) ?? '').slice(0, 10),
      dueDate: String(inv.dueDate),
      plate: plates.get(inv.vehicleId ?? '') ?? '',
      garageName: garageOf(names, inv.branchId),
      jobCode: job?.code ?? '',
      totalHalalas: inv.totalHalalas,
      balanceHalalas: inv.totalHalalas - inv.paidHalalas - inv.creditAppliedHalalas,
      zatcaStatus: billingStatusOf(inv),
      paymentStatus: paymentStatusOf(inv, t),
      creditNoteCode: cns.find((c) => c.invoiceId === inv.id)?.code ?? null,
      dispute: dispute
        ? {
            id: dispute.id,
            status: dispute.status as NonNullable<FleetStatementInvoice['dispute']>['status'],
            reasonCode: dispute.reasonCode as NonNullable<FleetStatementInvoice['dispute']>['reasonCode'],
            note: dispute.note,
          }
        : null,
    }
  })
}

export async function statementView(tx: Tx, row: StatementRow): Promise<FleetStatementView> {
  const listed = await statementInvoices(tx, row)
  const overdue = overdueOf(listed.map((i) => ({ balanceHalalas: i.balanceHalalas, dueDate: i.dueDate })), today())
  return { ...statementSummary(row, overdue), invoices: listed }
}

export function statementSummary(row: StatementRow, overdue: { overdueHalalas: number; overdueDays: number | null }): FleetStatementSummary {
  return {
    id: row.id,
    code: row.code,
    fleetId: row.fleetId,
    month: row.month,
    periodStart: String(row.periodStart),
    periodEnd: String(row.periodEnd),
    issuedAt: iso(row.issuedAt) as string,
    dueDate: String(row.dueDate),
    openingHalalas: row.openingHalalas,
    invoiced: { count: row.invoicedCount, totalHalalas: row.invoicedHalalas },
    creditNotes: { count: row.creditCount, totalHalalas: row.creditHalalas },
    paymentsHalalas: row.paymentsHalalas,
    balanceDueHalalas: row.balanceDueHalalas,
    overdueHalalas: overdue.overdueHalalas,
    overdueDays: overdue.overdueDays,
  }
}

export async function listStatements(tx: Tx, fleet: FleetRow): Promise<FleetStatementSummary[]> {
  const rows = await tx.select().from(fleetStatements).where(and(eq(fleetStatements.fleetId, fleet.id), isNull(fleetStatements.deletedAt))).orderBy(desc(fleetStatements.month))
  const out: FleetStatementSummary[] = []
  for (const row of rows) {
    const listed = await statementInvoices(tx, row)
    out.push(statementSummary(row, overdueOf(listed.map((i) => ({ balanceHalalas: i.balanceHalalas, dueDate: i.dueDate })), today())))
  }
  return out
}

export async function statementOfFleet(tx: Tx, fleet: FleetRow, id: string): Promise<StatementRow> {
  const [row] = await tx
    .select()
    .from(fleetStatements)
    .where(and(eq(fleetStatements.id, id), eq(fleetStatements.fleetId, fleet.id), isNull(fleetStatements.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Statement')
  return row
}

/** The fleet disputes one of its own invoices (F3). */
export async function disputeInvoice(
  tx: Tx,
  fleet: FleetRow,
  invoiceId: string,
  body: FleetDisputeCreate,
  createDispute: (invoice: typeof invoices.$inferSelect, input: { reasonCode: FleetDisputeCreate['reasonCode']; note: string }) => Promise<InvoiceDisputeView>,
): Promise<InvoiceDisputeView> {
  const partner = await partnerOf(tx, fleet)
  const [invoice] = partner?.customerId
    ? await tx
        .select()
        .from(invoices)
        .where(and(eq(invoices.id, invoiceId), eq(invoices.customerId, partner.customerId), isNull(invoices.deletedAt), payerVisibleInvoice()))
        .limit(1)
        .for('update')
    : []
  if (!invoice || !invoice.issuedAt) throw notFound('Invoice')
  const [open] = await tx
    .select({ id: invoiceDisputes.id })
    .from(invoiceDisputes)
    .where(and(eq(invoiceDisputes.invoiceId, invoice.id), eq(invoiceDisputes.status, 'open'), isNull(invoiceDisputes.deletedAt)))
    .limit(1)
  if (open) throw fleetError('conflict', 'disputeOpen', 'invoiceId')
  const note = body.invoiceLineId ? `${body.note} (line ${body.invoiceLineId})` : body.note
  return createDispute(invoice, { reasonCode: body.reasonCode, note })
}

/* ── F3 payment notice ── */

export function noticeView(row: typeof fleetPaymentNotices.$inferSelect): FleetPaymentNoticeView {
  return {
    id: row.id,
    fleetId: row.fleetId,
    statementId: row.statementId,
    amountMode: row.amountMode as FleetPaymentNoticeView['amountMode'],
    amountHalalas: row.amountHalalas,
    method: row.method as FleetPaymentNoticeView['method'],
    reference: row.reference,
    receiptMediaId: row.receiptMediaId ?? null,
    status: row.status as FleetPaymentNoticeView['status'],
    paymentId: row.paymentId ?? null,
    submittedAt: iso(row.createdAt) as string,
    rejectionReason: row.rejectionReason ?? null,
  }
}

export async function submitPaymentNotice(
  tx: Tx,
  principal: Principal,
  fleet: FleetRow,
  body: FleetPaymentNoticeCreate,
  meta: Meta,
): Promise<FleetPaymentNoticeView> {
  const statement = await statementOfFleet(tx, fleet, body.statementId)
  if (body.method !== 'bank_transfer') {
    /* SADAD and mada are payment rails behind a port; none is contracted. */
    paymentRail(body.method, 'fleet_statement')
  }
  const view = await statementView(tx, statement)
  /* The balance now: what the statement's invoices still owe. */
  const balance = view.invoices.reduce((s, i) => s + Math.max(i.balanceHalalas, 0), 0)
  const amount = fleetPaymentAmount(body.amountMode, { balanceDueHalalas: balance, overdueHalalas: view.overdueHalalas }, body.amountHalalas)
  if (amount === null) {
    if (body.amountMode === 'other' && (body.amountHalalas ?? 0) > balance && balance > 0) throw fleetError('rule_violated', 'amountOverBalance', 'amountHalalas')
    throw fleetError('rule_violated', 'nothingToPay', 'amountMode')
  }
  const id = ulid()
  const [row] = await tx
    .insert(fleetPaymentNotices)
    .values({
      id,
      orgId: principal.orgId,
      branchId: null,
      fleetId: fleet.id,
      statementId: statement.id,
      amountMode: body.amountMode,
      amountHalalas: amount,
      method: body.method,
      reference: body.reference,
      receiptMediaId: body.receiptMediaId ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'fleet_payment_notice', entityId: id, after: row, ...meta })
  return noticeView(row!)
}

/** For the desk: the fleet's open statement facts used elsewhere. */
export { owedOf, partnerOf, plateOf, jobOfFleet, garageOf, platesOf }
