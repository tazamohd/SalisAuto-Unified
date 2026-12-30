/** Per-job timer rules (CC-01): starting, pausing, resuming and stopping a
 *  technician's job timer, the pause-reason catalog, the per-garage settings
 *  and the supervisor's approve/reject decision on a pause.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `job-timer.repository.ts`; the grants (`timeclock:v/c/a`, `settings:e`)
 *  are checked by the route.
 *
 *  Net time is clocked time minus approved/automatic pauses; a rejected pause
 *  counts as working time. `jobNetMinutes` (packages/contract) is the one
 *  formula, and it is recomputed on every mutation that changes the pause sum.
 */
import { ulid } from 'ulid'
import { JOB_PAUSE_REASON_DEFAULTS } from '@salis/contract'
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
import { writeAudit } from '../../audit/audit'
import { holdTechnician } from '../../db/technician-lock'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { refreshJobEta } from '../../notifications/service-moves'
import { assertTransition } from '../../writers/writers'
import { assertNotCancelled } from '../workshop/job-cancel.service'
import * as repo from './job-timer.repository'
import type { EntryRow, PauseRow } from './job-timer.repository'

export type { EntryRow, PauseRow } from './job-timer.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'job_time_entry'
const PAUSE_ENTITY = 'job_pause'

export interface Reason {
  id: string | null
  code: string
  labelEn: string
  labelAr: string
  needsApproval: boolean
  requiresNote: boolean
  sort: number
}

/* ────────────────────────────────────────────────────────────── helpers */

/** The technician row this principal IS, or null. Read under RLS. */
async function ownTechnician(tx: Tx, principal: Principal) {
  return (await repo.findTechnicianByUser(tx, principal.userId)) ?? null
}

const notLinked = () => ruleViolated('This account is not linked to a technician record.', 'technician')

async function requireTechnician(tx: Tx, principal: Principal) {
  const row = await ownTechnician(tx, principal)
  if (!row) throw notLinked()
  return row
}

/** The org's pause reasons, or the code defaults when it has configured none. */
async function loadReasons(tx: Tx, orgId: string): Promise<Reason[]> {
  const rows = await repo.listActiveReasons(tx, orgId)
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
  const row = await repo.findSettings(tx, orgId)
  if (!row) {
    return { requireOpenShift: JOB_TIMER_SETTINGS_DEFAULTS.requireOpenShift, configured: false, id: null, version: null }
  }
  return { requireOpenShift: row.requireOpenShift, configured: true, id: row.id, version: row.version }
}

/** Recompute the entry's paused and net minutes from its pauses. */
async function recomputeEntry(tx: Tx, entry: EntryRow, principal: Principal): Promise<EntryRow> {
  const paused = await repo.sumCountedPauseMinutes(tx, entry.id)
  const net =
    entry.status === 'stopped' && entry.endedAt
      ? jobNetMinutes(elapsedWholeMinutes(entry.startedAt.getTime(), entry.endedAt.getTime()), paused)
      : null
  const after = await repo.updateEntryAtVersion(tx, entry.id, entry.version, {
    pausedMinutes: paused,
    netMinutes: net,
    updatedBy: principal.userId,
  })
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
  meta: AuditMeta,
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
    ...meta,
  })
}

/* ──────────────────────────────────────────────────────────── the reads */

/** The caller's live timer and open pause, the server clock and the settings. */
export async function currentTimer(tx: Tx, principal: Principal) {
  const settings = await loadSettings(tx, principal.orgId)
  const nowMs = await repo.dbNowMs(tx)
  const technician = await ownTechnician(tx, principal)
  const entry = technician ? ((await repo.lockLiveTimer(tx, technician.id)) ?? null) : null
  const pause = entry ? ((await repo.lockOpenPause(tx, entry.id)) ?? null) : null
  return { settings, nowMs, technician, entry, pause }
}

/** The effective pause-reason catalog. */
export async function listReasons(tx: Tx, principal: Principal): Promise<Reason[]> {
  return loadReasons(tx, principal.orgId)
}

export async function getSettings(tx: Tx, principal: Principal) {
  return loadSettings(tx, principal.orgId)
}

/** The supervisor's approval queue. */
export async function pendingPauses(tx: Tx) {
  return repo.listPendingPauses(tx)
}

/* ─────────────────────────────────────────────────────────── settings */

export async function updateSettings(
  tx: Tx,
  principal: Principal,
  input: Record<string, unknown>,
  meta: AuditMeta = {},
) {
  const before = await loadSettings(tx, principal.orgId)
  if (before.id) {
    const updated = await repo.updateSettingsAtVersion(tx, before.id, principal.orgId, before.version ?? 0, {
      ...input,
      updatedBy: principal.userId,
    })
    if (!updated) throw conflict('The job timer settings changed since they were loaded.')
  } else {
    await repo.insertSettings(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      ...input,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
  const after = await loadSettings(tx, principal.orgId)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'job_timer_settings',
    entityId: after.id,
    before: { requireOpenShift: before.requireOpenShift },
    after: { requireOpenShift: after.requireOpenShift },
    ...meta,
  })
  return after
}

/* ─────────────────────────────────────────────────────── timer actions */

/** Start a timer on a job assigned to the caller (requires an open shift when
 *  the garage is configured so). */
export async function startTimer(
  tx: Tx,
  principal: Principal,
  jobCardId: string,
  meta: AuditMeta = {},
): Promise<EntryRow> {
  const technician = await requireTechnician(tx, principal)
  if (!(await holdTechnician(tx, technician.id))) throw notLinked()
  const settings = await loadSettings(tx, principal.orgId)
  /* Read even when no shift is required: the read holds it, so a clock-out at
   * the same moment sees this timer and stops it. */
  const shift = await repo.findOpenShift(tx, technician.id)
  if (settings.requireOpenShift && !shift) {
    throw ruleViolated('Start your shift on the time clock before starting a job timer.', 'jobCardId')
  }
  if (await repo.lockLiveTimer(tx, technician.id)) throw conflict('You already have a running job timer.')

  const job = await repo.findJobCard(tx, jobCardId)
  if (!job) throw notFound('Job card')
  if (job.assignedTechId !== technician.id) {
    throw ruleViolated('That job is not assigned to you.', 'jobCardId')
  }
  assertNotCancelled(job)

  let row: EntryRow | undefined
  try {
    row = await repo.insertRunningEntry(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      technicianId: technician.id,
      technicianName: technician.name,
      userId: principal.userId,
      jobCardId: job.id,
      jobCode: job.code,
      status: 'running',
      pausedMinutes: 0,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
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
    ...meta,
  })
  await refreshJobEta(tx, job.id)
  return row
}

/** Pause the caller's running timer with a reason. Returns the service move
 *  the reason announces, for the route to send after the commit. */
export async function pauseTimer(
  tx: Tx,
  principal: Principal,
  input: { reasonCode: string; note: unknown },
  meta: AuditMeta = {},
) {
  const technician = await requireTechnician(tx, principal)
  const entry = await repo.lockLiveTimer(tx, technician.id)
  if (!entry) throw conflict('You have no running job timer.')
  if (entry.status === 'paused') throw conflict('The job timer is already paused.')
  assertTransition('jobTimer', entry.status, 'paused', { via: 'action', allowSame: false })

  const reason = await reasonByCode(tx, principal.orgId, input.reasonCode)
  if (!reason) throw badRequest('That pause reason is not available.', 'reasonCode')
  const note = typeof input.note === 'string' && input.note.trim().length > 0 ? input.note.trim() : null
  if (reason.requiresNote && !note) {
    throw ruleViolated('This pause reason needs a note.', 'note')
  }

  const pause = await repo.insertPause(
    tx,
    {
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
      createdBy: principal.userId,
      updatedBy: principal.userId,
    },
    reason.needsApproval,
  )
  if (!pause) throw notFound('Pause')

  const after = await repo.updateEntryAtVersion(tx, entry.id, entry.version, {
    status: 'paused',
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This job timer changed since it was loaded.')

  await transitionAudit(tx, principal, meta, ENTITY, entry, after, reason.code)
  await refreshJobEta(tx, entry.jobCardId)
  return { entry: after, pause, event: serviceMoveForPauseReason(reason.code) }
}

/** Resume the caller's paused timer, ending its open pause. The paused total is
 *  re-counted here, not only at the stop, so the running time a screen shows
 *  does not take a counted pause for work. */
export async function resumeTimer(tx: Tx, principal: Principal, meta: AuditMeta = {}) {
  const technician = await requireTechnician(tx, principal)
  const entry = await repo.lockLiveTimer(tx, technician.id)
  if (!entry) throw conflict('You have no running job timer.')
  if (entry.status !== 'paused') throw conflict('The job timer is not paused.')
  assertTransition('jobTimer', entry.status, 'running', { via: 'action', allowSame: false })

  const pause = await repo.lockOpenPause(tx, entry.id)
  if (!pause) throw conflict('This job timer has no open pause.')

  const endedPause = await repo.endPauseAtVersion(tx, pause.id, pause.version, principal.userId)
  if (!endedPause) throw conflict('This pause changed since it was loaded.')

  const running = await repo.updateEntryAtVersion(tx, entry.id, entry.version, {
    status: 'running',
    updatedBy: principal.userId,
  })
  if (!running) throw conflict('This job timer changed since it was loaded.')
  const after = await recomputeEntry(tx, running, principal)

  await transitionAudit(tx, principal, meta, ENTITY, entry, after)
  await refreshJobEta(tx, entry.jobCardId)
  return { entry: after, pause: endedPause }
}

/** Stop a live timer the caller has locked, at `at` (now when null): end its
 *  open pause first, then compute its net minutes. */
async function finishTimer(
  tx: Tx,
  principal: Principal,
  entry: EntryRow,
  at: Date | null,
  meta: AuditMeta,
  reason: string | null = null,
): Promise<EntryRow> {
  assertTransition('jobTimer', entry.status, 'stopped', { via: 'action', allowSame: false })

  if (entry.status === 'paused') {
    const pause = await repo.lockOpenPause(tx, entry.id)
    if (pause) {
      await repo.endPauseAtVersion(tx, pause.id, pause.version, principal.userId, at)
    }
  }
  if (at) await repo.clipPausesTo(tx, entry.id, at, principal.userId)

  const after = await repo.stopEntryAtVersion(tx, entry.id, entry.version, principal.userId, at)
  if (!after) throw conflict('This job timer changed since it was loaded.')

  const recomputed = await recomputeEntry(tx, after, principal)
  await transitionAudit(tx, principal, meta, ENTITY, entry, recomputed, reason)
  await refreshJobEta(tx, entry.jobCardId)
  return recomputed
}

/** Stop the caller's live timer and compute its net minutes. */
export async function stopTimer(tx: Tx, principal: Principal, meta: AuditMeta = {}): Promise<EntryRow> {
  const technician = await requireTechnician(tx, principal)
  const entry = await repo.lockLiveTimer(tx, technician.id)
  if (!entry) throw conflict('You have no running job timer.')
  return finishTimer(tx, principal, entry, null, meta)
}

/** Stop a technician's live timer because their shift ended at `at` (now when
 *  null). The time clock calls it in the transaction that ends the shift, for
 *  whoever ended it. With no live timer, or one a stop sent at the same moment
 *  already ended, there is nothing to do. */
export async function stopTimerAtShiftEnd(
  tx: Tx,
  principal: Principal,
  technicianId: string,
  at: Date | null,
  reason: string,
  meta: AuditMeta = {},
): Promise<void> {
  const entry = await repo.lockLiveTimer(tx, technicianId)
  if (entry) await finishTimer(tx, principal, entry, at, meta, reason)
}

/* ──────────────────────────────────────────────────── approval decisions */

/** Re-total the pause's timer after a decision changed which pauses count. */
async function recomputeTimerOf(tx: Tx, pause: PauseRow, principal: Principal): Promise<void> {
  const entry = await repo.lockEntry(tx, pause.jobTimeEntryId)
  if (entry) {
    await recomputeEntry(tx, entry, principal)
    await refreshJobEta(tx, entry.jobCardId)
  }
}

/** Approve a pending pause: its minutes now count as pause time. */
export async function approvePause(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta = {},
): Promise<PauseRow> {
  const pause = await repo.lockPause(tx, id)
  if (!pause) throw notFound('Pause')
  if (pause.status !== 'pending') throw conflict('This pause is no longer pending approval.')

  const after = await repo.approvePauseAtVersion(tx, pause.id, pause.version, principal.userId)
  if (!after) throw conflict('This pause changed since it was loaded.')

  await recomputeTimerOf(tx, pause, principal)

  await transitionAudit(tx, principal, meta, PAUSE_ENTITY, pause, after)
  return after
}

/** Reject a pending pause: its time counts as work. */
export async function rejectPause(
  tx: Tx,
  principal: Principal,
  id: string,
  note: string,
  meta: AuditMeta = {},
): Promise<PauseRow> {
  const pause = await repo.lockPause(tx, id)
  if (!pause) throw notFound('Pause')
  if (pause.status !== 'pending') throw conflict('This pause is no longer pending approval.')

  const after = await repo.rejectPauseAtVersion(tx, pause.id, pause.version, principal.userId, note)
  if (!after) throw conflict('This pause changed since it was loaded.')

  await recomputeTimerOf(tx, pause, principal)

  await transitionAudit(tx, principal, meta, PAUSE_ENTITY, pause, after, note)
  return after
}
