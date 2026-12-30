/** The garage side of the fleet flow (C5, G1, G4, X1): the account panel, the
 *  check-in, the release with its pickup code and finance override, the
 *  fleet billing board, the monthly statements and the payment notices.
 *  Runs under the staff caller's own context; the org-wide credit figures are
 *  read under the system's, as the gate pass already does (D1). */
import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, lte, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type {
  BillingAllocate,
  BillingPaymentView,
  FleetAccountPanel,
  FleetBillingOverview,
  FleetCheckInCreate,
  FleetCheckInView,
  FleetCollector,
  FleetCollectorCheck,
  FleetGatePassResult,
  FleetPaymentNoticeView,
  FleetReleaseBlockOption,
  FleetReleaseOverrideDecision,
  FleetReleaseOverrideView,
  FleetReleaseTerms,
  FleetReleaseView,
  FleetStatementIssueResult,
} from '@salis/contract'
import { FLEET_FUEL_EIGHTHS, GATE_PASS_VALIDITY_HOURS } from '@salis/contract'
import {
  billingStatusOf,
  computeInvoiceTotals,
  fleetAging,
  fleetCollectorCheck,
  fleetReleaseChecks,
  fleetStatementFigures,
  overdueOf,
} from '@salis/contract/rules'
import { randomBytes } from 'node:crypto'
import { writeAudit } from '../../audit/audit'
import { recordOdometerReading } from '../../odometer'
import {
  creditNotes,
  customers,
  fleetJobDetails,
  fleetPaymentNotices,
  fleetPickupChecks,
  fleetReleaseOverrides,
  fleets,
  fleetServiceRequests,
  fleetStatements,
  gatePasses,
  invoiceDisputes,
  invoices,
  jobCards,
  partners,
  payments,
  users,
  vehicles,
} from '../../db/schema'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import { jobCode } from '../../writers/writers'
import {
  allocatePayment,
  billingView,
  disputeView,
  exposureOf,
  issueForJob,
  paymentView,
  recordPartnerPayment,
} from '../billing'
import { evaluateReleaseGate } from '../jobcore/release-gate'
import { payerStrategyFor } from '../jobcore/payer-strategy'
import {
  asSystem,
  ensureFleetPartner,
  fleetError,
  fleetOfPartner,
  iso,
  loadFleet,
  notifyFleet,
  payerVisibleInvoice,
  pickupCodeMatches,
  PICKUP_CODE_MAX_WRONG,
  refusal,
  today,
  type FleetRow,
} from './common'
import { noticeView } from './portal'

type Meta = Partial<RequestMeta>
type JobRow = typeof jobCards.$inferSelect
type InvoiceRow = typeof invoices.$inferSelect
type OverrideRow = typeof fleetReleaseOverrides.$inferSelect

const DAY_MS = 86_400_000
const STATEMENT_TERMS_DAYS = 30

const balanceOf = (r: InvoiceRow) => r.totalHalalas - r.paidHalalas - r.creditAppliedHalalas

/* ── account panel (G1, X1) ── */

export async function accountPanel(tx: Tx, principal: Principal, fleetId: string, meta: Meta): Promise<FleetAccountPanel> {
  const fleet = await loadFleet(tx, fleetId)
  const partnerId = await ensureFleetPartner(tx, principal, fleet, meta)
  const after = await loadFleet(tx, fleetId)
  const exposure = await asSystem(tx, principal, () => exposureOf(tx, partnerId, today()))
  return {
    fleetId: after.id,
    partnerId,
    name: after.name,
    status: exposure.onHold ? 'on_hold' : exposure.overdue ? 'overdue' : 'active',
    creditUsedHalalas: exposure.usedHalalas,
    creditLimitHalalas: exposure.limitHalalas,
    onHold: exposure.onHold,
    overdue: exposure.overdue,
    oldestOverdueDays: exposure.oldestOverdueDays,
    autoApprovalLimitHalalas: after.autoApprovalEnabled ? (after.autoApprovalLimitHalalas ?? null) : null,
    poRequired: after.poRequired,
    releaseMode: after.releaseMode as FleetAccountPanel['releaseMode'],
    pickupCodeSet: Boolean(after.pickupCodeHash),
  }
}

export async function setReleaseTerms(tx: Tx, principal: Principal, fleetId: string, body: FleetReleaseTerms, meta: Meta): Promise<FleetAccountPanel> {
  const fleet = await loadFleet(tx, fleetId, true)
  await tx.update(fleets).set({ releaseMode: body.releaseMode, updatedBy: principal.userId }).where(eq(fleets.id, fleet.id))
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'fleet',
    entityId: fleet.id,
    before: { releaseMode: fleet.releaseMode },
    after: { kind: 'fleet_release_terms', releaseMode: body.releaseMode },
    ...meta,
  })
  return accountPanel(tx, principal, fleetId, meta)
}

/* ── check-in (G1) ── */

const normalPlate = (p: string) => p.replace(/\s+/g, '').toUpperCase()

export async function checkIn(tx: Tx, principal: Principal, body: FleetCheckInCreate, meta: Meta): Promise<FleetCheckInView> {
  const plate = normalPlate(body.plate)
  const [vehicle] = await tx
    .select()
    .from(vehicles)
    .where(and(sql`upper(replace(${vehicles.plate}, ' ', '')) = ${plate}`, isNull(vehicles.deletedAt)))
    .limit(1)
  if (!vehicle) {
    throw refusal(
      'not_found',
      `No vehicle with plate ${body.plate} is registered. Register the vehicle first.`,
      `لا توجد مركبة مسجلة باللوحة ${body.plate}. سجّل المركبة أولًا.`,
      'plate',
    )
  }
  const [owner] = vehicle.customerId
    ? await tx.select().from(customers).where(and(eq(customers.id, vehicle.customerId), isNull(customers.deletedAt))).limit(1)
    : []

  let request: typeof fleetServiceRequests.$inferSelect | null = null
  if (body.serviceRequestId) {
    const [row] = await tx
      .select()
      .from(fleetServiceRequests)
      .where(and(eq(fleetServiceRequests.id, body.serviceRequestId), isNull(fleetServiceRequests.deletedAt)))
      .limit(1)
      .for('update')
    if (!row) throw notFound('Service request')
    if (row.status !== 'requested') {
      throw refusal('conflict', `Service request ${row.code} is ${row.status}, not waiting for check-in.`, `طلب الخدمة ${row.code} ليس بانتظار الاستلام.`, 'serviceRequestId')
    }
    if (row.vehicleId !== vehicle.id) {
      throw refusal('rule_violated', `Service request ${row.code} is for another vehicle.`, `طلب الخدمة ${row.code} لمركبة أخرى.`, 'plate')
    }
    request = row
  }

  const fleetId = request?.fleetId ?? owner?.fleetId ?? null
  const fleet = fleetId ? await loadFleet(tx, fleetId) : null
  const po = body.poNumber ?? request?.poNumber ?? null
  if (fleet && request && fleet.poRequired && !po) throw fleetError('rule_violated', 'poRequired', 'poNumber')
  if (!owner) {
    throw refusal('rule_violated', `Vehicle ${vehicle.plate} has no owner on record.`, `لا يوجد مالك مسجل للمركبة ${vehicle.plate}.`, 'plate')
  }

  const partnerId = fleet ? await ensureFleetPartner(tx, principal, fleet, meta) : null
  const walkIn = Boolean(fleet && !request)
  const jobId = ulid()
  const branchId = request?.branchId ?? principal.branchId
  const [job] = await tx
    .insert(jobCards)
    .values({
      id: jobId,
      orgId: principal.orgId,
      branchId,
      code: jobCode(),
      customerId: owner.id,
      customerName: owner.name,
      vehicleId: vehicle.id,
      vehicleLabel: vehicle.makeModel,
      vehicleBrand: vehicle.vehicleBrand,
      vehicleSeries: vehicle.vehicleSeries,
      vehicleModel: vehicle.vehicleModel,
      vehicleYear: vehicle.vehicleYear,
      /* The check-in the job card's own stage gate asks for. */
      odometerKm: body.odometerKm,
      fuelEighths: FLEET_FUEL_EIGHTHS[body.fuelLevel],
      service: request?.serviceType === 'periodic' ? 'maintenance' : 'repair',
      status: 'pending',
      stage: 'checkin',
      complaint: body.complaint,
      payerType: fleet ? 'fleet' : 'retail',
      payerPartnerId: partnerId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  if (!job) throw notFound('Job card')
  await recordOdometerReading(tx, principal, {
    vehicleId: vehicle.id,
    jobCardId: job.id,
    source: 'checkin',
    km: body.odometerKm,
    override: body.odometerOverride ?? null,
  })

  if (fleet) {
    await tx.insert(fleetJobDetails).values({
      id: ulid(),
      orgId: principal.orgId,
      branchId,
      jobCardId: job.id,
      fleetId: fleet.id,
      serviceRequestId: request?.id ?? null,
      poNumber: po,
      odometerKm: body.odometerKm,
      fuelLevel: body.fuelLevel,
      dropOffDriverName: body.dropOffDriverName,
      dropOffDriverIdLast4: body.dropOffDriverIdLast4,
      vin: body.vin ?? vehicle.vin ?? null,
      photos: body.photos,
      walkInStatus: walkIn ? 'awaiting_fleet_confirmation' : null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
  if (request) {
    await tx
      .update(fleetServiceRequests)
      .set({ status: 'checked_in', jobCardId: job.id, updatedBy: principal.userId })
      .where(eq(fleetServiceRequests.id, request.id))
  }
  if (walkIn && fleet) {
    await notifyFleet(tx, principal, {
      fleetId: fleet.id,
      jobCardId: job.id,
      branchId,
      kind: 'walk_in_arrived',
      en: `${vehicle.plate} arrived at the garage without a service request (job ${job.code}). Confirm the visit so work can start.`,
      ar: `وصلت المركبة ${vehicle.plate} إلى الورشة دون طلب خدمة (بطاقة ${job.code}). أكّد الزيارة ليبدأ العمل.`,
    })
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'job_card',
    entityId: job.id,
    after: { ...job, kind: 'fleet_check_in', serviceRequestId: request?.id ?? null, walkIn },
    ...meta,
  })
  return {
    jobCardId: job.id,
    jobCode: job.code,
    status: !fleet ? 'retail' : walkIn ? 'awaiting_fleet_confirmation' : 'checked_in',
    serviceRequestId: request?.id ?? null,
    fleetId: fleet?.id ?? null,
    fleetNotified: walkIn,
  }
}

/* ── release (G4) ── */

export async function fleetJob(tx: Tx, jobCardId: string, forUpdate = false): Promise<{ job: JobRow; fleet: FleetRow }> {
  const q = tx.select().from(jobCards).where(and(eq(jobCards.id, jobCardId), isNull(jobCards.deletedAt))).limit(1)
  const [job] = forUpdate ? await q.for('update') : await q
  if (!job) throw notFound('Job card')
  const fleet = job.payerType === 'fleet' ? await fleetOfPartner(tx, job.payerPartnerId) : null
  if (!fleet) {
    throw refusal('rule_violated', `Job card ${job.code} is not paid by a fleet.`, `بطاقة العمل ${job.code} لا يدفعها أسطول.`, 'payerType')
  }
  return { job, fleet }
}

async function overrideView(tx: Tx, row: OverrideRow): Promise<FleetReleaseOverrideView> {
  const [job] = await tx.select({ code: jobCards.code }).from(jobCards).where(eq(jobCards.id, row.jobCardId)).limit(1)
  const [fleet] = await tx.select({ name: fleets.name }).from(fleets).where(eq(fleets.id, row.fleetId)).limit(1)
  const ids = [row.requestedBy, row.decidedBy].filter((v): v is string => Boolean(v))
  const people = await tx.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids))
  const nameOf = (id: string | null) => (id ? (people.find((p) => p.id === id)?.name ?? id) : null)
  return {
    id: row.id,
    code: row.code,
    jobCardId: row.jobCardId,
    jobCode: job?.code ?? '',
    fleetId: row.fleetId,
    fleetName: fleet?.name ?? '',
    invoiceTotalHalalas: row.invoiceTotalHalalas,
    overLimitHalalas: row.overLimitHalalas,
    overdueDays: row.overdueDays ?? null,
    onHold: row.onHold,
    reason: row.reason,
    status: row.status as FleetReleaseOverrideView['status'],
    requestedBy: nameOf(row.requestedBy) as string,
    requestedAt: iso(row.requestedAt) as string,
    decidedBy: nameOf(row.decidedBy),
    decidedAt: iso(row.decidedAt),
    decisionNote: row.decisionNote ?? null,
  }
}

async function liveOverride(tx: Tx, jobCardId: string): Promise<OverrideRow | null> {
  const [row] = await tx
    .select()
    .from(fleetReleaseOverrides)
    .where(and(eq(fleetReleaseOverrides.jobCardId, jobCardId), isNull(fleetReleaseOverrides.deletedAt)))
    .orderBy(desc(fleetReleaseOverrides.requestedAt))
    .limit(1)
  return row && row.status !== 'used' ? row : null
}

interface ReleaseFigures {
  view: FleetReleaseView
  jobInvoices: InvoiceRow[]
  override: OverrideRow | null
}

async function releaseFigures(tx: Tx, principal: Principal, job: JobRow, fleet: FleetRow, meta: Meta): Promise<ReleaseFigures> {
  const partnerId = fleet.partnerId as string
  const jobInvoices = await tx
    .select()
    .from(invoices)
    .where(and(eq(invoices.jobCardId, job.id), isNull(invoices.deletedAt), sql`${invoices.status} <> 'cancelled'`))
  let invoiceTotal = jobInvoices.reduce((s, r) => s + r.totalHalalas, 0)
  if (jobInvoices.length === 0) {
    const drafts = (await payerStrategyFor('fleet')?.invoicesOnRelease({ tx, principal, job, meta })) ?? []
    invoiceTotal = drafts.reduce(
      (s, d) => s + computeInvoiceTotals(d.lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitHalalas })), d.discountHalalas ?? 0).totalHalalas,
      0,
    )
  }
  const exposure = await asSystem(tx, principal, () => exposureOf(tx, partnerId, today()))
  /* The card's own issued invoice is already in the exposure: count it once. */
  const ownIssued = jobInvoices.filter((r) => r.issuedAt).reduce((s, r) => s + Math.max(balanceOf(r), 0), 0)
  const override = await liveOverride(tx, job.id)
  const paid = jobInvoices.length > 0 && jobInvoices.every((r) => balanceOf(r) <= 0)
  const fleetChecks = fleetReleaseChecks({
    releaseMode: fleet.releaseMode as 'on_account' | 'pay_at_release',
    creditUsedHalalas: Math.max(exposure.usedHalalas - ownIssued, 0),
    creditLimitHalalas: exposure.limitHalalas,
    invoiceTotalHalalas: invoiceTotal,
    onHold: exposure.onHold,
    overdueDays: exposure.overdue ? (exposure.oldestOverdueDays ?? 0) : null,
    overrideApproved: override?.status === 'approved',
    paid,
  })
  const gate = await evaluateReleaseGate(tx, principal, job, meta)
  const [details] = await tx.select({ name: fleetJobDetails.dropOffDriverName }).from(fleetJobDetails).where(eq(fleetJobDetails.jobCardId, job.id)).limit(1)
  const options: FleetReleaseBlockOption[] = fleetChecks.blocked
    ? fleet.releaseMode === 'pay_at_release'
      ? ['take_payment', 'keep_and_notify']
      : ['finance_override', 'take_payment', 'keep_and_notify']
    : []
  return {
    jobInvoices,
    override,
    view: {
      jobCardId: job.id,
      jobCode: job.code,
      fleetId: fleet.id,
      releaseMode: fleet.releaseMode as FleetReleaseView['releaseMode'],
      canRelease: gate.canRelease && !fleetChecks.blocked,
      checks: [...gate.checks, ...fleetChecks.checks],
      invoiceTotalHalalas: invoiceTotal,
      creditUsedAfterHalalas: fleetChecks.creditUsedAfterHalalas,
      creditLimitHalalas: exposure.limitHalalas,
      overLimitHalalas: fleetChecks.overLimitHalalas,
      options,
      override: override ? await overrideView(tx, override) : null,
      dropOffDriverName: details?.name ?? null,
    },
  }
}

export async function releaseView(tx: Tx, principal: Principal, jobCardId: string, meta: Meta): Promise<FleetReleaseView> {
  const { job, fleet } = await fleetJob(tx, jobCardId)
  return (await releaseFigures(tx, principal, job, fleet, meta)).view
}

/** The collector check (#15). Always recorded; a wrong code is told to the
 *  fleet. The caller commits it even when it then refuses the release. */
export async function checkCollector(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  fleet: FleetRow,
  body: FleetCollector,
): Promise<FleetCollectorCheck> {
  if (!fleet.pickupCodeHash) throw fleetError('conflict', 'pickupCodeNotSet', 'pickupCode')
  const wrongSoFar = await wrongPickupAttempts(tx, job, fleet)
  if (wrongSoFar >= PICKUP_CODE_MAX_WRONG) throw fleetError('conflict', 'pickupCodeLocked', 'pickupCode')
  const [details] = await tx.select().from(fleetJobDetails).where(eq(fleetJobDetails.jobCardId, job.id)).limit(1)
  const check = fleetCollectorCheck({
    codeMatches: pickupCodeMatches(fleet.pickupCodeHash, body.pickupCode),
    collectorName: body.driverName,
    collectorIdLast4: body.driverIdLast4,
    dropOffDriverName: details?.dropOffDriverName ?? null,
    dropOffDriverIdLast4: details?.dropOffDriverIdLast4 ?? null,
  })
  await tx.insert(fleetPickupChecks).values({
    id: ulid(),
    orgId: principal.orgId,
    branchId: job.branchId,
    jobCardId: job.id,
    fleetId: fleet.id,
    collectorName: body.driverName,
    collectorIdLast4: body.driverIdLast4,
    codeMatches: check.codeMatches,
    differentDriver: check.differentDriver,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!check.codeMatches) {
    const lockedNow = wrongSoFar + 1 >= PICKUP_CODE_MAX_WRONG
    await notifyFleet(tx, principal, {
      fleetId: fleet.id,
      jobCardId: job.id,
      branchId: job.branchId,
      kind: 'pickup_code_wrong',
      en:
        `A wrong pickup code was given at the desk for job ${job.code} by ${body.driverName} (ID ending ${body.driverIdLast4}). The vehicle was not released.` +
        (lockedNow ? ` After ${PICKUP_CODE_MAX_WRONG} wrong codes pickup is locked until you set a new code or finance grants a release override.` : ''),
      ar:
        `قُدّم رمز استلام خاطئ في الاستقبال لبطاقة ${job.code} من ${body.driverName} (هوية تنتهي بـ ${body.driverIdLast4}). لم تُسلَّم المركبة.` +
        (lockedNow ? ` بعد ${PICKUP_CODE_MAX_WRONG} رموز خاطئة أُقفل الاستلام حتى تحدد رمزًا جديدًا أو تمنح المالية تجاوزًا للتسليم.` : ''),
    })
  }
  return { ...check, fleetNotified: !check.codeMatches }
}

/** Wrong codes on this card since the lock last lifted: the fleet's newest
 *  code, or finance's newest approved release override for the card. */
async function wrongPickupAttempts(tx: Tx, job: JobRow, fleet: FleetRow): Promise<number> {
  const [override] = await tx
    .select({ decidedAt: fleetReleaseOverrides.decidedAt })
    .from(fleetReleaseOverrides)
    .where(and(eq(fleetReleaseOverrides.jobCardId, job.id), inArray(fleetReleaseOverrides.status, ['approved', 'used']), isNull(fleetReleaseOverrides.deletedAt)))
    .orderBy(desc(fleetReleaseOverrides.decidedAt))
    .limit(1)
  const marks = [fleet.pickupCodeRotatedAt, override?.decidedAt].filter((d): d is Date => d instanceof Date)
  const since = marks.length ? new Date(Math.max(...marks.map((d) => d.getTime()))) : null
  const [row] = await tx
    .select({ n: sql<string>`count(*)` })
    .from(fleetPickupChecks)
    .where(
      and(
        eq(fleetPickupChecks.jobCardId, job.id),
        eq(fleetPickupChecks.fleetId, fleet.id),
        eq(fleetPickupChecks.codeMatches, false),
        since ? gt(fleetPickupChecks.createdAt, since) : undefined,
      ),
    )
  return Number(row?.n ?? 0)
}

export async function collectorCheck(tx: Tx, principal: Principal, jobCardId: string, body: FleetCollector): Promise<FleetCollectorCheck> {
  const { job, fleet } = await fleetJob(tx, jobCardId)
  return checkCollector(tx, principal, job, fleet, body)
}

const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
function newPassCode(): string {
  let code = ''
  for (const byte of randomBytes(10)) code += CODE_ALPHABET[byte % CODE_ALPHABET.length]
  return code
}

export type FleetGatePassOutcome =
  | { kind: 'wrong_code'; collector: FleetCollectorCheck }
  | { kind: 'released'; created: boolean; result: FleetGatePassResult }

/** The fleet gate pass (G4): the collector's code, the fleet's release
 *  checks, the invoice, the pass, the override spent, the fleet told. A wrong
 *  code returns `wrong_code` so the route commits the record and refuses. */
export async function fleetGatePass(tx: Tx, principal: Principal, jobCardId: string, body: FleetCollector, meta: Meta): Promise<FleetGatePassOutcome> {
  const { job, fleet } = await fleetJob(tx, jobCardId, true)
  const collector = await checkCollector(tx, principal, job, fleet, body)
  if (!collector.codeMatches) return { kind: 'wrong_code', collector }

  const figures = await releaseFigures(tx, principal, job, fleet, meta)
  if (!figures.view.canRelease) {
    const blocking = figures.view.checks.filter((c) => !c.ok)
    throw refusal(
      'conflict',
      `${FLEET_BLOCKED.en} ${blocking.map((c) => c.blockingReason).join(' ')}`,
      `${FLEET_BLOCKED.ar} ${blocking.map((c) => c.blockingReasonAr).join(' ')}`,
      `release.${blocking[0]?.key ?? 'unknown'}`,
    )
  }
  const issued = figures.jobInvoices.length > 0 ? figures.jobInvoices : await issueForJob(tx, principal, job.id, meta)

  const now = new Date()
  const [existing] = await tx
    .select()
    .from(gatePasses)
    .where(and(eq(gatePasses.jobCardId, job.id), eq(gatePasses.status, 'issued'), gt(gatePasses.expiresAt, now), isNull(gatePasses.deletedAt)))
    .limit(1)
  let pass = existing
  if (!pass) {
    ;[pass] = await tx
      .insert(gatePasses)
      .values({
        id: ulid(),
        orgId: principal.orgId,
        branchId: principal.branchId ?? job.branchId,
        jobCardId: job.id,
        code: newPassCode(),
        status: 'issued',
        expiresAt: new Date(now.getTime() + GATE_PASS_VALIDITY_HOURS * 3_600_000),
        usedAt: null,
        usedBy: null,
        vehicleLabel: job.vehicleLabel,
        customerName: job.customerName,
        jobCardCode: job.code,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      } as never)
      .returning()
    if (!pass) throw notFound('Gate pass')
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'gate_pass',
      entityId: pass.id,
      after: { ...pass, event: 'gate_pass_issued', collector: { name: body.driverName, idLast4: body.driverIdLast4, differentDriver: collector.differentDriver } },
      ...meta,
    })
  }
  let overrideId: string | null = null
  if (figures.override?.status === 'approved') {
    overrideId = figures.override.id
    await tx
      .update(fleetReleaseOverrides)
      .set({ status: 'used', usedAt: sql`now()`, gatePassId: pass.id, updatedBy: principal.userId })
      .where(eq(fleetReleaseOverrides.id, figures.override.id))
  }
  if (!existing) {
    await notifyFleet(tx, principal, {
      fleetId: fleet.id,
      jobCardId: job.id,
      branchId: job.branchId,
      kind: 'released',
      en: `Job ${job.code} (${job.vehicleLabel}) was released to ${body.driverName}.`,
      ar: `سُلّمت بطاقة ${job.code} (${job.vehicleLabel}) إلى ${body.driverName}.`,
    })
  }
  return {
    kind: 'released',
    created: !existing,
    result: {
      gatePassId: pass.id,
      gatePassCode: pass.code,
      collector,
      invoiceIds: issued.map((r) => r.id),
      statementId: null,
      overrideId,
      fleetNotified: !existing,
    },
  }
}

const FLEET_BLOCKED = {
  en: 'The vehicle cannot be released.',
  ar: 'لا يمكن تسليم المركبة.',
}

/* ── finance override (G4, X1) ── */

export async function requestOverride(tx: Tx, principal: Principal, jobCardId: string, reason: string, meta: Meta): Promise<FleetReleaseOverrideView> {
  const { job, fleet } = await fleetJob(tx, jobCardId, true)
  const figures = await releaseFigures(tx, principal, job, fleet, meta)
  if (figures.override && (figures.override.status === 'pending' || figures.override.status === 'approved')) {
    throw fleetError('conflict', 'overridePending', 'jobCardId')
  }
  const fleetBlocked = figures.view.checks.some((c) => c.key.startsWith('fleet_') && !c.ok && c.key !== 'fleet_walk_in' && c.key !== 'fleet_decided')
  /* A card locked out by wrong pickup codes may ask finance to lift it. */
  const locked = fleet.pickupCodeHash ? (await wrongPickupAttempts(tx, job, fleet)) >= PICKUP_CODE_MAX_WRONG : false
  if (!locked && (!fleetBlocked || fleet.releaseMode === 'pay_at_release')) throw fleetError('conflict', 'overrideNotNeeded', 'jobCardId')
  const exposure = await asSystem(tx, principal, () => exposureOf(tx, fleet.partnerId as string, today()))
  const id = ulid()
  const [row] = await tx
    .insert(fleetReleaseOverrides)
    .values({
      id,
      orgId: principal.orgId,
      branchId: job.branchId,
      code: await nextDocumentCode(tx, 'RLO', { yearly: true }),
      jobCardId: job.id,
      fleetId: fleet.id,
      invoiceTotalHalalas: figures.view.invoiceTotalHalalas,
      overLimitHalalas: figures.view.overLimitHalalas,
      overdueDays: exposure.overdue ? (exposure.oldestOverdueDays ?? 0) : null,
      onHold: exposure.onHold,
      reason,
      requestedBy: principal.userId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'fleet_release_override', entityId: id, after: row, ...meta })
  return overrideView(tx, row!)
}

export async function decideOverride(
  tx: Tx,
  principal: Principal,
  id: string,
  body: FleetReleaseOverrideDecision,
  meta: Meta,
): Promise<FleetReleaseOverrideView> {
  const [row] = await tx
    .select()
    .from(fleetReleaseOverrides)
    .where(and(eq(fleetReleaseOverrides.id, id), isNull(fleetReleaseOverrides.deletedAt)))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Release override')
  if (row.status !== 'pending') throw fleetError('conflict', 'overrideNotPending', 'decision')
  if (row.requestedBy === principal.userId) {
    throw refusal(
      'forbidden',
      'The person who asked for the override cannot also allow it; another finance user decides.',
      'لا يجوز لمن طلب الاستثناء أن يعتمده؛ يقرره مستخدم مالي آخر.',
      'decision',
    )
  }
  const [after] = await tx
    .update(fleetReleaseOverrides)
    .set({
      status: body.decision === 'allow_once' ? 'approved' : 'declined',
      decidedBy: principal.userId,
      decidedAt: sql`now()`,
      decisionNote: body.note ?? null,
      updatedBy: principal.userId,
    })
    .where(eq(fleetReleaseOverrides.id, row.id))
    .returning()
  await writeAudit(tx, {
    actor: principal,
    action: body.decision === 'allow_once' ? 'approve' : 'decline',
    entity: 'fleet_release_override',
    entityId: row.id,
    before: row,
    after,
    ...meta,
  })
  return overrideView(tx, after!)
}

/* ── billing board (X1) ── */

async function fleetsWithPartner(tx: Tx): Promise<Array<FleetRow & { partnerId: string }>> {
  const rows = await tx.select().from(fleets).where(and(isNull(fleets.deletedAt), sql`${fleets.partnerId} is not null`)).orderBy(asc(fleets.name))
  return rows as Array<FleetRow & { partnerId: string }>
}

export async function billingOverview(tx: Tx): Promise<FleetBillingOverview> {
  const list = await fleetsWithPartner(tx)
  const partnerRows = list.length ? await tx.select().from(partners).where(inArray(partners.id, list.map((f) => f.partnerId))) : []
  const customerOf = new Map(partnerRows.map((p) => [p.id, p]))
  const customerIds = partnerRows.map((p) => p.customerId).filter((c): c is string => Boolean(c))
  const rows = customerIds.length
    ? await tx
        .select()
        .from(invoices)
        .where(and(inArray(invoices.customerId, customerIds), isNull(invoices.deletedAt), sql`${invoices.status} <> 'cancelled'`))
        .orderBy(desc(invoices.createdAt))
    : []
  const jobIds = rows.map((r) => r.jobCardId).filter((j): j is string => Boolean(j))
  const jobs = jobIds.length ? await tx.select({ id: jobCards.id, code: jobCards.code }).from(jobCards).where(inArray(jobCards.id, jobIds)) : []
  const fleetOfCustomer = new Map<string, FleetRow>()
  for (const f of list) {
    const p = customerOf.get(f.partnerId)
    if (p?.customerId) fleetOfCustomer.set(p.customerId, f)
  }
  const t = today()
  const issued = rows.filter((r) => r.issuedAt)
  const open = issued.map((r) => ({ balanceHalalas: balanceOf(r), dueDate: String(r.dueDate) }))
  const overdue = overdueOf(open, t)
  const aging = list.map((f) => {
    const p = customerOf.get(f.partnerId)
    const mine = issued.filter((r) => r.customerId === p?.customerId).map((r) => ({ balanceHalalas: balanceOf(r), dueDate: String(r.dueDate) }))
    const a = fleetAging(mine, p?.creditLimitHalalas ?? null, t)
    return { fleetId: f.id, partnerId: f.partnerId, name: f.name, buckets: a.buckets, totalHalalas: a.totalHalalas, limitHalalas: p?.creditLimitHalalas ?? null, utilisationPct: a.utilisationPct }
  })
  const fleetIds = list.map((f) => f.id)
  const overrides = fleetIds.length
    ? await tx
        .select()
        .from(fleetReleaseOverrides)
        .where(and(inArray(fleetReleaseOverrides.fleetId, fleetIds), isNull(fleetReleaseOverrides.deletedAt)))
        .orderBy(desc(fleetReleaseOverrides.requestedAt))
        .limit(100)
    : []
  const invoiceIds = rows.map((r) => r.id)
  const disputes = invoiceIds.length
    ? await tx.select().from(invoiceDisputes).where(and(inArray(invoiceDisputes.invoiceId, invoiceIds), isNull(invoiceDisputes.deletedAt))).orderBy(desc(invoiceDisputes.createdAt))
    : []
  const notices = fleetIds.length
    ? await tx.select().from(fleetPaymentNotices).where(and(inArray(fleetPaymentNotices.fleetId, fleetIds), isNull(fleetPaymentNotices.deletedAt))).orderBy(desc(fleetPaymentNotices.createdAt))
    : []
  const overrideViews: FleetReleaseOverrideView[] = []
  for (const o of overrides) overrideViews.push(await overrideView(tx, o))
  return {
    kpis: {
      owedHalalas: open.reduce((s, r) => s + Math.max(r.balanceHalalas, 0), 0),
      overdueHalalas: overdue.overdueHalalas,
      overdueFleetCount: aging.filter((a) => a.totalHalalas - a.buckets.current > 0).length,
      awaitingZatcaCount: rows.filter((r) => billingStatusOf(r) === 'sending').length,
      rejectedCount: rows.filter((r) => billingStatusOf(r) === 'rejected').length,
    },
    invoices: rows.map((r) => {
      const f = fleetOfCustomer.get(r.customerId ?? '')!
      return { ...billingView(r), fleetId: f.id, fleetName: f.name, jobCode: jobs.find((j) => j.id === r.jobCardId)?.code ?? '' }
    }),
    aging,
    overrides: overrideViews,
    disputes: disputes.map(disputeView),
    paymentNotices: notices.map(noticeView),
  }
}

/* ── statements (F3, X1) ── */

function monthBounds(month: string): { start: string; end: string; next: string } {
  const [y, m] = month.split('-').map(Number) as [number, number]
  const start = `${month}-01`
  const nextDate = new Date(Date.UTC(y, m, 1))
  const next = nextDate.toISOString().slice(0, 10)
  const end = new Date(nextDate.getTime() - DAY_MS).toISOString().slice(0, 10)
  return { start, end, next }
}

export async function issueStatements(tx: Tx, principal: Principal, month: string, meta: Meta): Promise<FleetStatementIssueResult> {
  const { start, end, next } = monthBounds(month)
  if (start > today()) {
    throw refusal('rule_violated', `The month ${month} has not started; a statement covers a month already under way or past.`, `لم يبدأ الشهر ${month} بعد؛ يغطي الكشف شهرًا بدأ أو انتهى.`, 'month')
  }
  const issued: FleetStatementIssueResult['issued'] = []
  const skipped: string[] = []
  for (const fleet of await fleetsWithPartner(tx)) {
    const [exists] = await tx
      .select({ id: fleetStatements.id })
      .from(fleetStatements)
      .where(and(eq(fleetStatements.fleetId, fleet.id), eq(fleetStatements.month, month), isNull(fleetStatements.deletedAt)))
      .limit(1)
    if (exists) {
      skipped.push(fleet.id)
      continue
    }
    const [partner] = await tx.select().from(partners).where(eq(partners.id, fleet.partnerId)).limit(1)
    const customerId = partner?.customerId
    if (!customerId) continue
    const inPeriod = (col: typeof invoices.issuedAt | typeof creditNotes.issuedAt) => and(gte(col, sql`${start}::date`), lt(col, sql`${next}::date`))
    const periodInvoices = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.customerId, customerId), isNull(invoices.deletedAt), sql`${invoices.status} <> 'cancelled'`, payerVisibleInvoice(), inPeriod(invoices.issuedAt)))
      .orderBy(asc(invoices.issuedAt))
    const periodCredits = await tx
      .select({ totalHalalas: creditNotes.totalHalalas })
      .from(creditNotes)
      .where(and(eq(creditNotes.customerId, customerId), isNull(creditNotes.deletedAt), inPeriod(creditNotes.issuedAt)))
    const periodPayments = await tx
      .select({ amountHalalas: payments.amountHalalas })
      .from(payments)
      .where(and(eq(payments.partnerId, fleet.partnerId), isNull(payments.deletedAt), gte(payments.paidOn, start), lte(payments.paidOn, end)))
    const [previous] = await tx
      .select({ balance: fleetStatements.balanceDueHalalas })
      .from(fleetStatements)
      .where(and(eq(fleetStatements.fleetId, fleet.id), lt(fleetStatements.month, month), isNull(fleetStatements.deletedAt)))
      .orderBy(desc(fleetStatements.month))
      .limit(1)
    let opening = previous?.balance ?? null
    if (opening === null) {
      /* The first statement opens with what was owed before the month. */
      const [inv] = await tx
        .select({ s: sql<string>`coalesce(sum(${invoices.totalHalalas}), 0)` })
        .from(invoices)
        .where(and(eq(invoices.customerId, customerId), isNull(invoices.deletedAt), sql`${invoices.status} <> 'cancelled'`, payerVisibleInvoice(), lt(invoices.issuedAt, sql`${start}::date`)))
      const [cn] = await tx
        .select({ s: sql<string>`coalesce(sum(${creditNotes.totalHalalas}), 0)` })
        .from(creditNotes)
        .where(and(eq(creditNotes.customerId, customerId), isNull(creditNotes.deletedAt), lt(creditNotes.issuedAt, sql`${start}::date`)))
      const [pay] = await tx
        .select({ s: sql<string>`coalesce(sum(${payments.amountHalalas}), 0)` })
        .from(payments)
        .where(and(eq(payments.partnerId, fleet.partnerId), isNull(payments.deletedAt), lt(payments.paidOn, start)))
      opening = Number(inv?.s ?? 0) - Number(cn?.s ?? 0) - Number(pay?.s ?? 0)
    }
    if (opening === 0 && periodInvoices.length === 0 && periodCredits.length === 0 && periodPayments.length === 0) continue
    const figures = fleetStatementFigures({ openingHalalas: opening, invoices: periodInvoices, creditNotes: periodCredits, payments: periodPayments })
    const id = ulid()
    const code = await nextDocumentCode(tx, 'STM', { yearly: true })
    const due = new Date(Date.parse(`${end}T00:00:00Z`) + STATEMENT_TERMS_DAYS * DAY_MS).toISOString().slice(0, 10)
    const [row] = await tx
      .insert(fleetStatements)
      .values({
        id,
        orgId: principal.orgId,
        branchId: null,
        code,
        fleetId: fleet.id,
        partnerId: fleet.partnerId,
        month,
        periodStart: start,
        periodEnd: end,
        dueDate: due,
        openingHalalas: figures.openingHalalas,
        invoicedCount: figures.invoiced.count,
        invoicedHalalas: figures.invoiced.totalHalalas,
        creditCount: figures.creditNotes.count,
        creditHalalas: figures.creditNotes.totalHalalas,
        paymentsHalalas: figures.paymentsHalalas,
        balanceDueHalalas: figures.balanceDueHalalas,
        invoiceIds: periodInvoices.map((r) => r.id),
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })
      .returning()
    await notifyFleet(tx, principal, {
      fleetId: fleet.id,
      jobCardId: null,
      branchId: null,
      kind: 'statement_issued',
      en: `Statement ${code} for ${month} is ready.`,
      ar: `كشف الحساب ${code} لشهر ${month} جاهز.`,
    })
    await writeAudit(tx, { actor: principal, action: 'issue', entity: 'fleet_statement', entityId: id, after: row, ...meta })
    issued.push({ statementId: id, code, fleetId: fleet.id })
  }
  return { month, issued, skipped }
}

/* ── payment notices (X1) ── */

async function submittedNotice(tx: Tx, id: string) {
  const [row] = await tx
    .select()
    .from(fleetPaymentNotices)
    .where(and(eq(fleetPaymentNotices.id, id), isNull(fleetPaymentNotices.deletedAt)))
    .limit(1)
    .for('update')
  if (!row) throw notFound('Payment notice')
  if (row.status !== 'submitted') throw fleetError('conflict', 'noticeNotSubmitted', 'status')
  return row
}

export async function allocateNotice(tx: Tx, principal: Principal, id: string, body: BillingAllocate, meta: Meta): Promise<BillingPaymentView> {
  const notice = await submittedNotice(tx, id)
  const fleet = await loadFleet(tx, notice.fleetId)
  if (!fleet.partnerId) throw notFound('Fleet partner')
  const paymentId = await recordPartnerPayment(
    tx,
    principal,
    { partnerId: fleet.partnerId, amountHalalas: notice.amountHalalas, method: 'Bank transfer', paidOn: today(), reference: notice.reference, note: `Fleet payment notice ${notice.id}` },
    meta,
  )
  await allocatePayment(tx, principal, paymentId, body, meta)
  await tx
    .update(fleetPaymentNotices)
    .set({ status: 'allocated', paymentId, handledBy: principal.userId, handledAt: sql`now()`, updatedBy: principal.userId })
    .where(eq(fleetPaymentNotices.id, notice.id))
  await writeAudit(tx, { actor: principal, action: 'pay', entity: 'fleet_payment_notice', entityId: notice.id, before: notice, after: { status: 'allocated', paymentId }, ...meta })
  return paymentView(tx, paymentId)
}

export async function rejectNotice(tx: Tx, principal: Principal, id: string, reason: string, meta: Meta): Promise<FleetPaymentNoticeView> {
  const notice = await submittedNotice(tx, id)
  const [after] = await tx
    .update(fleetPaymentNotices)
    .set({ status: 'rejected', rejectionReason: reason, handledBy: principal.userId, handledAt: sql`now()`, updatedBy: principal.userId })
    .where(eq(fleetPaymentNotices.id, notice.id))
    .returning()
  await writeAudit(tx, { actor: principal, action: 'reject', entity: 'fleet_payment_notice', entityId: notice.id, before: notice, after, ...meta })
  return noticeView(after!)
}
