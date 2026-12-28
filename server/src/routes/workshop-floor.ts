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
 *
 *  The rules live in `modules/workshop-floor/workshop-floor.service.ts` and the
 *  queries in its repository; this file parses, checks the grant and replies.
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import {
  jobHoldCreate,
  jobHoldRelease,
  receptionQueueTransition,
  receptionWalkInCreate,
  waitingRoomDisplayCreate,
  waitingRoomDisplayRevoke,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { WORKSHOP_FLOOR_STAFF_ONLY } from '../http/refusals'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as floor from '../modules/workshop-floor/workshop-floor.service'
import { iso, presentDisplay, presentEntry } from '../modules/workshop-floor/workshop-floor.service'
import type { RouteDeps } from './collections'
import { readStuckJobs } from '../jobs/stuck-jobs'

/** The floor screens are staff surfaces. */
function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden(WORKSHOP_FLOOR_STAFF_ONLY)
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

const dateParam = /^\d{4}-\d{2}-\d{2}$/

export function registerWorkshopFloorRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ---------------------------------------------------------- blocked work */

  app.get('/workshop/blocked-work', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    requireStaff(principal)
    const now = new Date()
    const rows = await withTenant(deps.db, principal, (tx) => floor.blockedWork(tx, now))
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

    const created = await withTenant(deps.db, principal, (tx) =>
      floor.placeHold(tx, principal, id, body, metaOf(request)),
    )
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

    return withTenant(deps.db, principal, (tx) => floor.releaseHold(tx, principal, id, body, metaOf(request)))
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

    return withTenant(deps.db, principal, (tx) => floor.queue(tx, principal, query, now))
  })

  app.post('/reception/queue', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'c')
    requireStaff(principal)
    const body = parse(receptionWalkInCreate, request.body, 'Invalid walk-in.')
    const now = new Date()

    const row = await withTenant(deps.db, principal, (tx) => floor.takeWalkIn(tx, principal, body, metaOf(request)))
    reply.code(201)
    return presentEntry(row, null, null, now)
  })

  /** `POST /appointments/:id/arrive` — the booked customer is at the counter.
   *  The entry is the appointment's, and a booking arrives once; the rules
   *  are on `arrive` in the service. */
  app.post('/appointments/:id/arrive', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'c')
    requireStaff(principal)
    const { id } = request.params as { id: string }
    const now = new Date()

    const result = await withTenant(deps.db, principal, (tx) => floor.arrive(tx, principal, id, metaOf(request)))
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

    return withTenant(deps.db, principal, (tx) => floor.transition(tx, principal, id, body, now, metaOf(request)))
  })

  /* ------------------------------------------------- waiting-room displays */

  app.get('/waiting-room/displays', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'v')
    requireStaff(principal)
    const rows = await withTenant(deps.db, principal, (tx) => floor.displays(tx))
    return { rows }
  })

  /** Mints a display link. The plaintext token is in this response and
   *  nowhere else, ever: the table holds its SHA-256. */
  app.post('/waiting-room/displays', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'e')
    requireStaff(principal)
    const body = parse(waitingRoomDisplayCreate, request.body, 'Invalid display.')

    const created = await withTenant(deps.db, principal, (tx) =>
      floor.issueDisplay(tx, principal, body, metaOf(request)),
    )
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

    return withTenant(deps.db, principal, (tx) => floor.revokeDisplay(tx, principal, id, body, metaOf(request)))
  })
}
