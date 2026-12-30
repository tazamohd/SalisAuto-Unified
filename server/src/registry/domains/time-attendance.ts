/** BLK-013 pack T: time and attendance.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, meta } from '../../present'
import { isoInstant, isoDay } from '../derive'
import { define, type CollectionDef } from '../types'

export const TIME_ATTENDANCE_COLLECTIONS: readonly CollectionDef[] = [
  /* ── BLK-013 pack T: time & attendance ── */
  /* The technician punch ledger (`drizzle/0039_time_clock.sql`). Read-only
   * through the generic router — deliberately NOT `writable`: a generic POST
   * or PATCH would accept client-supplied times. Rows are born from
   * `POST /time-clock/clock-in` and move only through the punch, correct and
   * void routes in `routes/time-clock.ts`, which own the server clock, the
   * lifecycle and the audit reason. What the generic router does give, for
   * free and under the same RLS: the scoped list (own rows for a technician,
   * the branch for a manager, the org for hr/owner), the detail read (another
   * person's entry is a 404), and the `x`-gated export. `user_id` — the
   * punching principal — is the own-scope anchor and is not presented. */
  define({
    key: 'timeClockEntries',
    path: 'time-clock/entries',
    table: s.timeClockEntries,
    module: 'timeclock',
    entity: 'time_clock_entry',
    search: ['technicianName', 'note'],
    sortable: ['clockInAt', 'workDate', 'workedMinutes', 'status', 'createdAt'],
    filterable: ['technicianId', 'status', 'workDate'],
    defaultSort: { column: 'clockInAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      technicianId: row.technicianId,
      technicianName: row.technicianName,
      workDate: isoDay(row.workDate),
      clockInAt: isoInstant(row.clockInAt),
      clockOutAt: row.clockOutAt ? isoInstant(row.clockOutAt) : null,
      onBreakSince: row.breakStartedAt ? isoInstant(row.breakStartedAt) : null,
      breakMinutes: count(row.breakMinutes),
      workedMinutes: row.workedMinutes == null ? null : Number(row.workedMinutes),
      status: row.status,
      note: row.note ?? '',
      corrected: Number(row.correctionCount ?? 0) > 0,
      correctedAt: row.correctedAt ? isoInstant(row.correctedAt) : null,
      correctionReason: row.correctionReason ?? null,
      originalClockInAt: row.originalClockInAt ? isoInstant(row.originalClockInAt) : null,
      originalClockOutAt: row.originalClockOutAt ? isoInstant(row.originalClockOutAt) : null,
      latMicro: row.latMicro ?? null,
      lngMicro: row.lngMicro ?? null,
      accuracyM: row.accuracyM ?? null,
      locationStatus: row.locationStatus ?? null,
      outsideReason: row.outsideReason ?? null,
      biometricVerified: row.biometricVerified ?? null,
      approvalStatus: row.approvalStatus,
      approvedAt: row.approvedAt ? isoInstant(row.approvedAt) : null,
      clockOutLatMicro: row.clockOutLatMicro ?? null,
      clockOutLngMicro: row.clockOutLngMicro ?? null,
      clockOutAccuracyM: row.clockOutAccuracyM ?? null,
      clockOutLocationStatus: row.clockOutLocationStatus ?? null,
      clockOutOutsideReason: row.clockOutOutsideReason ?? null,
      clockOutBiometricVerified: row.clockOutBiometricVerified ?? null,
    }),
  }),
  /* ── end pack T ── */
]
