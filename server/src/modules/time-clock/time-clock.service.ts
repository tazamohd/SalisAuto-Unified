/** Technician time clock: the rules for punches, breaks, corrections,
 *  location approvals, the attendance summary and the org's policy
 *  (BLK-013, pack T).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `time-clock.repository.ts`. The route has already checked the
 *  `timeclock` grant (or `settings:e` for the policy).
 *
 *  - The punching technician is resolved server-side from
 *    `technicians.user_id = principal.userId`; nothing in a request names who
 *    is punching.
 *  - Every punch is stamped with the database's `now()`.
 *  - The 409/422 split follows `rules/transitions.ts`: repeating a punch that
 *    already happened is 409, a move the lifecycle forbids is 422.
 *  - Segregation of duties: nobody corrects, voids or approves their own
 *    entry, however senior. Checked after the RLS read, so an entry the
 *    caller cannot see is still a 404 rather than a 403 that confirms it.
 *  - Ending a shift, by clock-out, correction or void, stops the technician's
 *    live job timer in the same transaction. A break does not.
 */
import { ulid } from 'ulid'
import type {
  timeClockAttendancePunch,
  timeClockCorrection,
  timeClockLocationApproval,
  timeClockPolicyUpdate,
  timeClockSummaryQuery,
  timeClockVoid,
} from '@salis/contract'
import {
  addDays,
  daysInclusive,
  isLate,
  needsCorrection,
  overtimeMinutes,
  weekStartOf,
  workedMinutes,
} from '@salis/contract/rules'
import type { z } from 'zod'
import type { AuthenticationResponseJSON } from '@simplewebauthn/server'
import { writeAudit } from '../../audit/audit'
import { PasskeyRefused, type WebAuthnService } from '../../auth/webauthn'
import { holdTechnician } from '../../db/technician-lock'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  ruleViolated,
  versionConflict,
} from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import { assertTransition, loadTimeClockPolicy, WRITERS } from '../../writers/writers'
import { stopTimerAtShiftEnd } from '../job-timer/job-timer.service'
import * as repo from './time-clock.repository'
import type { EntryRecord } from './time-clock.repository'

export type { EntryRecord } from './time-clock.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

type AttendancePunch = z.infer<typeof timeClockAttendancePunch>

const ENTITY = 'time_clock_entry'

/** The widest summary window. Two months of days per technician is what the
 *  Attendance screen's month view needs; beyond that is a report, not a screen. */
const MAX_SUMMARY_DAYS = 62

function entries() {
  const found = collectionByKey('timeClockEntries')
  if (!found) throw new Error('collection "timeClockEntries" is not registered')
  return found
}

/* ─────────────────────────────────────────────────────────── attendance */

interface AttendanceSettings {
  requireLocation: boolean
  requireBiometric: boolean
  geofenceLatMicro: number | null
  geofenceLngMicro: number | null
  geofenceRadiusM: number | null
  pdplNoticeAr: string | null
  pdplNoticeEn: string | null
}

interface AttendanceEvidence {
  latMicro: number | null
  lngMicro: number | null
  accuracyM: number | null
  locationStatus: 'inside' | 'outside' | null
  outsideReason: string | null
  biometricVerified: boolean | null
  biometricCredentialId: string | null
  approvalStatus: 'none' | 'pending'
}

const EMPTY_ATTENDANCE: AttendanceSettings = {
  requireLocation: false,
  requireBiometric: false,
  geofenceLatMicro: null,
  geofenceLngMicro: null,
  geofenceRadiusM: null,
  pdplNoticeAr: null,
  pdplNoticeEn: null,
}

/** The branch's attendance settings, or the all-off default when the caller has
 *  no branch or the branch has no row. Read under RLS, so a tenant only ever
 *  sees its own garage. */
async function attendanceSettings(tx: Tx, principal: Principal): Promise<AttendanceSettings> {
  if (!principal.branchId) return EMPTY_ATTENDANCE
  return (await repo.findBranchAttendance(tx, principal.orgId, principal.branchId)) ?? EMPTY_ATTENDANCE
}

/** Great-circle distance in metres between two integer micro-degree fixes. */
function haversineM(aLatMicro: number, aLngMicro: number, bLatMicro: number, bLngMicro: number): number {
  const rad = (micro: number) => (micro / 1_000_000) * (Math.PI / 180)
  const lat1 = rad(aLatMicro)
  const lat2 = rad(bLatMicro)
  const dLat = lat2 - lat1
  const dLng = rad(bLngMicro) - rad(aLngMicro)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Enforces this punch's location and biometric rules and returns the columns
 *  to write. A refused punch throws before any row is created or moved. */
async function evaluateAttendance(
  tx: Tx,
  principal: Principal,
  webauthn: WebAuthnService,
  body: AttendancePunch,
): Promise<AttendanceEvidence> {
  const settings = await attendanceSettings(tx, principal)
  const evidence: AttendanceEvidence = {
    latMicro: null,
    lngMicro: null,
    accuracyM: null,
    locationStatus: null,
    outsideReason: null,
    biometricVerified: null,
    biometricCredentialId: null,
    approvalStatus: 'none',
  }

  if (settings.requireLocation) {
    if (!body.location) throw ruleViolated('Location permission is required to punch.', 'location')
    evidence.latMicro = body.location.latMicro
    evidence.lngMicro = body.location.lngMicro
    evidence.accuracyM = body.location.accuracyM
    if (
      settings.geofenceLatMicro == null ||
      settings.geofenceLngMicro == null ||
      settings.geofenceRadiusM == null
    ) {
      throw ruleViolated('The attendance geofence is not configured for this garage.', 'location')
    }
    const distanceM = haversineM(
      body.location.latMicro,
      body.location.lngMicro,
      settings.geofenceLatMicro,
      settings.geofenceLngMicro,
    )
    if (distanceM <= settings.geofenceRadiusM) {
      evidence.locationStatus = 'inside'
    } else {
      const reason = body.outsideReason?.trim()
      if (!reason) throw ruleViolated('A reason is required when punching outside the garage.', 'outsideReason')
      evidence.locationStatus = 'outside'
      evidence.outsideReason = reason
      evidence.approvalStatus = 'pending'
    }
  } else if (body.location) {
    /* Record a fix the device offers even when the check is off, but never
     * enforce the fence. */
    evidence.latMicro = body.location.latMicro
    evidence.lngMicro = body.location.lngMicro
    evidence.accuracyM = body.location.accuracyM
  }

  if (settings.requireBiometric) {
    if (!body.biometric) throw ruleViolated('Device verification is required to punch.', 'biometric')
    try {
      const verified = await webauthn.verifyPunch(principal, {
        challengeId: body.biometric.challengeId,
        response: body.biometric.response as unknown as AuthenticationResponseJSON,
      })
      evidence.biometricVerified = verified.verified
      evidence.biometricCredentialId = verified.credentialId
    } catch (error) {
      if (error instanceof PasskeyRefused) throw ruleViolated(error.message, 'biometric')
      throw error
    }
  }

  return evidence
}

/* ─────────────────────────────────────────────────────────────── helpers */

const notLinked = () => ruleViolated('This account is not linked to a technician record.', 'technician')

async function requireTechnician(tx: Tx, principal: Principal) {
  const row = await repo.findTechnicianByUser(tx, principal.userId)
  if (!row) throw notLinked()
  return row
}

/** Is this error — however drizzle wrapped it — a unique violation of the
 *  one-open-shift index? The chain walk mirrors `app.ts`'s `driverErrorOf`. */
function isOneOpenViolation(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 8 && typeof current === 'object' && current !== null; depth += 1) {
    const candidate = current as { code?: unknown; constraint_name?: unknown }
    if (candidate.code === '23505') return candidate.constraint_name === 'time_clock_entries_one_open_idx'
    current = (current as { cause?: unknown }).cause
  }
  return false
}

async function transitionAudit(
  tx: Tx,
  principal: Principal,
  meta: AuditMeta,
  before: EntryRecord,
  after: EntryRecord,
  reason?: string | null,
) {
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: ENTITY,
    entityId: after.id,
    before: { status: before.status, breakMinutes: before.breakMinutes },
    after: {
      status: after.status,
      clockOutAt: after.clockOutAt,
      breakMinutes: after.breakMinutes,
      workedMinutes: after.workedMinutes,
    },
    reason: reason ?? null,
    ...meta,
  })
}

/** The caller's live shift, locked for the punch, or a 409. */
async function requireLiveEntry(tx: Tx, technicianId: string): Promise<EntryRecord> {
  const before = await repo.findLiveEntry(tx, technicianId, { forUpdate: true })
  if (!before) throw conflict('You are not clocked in.')
  return before
}

/* ─────────────────────────────────────────────────────────────── current */

/** The caller's live shift, the server clock, the policy and the branch's
 *  attendance rules. */
export async function currentShift(tx: Tx, principal: Principal) {
  const policy = await loadTimeClockPolicy(tx, principal.orgId)
  const nowMs = await repo.dbNowMs(tx)
  const technician = (await repo.findTechnicianByUser(tx, principal.userId)) ?? null
  const entry = technician ? ((await repo.findLiveEntry(tx, technician.id)) ?? null) : null
  const { id: _id, version: _version, ...values } = policy
  const settings = await attendanceSettings(tx, principal)
  return {
    serverNow: new Date(nowMs).toISOString(),
    technician,
    entry,
    needsCorrection: entry
      ? needsCorrection(entry.clockInAt.getTime(), nowMs, policy.maxShiftMinutes)
      : false,
    policy: values,
    attendance: {
      requireLocation: settings.requireLocation,
      requireBiometric: settings.requireBiometric,
      geofenceConfigured: settings.geofenceLatMicro !== null,
      pdplNoticeAr: settings.pdplNoticeAr,
      pdplNoticeEn: settings.pdplNoticeEn,
    },
  }
}

/* ──────────────────────────────────────────────────────────────── punches */

/** Opens a shift at the server clock. */
export async function clockIn(
  tx: Tx,
  principal: Principal,
  webauthn: WebAuthnService,
  body: AttendancePunch,
  meta: AuditMeta = {},
): Promise<EntryRecord> {
  const technician = await requireTechnician(tx, principal)
  if (!(await holdTechnician(tx, technician.id))) throw notLinked()
  if (await repo.findLiveEntry(tx, technician.id, { forUpdate: true })) {
    throw conflict('You are already clocked in.')
  }
  const policy = await loadTimeClockPolicy(tx, principal.orgId)
  const attendance = await evaluateAttendance(tx, principal, webauthn, body)
  let row: EntryRecord | undefined
  try {
    row = await repo.insertOpenEntry(
      tx,
      {
        id: ulid(),
        orgId: principal.orgId,
        /* The same source `tenantColumns` uses, so r_branch's WITH CHECK
         * holds for a branch- or own-scoped punch. */
        branchId: principal.branchId,
        technicianId: technician.id,
        technicianName: technician.name,
        userId: principal.userId,
        status: 'open',
        note: body.note ?? null,
        latMicro: attendance.latMicro,
        lngMicro: attendance.lngMicro,
        accuracyM: attendance.accuracyM,
        locationStatus: attendance.locationStatus,
        outsideReason: attendance.outsideReason,
        biometricVerified: attendance.biometricVerified,
        biometricCredentialId: attendance.biometricCredentialId,
        approvalStatus: attendance.approvalStatus,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      },
      /* The clock-in's local date in the policy's time zone, from the database. */
      policy.timeZone,
    )
  } catch (error) {
    /* Two clock-ins raced past the pre-check; the index let exactly one
     * through. The loser gets the same answer the pre-check gives. */
    if (isOneOpenViolation(error)) throw conflict('You are already clocked in.')
    throw error
  }
  if (!row) throw notFound('Time entry')
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: ENTITY,
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/** Closes the caller's live shift at the server clock; a break still running
 *  is folded in, and a job timer still live stops at the same instant. */
export async function clockOut(
  tx: Tx,
  principal: Principal,
  webauthn: WebAuthnService,
  body: AttendancePunch,
  meta: AuditMeta = {},
): Promise<EntryRecord> {
  const technician = await requireTechnician(tx, principal)
  const before = await requireLiveEntry(tx, technician.id)
  assertTransition('timeClockEntry', before.status, 'closed', { via: 'action', allowSame: false })
  const policy = await loadTimeClockPolicy(tx, principal.orgId)
  const attendance = await evaluateAttendance(tx, principal, webauthn, body)
  const nowMs = await repo.dbNowMs(tx)
  const running =
    before.status === 'on_break' && before.breakStartedAt
      ? Math.max(0, Math.floor((nowMs - before.breakStartedAt.getTime()) / 60_000))
      : 0
  const breakMinutes = before.breakMinutes + running
  const after = await repo.updateEntryAtVersion(
    tx,
    before.id,
    before.version,
    {
      status: 'closed',
      breakStartedAt: null,
      breakMinutes,
      workedMinutes: workedMinutes(before.clockInAt.getTime(), nowMs, breakMinutes, policy.paidBreaks),
      note: body.note ?? before.note,
      clockOutLatMicro: attendance.latMicro,
      clockOutLngMicro: attendance.lngMicro,
      clockOutAccuracyM: attendance.accuracyM,
      clockOutLocationStatus: attendance.locationStatus,
      clockOutOutsideReason: attendance.outsideReason,
      clockOutBiometricVerified: attendance.biometricVerified,
      clockOutBiometricCredentialId: attendance.biometricCredentialId,
      /* An outside clock-out re-opens approval; an inside one never clears
       * an approval already owed for the clock-in. */
      approvalStatus: attendance.approvalStatus === 'pending' ? 'pending' : before.approvalStatus,
      updatedBy: principal.userId,
    },
    { clockOut: true },
  )
  if (!after) throw conflict('This shift changed since it was loaded.')
  await transitionAudit(tx, principal, meta, before, after)
  await stopTimerAtShiftEnd(tx, principal, technician.id, null, 'clock_out', meta)
  return after
}

/** open → on_break. */
export async function startBreak(
  tx: Tx,
  principal: Principal,
  meta: AuditMeta = {},
): Promise<EntryRecord> {
  const technician = await requireTechnician(tx, principal)
  const before = await requireLiveEntry(tx, technician.id)
  if (before.status === 'on_break') throw conflict('You are already on a break.')
  assertTransition('timeClockEntry', before.status, 'on_break', { via: 'action', allowSame: false })
  const after = await repo.updateEntryAtVersion(
    tx,
    before.id,
    before.version,
    { status: 'on_break', updatedBy: principal.userId },
    { breakStarted: true },
  )
  if (!after) throw conflict('This shift changed since it was loaded.')
  await transitionAudit(tx, principal, meta, before, after)
  return after
}

/** on_break → open, the break's whole minutes accrued. */
export async function endBreak(
  tx: Tx,
  principal: Principal,
  meta: AuditMeta = {},
): Promise<EntryRecord> {
  const technician = await requireTechnician(tx, principal)
  const before = await requireLiveEntry(tx, technician.id)
  if (before.status !== 'on_break') throw conflict('You are not on a break.')
  assertTransition('timeClockEntry', before.status, 'open', { via: 'action', allowSame: false })
  const after = await repo.updateEntryAtVersion(
    tx,
    before.id,
    before.version,
    { status: 'open', breakStartedAt: null, updatedBy: principal.userId },
    { accrueBreak: true },
  )
  if (!after) throw conflict('This shift changed since it was loaded.')
  await transitionAudit(tx, principal, meta, before, after)
  return after
}

/* ─────────────────────────────────────────────────────── manager actions */

const OWN_ENTRY = {
  en: 'You cannot correct or void your own time entry; another manager must.',
  ar: 'لا يمكنك تصحيح سجل دوامك أو إلغاؤه بنفسك. يجب أن يقوم بذلك مدير آخر.',
}
const OWN_PUNCH = {
  en: 'You cannot approve your own outside punch; another manager must.',
  ar: 'لا يمكنك اعتماد تسجيل دوامك من خارج الموقع بنفسك. يجب أن يعتمده مدير آخر.',
}

/** A manager's correction, with a reason, through the entry's writer. One that
 *  closes a live shift stops the technician's job timer at the corrected
 *  clock-out; correcting a shift already closed touches no timer. */
export async function correctEntry(
  tx: Tx,
  principal: Principal,
  id: string,
  input: z.infer<typeof timeClockCorrection>,
  claimedVersion: number | null,
  meta: AuditMeta = {},
): Promise<Record<string, unknown>> {
  const before = await findOne(tx, entries(), id)
  if (String(before.userId) === principal.userId) {
    throw forbidden(OWN_ENTRY)
  }
  const writer = WRITERS.timeClockEntries
  if (!writer) throw new Error('writer "timeClockEntries" is not registered')
  const columns = await writer.toColumns(input as Record<string, unknown>, { tx, principal }, before)
  const after = await repo.updateEntryAtVersion(
    tx,
    String(before.id),
    claimedVersion ?? Number(before.version),
    { ...columns, updatedBy: principal.userId },
  )
  if (!after) throw versionConflict()
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: String(after.id),
    before,
    after,
    reason: input.reason,
    ...meta,
  })
  if (before.status !== 'closed' && after.status === 'closed') {
    await stopTimerAtShiftEnd(tx, principal, after.technicianId, after.clockOutAt, input.reason, meta)
  }
  return after as unknown as Record<string, unknown>
}

/** A manager's void, with a reason. The first correction keeps the
 *  original clock-in and clock-out. Voiding a live shift ends it now, and the
 *  technician's job timer with it. */
export async function voidEntry(
  tx: Tx,
  principal: Principal,
  id: string,
  input: z.infer<typeof timeClockVoid>,
  meta: AuditMeta = {},
): Promise<EntryRecord> {
  const before = (await findOne(tx, entries(), id)) as unknown as EntryRecord
  if (before.userId === principal.userId) {
    throw forbidden(OWN_ENTRY)
  }
  if (before.status === 'voided') throw conflict('This time entry is already voided.')
  assertTransition('timeClockEntry', before.status, 'voided', { via: 'action', allowSame: false })
  const first = before.correctionCount === 0
  const after = await repo.updateEntryAtVersion(
    tx,
    before.id,
    before.version,
    {
      status: 'voided',
      /* The break-state CHECK ties `break_started_at` to `on_break`. */
      breakStartedAt: null,
      correctedBy: principal.userId,
      correctionReason: input.reason,
      correctionCount: before.correctionCount + 1,
      ...(first
        ? { originalClockInAt: before.clockInAt, originalClockOutAt: before.clockOutAt ?? null }
        : {}),
      updatedBy: principal.userId,
    },
    { corrected: true },
  )
  if (!after) throw conflict('This time entry changed since it was loaded.')
  await transitionAudit(tx, principal, meta, before, after, input.reason)
  if (before.status !== 'closed') {
    await stopTimerAtShiftEnd(tx, principal, after.technicianId, null, input.reason, meta)
  }
  return after
}

/** A manager's decision on a punch made outside the geofence. */
export async function decideLocationApproval(
  tx: Tx,
  principal: Principal,
  id: string,
  input: z.infer<typeof timeClockLocationApproval>,
  meta: AuditMeta = {},
): Promise<EntryRecord> {
  const before = (await findOne(tx, entries(), id)) as unknown as EntryRecord
  if (before.userId === principal.userId) {
    throw forbidden(OWN_PUNCH)
  }
  if (before.approvalStatus === 'none') throw conflict('This punch does not need a location approval.')
  if (before.approvalStatus !== 'pending') throw conflict('This punch has already been decided.')
  const after = await repo.updateEntryAtVersion(
    tx,
    before.id,
    before.version,
    {
      approvalStatus: input.approved ? 'approved' : 'rejected',
      approvedBy: principal.userId,
      approvalReason: input.reason?.trim() || null,
      updatedBy: principal.userId,
    },
    { approved: true },
  )
  if (!after) throw conflict('This time entry changed since it was loaded.')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: ENTITY,
    entityId: String(after.id),
    before,
    after,
    reason: input.reason ?? null,
    ...meta,
  })
  return after
}

/* ─────────────────────────────────────────────────────────────── summary */

/** The attendance aggregate, computed on the server (§A10) per technician and
 *  local day, then per week. Late and overtime are each `null` while the org
 *  has not configured them. */
export async function attendanceSummary(
  tx: Tx,
  principal: Principal,
  query: z.infer<typeof timeClockSummaryQuery>,
) {
  const policy = await loadTimeClockPolicy(tx, principal.orgId)
  const tz = policy.timeZone
  const today = await repo.localToday(tx, tz)
  const from = query.from ?? (query.to ? addDays(query.to, -6) : weekStartOf(today!, policy.weekStartsOn))
  const to = query.to ?? addDays(from, 6)
  if (to < from) throw badRequest('The range ends before it starts.', 'to')
  if (daysInclusive(from, to) > MAX_SUMMARY_DAYS) {
    throw badRequest(`A summary covers at most ${MAX_SUMMARY_DAYS} days.`, 'to')
  }

  const rows = await repo.summaryRows(tx, {
    tz,
    from,
    to,
    technicianId: query.technicianId,
    maxShiftMinutes: policy.maxShiftMinutes,
  })

  const lateTracked = policy.shiftStartMinute !== null
  const overtimeTracked = policy.standardDayMinutes !== null
  /* Raw SQL numerics may arrive as strings; every read goes through
   * Number() so a count is never concatenated. */
  const days = rows.map((r) => {
    const worked = Number(r.worked)
    const lastOut = r.last_out_ms == null ? null : Number(r.last_out_ms)
    return {
      date: String(r.day),
      technicianId: String(r.technician_id),
      technicianName: String(r.technician_name),
      shifts: Number(r.shifts),
      firstInAt: new Date(Number(r.first_in_ms)).toISOString(),
      lastOutAt: lastOut === null ? null : new Date(lastOut).toISOString(),
      workedMinutes: worked,
      breakMinutes: Number(r.breaks),
      openShift: Boolean(r.open_shift),
      late: isLate(Number(r.first_in_minute), policy.shiftStartMinute, policy.lateGraceMinutes),
      overtimeMinutes: overtimeMinutes(worked, policy.standardDayMinutes),
      stale: Number(r.stale),
    }
  })

  const weekMap = new Map<string, { weekStart: string; technicianId: string; workedMinutes: number; overtimeMinutes: number | null }>()
  for (const day of days) {
    const weekStart = weekStartOf(day.date, policy.weekStartsOn)
    const key = `${weekStart}|${day.technicianId}`
    const week = weekMap.get(key) ?? {
      weekStart,
      technicianId: day.technicianId,
      workedMinutes: 0,
      overtimeMinutes: overtimeTracked ? 0 : null,
    }
    week.workedMinutes += day.workedMinutes
    if (week.overtimeMinutes !== null) week.overtimeMinutes += day.overtimeMinutes ?? 0
    weekMap.set(key, week)
  }

  const sum = (pick: (d: (typeof days)[number]) => number) => days.reduce((acc, d) => acc + pick(d), 0)
  return {
    from,
    to,
    timeZone: tz,
    weekStartsOn: policy.weekStartsOn,
    lateTracked,
    overtimeTracked,
    days: days.map(({ stale: _stale, ...day }) => day),
    weeks: [...weekMap.values()],
    totals: {
      presentDays: days.length,
      workedMinutes: sum((d) => d.workedMinutes),
      breakMinutes: sum((d) => d.breakMinutes),
      lateDays: lateTracked ? days.filter((d) => d.late === true).length : null,
      overtimeMinutes: overtimeTracked ? sum((d) => d.overtimeMinutes ?? 0) : null,
      openShifts: days.filter((d) => d.openShift).length,
      needsCorrection: sum((d) => d.stale),
    },
  }
}

/* ──────────────────────────────────────────────────────────────── policy */

/** The org's attendance policy, without its id and version. */
export async function readPolicy(tx: Tx, orgId: string) {
  const { id: _id, version: _version, ...values } = await loadTimeClockPolicy(tx, orgId)
  return values
}

/** Updates (or first creates) the org's attendance policy. A time zone must
 *  be one the database knows too, since it does the local-date arithmetic. */
export async function updatePolicy(
  tx: Tx,
  principal: Principal,
  input: z.infer<typeof timeClockPolicyUpdate>,
  meta: AuditMeta = {},
) {
  if (input.timeZone !== undefined && !(await repo.isKnownTimeZone(tx, input.timeZone))) {
    throw badRequest('not a known time zone', 'timeZone')
  }
  const before = await loadTimeClockPolicy(tx, principal.orgId)
  if (before.id) {
    const updated = await repo.updatePolicyAtVersion(tx, before.id, principal.orgId, before.version ?? 0, {
      ...input,
      updatedBy: principal.userId,
    })
    if (!updated) throw conflict('The attendance policy changed since it was loaded.')
  } else {
    await repo.insertPolicy(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      ...input,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
  }
  const after = await loadTimeClockPolicy(tx, principal.orgId)
  const { id, version: _v1, ...afterValues } = after
  const { id: _id, version: _v2, ...beforeValues } = before
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'time_clock_policy',
    entityId: id,
    before: beforeValues,
    after: afterValues,
    ...meta,
  })
  return afterValues
}
