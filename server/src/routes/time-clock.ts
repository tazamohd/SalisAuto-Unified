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
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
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
import { writeAudit } from '../audit/audit'
import { PasskeyRefused, type WebAuthnService } from '../auth/webauthn'
import { branches, technicians, timeClockEntries, timeClockPolicies } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findOne } from '../query'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { assertTransition, loadTimeClockPolicy, WRITERS } from '../writers'
import { applyUpdate, presentRow, type RouteDeps } from './collections'

const MODULE = 'timeclock'
const ENTITY = 'time_clock_entry'
/** The widest summary window. Two months of days per technician is what the
 *  Attendance screen's month view needs; beyond that is a report, not a screen. */
const MAX_SUMMARY_DAYS = 62
const LIVE = ['open', 'on_break'] as const

type EntryRow = typeof timeClockEntries.$inferSelect
type AttendancePunch = z.infer<typeof timeClockAttendancePunch>

interface TimeClockDeps extends RouteDeps {
  webauthn: WebAuthnService
}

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
  const [row] = await tx
    .select({
      requireLocation: branches.requireLocation,
      requireBiometric: branches.requireBiometric,
      geofenceLatMicro: branches.geofenceLatMicro,
      geofenceLngMicro: branches.geofenceLngMicro,
      geofenceRadiusM: branches.geofenceRadiusM,
      pdplNoticeAr: branches.pdplNoticeAr,
      pdplNoticeEn: branches.pdplNoticeEn,
    })
    .from(branches)
    .where(
      and(
        eq(branches.id, principal.branchId),
        eq(branches.orgId, principal.orgId),
        isNull(branches.deletedAt),
      ),
    )
    .limit(1)
  return row ?? EMPTY_ATTENDANCE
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

function present(principal: Principal, row: EntryRow) {
  return presentRow(def(), principal, row as unknown as Record<string, unknown>)
}

/** The technician row this principal IS, or null. Read under RLS, so a row in
 *  another branch or organization is never matched. */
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

/** The technician's live (open or on-break) shift, locked for the punch. */
async function liveEntry(tx: Tx, technicianId: string): Promise<EntryRow | null> {
  const [row] = await tx
    .select()
    .from(timeClockEntries)
    .where(
      and(
        eq(timeClockEntries.technicianId, technicianId),
        inArray(timeClockEntries.status, [...LIVE]),
        isNull(timeClockEntries.deletedAt),
      ),
    )
    .limit(1)
    .for('update')
  return row ?? null
}

/** The database's `now()` in epoch milliseconds. Inside one transaction
 *  `now()` is fixed, so this is the same instant every `sql\`now()\`` write in
 *  the handler stamps. */
async function dbNowMs(tx: Tx): Promise<number> {
  const rows = (await tx.execute(
    sql`select (extract(epoch from now()) * 1000)::float8 as now_ms`,
  )) as unknown as Array<{ now_ms: number | string }>
  return Number(rows[0]?.now_ms)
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
  request: Parameters<typeof metaOf>[0],
  before: EntryRow,
  after: EntryRow,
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
    ...metaOf(request),
  })
}

export function registerTimeClockRoutes(app: FastifyInstance, deps: TimeClockDeps): void {
  const { webauthn } = deps
  /* ------------------------------------------------------------- current */
  app.get('/time-clock/current', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const policy = await loadTimeClockPolicy(tx, principal.orgId)
      const nowMs = await dbNowMs(tx)
      const technician = await ownTechnician(tx, principal)
      const [entry] = technician
        ? await tx
            .select()
            .from(timeClockEntries)
            .where(
              and(
                eq(timeClockEntries.technicianId, technician.id),
                inArray(timeClockEntries.status, [...LIVE]),
                isNull(timeClockEntries.deletedAt),
              ),
            )
            .limit(1)
        : []
      const { id: _id, version: _version, ...values } = policy
      const settings = await attendanceSettings(tx, principal)
      return {
        serverNow: new Date(nowMs).toISOString(),
        linked: technician !== null,
        technician,
        entry: entry ? present(principal, entry) : null,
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
    })
  })

  /* ------------------------------------------------------------- clock in */
  app.post('/time-clock/clock-in', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const body = parseBody(timeClockAttendancePunch, request.body)

    const created = await withTenant(deps.db, principal, async (tx) => {
      const technician = await requireTechnician(tx, principal)
      if (await liveEntry(tx, technician.id)) throw conflict('You are already clocked in.')
      const policy = await loadTimeClockPolicy(tx, principal.orgId)
      const attendance = await evaluateAttendance(tx, principal, webauthn, body)
      let row: EntryRow | undefined
      try {
        ;[row] = await tx
          .insert(timeClockEntries)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            /* The same source `tenantColumns` uses, so r_branch's WITH CHECK
             * holds for a branch- or own-scoped punch. */
            branchId: principal.branchId,
            technicianId: technician.id,
            technicianName: technician.name,
            userId: principal.userId,
            /* The server clock, and the clock-in's local date in the policy's
             * time zone — both from the database, never from the request. */
            clockInAt: sql`now()`,
            workDate: sql`(now() at time zone ${policy.timeZone})::date`,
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
          } as never)
          .returning()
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
        ...metaOf(request),
      })
      return present(principal, row)
    })
    reply.code(201)
    return created
  })

  /* ------------------------------------------------------------ clock out */
  app.post('/time-clock/clock-out', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const body = parseBody(timeClockAttendancePunch, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const technician = await requireTechnician(tx, principal)
      const before = await liveEntry(tx, technician.id)
      if (!before) throw conflict('You are not clocked in.')
      assertTransition('timeClockEntry', before.status, 'closed', { via: 'action', allowSame: false })
      const policy = await loadTimeClockPolicy(tx, principal.orgId)
      const attendance = await evaluateAttendance(tx, principal, webauthn, body)
      const nowMs = await dbNowMs(tx)
      /* A break still running is folded in at the clock-out. */
      const running =
        before.status === 'on_break' && before.breakStartedAt
          ? Math.max(0, Math.floor((nowMs - before.breakStartedAt.getTime()) / 60_000))
          : 0
      const breakMinutes = before.breakMinutes + running
      const [after] = await tx
        .update(timeClockEntries)
        .set({
          status: 'closed',
          clockOutAt: sql`now()`,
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
        } as never)
        .where(and(eq(timeClockEntries.id, before.id), eq(timeClockEntries.version, before.version)))
        .returning()
      if (!after) throw conflict('This shift changed since it was loaded.')
      await transitionAudit(tx, principal, request, before, after)
      return present(principal, after)
    })
  })

  /* --------------------------------------------------------------- breaks */
  app.post('/time-clock/break/start', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    parseBody(timeClockPunch, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const technician = await requireTechnician(tx, principal)
      const before = await liveEntry(tx, technician.id)
      if (!before) throw conflict('You are not clocked in.')
      if (before.status === 'on_break') throw conflict('You are already on a break.')
      assertTransition('timeClockEntry', before.status, 'on_break', { via: 'action', allowSame: false })
      const [after] = await tx
        .update(timeClockEntries)
        .set({ status: 'on_break', breakStartedAt: sql`now()`, updatedBy: principal.userId } as never)
        .where(and(eq(timeClockEntries.id, before.id), eq(timeClockEntries.version, before.version)))
        .returning()
      if (!after) throw conflict('This shift changed since it was loaded.')
      await transitionAudit(tx, principal, request, before, after)
      return present(principal, after)
    })
  })

  app.post('/time-clock/break/end', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    parseBody(timeClockPunch, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      const technician = await requireTechnician(tx, principal)
      const before = await liveEntry(tx, technician.id)
      if (!before) throw conflict('You are not clocked in.')
      if (before.status !== 'on_break') throw conflict('You are not on a break.')
      assertTransition('timeClockEntry', before.status, 'open', { via: 'action', allowSame: false })
      const [after] = await tx
        .update(timeClockEntries)
        .set({
          status: 'open',
          /* Whole minutes of this break, accrued in SQL against the same
           * `now()` the rest of the row is stamped with. */
          breakMinutes: sql`${timeClockEntries.breakMinutes} + floor(extract(epoch from (now() - ${timeClockEntries.breakStartedAt})) / 60)::int`,
          breakStartedAt: null,
          updatedBy: principal.userId,
        } as never)
        .where(and(eq(timeClockEntries.id, before.id), eq(timeClockEntries.version, before.version)))
        .returning()
      if (!after) throw conflict('This shift changed since it was loaded.')
      await transitionAudit(tx, principal, request, before, after)
      return present(principal, after)
    })
  })

  /* ----------------------------------------------------------- correction */
  app.post('/time-clock/entries/:id/correct', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parseBody(timeClockCorrection, request.body)
    const { id } = request.params as { id: string }
    const header = request.headers[IF_MATCH_VERSION_HEADER]
    const claimed = typeof header === 'string' && Number.isInteger(Number(header)) ? Number(header) : null

    return withTenant(deps.db, principal, async (tx) => {
      const before = await findOne(tx, def(), id)
      /* Segregation of duties: nobody corrects their own attendance, however
       * senior. Checked after the RLS read, so an entry the caller cannot see
       * is still a 404 rather than a 403 that confirms it exists. */
      if (String(before.userId) === principal.userId) {
        throw forbidden('You cannot correct or void your own time entry; another manager must.')
      }
      const writer = WRITERS.timeClockEntries
      if (!writer) throw new Error('writer "timeClockEntries" is not registered')
      const columns = await writer.toColumns(input as Record<string, unknown>, { tx, principal }, before)
      const after = await applyUpdate(tx, def(), {
        id: String(before.id),
        claimedVersion: claimed,
        currentVersion: Number(before.version),
        values: { ...columns, updatedBy: principal.userId },
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: ENTITY,
        entityId: String(after.id),
        before,
        after,
        reason: input.reason,
        ...metaOf(request),
      })
      return presentRow(def(), principal, after)
    })
  })

  /* ----------------------------------------------------------------- void */
  app.post('/time-clock/entries/:id/void', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parseBody(timeClockVoid, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const found = await findOne(tx, def(), id)
      const before = found as unknown as EntryRow
      if (before.userId === principal.userId) {
        throw forbidden('You cannot correct or void your own time entry; another manager must.')
      }
      if (before.status === 'voided') throw conflict('This time entry is already voided.')
      assertTransition('timeClockEntry', before.status, 'voided', { via: 'action', allowSame: false })
      const first = before.correctionCount === 0
      const [after] = await tx
        .update(timeClockEntries)
        .set({
          status: 'voided',
          /* The break-state CHECK ties `break_started_at` to `on_break`. */
          breakStartedAt: null,
          correctedAt: sql`now()`,
          correctedBy: principal.userId,
          correctionReason: input.reason,
          correctionCount: before.correctionCount + 1,
          ...(first
            ? { originalClockInAt: before.clockInAt, originalClockOutAt: before.clockOutAt ?? null }
            : {}),
          updatedBy: principal.userId,
        } as never)
        .where(and(eq(timeClockEntries.id, before.id), eq(timeClockEntries.version, before.version)))
        .returning()
      if (!after) throw conflict('This time entry changed since it was loaded.')
      await transitionAudit(tx, principal, request, before, after, input.reason)
      return present(principal, after)
    })
  })

  /* -------------------------------------------------- location approval */
  app.post('/time-clock/entries/:id/location-approval', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parseBody(timeClockLocationApproval, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const found = await findOne(tx, def(), id)
      const before = found as unknown as EntryRow
      if (before.userId === principal.userId) {
        throw forbidden('You cannot approve your own outside punch; another manager must.')
      }
      if (before.approvalStatus === 'none') throw conflict('This punch does not need a location approval.')
      if (before.approvalStatus !== 'pending') throw conflict('This punch has already been decided.')
      const [after] = await tx
        .update(timeClockEntries)
        .set({
          approvalStatus: input.approved ? 'approved' : 'rejected',
          approvedAt: sql`now()`,
          approvedBy: principal.userId,
          approvalReason: input.reason?.trim() || null,
          updatedBy: principal.userId,
        } as never)
        .where(and(eq(timeClockEntries.id, before.id), eq(timeClockEntries.version, before.version)))
        .returning()
      if (!after) throw conflict('This time entry changed since it was loaded.')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: ENTITY,
        entityId: String(after.id),
        before,
        after,
        reason: input.reason ?? null,
        ...metaOf(request),
      })
      return present(principal, after)
    })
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

    return withTenant(deps.db, principal, async (tx) => {
      const policy = await loadTimeClockPolicy(tx, principal.orgId)
      const tz = policy.timeZone
      const [today] = (await tx.execute(
        sql`select ((now() at time zone ${tz})::date)::text as d`,
      )) as unknown as Array<{ d: string }>
      const from = query.from ?? (query.to ? addDays(query.to, -6) : weekStartOf(today!.d, policy.weekStartsOn))
      const to = query.to ?? addDays(from, 6)
      if (to < from) throw badRequest('The range ends before it starts.', 'to')
      if (daysInclusive(from, to) > MAX_SUMMARY_DAYS) {
        throw badRequest(`A summary covers at most ${MAX_SUMMARY_DAYS} days.`, 'to')
      }

      const technicianFilter = query.technicianId
        ? sql`and technician_id = ${query.technicianId}`
        : sql``
      const rows = (await tx.execute(sql`
        select technician_id,
               max(technician_name) as technician_name,
               ((clock_in_at at time zone ${tz})::date)::text as day,
               count(*)::int as shifts,
               coalesce(sum(worked_minutes) filter (where status = 'closed'), 0)::int as worked,
               coalesce(sum(break_minutes), 0)::int as breaks,
               (extract(epoch from min(clock_in_at)) * 1000)::float8 as first_in_ms,
               (extract(hour from (min(clock_in_at) at time zone ${tz})) * 60
                 + extract(minute from (min(clock_in_at) at time zone ${tz})))::int as first_in_minute,
               (extract(epoch from max(clock_out_at)) * 1000)::float8 as last_out_ms,
               bool_or(status in ('open','on_break')) as open_shift,
               count(*) filter (
                 where status in ('open','on_break')
                   and now() - clock_in_at > make_interval(mins => ${policy.maxShiftMinutes}::int)
               )::int as stale
          from time_clock_entries
         where status <> 'voided'
           and deleted_at is null
           and (clock_in_at at time zone ${tz})::date between ${from}::date and ${to}::date
           ${technicianFilter}
         -- Positional: the day expression carries a bound parameter, and a
         -- second copy of it here would be a different placeholder PostgreSQL
         -- cannot match to the select list.
         group by technician_id, 3
         order by day, technician_name
      `)) as unknown as Array<Record<string, unknown>>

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
    })
  })

  /* --------------------------------------------------------------- policy */
  app.get('/time-clock/policy', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const { id: _id, version: _version, ...values } = await loadTimeClockPolicy(tx, principal.orgId)
      return values
    })
  })

  /* Org configuration, so it is gated with the rest of the org's settings
   * (`settings:e` — owner, superadmin, manager, test already hold it) rather
   * than on a new `timeclock` letter: no matrix cell moves for it. */
  app.put('/time-clock/policy', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    const input = parseBody(timeClockPolicyUpdate, request.body)

    return withTenant(deps.db, principal, async (tx) => {
      if (input.timeZone !== undefined) {
        /* The database does the local-date arithmetic, so it must know the
         * zone too — Intl and PostgreSQL's tz database can disagree at the
         * edges. */
        const known = (await tx.execute(
          sql`select 1 from pg_timezone_names where name = ${input.timeZone} limit 1`,
        )) as unknown as unknown[]
        if (known.length === 0) throw badRequest('not a known time zone', 'timeZone')
      }
      const before = await loadTimeClockPolicy(tx, principal.orgId)
      if (before.id) {
        const [updated] = await tx
          .update(timeClockPolicies)
          .set({ ...input, updatedBy: principal.userId } as never)
          .where(
            and(
              eq(timeClockPolicies.id, before.id),
              /* Belt to the load's braces: the write names the caller's org
               * too, so even a platform scope cannot reach another tenant's
               * policy through this route. */
              eq(timeClockPolicies.orgId, principal.orgId),
              eq(timeClockPolicies.version, before.version ?? 0),
            ),
          )
          .returning()
        if (!updated) throw conflict('The attendance policy changed since it was loaded.')
      } else {
        await tx.insert(timeClockPolicies).values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: null,
          ...input,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        } as never)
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
        ...metaOf(request),
      })
      return afterValues
    })
  })
}
