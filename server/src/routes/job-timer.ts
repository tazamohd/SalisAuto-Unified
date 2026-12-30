/** Per-job timer with pause reasons (CC-01, checklist W12) — the routes behind
 *  the technician portal's job timer and the supervisor's pause-approval queue.
 *
 *  Nothing here is a plain collection write: every mutation is an action on
 *  `job_time_entries` / `job_pauses`, and every time is the database's `now()`.
 *
 *    GET   /job-timer/current                 timeclock:v  the caller's live timer, server clock, settings
 *    GET   /job-timer/reasons                 timeclock:v  the effective pause-reason catalog
 *    GET   /job-timer/settings                timeclock:v  per-garage settings
 *    PUT   /job-timer/settings                settings:e   org configuration
 *    POST  /job-timer/start                   timeclock:c  running (requires an open shift when configured)
 *    POST  /job-timer/pause                   timeclock:c  running -> paused, with a reason
 *    POST  /job-timer/resume                  timeclock:c  paused -> running
 *    POST  /job-timer/stop                    timeclock:c  running|paused -> stopped
 *    GET   /job-timer/pauses/pending          timeclock:a  supervisor approval queue
 *    POST  /job-timer/pauses/:id/approve      timeclock:a  approve a pending pause
 *    POST  /job-timer/pauses/:id/reject       timeclock:a  reject a pending pause (time counts as work)
 *
 *  Net time is clocked time minus approved/automatic pauses; a rejected pause
 *  counts as working time. `jobNetMinutes` (packages/contract) is the one
 *  formula, and it is recomputed on every mutation that changes the pause sum.
 *
 *  The rules live in `modules/job-timer/job-timer.service.ts` and the queries
 *  in `modules/job-timer/job-timer.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import {
  jobPauseApprove,
  jobPauseReject,
  jobTimerPause,
  jobTimerResume,
  jobTimerSettingsUpdate,
  jobTimerStart,
  jobTimerStop,
} from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { announceServiceMove } from '../notifications/service-moves'
import { requirePermission } from '../security/permissions'
import * as jobTimer from '../modules/job-timer/job-timer.service'
import type { EntryRow, PauseRow } from '../modules/job-timer/job-timer.service'
import type { RouteDeps } from './collections'

const MODULE = 'timeclock'

/** The shape `safeParse` answers with. Declared here rather than left to
 *  inference, so the `success` branch narrows: with `safeParse` typed as
 *  returning `unknown`, `parsed.success` is `unknown` and the guard below
 *  cannot narrow it. */
interface ParseOutcome {
  success: boolean
  data?: unknown
  error?: { issues: Array<{ message: string; path: PropertyKey[] }> }
}

function parseBody<T extends { safeParse: (v: unknown) => ParseOutcome }>(schema: T, body: unknown) {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error?.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request body.', issue?.path.join('.') || undefined)
  }
  return parsed.data as Record<string, unknown>
}

function iso(value: Date | null | undefined): string | null {
  return value ? new Date(value).toISOString() : null
}

function presentEntry(row: EntryRow) {
  return {
    _id: row.id,
    _version: Number(row.version),
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    technicianId: row.technicianId,
    technicianName: row.technicianName,
    jobCardId: row.jobCardId,
    jobCode: row.jobCode,
    startedAt: new Date(row.startedAt).toISOString(),
    endedAt: iso(row.endedAt),
    status: row.status,
    pausedMinutes: Number(row.pausedMinutes),
    netMinutes: row.netMinutes == null ? null : Number(row.netMinutes),
  }
}

function presentPause(row: PauseRow) {
  return {
    _id: row.id,
    _version: Number(row.version),
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    jobTimeEntryId: row.jobTimeEntryId,
    reasonCode: row.reasonCode,
    reasonLabelEn: row.reasonLabelEn,
    reasonLabelAr: row.reasonLabelAr,
    note: row.note ?? null,
    status: row.status,
    startedAt: new Date(row.startedAt).toISOString(),
    endedAt: iso(row.endedAt),
    minutes: row.minutes == null ? null : Number(row.minutes),
    approvedAt: iso(row.approvedAt),
    rejectedAt: iso(row.rejectedAt),
    rejectionNote: row.rejectionNote ?? null,
  }
}

export function registerJobTimerRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* -------------------------------------------------------------- current */
  app.get('/job-timer/current', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const { settings, nowMs, technician, entry, pause } = await jobTimer.currentTimer(tx, principal)
      return {
        serverNow: new Date(nowMs).toISOString(),
        linked: technician !== null,
        technician,
        entry: entry ? presentEntry(entry) : null,
        activePause: pause ? presentPause(pause) : null,
        settings: {
          requireOpenShift: settings.requireOpenShift,
          configured: settings.configured,
        },
      }
    })
  })

  /* -------------------------------------------------------------- reasons */
  app.get('/job-timer/reasons', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const reasons = await jobTimer.listReasons(tx, principal)
      return {
        reasons: reasons.map((r) => ({
          _id: r.id,
          code: r.code,
          labelEn: r.labelEn,
          labelAr: r.labelAr,
          needsApproval: r.needsApproval,
          requiresNote: r.requiresNote,
          sort: r.sort,
        })),
      }
    })
  })

  /* ------------------------------------------------------------- settings */
  app.get('/job-timer/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => jobTimer.getSettings(tx, principal))
  })

  app.put('/job-timer/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    const input = parseBody(jobTimerSettingsUpdate, request.body)
    return withTenant(deps.db, principal, (tx) => jobTimer.updateSettings(tx, principal, input, metaOf(request)))
  })

  /* ---------------------------------------------------------------- start */
  app.post('/job-timer/start', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const body = parseBody(jobTimerStart, request.body)

    const created = await withTenant(deps.db, principal, async (tx) =>
      presentEntry(await jobTimer.startTimer(tx, principal, String(body.jobCardId), metaOf(request))),
    )
    /* CC-08: the customer hears the job has started — once per job, however
     * many timers are started on it. After the commit, never inside it. */
    await announceServiceMove(
      { db: deps.db, messaging: deps.messaging, log: request.log },
      { orgId: principal.orgId, jobCardId: created.jobCardId, event: 'started', sourceRef: 'first' },
    )
    reply.code(201)
    return created
  })

  /* ---------------------------------------------------------------- pause */
  app.post('/job-timer/pause', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const body = parseBody(jobTimerPause, request.body)

    const paused = await withTenant(deps.db, principal, (tx) =>
      jobTimer.pauseTimer(tx, principal, { reasonCode: String(body.reasonCode), note: body.note }, metaOf(request)),
    )
    /* CC-08: one notification per pause; waiting-for-parts and
     * waiting-for-approval are their own moves. */
    await announceServiceMove(
      { db: deps.db, messaging: deps.messaging, log: request.log },
      { orgId: principal.orgId, jobCardId: paused.entry.jobCardId, event: paused.event, sourceRef: paused.pause.id },
    )
    return { entry: presentEntry(paused.entry), pause: presentPause(paused.pause) }
  })

  /* --------------------------------------------------------------- resume */
  app.post('/job-timer/resume', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    parseBody(jobTimerResume, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const { entry, pause } = await jobTimer.resumeTimer(tx, principal, metaOf(request))
      return { entry: presentEntry(entry), pause: presentPause(pause) }
    })
  })

  /* ----------------------------------------------------------------- stop */
  app.post('/job-timer/stop', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    parseBody(jobTimerStop, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const entry = await jobTimer.stopTimer(tx, principal, metaOf(request))
      return { entry: presentEntry(entry) }
    })
  })

  /* -------------------------------------------------------- approval queue */
  app.get('/job-timer/pauses/pending', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    return withTenant(deps.db, principal, async (tx) => {
      const list = await jobTimer.pendingPauses(tx)
      return {
        rows: list.map((r) => ({
          ...presentPause(r.pause as PauseRow),
          technicianName: String(r.technicianName ?? ''),
          jobCode: String(r.jobCode ?? ''),
        })),
      }
    })
  })

  /* ------------------------------------------------------------- approve */
  app.post('/job-timer/pauses/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    parseBody(jobPauseApprove, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) =>
      presentPause(await jobTimer.approvePause(tx, principal, id, metaOf(request))),
    )
  })

  /* -------------------------------------------------------------- reject */
  app.post('/job-timer/pauses/:id/reject', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const body = parseBody(jobPauseReject, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) =>
      presentPause(await jobTimer.rejectPause(tx, principal, id, String(body.note), metaOf(request))),
    )
  })
}
