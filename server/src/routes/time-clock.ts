/** Technician time clock (BLK-013, pack T): punches, corrections, the
 *  attendance summary and the org's attendance policy.
 *
 *  The list, detail and export of entries are the generic collection routes
 *  (`registry.ts`, key `timeClockEntries`, read-only). Everything that WRITES
 *  an entry is here, because every write is either a punch stamped with the
 *  database's `now()` or an audited manager correction — neither is a plain
 *  PATCH of client-supplied columns.
 *
 *    GET  /time-clock/current              timeclock:v  the caller's live shift, the server clock, the policy
 *    POST /time-clock/clock-in             timeclock:c  opens a shift at now()
 *    POST /time-clock/clock-out            timeclock:c  closes the caller's live shift at now()
 *    POST /time-clock/break/start          timeclock:c  open -> on_break
 *    POST /time-clock/break/end            timeclock:c  on_break -> open, break minutes accrued
 *    POST /time-clock/entries/:id/correct  timeclock:e  a manager's correction, with a reason
 *    POST /time-clock/entries/:id/void     timeclock:e  a manager's void, with a reason
 *    GET  /time-clock/summary              timeclock:v  per-day / per-week aggregate, server-computed
 *    GET  /time-clock/policy               timeclock:v
 *    PUT  /time-clock/policy               settings:e   org configuration
 *
 *  Every handler runs inside `withTenant`, so RLS decides whose rows are in
 *  play: a technician (scope `own`) reaches only entries they punched, a
 *  manager their branch, hr/owner the org. Another organization's entry — and
 *  another technician's, for an own-scoped caller — is a 404, never a 403.
 *
 *  The punching technician is resolved server-side from
 *  `technicians.user_id = principal.userId`; nothing in a request names who is
 *  punching. The 409/422 split follows `rules/transitions.ts`: repeating a punch
 *  that already happened ("already clocked in", "not on a break") is 409, a
 *  move the lifecycle forbids is 422.
 *
 *  This file is HTTP only: parse, check the grant, present the entry. The
 *  rules are in `modules/time-clock/time-clock.service.ts` and the queries in
 *  `time-clock.repository.ts`.
 */
import type { FastifyInstance } from 'fastify'
import {
  IF_MATCH_VERSION_HEADER,
  timeClockAttendancePunch,
  timeClockCorrection,
  timeClockLocationApproval,
  timeClockPolicyUpdate,
  timeClockPunch,
  timeClockSummaryQuery,
  timeClockVoid,
} from '@salis/contract'
import type { z } from 'zod'
import type { WebAuthnService } from '../auth/webauthn'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import {
  attendanceSummary,
  clockIn,
  clockOut,
  correctEntry,
  currentShift,
  decideLocationApproval,
  endBreak,
  readPolicy,
  startBreak,
  updatePolicy,
  voidEntry,
} from '../modules/time-clock/time-clock.service'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

const MODULE = 'timeclock'

interface TimeClockDeps extends RouteDeps {
  webauthn: WebAuthnService
}

function def() {
  const found = collectionByKey('timeClockEntries')
  if (!found) throw new Error('collection "timeClockEntries" is not registered')
  return found
}

function parseBody<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.') || undefined)
  }
  return parsed.data
}

function present(principal: Principal, row: object) {
  return presentRow(def(), principal, row as unknown as Record<string, unknown>)
}

export function registerTimeClockRoutes(app: FastifyInstance, deps: TimeClockDeps): void {
  const { webauthn } = deps
  /* ------------------------------------------------------------- current */
  app.get('/time-clock/current', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const shift = await currentShift(tx, principal)
      return {
        serverNow: shift.serverNow,
        linked: shift.technician !== null,
        technician: shift.technician,
        entry: shift.entry ? present(principal, shift.entry) : null,
        needsCorrection: shift.needsCorrection,
        policy: shift.policy,
        attendance: shift.attendance,
      }
    })
  })

  /* ------------------------------------------------------------- clock in */
  app.post('/time-clock/clock-in', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const body = parseBody(timeClockAttendancePunch, request.body)

    const created = await withTenant(deps.db, principal, async (tx) =>
      present(principal, await clockIn(tx, principal, webauthn, body, metaOf(request))),
    )
    reply.code(201)
    return created
  })

  /* ------------------------------------------------------------ clock out */
  app.post('/time-clock/clock-out', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const body = parseBody(timeClockAttendancePunch, request.body)

    return withTenant(deps.db, principal, async (tx) =>
      present(principal, await clockOut(tx, principal, webauthn, body, metaOf(request))),
    )
  })

  /* --------------------------------------------------------------- breaks */
  app.post('/time-clock/break/start', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    parseBody(timeClockPunch, request.body)

    return withTenant(deps.db, principal, async (tx) =>
      present(principal, await startBreak(tx, principal, metaOf(request))),
    )
  })

  app.post('/time-clock/break/end', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    parseBody(timeClockPunch, request.body)

    return withTenant(deps.db, principal, async (tx) =>
      present(principal, await endBreak(tx, principal, metaOf(request))),
    )
  })

  /* ----------------------------------------------------------- correction */
  app.post('/time-clock/entries/:id/correct', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parseBody(timeClockCorrection, request.body)
    const { id } = request.params as { id: string }
    const header = request.headers[IF_MATCH_VERSION_HEADER]
    const claimed = typeof header === 'string' && Number.isInteger(Number(header)) ? Number(header) : null

    return withTenant(deps.db, principal, async (tx) =>
      present(principal, await correctEntry(tx, principal, id, input, claimed, metaOf(request))),
    )
  })

  /* ----------------------------------------------------------------- void */
  app.post('/time-clock/entries/:id/void', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parseBody(timeClockVoid, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) =>
      present(principal, await voidEntry(tx, principal, id, input, metaOf(request))),
    )
  })

  /* -------------------------------------------------- location approval */
  app.post('/time-clock/entries/:id/location-approval', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parseBody(timeClockLocationApproval, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) =>
      present(principal, await decideLocationApproval(tx, principal, id, input, metaOf(request))),
    )
  })

  /* -------------------------------------------------------------- summary */
  /* The attendance aggregate, computed on the server (§A10): a client summing
   * the rows it happens to hold would report a 200-row page as the month. One
   * query over the caller's RLS-visible, non-voided entries, grouped by
   * technician and the clock-in's LOCAL date — a shift crossing midnight counts
   * on the day it started. An open shift's running time is not in any total;
   * the day reports `openShift` instead. Then the policy's rules decide late
   * and overtime, each `null` while the org has not configured it. */
  app.get('/time-clock/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = parseBody(timeClockSummaryQuery, request.query)

    return withTenant(deps.db, principal, (tx) => attendanceSummary(tx, principal, query))
  })

  /* --------------------------------------------------------------- policy */
  app.get('/time-clock/policy', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => readPolicy(tx, principal.orgId))
  })

  /* Org configuration, so it is gated with the rest of the org's settings
   * (`settings:e` — owner, superadmin, manager, test already hold it) rather
   * than on a new `timeclock` letter: no matrix cell moves for it. */
  app.put('/time-clock/policy', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    const input = parseBody(timeClockPolicyUpdate, request.body)

    return withTenant(deps.db, principal, (tx) => updatePolicy(tx, principal, input, metaOf(request)))
  })
}
