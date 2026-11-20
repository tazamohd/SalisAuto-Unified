/** Technician time & attendance (BLK-013, pack T) — the punch ledger, the org's
 *  attendance policy and the technician's self-maintained profile fields.
 *
 *  The technician portal's Time Clock and Attendance screens and the app's
 *  Clock screen had rendered a hardcoded `clockedIn = true` and invented hours;
 *  these are the shapes they read and write instead
 *  (`server/drizzle/0039_time_clock.sql` carries the long-form reasoning,
 *  including why this is not the HR `timesheets` table).
 *
 *  ─── The server clock is the only clock ──────────────────────────────────
 *
 *  A punch body (`timeClockPunch`) carries an optional note and nothing else,
 *  and it is `.strict()`: a client that posts its own `clockInAt` is refused
 *  with a 400 rather than having the key quietly dropped, so a device with a
 *  wrong clock — or a technician with a motive — learns that times are not
 *  theirs to set. Rows are born only from `POST /time-clock/clock-in`, so the
 *  generic create schema is `z.never()`.
 *
 *  The only way a time that did not come from the database's `now()` reaches a
 *  row is a manager correction (`timeClockCorrection`), which requires a
 *  reason, is audited with before/after, and preserves the first-recorded
 *  times on the row.
 */
import { z } from 'zod'
import { isoDate, isoDateTime, nonEmpty, phone, ulid } from '../primitives'
import { appRow } from './common'

/* ------------------------------------------------------------- enumerations */

/** Where one shift is. `open` and `on_break` are the live states (the partial
 *  unique index allows one per technician); `closed` has a clock-out; `voided`
 *  is a manager's "this punch should not count", with a reason. */
export const timeClockStatus = z.enum(['open', 'on_break', 'closed', 'voided'])
export type TimeClockStatus = z.infer<typeof timeClockStatus>

/** The shift lifecycle (enforced by `checkTransition('timeClockEntry', …)`).
 *
 *  Breaks toggle `open` ⇄ `on_break`; either live state closes. Any non-voided
 *  entry may be voided. `voided` is final: a voided punch is never revived by
 *  a correction — a new, correct entry is recorded instead, so the ledger
 *  keeps the history of what was thrown away. */
export const TIME_CLOCK_STATUS_TRANSITIONS: Readonly<
  Record<TimeClockStatus, readonly TimeClockStatus[]>
> = {
  open: ['on_break', 'closed', 'voided'],
  on_break: ['open', 'closed', 'voided'],
  closed: ['voided'],
  voided: [],
}

/* ------------------------------------------------------------------ punches */

/** The body of clock-in, clock-out, break start and break end. Strict, so any
 *  client-supplied time is a 400, never a silently ignored key. */
export const timeClockPunch = z
  .object({ note: z.string().trim().max(500).optional() })
  .strict()
export type TimeClockPunch = z.infer<typeof timeClockPunch>

/** Where a punch's location falls relative to the branch's geofence. `null` on
 *  a row when the punch carried no location. */
export const timeClockLocationStatus = z.enum(['inside', 'outside'])
export type TimeClockLocationStatus = z.infer<typeof timeClockLocationStatus>

/** A supervisor's decision on an outside-the-fence punch. `none` while the
 *  punch needs no decision; an outside punch is born `pending`. */
export const timeClockApprovalStatus = z.enum(['none', 'pending', 'approved', 'rejected'])
export type TimeClockApprovalStatus = z.infer<typeof timeClockApprovalStatus>

const punchLatMicro = z.number().int().min(-90_000_000).max(90_000_000)
const punchLngMicro = z.number().int().min(-180_000_000).max(180_000_000)

/** A single coordinate fix, recorded at punch time only. Integer micro-degrees,
 *  like `branches.latMicro`, so a coordinate never rounds into a float. */
export const punchLocation = z
  .object({
    latMicro: punchLatMicro,
    lngMicro: punchLngMicro,
    /** The device's reported horizontal accuracy, in whole metres. */
    accuracyM: z.number().int().min(0).max(100_000),
  })
  .strict()
export type PunchLocation = z.infer<typeof punchLocation>

/** The WebAuthn assertion that proved the punching technician on their own
 *  device. `response` is the raw `AuthenticationResponseJSON` from
 *  `@simplewebauthn/browser`; the server verifies it and stores only the
 *  credential id, never biometric data. */
export const punchBiometric = z
  .object({
    challengeId: z.string().min(10).max(40),
    response: z.record(z.string(), z.unknown()),
  })
  .strict()
export type PunchBiometric = z.infer<typeof punchBiometric>

/** The body of clock-in and clock-out. It extends the plain punch (break start
 *  and end stay note-only) with the optional location fix, the optional
 *  biometric assertion, and the reason a technician gives when punching outside
 *  the fence. Strict, so any client-supplied time remains a 400. */
export const timeClockAttendancePunch = timeClockPunch
  .extend({
    location: punchLocation.optional(),
    biometric: punchBiometric.optional(),
    outsideReason: z.string().trim().max(500).optional(),
  })
  .strict()
export type TimeClockAttendancePunch = z.infer<typeof timeClockAttendancePunch>

/** No generic create: an entry is born only from `POST /time-clock/clock-in`,
 *  where the server stamps `now()`. */
export const timeClockEntryCreate = z.never()

/** A manager's correction of someone else's entry. At least one of the three
 *  values must move, and the reason is mandatory — it is written to the row and
 *  the audit log. Times are ISO with an offset, so the browser's time zone is
 *  explicit on the wire rather than assumed. */
export const timeClockCorrection = z
  .object({
    clockInAt: isoDateTime.optional(),
    clockOutAt: isoDateTime.optional(),
    breakMinutes: z.number().int().min(0).max(1440).optional(),
    reason: nonEmpty.max(500),
  })
  .strict()
  .refine(
    (v) => v.clockInAt !== undefined || v.clockOutAt !== undefined || v.breakMinutes !== undefined,
    { message: 'A correction must change the clock-in, the clock-out or the break minutes.', path: ['clockInAt'] },
  )
export type TimeClockCorrection = z.infer<typeof timeClockCorrection>

/** Voiding needs a reason too; the row keeps it. */
export const timeClockVoid = z.object({ reason: nonEmpty.max(500) }).strict()
export type TimeClockVoid = z.infer<typeof timeClockVoid>

/** A supervisor's decision on an outside-the-fence punch. `approved: true`
 *  accepts the exception; `false` rejects it and then requires a reason. */
export const timeClockLocationApproval = z
  .object({
    approved: z.boolean(),
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((value) => value.approved || (value.reason?.trim().length ?? 0) > 0, {
    message: 'A reason is required when rejecting an outside punch.',
    path: ['reason'],
  })
export type TimeClockLocationApproval = z.infer<typeof timeClockLocationApproval>

/** `GET /time-clock/summary`. Omitted dates default to the current policy
 *  week; the server refuses a range longer than 62 days. */
export const timeClockSummaryQuery = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  technicianId: ulid.optional(),
})
export type TimeClockSummaryQuery = z.infer<typeof timeClockSummaryQuery>

/** Is `value` an IANA zone this runtime knows? `Intl.DateTimeFormat` throws a
 *  RangeError for an unknown zone, which is the whole test. The server
 *  additionally checks PostgreSQL's own zone list, since the database does the
 *  local-date arithmetic. */
function isKnownTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

/** `PUT /time-clock/policy`. Partial: an org sets only what it needs. `null`
 *  on the shift start or the standard day turns lateness or overtime tracking
 *  back off. */
export const timeClockPolicyUpdate = z
  .object({
    timeZone: z.string().min(1).max(64).refine(isKnownTimeZone, 'not a known time zone'),
    weekStartsOn: z.number().int().min(0).max(6),
    shiftStartMinute: z.number().int().min(0).max(1439).nullable(),
    lateGraceMinutes: z.number().int().min(0).max(240),
    standardDayMinutes: z.number().int().min(1).max(1440).nullable(),
    paidBreaks: z.boolean(),
    maxShiftMinutes: z.number().int().min(60).max(2880),
  })
  .partial()
  .strict()
export type TimeClockPolicyUpdate = z.infer<typeof timeClockPolicyUpdate>

/** What a technician may change about themselves. The whitelist IS the
 *  security boundary: name, specialty, rating, branch and user id are unknown
 *  keys here, so posting any of them is a 400. */
export const technicianProfileSelfUpdate = z
  .object({
    phone: phone.nullable().optional(),
    emergencyContactName: z.string().trim().max(200).nullable().optional(),
    emergencyContactPhone: phone.nullable().optional(),
  })
  .strict()
export type TechnicianProfileSelfUpdate = z.infer<typeof technicianProfileSelfUpdate>

/* --------------------------------------------------------------------- rows */

/** A time entry as the screens receive it. Integers in minutes only; the
 *  punching user's id is not presented. */
export const timeClockEntryRow = appRow({
  technicianId: ulid,
  technicianName: z.string(),
  /** `YYYY-MM-DD`, the clock-in's local date in the policy time zone. */
  workDate: z.string(),
  clockInAt: isoDateTime,
  clockOutAt: isoDateTime.nullable(),
  /** Set only while on a break. */
  onBreakSince: isoDateTime.nullable(),
  breakMinutes: z.number().int().min(0),
  workedMinutes: z.number().int().min(0).nullable(),
  status: timeClockStatus,
  note: z.string(),
  corrected: z.boolean(),
  correctedAt: isoDateTime.nullable(),
  correctionReason: z.string().nullable(),
  originalClockInAt: isoDateTime.nullable(),
  originalClockOutAt: isoDateTime.nullable(),
  /** The punch-time coordinate fix, micro-degrees; null when the punch carried
   *  no location. Never a continuous track. */
  latMicro: z.number().int().nullable(),
  lngMicro: z.number().int().nullable(),
  accuracyM: z.number().int().nullable(),
  locationStatus: timeClockLocationStatus.nullable(),
  outsideReason: z.string().nullable(),
  biometricVerified: z.boolean().nullable(),
  approvalStatus: timeClockApprovalStatus,
  approvedAt: isoDateTime.nullable(),
  clockOutLatMicro: z.number().int().nullable(),
  clockOutLngMicro: z.number().int().nullable(),
  clockOutAccuracyM: z.number().int().nullable(),
  clockOutLocationStatus: timeClockLocationStatus.nullable(),
  clockOutOutsideReason: z.string().nullable(),
  clockOutBiometricVerified: z.boolean().nullable(),
})
export type TimeClockEntryRow = z.infer<typeof timeClockEntryRow>
