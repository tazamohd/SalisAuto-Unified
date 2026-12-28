/** Workshop floor (CC-10): the rules behind blocked work, the reception queue
 *  and the waiting-room displays — which jobs count as blocked, how a ticket
 *  is numbered and moved, and how a display link is minted and revoked.
 *
 *  Queries live in `workshop-floor.repository.ts`; the grants (`jobcards`,
 *  `appointments`) and the staff-only refusal are checked by the route.
 */
import { createHash, randomBytes } from 'node:crypto'
import { ulid } from 'ulid'
import {
  BOOKING_REQUEST_LIMIT,
  appointmentStartsAt,
  arrivalStateOf,
  canMoveQueueEntry,
  fieldHidden,
  type ArrivalState,
  type BlockedWorkItem,
  type ExpectedArrival,
  type JobHoldCreate,
  type JobHoldReason,
  type JobHoldRelease,
  type JobStage,
  type ReceptionQueueEntry,
  type ReceptionQueueRead,
  type ReceptionQueueSource,
  type ReceptionQueueStatus,
  type ReceptionQueueTransition,
  type ReceptionWalkInCreate,
  type WaitingRoomDisplay,
  type WaitingRoomDisplayCreate,
  type WaitingRoomDisplayRevoke,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { assertNotCancelled } from '../workshop/job-cancel.service'
import * as repo from './workshop-floor.repository'
import type { DisplayRow, HoldRow, QueueRow } from './workshop-floor.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Stages a job is still on the floor in. Invoiced and closed jobs are not
 *  blocked by anything; they are finished. */
const FLOOR_STAGES: readonly JobStage[] = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery']

/** 32 bytes — the approval link's entropy (`APPROVAL_TOKEN_BYTES`). */
const DISPLAY_TOKEN_BYTES = 32

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

export const iso = (value: Date | string | null): string | null =>
  value === null ? null : (value instanceof Date ? value : new Date(value)).toISOString()

const minutesSince = (from: Date | string, now: Date): number =>
  Math.max(0, Math.floor((now.getTime() - new Date(from).getTime()) / 60_000))

/* ──────────────────────────────────────────────────────────── the floor */

/** Today in Riyadh, from the database's clock — the day a ticket counts in. */
async function riyadhToday(tx: Tx): Promise<string> {
  const day = await repo.riyadhToday(tx)
  if (!day) throw new Error('the database returned no date')
  return day
}

/** The branch a counter action belongs to. A branch-confined caller's own
 *  branch, always; an org-wide caller must name one, and it must be a branch
 *  they can see. */
async function resolveBranch(tx: Tx, principal: Principal, requested: string | undefined | null): Promise<string> {
  if (principal.branchId) {
    if (requested && requested !== principal.branchId) {
      throw forbidden({
        en: 'You can only act for your own branch.',
        ar: 'يمكنك تنفيذ الإجراءات لفرعك فقط.',
      })
    }
    return principal.branchId
  }
  if (!requested) throw badRequest('Choose the branch this is for.', 'branchId')
  const branch = await repo.findBranch(tx, requested)
  if (!branch) throw notFound('Branch')
  return branch.id
}

async function namesOf(tx: Tx, ids: readonly (string | null)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  if (wanted.length === 0) return new Map()
  const rows = await repo.userNames(tx, wanted)
  return new Map(rows.map((row) => [row.id, row.name]))
}

/** A live job card on the floor, under the caller's RLS — invisible is 404. */
async function loadFloorJob(tx: Tx, id: string) {
  const job = await repo.findLiveJob(tx, id)
  if (!job) throw notFound('Job card')
  return job
}

/* ────────────────────────────────────────────────────────── blocked work */

export async function blockedWork(tx: Tx, now = new Date()): Promise<BlockedWorkItem[]> {
  const holds = await repo.listOpenHolds(tx, FLOOR_STAGES)

  /* A live job whose estimate is out with the customer. `since` is the
   * estimate's last change: there is no "sent at" column, and the move to
   * `sent` is the last edit a sent estimate normally receives. The owner is
   * whoever submitted it — the advisor chasing the answer. */
  const pending = await repo.listSentEstimates(tx, FLOOR_STAGES)

  const names = await namesOf(tx, [
    ...holds.map((row) => row.ownerUserId),
    ...pending.map((row) => row.submittedBy ?? row.createdBy),
  ])

  const items: BlockedWorkItem[] = [
    ...holds.map((row) => ({
      source: 'hold' as const,
      holdId: row.holdId,
      jobCardId: row.jobCardId,
      jobCode: row.jobCode,
      stage: row.stage as JobStage,
      reason: row.reason as JobHoldReason,
      note: row.note,
      since: iso(row.since) as string,
      ageMinutes: minutesSince(row.since, now),
      ownerUserId: row.ownerUserId,
      ownerName: row.ownerUserId ? names.get(row.ownerUserId) ?? null : null,
      estimateId: null,
      estimateCode: null,
      customerName: row.customerName,
      vehicleLabel: row.vehicleLabel,
    })),
    ...pending.map((row) => {
      const owner = row.submittedBy ?? row.createdBy
      return {
        source: 'estimate' as const,
        holdId: null,
        jobCardId: row.jobCardId,
        jobCode: row.jobCode,
        stage: row.stage as JobStage,
        reason: 'approval' as const,
        note: null,
        since: iso(row.since) as string,
        ageMinutes: minutesSince(row.since, now),
        ownerUserId: owner,
        ownerName: owner ? names.get(owner) ?? null : null,
        estimateId: row.estimateId,
        estimateCode: row.estimateCode,
        customerName: row.customerName,
        vehicleLabel: row.vehicleLabel,
      }
    }),
  ]
  /* Oldest first: the supervisor's question is "what has been stuck longest". */
  return items.sort((a, b) => b.ageMinutes - a.ageMinutes || a.jobCode.localeCompare(b.jobCode))
}

export async function placeHold(
  tx: Tx,
  principal: Principal,
  jobId: string,
  body: JobHoldCreate,
  meta: AuditMeta = {},
): Promise<HoldRow> {
  const job = await loadFloorJob(tx, jobId)
  assertNotCancelled(job)
  if (!FLOOR_STAGES.includes(job.stage as JobStage)) {
    throw ruleViolated(`Job card ${job.code} is ${job.stage}; it has left the floor and cannot be put on hold.`, 'stage')
  }
  const ownerUserId = body.ownerUserId ?? principal.userId
  if (body.ownerUserId) {
    const owner = await repo.findLiveUser(tx, body.ownerUserId)
    if (!owner) throw badRequest('The owner must be a member of this workshop.', 'ownerUserId')
  }
  const open = await repo.findOpenHold(tx, job.id, body.reason)
  if (open) throw conflict(`Job card ${job.code} is already on hold for ${body.reason}.`)

  const row = await repo.insertHold(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: job.branchId ?? principal.branchId,
    jobCardId: job.id,
    reason: body.reason,
    note: body.note ?? null,
    ownerUserId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Hold')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'job_hold',
    entityId: row.id,
    after: row,
    reason: `job ${job.code} on hold: ${body.reason}`,
    ...meta,
  })
  return row
}

export async function releaseHold(
  tx: Tx,
  principal: Principal,
  holdId: string,
  body: JobHoldRelease,
  meta: AuditMeta = {},
): Promise<{ id: string; releasedAt: string | null }> {
  const released = await repo.releaseOpenHold(tx, holdId, {
    releasedBy: principal.userId,
    releaseNote: body.note ?? null,
    updatedBy: principal.userId,
  })
  if (!released) {
    const existing = await repo.findHold(tx, holdId)
    if (!existing) throw notFound('Hold')
    throw conflict('This hold was already released.')
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'release',
    entity: 'job_hold',
    entityId: released.id,
    after: released,
    reason: body.note ?? null,
    ...meta,
  })
  return { id: released.id, releasedAt: iso(released.releasedAt) }
}

/* ─────────────────────────────────────────────────────── reception queue */

export function presentEntry(row: QueueRow, position: number | null, appointmentTime: string | null, now: Date): ReceptionQueueEntry {
  const end = row.servedAt ?? row.leftAt ?? row.calledAt ?? now
  return {
    id: row.id,
    ticketNumber: row.ticketNumber,
    serviceDate: String(row.serviceDate),
    source: row.source as ReceptionQueueSource,
    appointmentId: row.appointmentId,
    appointmentTime,
    customerId: row.customerId,
    customerName: row.customerName,
    phone: row.phone,
    vehicleId: row.vehicleId,
    vehicleLabel: row.vehicleLabel,
    plate: row.plate,
    reason: row.reason,
    status: row.status as ReceptionQueueStatus,
    arrivedAt: iso(row.arrivedAt) as string,
    calledAt: iso(row.calledAt),
    servedAt: iso(row.servedAt),
    leftAt: iso(row.leftAt),
    jobCardId: row.jobCardId,
    position,
    waitedMinutes: minutesSince(row.arrivedAt, new Date(end)),
  }
}

/** The next ticket for (org, branch, day). The advisory lock serialises two
 *  counters taking a number at the same moment; it is transaction-scoped, so
 *  it is released with the insert that used the number. */
async function nextTicket(tx: Tx, orgId: string, branchId: string, serviceDate: string): Promise<number> {
  await repo.lockTicketCounter(tx, orgId, branchId, serviceDate)
  return (await repo.maxTicketNumber(tx, orgId, branchId, serviceDate)) + 1
}

export async function queue(
  tx: Tx,
  principal: Principal,
  query: { date?: string; branchId?: string },
  now: Date,
): Promise<ReceptionQueueRead> {
  const today = await riyadhToday(tx)
  const serviceDate = query.date ?? today
  const branchId = principal.branchId ?? query.branchId ?? null
  const hidePhone = fieldHidden('Customer contact details', principal.role)
  const hideNote = fieldHidden('Booking notes', principal.role)
  const phoneOf = (phone: string | null) => (hidePhone ? null : phone)

  const rows = await repo.listQueueEntries(tx, serviceDate, branchId)

  let position = 0
  const entries = rows.map(({ entry, timeLabel, customerPhone }) => {
    const place = entry.status === 'waiting' ? (position += 1) : null
    const shown = presentEntry(entry, place, timeLabel ?? null, now)
    return { ...shown, phone: phoneOf(shown.phone ?? customerPhone) }
  })

  const booked = await repo.listDayBookings(tx, serviceDate, branchId)
  /* A `completed` booking opened its job card; the ticket names the card when
   * there was one, and the card names the booking either way. */
  const kept = booked.filter((row) => row.status === 'completed').map((row) => row.appointmentId)
  const cards = kept.length > 0 ? await repo.jobCardsOfBookings(tx, principal.orgId, kept) : []
  const cardOf = new Map(cards.map((card) => [card.appointmentId, card.id]))

  const count: Record<ArrivalState, number> = { arrived: 0, expected: 0, late: 0, no_show: 0 }
  const listed = new Set(entries.map((entry) => entry.appointmentId))
  const expected: ExpectedArrival[] = []
  const settled: ExpectedArrival[] = []
  for (const { startMinute, ticketId, ticketJobCardId, ...row } of booked) {
    const startsAt = appointmentStartsAt(serviceDate, startMinute)
    const state = arrivalStateOf({ status: row.status, ticketed: ticketId !== null, startsAt }, now)
    if (!state) continue
    count[state] += 1
    /* Its ticket is already a line of the day's queue. */
    if (listed.has(row.appointmentId)) continue
    const line: ExpectedArrival = {
      ...row,
      phone: phoneOf(row.phone),
      state,
      lateMinutes: state === 'late' ? minutesSince(startsAt, now) : null,
      jobCardId: ticketJobCardId ?? cardOf.get(row.appointmentId) ?? null,
    }
    if (state === 'expected' || state === 'late') expected.push(line)
    else settled.push(line)
  }

  /* Requests are what is still to answer, so they start from today whatever
   * day is being read. */
  const asked = await repo.listBookingRequests(tx, today, branchId, BOOKING_REQUEST_LIMIT)

  return {
    serviceDate,
    generatedAt: now.toISOString(),
    entries,
    expected,
    settled,
    figures: {
      booked: count.arrived + count.expected + count.late + count.no_show,
      arrived: count.arrived,
      expected: count.expected,
      late: count.late,
      noShow: count.no_show,
      requests: asked[0]?.total ?? 0,
    },
    requests: asked.map(({ total: _total, requestedAt, phone, note, ...row }) => ({
      ...row,
      phone: phoneOf(phone),
      note: hideNote ? null : note,
      requestedAt: iso(requestedAt) as string,
    })),
  }
}

export async function takeWalkIn(
  tx: Tx,
  principal: Principal,
  body: ReceptionWalkInCreate,
  meta: AuditMeta = {},
): Promise<QueueRow> {
  const branchId = await resolveBranch(tx, principal, body.branchId)
  const serviceDate = await riyadhToday(tx)
  const ticketNumber = await nextTicket(tx, principal.orgId, branchId, serviceDate)
  const inserted = await repo.insertQueueEntry(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId,
    serviceDate,
    ticketNumber,
    source: 'walk_in',
    appointmentId: null,
    customerId: body.customerId ?? null,
    customerName: body.customerName,
    phone: body.phone ?? null,
    vehicleId: body.vehicleId ?? null,
    vehicleLabel: body.vehicleLabel ?? null,
    plate: body.plate ?? null,
    reason: body.reason ?? null,
    status: 'waiting',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!inserted) throw notFound('Queue entry')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'reception_queue_entry',
    entityId: inserted.id,
    after: inserted,
    reason: `walk-in ticket ${ticketNumber}`,
    ...meta,
  })
  return inserted
}

/** The booked customer is at the counter.
 *
 *  The entry is the appointment's: customer, vehicle and plate are copied
 *  from it, not from the request. A cancelled or no-show booking did not
 *  arrive; a `completed` one already opened its job card; a booking already
 *  in the queue is a double tap, answered 409 by the pre-check here and by
 *  the partial unique index under a race. The appointment's own status does
 *  not move — "arrived" is not a state in its status set, and the job card
 *  hand-off (`POST /appointments/:id/job-card`) is what closes it. */
export async function arrive(
  tx: Tx,
  principal: Principal,
  appointmentId: string,
  meta: AuditMeta = {},
): Promise<{ row: QueueRow; timeLabel: string }> {
  const appointment = await repo.findLiveAppointment(tx, appointmentId)
  if (!appointment) throw notFound('Appointment')
  if (appointment.status === 'cancelled' || appointment.status === 'no-show') {
    throw ruleViolated(`A ${appointment.status} appointment did not arrive.`, 'status')
  }
  if (appointment.status === 'completed') {
    throw ruleViolated('This appointment has already been turned into a job card.', 'status')
  }
  const already = await repo.findEntryForAppointment(tx, appointment.id)
  if (already) throw conflict(`This appointment already arrived as ticket ${already.ticketNumber}.`)

  const branchId = await resolveBranch(tx, principal, appointment.branchId)
  const serviceDate = await riyadhToday(tx)
  const ticketNumber = await nextTicket(tx, principal.orgId, branchId, serviceDate)
  const inserted = await repo.insertQueueEntry(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId,
    serviceDate,
    ticketNumber,
    source: 'appointment',
    appointmentId: appointment.id,
    customerId: appointment.customerId,
    customerName: appointment.customerName,
    phone: null,
    vehicleId: appointment.vehicleId,
    vehicleLabel: appointment.vehicleLabel,
    plate: appointment.plate,
    reason: appointment.serviceLabel,
    status: 'waiting',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!inserted) throw notFound('Queue entry')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'reception_queue_entry',
    entityId: inserted.id,
    after: inserted,
    reason: `appointment arrival ${appointment.timeLabel}, ticket ${ticketNumber}`,
    ...meta,
  })
  return { row: inserted, timeLabel: appointment.timeLabel }
}

export async function transition(
  tx: Tx,
  principal: Principal,
  entryId: string,
  body: ReceptionQueueTransition,
  now: Date,
  meta: AuditMeta = {},
): Promise<ReceptionQueueEntry> {
  const before = await repo.lockQueueEntry(tx, entryId)
  if (!before) throw notFound('Queue entry')
  const from = before.status as ReceptionQueueStatus
  if (!canMoveQueueEntry(from, body.to)) {
    throw ruleViolated(`A ${from} ticket cannot move to ${body.to}.`, 'to')
  }
  if (body.jobCardId && body.to !== 'served') {
    throw badRequest('A job card is linked only when the ticket is served.', 'jobCardId')
  }
  let jobCardId = before.jobCardId
  if (body.jobCardId) jobCardId = (await loadFloorJob(tx, body.jobCardId)).id

  const after = await repo.moveQueueEntry(tx, before.id, from, {
    status: body.to,
    calledAt: body.to === 'called' ? 'now' : body.to === 'waiting' ? null : before.calledAt,
    servedAt: body.to === 'served' ? 'now' : null,
    leftAt: body.to === 'left' ? 'now' : null,
    jobCardId,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This ticket changed since you loaded it.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'reception_queue_entry',
    entityId: after.id,
    before: { status: from },
    after: { status: after.status, jobCardId: after.jobCardId },
    ...meta,
  })
  return presentEntry(after, null, null, now)
}

/* ───────────────────────────────────────────────── waiting-room displays */

export const presentDisplay = (row: DisplayRow): WaitingRoomDisplay => ({
  id: row.id,
  label: row.label,
  branchId: row.branchId,
  createdAt: iso(row.createdAt) as string,
  revokedAt: iso(row.revokedAt),
  revokeReason: row.revokeReason,
})

export async function displays(tx: Tx): Promise<WaitingRoomDisplay[]> {
  return (await repo.listDisplays(tx)).map(presentDisplay)
}

/** Mints a display link. The plaintext token is in this result and nowhere
 *  else, ever: the table holds its SHA-256. */
export async function issueDisplay(
  tx: Tx,
  principal: Principal,
  body: WaitingRoomDisplayCreate,
  meta: AuditMeta = {},
): Promise<{ row: DisplayRow; token: string }> {
  const branchId = await resolveBranch(tx, principal, body.branchId)
  const token = randomBytes(DISPLAY_TOKEN_BYTES).toString('base64url')
  const row = await repo.insertDisplay(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId,
    label: body.label,
    tokenHash: sha256(token),
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Display')
  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'waiting_room_display',
    entityId: row.id,
    after: { label: row.label, branchId: row.branchId },
    ...meta,
  })
  return { row, token }
}

/** Revokes a display link. Effective on the board's next request: the
 *  public route reads `revoked_at` every time. */
export async function revokeDisplay(
  tx: Tx,
  principal: Principal,
  displayId: string,
  body: WaitingRoomDisplayRevoke,
  meta: AuditMeta = {},
): Promise<WaitingRoomDisplay> {
  const revoked = await repo.revokeLiveDisplay(tx, displayId, {
    revokedBy: principal.userId,
    revokeReason: body.reason,
    updatedBy: principal.userId,
  })
  if (!revoked) {
    const existing = await repo.findDisplay(tx, displayId)
    if (!existing) throw notFound('Display')
    throw conflict('This display link was already revoked.')
  }
  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'waiting_room_display',
    entityId: revoked.id,
    reason: body.reason,
    after: { action: 'revoked' },
    ...meta,
  })
  return presentDisplay(revoked)
}
