/** Workshop floor (CC-10) — the three screens a supervisor and a counter run
 *  the day from.
 *
 *  1. **Blocked work** (`GET /workshop/blocked-work`, `POST /jobs/:id/holds`,
 *     `POST /job-holds/:id/release`). A job waiting on parts, or on an
 *     approval no other row holds, is *recorded* as a hold with its owner —
 *     nothing ties a job card to its parts, so there is nothing to derive it
 *     from. A job waiting on its own `sent` estimate is *derived* and folded in
 *     beside them, so the list cannot disagree with the estimate.
 *
 *  2. **Reception queue** (`GET /reception/queue`, `POST /reception/queue`,
 *     `POST /appointments/:id/arrive`, `POST /reception/queue/:id/transition`).
 *     A walk-in is taken at the counter; an arrival for a booking is taken
 *     *from* the booking — the customer, vehicle and plate are the
 *     appointment's, never retyped — and a booking arrives once. Ticket numbers
 *     count per branch per Riyadh day, handed out under a transaction-scoped
 *     advisory lock so two counters never call the same number.
 *
 *  3. **Waiting-room displays** (`GET|POST /waiting-room/displays`,
 *     `POST /waiting-room/displays/:id/revoke`). A display is a bearer link to
 *     a public board for one branch. The plaintext token is returned once, at
 *     creation; only its SHA-256 is stored. Revoking it is immediate — the
 *     public route (`routes/public-waiting-room.ts`) refuses a revoked link
 *     with the same 404 as an unknown one.
 *
 *  Permissions: blocked work is `jobcards` (`v` to read, `e` to record or
 *  release — the same grant that moves the job), the queue and the displays
 *  are `appointments` (`v` to read, `c` to take an arrival, `e` to move a
 *  ticket or manage a display) — the counter's module. All of these are staff
 *  surfaces: a customer holds `jobcards:v` and `appointments:vc` for their own
 *  portal, and a supplier is not on the floor, so both scopes are refused
 *  before any read. RLS would narrow them anyway; the refusal says so plainly.
 */
import { createHash, randomBytes } from 'node:crypto'
import { and, asc, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import {
  canMoveQueueEntry,
  jobHoldCreate,
  jobHoldRelease,
  receptionQueueTransition,
  receptionWalkInCreate,
  waitingRoomDisplayCreate,
  waitingRoomDisplayRevoke,
  type BlockedWorkItem,
  type ExpectedArrival,
  type JobHoldReason,
  type JobStage,
  type ReceptionQueueEntry,
  type ReceptionQueueSource,
  type ReceptionQueueStatus,
  type WaitingRoomDisplay,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import {
  appointments,
  branches,
  estimates,
  jobCards,
  jobHolds,
  receptionQueueEntries,
  users,
  waitingRoomDisplays,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { readStuckJobs } from '../jobs/stuck-jobs'

/** Stages a job is still on the floor in. Invoiced and closed jobs are not
 *  blocked by anything; they are finished. */
const FLOOR_STAGES: readonly JobStage[] = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery']

/** 32 bytes — the approval link's entropy (`APPROVAL_TOKEN_BYTES`). */
const DISPLAY_TOKEN_BYTES = 32

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

/** The floor screens are staff surfaces. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('The workshop floor is read by workshop staff.')
  }
}

function parse<S extends z.ZodTypeAny>(schema: S, body: unknown, fallback: string): z.infer<S> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.'))
  }
  return parsed.data
}

const iso = (value: Date | string | null): string | null =>
  value === null ? null : (value instanceof Date ? value : new Date(value)).toISOString()

const minutesSince = (from: Date | string, now: Date): number =>
  Math.max(0, Math.floor((now.getTime() - new Date(from).getTime()) / 60_000))

/** Today in Riyadh, from the database's clock — the day a ticket counts in. */
async function riyadhToday(tx: Tx): Promise<string> {
  const rows = (await tx.execute(sql`select ((now() at time zone 'Asia/Riyadh')::date)::text as d`)) as unknown as Array<{ d: string }>
  const day = rows[0]?.d
  if (!day) throw new Error('the database returned no date')
  return day
}

/** The branch a counter action belongs to. A branch-confined caller's own
 *  branch, always; an org-wide caller must name one, and it must be a branch
 *  they can see. */
async function resolveBranch(tx: Tx, principal: Principal, requested: string | undefined | null): Promise<string> {
  if (principal.branchId) {
    if (requested && requested !== principal.branchId) {
      throw forbidden('You can only act for your own branch.')
    }
    return principal.branchId
  }
  if (!requested) throw badRequest('Choose the branch this is for.', 'branchId')
  const [branch] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.id, requested), isNull(branches.deletedAt)))
    .limit(1)
  if (!branch) throw notFound('Branch')
  return branch.id
}

async function namesOf(tx: Tx, ids: readonly (string | null)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  if (wanted.length === 0) return new Map()
  const rows = await tx.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, wanted))
  return new Map(rows.map((row) => [row.id, row.name]))
}

/** A live job card on the floor, under the caller's RLS — invisible is 404. */
async function loadFloorJob(tx: Tx, id: string) {
  const [job] = await tx
    .select({ id: jobCards.id, code: jobCards.code, stage: jobCards.stage, branchId: jobCards.branchId })
    .from(jobCards)
    .where(and(eq(jobCards.id, id), isNull(jobCards.deletedAt)))
    .limit(1)
  if (!job) throw notFound('Job card')
  return job
}

/* ────────────────────────────────────────────────────────── blocked work */

async function readBlockedWork(tx: Tx, now = new Date()): Promise<BlockedWorkItem[]> {
  const holds = await tx
    .select({
      holdId: jobHolds.id,
      jobCardId: jobCards.id,
      jobCode: jobCards.code,
      stage: jobCards.stage,
      reason: jobHolds.reason,
      note: jobHolds.note,
      since: jobHolds.raisedAt,
      ownerUserId: jobHolds.ownerUserId,
      customerName: jobCards.customerName,
      vehicleLabel: jobCards.vehicleLabel,
    })
    .from(jobHolds)
    .innerJoin(jobCards, eq(jobCards.id, jobHolds.jobCardId))
    .where(
      and(
        isNull(jobHolds.releasedAt),
        isNull(jobHolds.deletedAt),
        isNull(jobCards.deletedAt),
        inArray(jobCards.stage, [...FLOOR_STAGES]),
      ),
    )

  /* A live job whose estimate is out with the customer. `since` is the
   * estimate's last change: there is no "sent at" column, and the move to
   * `sent` is the last edit a sent estimate normally receives. The owner is
   * whoever submitted it — the advisor chasing the answer. */
  const pending = await tx
    .select({
      jobCardId: jobCards.id,
      jobCode: jobCards.code,
      stage: jobCards.stage,
      since: estimates.updatedAt,
      submittedBy: estimates.submittedBy,
      createdBy: estimates.createdBy,
      estimateId: estimates.id,
      estimateCode: estimates.code,
      customerName: jobCards.customerName,
      vehicleLabel: jobCards.vehicleLabel,
    })
    .from(estimates)
    .innerJoin(jobCards, eq(jobCards.id, estimates.jobCardId))
    .where(
      and(
        eq(estimates.status, 'sent'),
        isNull(estimates.deletedAt),
        isNull(jobCards.deletedAt),
        inArray(jobCards.stage, [...FLOOR_STAGES]),
      ),
    )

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

/* ─────────────────────────────────────────────────────── reception queue */

type QueueRow = typeof receptionQueueEntries.$inferSelect

function presentEntry(row: QueueRow, position: number | null, appointmentTime: string | null, now: Date): ReceptionQueueEntry {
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
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`reception-ticket:${orgId}:${branchId}:${serviceDate}`}, 0))`,
  )
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${receptionQueueEntries.ticketNumber}), 0)::int` })
    .from(receptionQueueEntries)
    .where(
      and(
        eq(receptionQueueEntries.orgId, orgId),
        eq(receptionQueueEntries.branchId, branchId),
        eq(receptionQueueEntries.serviceDate, serviceDate),
      ),
    )
  return Number(row?.max ?? 0) + 1
}

const dateParam = /^\d{4}-\d{2}-\d{2}$/

export function registerWorkshopFloorRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ---------------------------------------------------------- blocked work */

  app.get('/workshop/blocked-work', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    requireStaff(principal)
    const now = new Date()
    const rows = await withTenant(deps.db, principal, (tx) => readBlockedWork(tx, now))
    return { generatedAt: now.toISOString(), rows }
  })

  /* Stuck jobs: live cards that have stayed at one stage past the garage's
   * threshold (`workshop.stuck*Minutes`), longest overdue first. The same
   * read the escalation worker uses (`jobs/stuck-jobs.ts`), so the list and
   * the notifications cannot disagree; `escalatedAt` says whether managers
   * have been told yet. */
  app.get('/workshop/stuck-jobs', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    requireStaff(principal)
    const now = new Date()
    const rows = await withTenant(deps.db, principal, (tx) => readStuckJobs(tx, principal.orgId, now))
    return { generatedAt: now.toISOString(), rows }
  })

  app.post('/jobs/:id/holds', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    requireStaff(principal)
    const body = parse(jobHoldCreate, request.body, 'Invalid hold.')
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const job = await loadFloorJob(tx, id)
      if (!FLOOR_STAGES.includes(job.stage as JobStage)) {
        throw ruleViolated(`Job card ${job.code} is ${job.stage}; it has left the floor and cannot be put on hold.`, 'stage')
      }
      const ownerUserId = body.ownerUserId ?? principal.userId
      if (body.ownerUserId) {
        const [owner] = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.id, body.ownerUserId), isNull(users.deletedAt)))
          .limit(1)
        if (!owner) throw badRequest('The owner must be a member of this workshop.', 'ownerUserId')
      }
      const [open] = await tx
        .select({ id: jobHolds.id })
        .from(jobHolds)
        .where(
          and(
            eq(jobHolds.jobCardId, job.id),
            eq(jobHolds.reason, body.reason),
            isNull(jobHolds.releasedAt),
            isNull(jobHolds.deletedAt),
          ),
        )
        .limit(1)
      if (open) throw conflict(`Job card ${job.code} is already on hold for ${body.reason}.`)

      const [row] = await tx
        .insert(jobHolds)
        .values({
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
        .returning()
      if (!row) throw notFound('Hold')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'job_hold',
        entityId: row.id,
        after: row,
        reason: `job ${job.code} on hold: ${body.reason}`,
        ...metaOf(request),
      })
      return row
    })
    reply.code(201)
    return {
      id: created.id,
      jobCardId: created.jobCardId,
      reason: created.reason,
      note: created.note,
      ownerUserId: created.ownerUserId,
      raisedAt: iso(created.raisedAt),
    }
  })

  app.post('/job-holds/:id/release', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    requireStaff(principal)
    const body = parse(jobHoldRelease, request.body, 'Invalid release.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const [released] = await tx
        .update(jobHolds)
        .set({
          releasedAt: sql`now()`,
          releasedBy: principal.userId,
          releaseNote: body.note ?? null,
          updatedBy: principal.userId,
        })
        .where(and(eq(jobHolds.id, id), isNull(jobHolds.releasedAt), isNull(jobHolds.deletedAt)))
        .returning()
      if (!released) {
        const [existing] = await tx
          .select({ id: jobHolds.id })
          .from(jobHolds)
          .where(and(eq(jobHolds.id, id), isNull(jobHolds.deletedAt)))
          .limit(1)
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
        ...metaOf(request),
      })
      return { id: released.id, releasedAt: iso(released.releasedAt) }
    })
  })

  /* ------------------------------------------------------- reception queue */

  app.get('/reception/queue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'v')
    requireStaff(principal)
    const query = (request.query ?? {}) as { date?: string; branchId?: string }
    if (query.date !== undefined && !dateParam.test(query.date)) {
      throw badRequest('Expected the date as YYYY-MM-DD.', 'date')
    }
    const now = new Date()

    return withTenant(deps.db, principal, async (tx) => {
      const serviceDate = query.date ?? (await riyadhToday(tx))
      const branchId = principal.branchId ?? query.branchId ?? null

      const entryFilters = [eq(receptionQueueEntries.serviceDate, serviceDate), isNull(receptionQueueEntries.deletedAt)]
      if (branchId) entryFilters.push(eq(receptionQueueEntries.branchId, branchId))
      const rows = await tx
        .select({ entry: receptionQueueEntries, timeLabel: appointments.timeLabel })
        .from(receptionQueueEntries)
        .leftJoin(appointments, eq(appointments.id, receptionQueueEntries.appointmentId))
        .where(and(...entryFilters))
        .orderBy(asc(receptionQueueEntries.arrivedAt), asc(receptionQueueEntries.ticketNumber))

      let position = 0
      const entries = rows.map(({ entry, timeLabel }) => {
        const place = entry.status === 'waiting' ? (position += 1) : null
        return presentEntry(entry, place, timeLabel ?? null, now)
      })

      /* Bookings for the day still expected at the counter: kept (not
       * cancelled or a no-show), not yet turned into a job card (`completed`),
       * and not already in the queue. */
      const arrived = rows.map(({ entry }) => entry.appointmentId).filter((value): value is string => Boolean(value))
      const expectedFilters = [
        eq(appointments.scheduledDate, serviceDate),
        isNull(appointments.deletedAt),
        inArray(appointments.status, ['confirmed', 'awaiting']),
      ]
      if (branchId) expectedFilters.push(eq(appointments.branchId, branchId))
      if (arrived.length > 0) expectedFilters.push(notInArray(appointments.id, arrived))
      const expected: ExpectedArrival[] = await tx
        .select({
          appointmentId: appointments.id,
          timeLabel: appointments.timeLabel,
          customerName: appointments.customerName,
          vehicleLabel: appointments.vehicleLabel,
          plate: appointments.plate,
          serviceLabel: appointments.serviceLabel,
          status: appointments.status,
        })
        .from(appointments)
        .where(and(...expectedFilters))
        .orderBy(asc(appointments.startMinute))

      return { serviceDate, generatedAt: now.toISOString(), entries, expected }
    })
  })

  app.post('/reception/queue', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'c')
    requireStaff(principal)
    const body = parse(receptionWalkInCreate, request.body, 'Invalid walk-in.')
    const now = new Date()

    const row = await withTenant(deps.db, principal, async (tx) => {
      const branchId = await resolveBranch(tx, principal, body.branchId)
      const serviceDate = await riyadhToday(tx)
      const ticketNumber = await nextTicket(tx, principal.orgId, branchId, serviceDate)
      const [inserted] = await tx
        .insert(receptionQueueEntries)
        .values({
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
        .returning()
      if (!inserted) throw notFound('Queue entry')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'reception_queue_entry',
        entityId: inserted.id,
        after: inserted,
        reason: `walk-in ticket ${ticketNumber}`,
        ...metaOf(request),
      })
      return inserted
    })
    reply.code(201)
    return presentEntry(row, null, null, now)
  })

  /** `POST /appointments/:id/arrive` — the booked customer is at the counter.
   *
   *  The entry is the appointment's: customer, vehicle and plate are copied
   *  from it, not from the request. A cancelled or no-show booking did not
   *  arrive; a `completed` one already opened its job card; a booking already
   *  in the queue is a double tap, answered 409 by the pre-check here and by
   *  the partial unique index under a race. The appointment's own status does
   *  not move — "arrived" is not a state in its status set, and the job card
   *  hand-off (`POST /appointments/:id/job-card`) is what closes it. */
  app.post('/appointments/:id/arrive', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'c')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const now = new Date()

    const result = await withTenant(deps.db, principal, async (tx) => {
      const [appointment] = await tx
        .select()
        .from(appointments)
        .where(and(eq(appointments.id, id), isNull(appointments.deletedAt)))
        .limit(1)
      if (!appointment) throw notFound('Appointment')
      if (appointment.status === 'cancelled' || appointment.status === 'no-show') {
        throw ruleViolated(`A ${appointment.status} appointment did not arrive.`, 'status')
      }
      if (appointment.status === 'completed') {
        throw ruleViolated('This appointment has already been turned into a job card.', 'status')
      }
      const [already] = await tx
        .select({ ticketNumber: receptionQueueEntries.ticketNumber })
        .from(receptionQueueEntries)
        .where(and(eq(receptionQueueEntries.appointmentId, appointment.id), isNull(receptionQueueEntries.deletedAt)))
        .limit(1)
      if (already) throw conflict(`This appointment already arrived as ticket ${already.ticketNumber}.`)

      const branchId = await resolveBranch(tx, principal, appointment.branchId)
      const serviceDate = await riyadhToday(tx)
      const ticketNumber = await nextTicket(tx, principal.orgId, branchId, serviceDate)
      const [inserted] = await tx
        .insert(receptionQueueEntries)
        .values({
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
        .returning()
      if (!inserted) throw notFound('Queue entry')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'reception_queue_entry',
        entityId: inserted.id,
        after: inserted,
        reason: `appointment arrival ${appointment.timeLabel}, ticket ${ticketNumber}`,
        ...metaOf(request),
      })
      return { row: inserted, timeLabel: appointment.timeLabel }
    })
    reply.code(201)
    return presentEntry(result.row, null, result.timeLabel, now)
  })

  app.post('/reception/queue/:id/transition', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parse(receptionQueueTransition, request.body, 'Invalid move.')
    const { id } = request.params as { id: string }
    const now = new Date()

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(receptionQueueEntries)
        .where(and(eq(receptionQueueEntries.id, id), isNull(receptionQueueEntries.deletedAt)))
        .limit(1)
        .for('update')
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

      const stamp = sql`now()`
      const [after] = await tx
        .update(receptionQueueEntries)
        .set({
          status: body.to,
          calledAt: body.to === 'called' ? stamp : body.to === 'waiting' ? null : before.calledAt,
          servedAt: body.to === 'served' ? stamp : null,
          leftAt: body.to === 'left' ? stamp : null,
          jobCardId,
          updatedBy: principal.userId,
        })
        .where(and(eq(receptionQueueEntries.id, before.id), eq(receptionQueueEntries.status, from)))
        .returning()
      if (!after) throw conflict('This ticket changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'reception_queue_entry',
        entityId: after.id,
        before: { status: from },
        after: { status: after.status, jobCardId: after.jobCardId },
        ...metaOf(request),
      })
      return presentEntry(after, null, null, now)
    })
  })

  /* ------------------------------------------------- waiting-room displays */

  const presentDisplay = (row: typeof waitingRoomDisplays.$inferSelect): WaitingRoomDisplay => ({
    id: row.id,
    label: row.label,
    branchId: row.branchId,
    createdAt: iso(row.createdAt) as string,
    revokedAt: iso(row.revokedAt),
    revokeReason: row.revokeReason,
  })

  app.get('/waiting-room/displays', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'v')
    requireStaff(principal)
    const rows = await withTenant(deps.db, principal, (tx) =>
      tx
        .select()
        .from(waitingRoomDisplays)
        .where(isNull(waitingRoomDisplays.deletedAt))
        .orderBy(asc(waitingRoomDisplays.createdAt)),
    )
    return { rows: rows.map(presentDisplay) }
  })

  /** Mints a display link. The plaintext token is in this response and
   *  nowhere else, ever: the table holds its SHA-256. */
  app.post('/waiting-room/displays', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parse(waitingRoomDisplayCreate, request.body, 'Invalid display.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const branchId = await resolveBranch(tx, principal, body.branchId)
      const token = randomBytes(DISPLAY_TOKEN_BYTES).toString('base64url')
      const [row] = await tx
        .insert(waitingRoomDisplays)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId,
          label: body.label,
          tokenHash: sha256(token),
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Display')
      await writeAudit(tx, {
        actor: principal,
        action: 'issue',
        entity: 'waiting_room_display',
        entityId: row.id,
        after: { label: row.label, branchId: row.branchId },
        ...metaOf(request),
      })
      return { row, token }
    })
    reply.code(201)
    return { display: presentDisplay(created.row), token: created.token }
  })

  /** Revokes a display link. Effective on the board's next request: the
   *  public route reads `revoked_at` every time. */
  app.post('/waiting-room/displays/:id/revoke', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parse(waitingRoomDisplayRevoke, request.body, 'Invalid revocation.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const [revoked] = await tx
        .update(waitingRoomDisplays)
        .set({
          revokedAt: sql`now()`,
          revokedBy: principal.userId,
          revokeReason: body.reason,
          updatedBy: principal.userId,
        })
        .where(
          and(
            eq(waitingRoomDisplays.id, id),
            isNull(waitingRoomDisplays.revokedAt),
            isNull(waitingRoomDisplays.deletedAt),
          ),
        )
        .returning()
      if (!revoked) {
        const [existing] = await tx
          .select({ id: waitingRoomDisplays.id })
          .from(waitingRoomDisplays)
          .where(and(eq(waitingRoomDisplays.id, id), isNull(waitingRoomDisplays.deletedAt)))
          .limit(1)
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
        ...metaOf(request),
      })
      return presentDisplay(revoked)
    })
  })
}
