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
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  JOB_PAUSE_REASON_DEFAULTS,
  jobPauseApprove,
  jobPauseReject,
  jobTimerPause,
  jobTimerResume,
  jobTimerSettingsUpdate,
  jobTimerStart,
  jobTimerStop,
} from '@salis/contract'
/* The rules live in the `rules` namespace of the contract, not at its root:
 * `@salis/contract` re-exports them as `export * as rules`, so a rule is
 * imported from `@salis/contract/rules` — the way every other route imports
 * one. */
import {
  JOB_TIMER_SETTINGS_DEFAULTS,
  elapsedWholeMinutes,
  jobNetMinutes,
  serviceMoveForPauseReason,
} from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import {
  jobCards,
  jobPauseReasons,
  jobPauses,
  jobTimerSettings,
  jobTimeEntries,
  technicians,
  timeClockEntries,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { announceServiceMove, refreshJobEta } from '../notifications/service-moves'
import { requirePermission } from '../security/permissions'
import { assertTransition } from '../writers'
import type { RouteDeps } from './collections'

const MODULE = 'timeclock'
const ENTITY = 'job_time_entry'
const PAUSE_ENTITY = 'job_pause'
const LIVE = ['running', 'paused'] as const

type EntryRow = typeof jobTimeEntries.$inferSelect
type PauseRow = typeof jobPauses.$inferSelect

/** The shape `safeParse` answers with. Declared here rather than left to
 *  inference, so the `success` branch narrows: with `safeParse` typed as
 *  returning `unknown`, `parsed.success` is `unknown` and the guard below
 *  cannot narrow it. */
interface ParseOutcome {
  success: boolean
  data?: unknown
  error?: { issues: Array<{ message: string; path: (string | number)[] }> }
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

/** The technician row this principal IS, or null. Read under RLS. */
async function ownTechnician(tx: Tx, principal: Principal) {
  const [row] = await tx
    .select({ id: technicians.id, name: technicians.name })
    .from(technicians)
    .where(and(eq(technicians.userId, principal.userId), isNull(technicians.deletedAt)))
    .limit(1)
  return row ?? null
}

async function requireTechnician(tx: Tx, principal: Principal) {
  const row = await ownTechnician(tx, principal)
  if (!row) throw ruleViolated('This account is not linked to a technician record.', 'technician')
  return row
}

/** The technician's live (running or paused) timer, locked for the action. */
async function liveTimer(tx: Tx, technicianId: string): Promise<EntryRow | null> {
  const [row] = await tx
    .select()
    .from(jobTimeEntries)
    .where(
      and(
        eq(jobTimeEntries.technicianId, technicianId),
        inArray(jobTimeEntries.status, [...LIVE]),
        isNull(jobTimeEntries.deletedAt),
      ),
    )
    .limit(1)
    .for('update')
  return row ?? null
}

/** The open pause (if any) on a timer, locked for the action. */
async function activePause(tx: Tx, entryId: string): Promise<PauseRow | null> {
  const [row] = await tx
    .select()
    .from(jobPauses)
    .where(
      and(
        eq(jobPauses.jobTimeEntryId, entryId),
        isNull(jobPauses.endedAt),
        isNull(jobPauses.deletedAt),
      ),
    )
    .limit(1)
    .for('update')
  return row ?? null
}

/** The database's `now()` in epoch milliseconds, fixed within one transaction. */
async function dbNowMs(tx: Tx): Promise<number> {
  const rows = (await tx.execute(
    sql`select (extract(epoch from now()) * 1000)::float8 as now_ms`,
  )) as unknown as Array<{ now_ms: number | string }>
  return Number(rows[0]?.now_ms)
}

interface Reason {
  id: string | null
  code: string
  labelEn: string
  labelAr: string
  needsApproval: boolean
  requiresNote: boolean
  sort: number
}

/** The org's pause reasons, or the code defaults when it has configured none. */
async function loadReasons(tx: Tx, orgId: string): Promise<Reason[]> {
  const rows = await tx
    .select()
    .from(jobPauseReasons)
    .where(
      and(
        eq(jobPauseReasons.orgId, orgId),
        eq(jobPauseReasons.active, true),
        isNull(jobPauseReasons.deletedAt),
      ),
    )
  if (rows.length === 0) {
    return JOB_PAUSE_REASON_DEFAULTS.map((r) => ({ id: null, ...r }))
  }
  return rows
    .map((r) => ({
      id: r.id,
      code: r.code,
      labelEn: r.labelEn,
      labelAr: r.labelAr,
      needsApproval: r.needsApproval,
      requiresNote: r.requiresNote,
      sort: Number(r.sort),
    }))
    .sort((a, b) => a.sort - b.sort || a.code.localeCompare(b.code))
}

async function reasonByCode(tx: Tx, orgId: string, code: string): Promise<Reason | null> {
  const reasons = await loadReasons(tx, orgId)
  return reasons.find((r) => r.code === code) ?? null
}

/** The per-garage job-timer settings, or the defaults when unconfigured. */
async function loadSettings(tx: Tx, orgId: string) {
  const [row] = await tx
    .select()
    .from(jobTimerSettings)
    .where(and(eq(jobTimerSettings.orgId, orgId), isNull(jobTimerSettings.deletedAt)))
    .limit(1)
  if (!row) {
    return { requireOpenShift: JOB_TIMER_SETTINGS_DEFAULTS.requireOpenShift, configured: false, id: null, version: null }
  }
  return { requireOpenShift: row.requireOpenShift, configured: true, id: row.id, version: row.version }
}

/** Recompute the entry's paused and net minutes from its pauses. */
async function recomputeEntry(tx: Tx, entry: EntryRow, principal: Principal): Promise<EntryRow> {
  const rows = (await tx.execute(sql`
    select coalesce(sum(minutes), 0)::int as m
      from job_pauses
     where job_time_entry_id = ${entry.id}
       and status in ('auto','approved')
       and deleted_at is null
  `)) as unknown as Array<{ m: number | string }>
  const paused = Number(rows[0]?.m ?? 0)
  const net =
    entry.status === 'stopped' && entry.endedAt
      ? jobNetMinutes(elapsedWholeMinutes(entry.startedAt.getTime(), entry.endedAt.getTime()), paused)
      : null
  const [after] = await tx
    .update(jobTimeEntries)
    .set({ pausedMinutes: paused, netMinutes: net, updatedBy: principal.userId } as never)
    .where(and(eq(jobTimeEntries.id, entry.id), eq(jobTimeEntries.version, entry.version)))
    .returning()
  if (!after) throw conflict('This job timer changed since it was loaded.')
  return after
}

function isOneLiveViolation(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const candidate = current as { code?: unknown; constraint_name?: unknown }
    if (candidate.code === '23505') return candidate.constraint_name === 'job_time_entries_one_live_idx'
    current = (current as { cause?: unknown }).cause
  }
  return false
}

function transitionAudit(
  tx: Tx,
  principal: Principal,
  request: Parameters<typeof metaOf>[0],
  entity: string,
  before: { id: string; status: string },
  after: { status: string; pausedMinutes?: number; netMinutes?: number | null },
  reason?: string | null,
) {
  return writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity,
    entityId: before.id,
    before: { status: before.status },
    after,
    reason: reason ?? null,
    ...metaOf(request),
  })
}

export function registerJobTimerRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* -------------------------------------------------------------- current */
  app.get('/job-timer/current', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const settings = await loadSettings(tx, principal.orgId)
      const nowMs = await dbNowMs(tx)
      const technician = await ownTechnician(tx, principal)
      const entry = technician ? await liveTimer(tx, technician.id) : null
      const pause = entry ? await activePause(tx, entry.id) : null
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
      const reasons = await loadReasons(tx, principal.orgId)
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
    return withTenant(deps.db, principal, async (tx) => loadSettings(tx, principal.orgId))
  })

  app.put('/job-timer/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    const input = parseBody(jobTimerSettingsUpdate, request.body)
    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadSettings(tx, principal.orgId)
      if (before.id) {
        const [updated] = await tx
          .update(jobTimerSettings)
          .set({ ...input, updatedBy: principal.userId } as never)
          .where(
            and(
              eq(jobTimerSettings.id, before.id),
              eq(jobTimerSettings.orgId, principal.orgId),
              eq(jobTimerSettings.version, before.version ?? 0),
            ),
          )
          .returning()
        if (!updated) throw conflict('The job timer settings changed since they were loaded.')
      } else {
        await tx.insert(jobTimerSettings).values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          ...input,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
      }
      const after = await loadSettings(tx, principal.orgId)
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'job_timer_settings',
        entityId: after.id,
        before: { requireOpenShift: before.requireOpenShift },
        after: { requireOpenShift: after.requireOpenShift },
        ...metaOf(request),
      })
      return after
    })
  })

  /* ---------------------------------------------------------------- start */
  app.post('/job-timer/start', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const body = parseBody(jobTimerStart, request.body)

    const created = await withTenant(deps.db, principal, async (tx) => {
      const technician = await requireTechnician(tx, principal)
      const settings = await loadSettings(tx, principal.orgId)
      if (settings.requireOpenShift) {
        const [open] = await tx
          .select({ id: timeClockEntries.id })
          .from(timeClockEntries)
          .where(
            and(
              eq(timeClockEntries.technicianId, technician.id),
              inArray(timeClockEntries.status, ['open', 'on_break']),
              isNull(timeClockEntries.deletedAt),
            ),
          )
          .limit(1)
        if (!open) {
          throw ruleViolated('Start your shift on the time clock before starting a job timer.', 'jobCardId')
        }
      }
      if (await liveTimer(tx, technician.id)) throw conflict('You already have a running job timer.')

      const [job] = await tx
        .select({ id: jobCards.id, code: jobCards.code, assignedTechId: jobCards.assignedTechId })
        .from(jobCards)
        .where(and(eq(jobCards.id, String(body.jobCardId)), isNull(jobCards.deletedAt)))
        .limit(1)
      if (!job) throw notFound('Job card')
      if (job.assignedTechId !== technician.id) {
        throw ruleViolated('That job is not assigned to you.', 'jobCardId')
      }

      let row: EntryRow | undefined
      try {
        ;[row] = await tx
          .insert(jobTimeEntries)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            technicianId: technician.id,
            technicianName: technician.name,
            userId: principal.userId,
            jobCardId: job.id,
            jobCode: job.code,
            startedAt: sql`now()`,
            status: 'running',
            pausedMinutes: 0,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          } as never)
          .returning()
      } catch (error) {
        if (isOneLiveViolation(error)) throw conflict('You already have a running job timer.')
        throw error
      }
      if (!row) throw notFound('Job timer')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: ENTITY,
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      await refreshJobEta(tx, job.id)
      return presentEntry(row)
    })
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

    const paused = await withTenant(deps.db, principal, async (tx) => {
      const technician = await requireTechnician(tx, principal)
      const entry = await liveTimer(tx, technician.id)
      if (!entry) throw conflict('You have no running job timer.')
      if (entry.status === 'paused') throw conflict('The job timer is already paused.')
      assertTransition('jobTimer', entry.status, 'paused', { via: 'action', allowSame: false })

      const reason = await reasonByCode(tx, principal.orgId, String(body.reasonCode))
      if (!reason) throw badRequest('That pause reason is not available.', 'reasonCode')
      const note = typeof body.note === 'string' && body.note.trim().length > 0 ? body.note.trim() : null
      if (reason.requiresNote && !note) {
        throw ruleViolated('This pause reason needs a note.', 'note')
      }

      const [pause] = await tx
        .insert(jobPauses)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          jobTimeEntryId: entry.id,
          technicianId: technician.id,
          userId: principal.userId,
          reasonId: reason.id,
          reasonCode: reason.code,
          reasonLabelEn: reason.labelEn,
          reasonLabelAr: reason.labelAr,
          note,
          status: reason.needsApproval ? 'pending' : 'auto',
          startedAt: sql`now()`,
          approvalRequestedAt: reason.needsApproval ? sql`now()` : null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
        .returning()
      if (!pause) throw notFound('Pause')

      const [after] = await tx
        .update(jobTimeEntries)
        .set({ status: 'paused', updatedBy: principal.userId } as never)
        .where(and(eq(jobTimeEntries.id, entry.id), eq(jobTimeEntries.version, entry.version)))
        .returning()
      if (!after) throw conflict('This job timer changed since it was loaded.')

      await transitionAudit(tx, principal, request, ENTITY, entry, after, reason.code)
      await refreshJobEta(tx, entry.jobCardId)
      return {
        body: { entry: presentEntry(after), pause: presentPause(pause) },
        jobCardId: entry.jobCardId,
        event: serviceMoveForPauseReason(reason.code),
        pauseId: pause.id,
      }
    })
    /* CC-08: one notification per pause; waiting-for-parts and
     * waiting-for-approval are their own moves. */
    await announceServiceMove(
      { db: deps.db, messaging: deps.messaging, log: request.log },
      { orgId: principal.orgId, jobCardId: paused.jobCardId, event: paused.event, sourceRef: paused.pauseId },
    )
    return paused.body
  })

  /* --------------------------------------------------------------- resume */
  app.post('/job-timer/resume', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    parseBody(jobTimerResume, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const technician = await requireTechnician(tx, principal)
      const entry = await liveTimer(tx, technician.id)
      if (!entry) throw conflict('You have no running job timer.')
      if (entry.status !== 'paused') throw conflict('The job timer is not paused.')
      assertTransition('jobTimer', entry.status, 'running', { via: 'action', allowSame: false })

      const pause = await activePause(tx, entry.id)
      if (!pause) throw conflict('This job timer has no open pause.')

      const [endedPause] = await tx
        .update(jobPauses)
        .set({
          endedAt: sql`now()`,
          minutes: sql`floor(extract(epoch from (now() - ${jobPauses.startedAt})) / 60)::int`,
          updatedBy: principal.userId,
        } as never)
        .where(and(eq(jobPauses.id, pause.id), eq(jobPauses.version, pause.version)))
        .returning()
      if (!endedPause) throw conflict('This pause changed since it was loaded.')

      const [after] = await tx
        .update(jobTimeEntries)
        .set({ status: 'running', updatedBy: principal.userId } as never)
        .where(and(eq(jobTimeEntries.id, entry.id), eq(jobTimeEntries.version, entry.version)))
        .returning()
      if (!after) throw conflict('This job timer changed since it was loaded.')

      await transitionAudit(tx, principal, request, ENTITY, entry, after)
      await refreshJobEta(tx, entry.jobCardId)
      return { entry: presentEntry(after), pause: presentPause(endedPause) }
    })
  })

  /* ----------------------------------------------------------------- stop */
  app.post('/job-timer/stop', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    parseBody(jobTimerStop, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const technician = await requireTechnician(tx, principal)
      const entry = await liveTimer(tx, technician.id)
      if (!entry) throw conflict('You have no running job timer.')
      assertTransition('jobTimer', entry.status, 'stopped', { via: 'action', allowSame: false })

      if (entry.status === 'paused') {
        const pause = await activePause(tx, entry.id)
        if (pause) {
          await tx
            .update(jobPauses)
            .set({
              endedAt: sql`now()`,
              minutes: sql`floor(extract(epoch from (now() - ${jobPauses.startedAt})) / 60)::int`,
              updatedBy: principal.userId,
            } as never)
            .where(and(eq(jobPauses.id, pause.id), eq(jobPauses.version, pause.version)))
        }
      }

      const [after] = await tx
        .update(jobTimeEntries)
        .set({ status: 'stopped', endedAt: sql`now()`, updatedBy: principal.userId } as never)
        .where(and(eq(jobTimeEntries.id, entry.id), eq(jobTimeEntries.version, entry.version)))
        .returning()
      if (!after) throw conflict('This job timer changed since it was loaded.')

      const recomputed = await recomputeEntry(tx, after, principal)
      await transitionAudit(tx, principal, request, ENTITY, entry, recomputed)
      await refreshJobEta(tx, entry.jobCardId)
      return { entry: presentEntry(recomputed) }
    })
  })

  /* -------------------------------------------------------- approval queue */
  app.get('/job-timer/pauses/pending', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    return withTenant(deps.db, principal, async (tx) => {
      /* Through drizzle, not raw SQL: `presentPause` reads the mapped
       * camelCase row, and a raw execute's snake_case columns fed it
       * `undefined` dates, which `toISOString()` turned into a 500. */
      const list = await tx
        .select({
          pause: jobPauses,
          technicianName: jobTimeEntries.technicianName,
          jobCode: jobTimeEntries.jobCode,
        })
        .from(jobPauses)
        .innerJoin(jobTimeEntries, eq(jobTimeEntries.id, jobPauses.jobTimeEntryId))
        .where(and(eq(jobPauses.status, 'pending'), isNull(jobPauses.deletedAt)))
        .orderBy(jobPauses.startedAt)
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

    return withTenant(deps.db, principal, async (tx) => {
      const [pause] = await tx
        .select()
        .from(jobPauses)
        .where(and(eq(jobPauses.id, id), isNull(jobPauses.deletedAt)))
        .limit(1)
        .for('update')
      if (!pause) throw notFound('Pause')
      if (pause.status !== 'pending') throw conflict('This pause is no longer pending approval.')

      const [after] = await tx
        .update(jobPauses)
        .set({ status: 'approved', approvedBy: principal.userId, approvedAt: sql`now()`, updatedBy: principal.userId } as never)
        .where(and(eq(jobPauses.id, pause.id), eq(jobPauses.version, pause.version)))
        .returning()
      if (!after) throw conflict('This pause changed since it was loaded.')

      const [entry] = await tx
        .select()
        .from(jobTimeEntries)
        .where(eq(jobTimeEntries.id, pause.jobTimeEntryId))
        .limit(1)
        .for('update')
      if (entry) {
        await recomputeEntry(tx, entry, principal)
        await refreshJobEta(tx, entry.jobCardId)
      }

      await transitionAudit(tx, principal, request, PAUSE_ENTITY, pause, after)
      return presentPause(after)
    })
  })

  /* -------------------------------------------------------------- reject */
  app.post('/job-timer/pauses/:id/reject', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const body = parseBody(jobPauseReject, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const [pause] = await tx
        .select()
        .from(jobPauses)
        .where(and(eq(jobPauses.id, id), isNull(jobPauses.deletedAt)))
        .limit(1)
        .for('update')
      if (!pause) throw notFound('Pause')
      if (pause.status !== 'pending') throw conflict('This pause is no longer pending approval.')

      const [after] = await tx
        .update(jobPauses)
        .set({
          status: 'rejected',
          rejectedBy: principal.userId,
          rejectedAt: sql`now()`,
          rejectionNote: String(body.note),
          updatedBy: principal.userId,
        } as never)
        .where(and(eq(jobPauses.id, pause.id), eq(jobPauses.version, pause.version)))
        .returning()
      if (!after) throw conflict('This pause changed since it was loaded.')

      const [entry] = await tx
        .select()
        .from(jobTimeEntries)
        .where(eq(jobTimeEntries.id, pause.jobTimeEntryId))
        .limit(1)
        .for('update')
      if (entry) {
        await recomputeEntry(tx, entry, principal)
        await refreshJobEta(tx, entry.jobCardId)
      }

      await transitionAudit(tx, principal, request, PAUSE_ENTITY, pause, after, String(body.note))
      return presentPause(after)
    })
  })
}
