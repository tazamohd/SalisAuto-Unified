/** Technician time clock: every query the punches, corrections, summary and
 *  policy run (BLK-013, pack T).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so RLS
 *  decides whose entries are in play) and returns rows, or `undefined` when
 *  nothing matched. Every time written here comes from the database's
 *  `now()`, never from the request: inside one transaction `now()` is fixed,
 *  so every stamp a handler writes is the same instant.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { branches, technicians, timeClockEntries, timeClockPolicies } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EntryRecord = typeof timeClockEntries.$inferSelect

/** The statuses of a shift still running. */
export const LIVE_STATUSES = ['open', 'on_break'] as const

/* ───────────────────────────────────────────────────────────── the clock */

/** The database's `now()` in epoch milliseconds. */
export async function dbNowMs(tx: Tx): Promise<number> {
  const rows = (await tx.execute(
    sql`select (extract(epoch from now()) * 1000)::float8 as now_ms`,
  )) as unknown as Array<{ now_ms: number | string }>
  return Number(rows[0]?.now_ms)
}

/** Today's date in `tz`, as YYYY-MM-DD. */
export async function localToday(tx: Tx, tz: string): Promise<string | undefined> {
  const [row] = (await tx.execute(
    sql`select ((now() at time zone ${tz})::date)::text as d`,
  )) as unknown as Array<{ d: string }>
  return row?.d
}

/** Whether PostgreSQL's tz database knows this zone name. */
export async function isKnownTimeZone(tx: Tx, name: string): Promise<boolean> {
  const known = (await tx.execute(
    sql`select 1 from pg_timezone_names where name = ${name} limit 1`,
  )) as unknown as unknown[]
  return known.length > 0
}

/* ───────────────────────────────────────────────────── who and where */

/** A branch's attendance settings. */
export async function findBranchAttendance(tx: Tx, orgId: string, branchId: string) {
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
    .where(and(eq(branches.id, branchId), eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    .limit(1)
  return row
}

/** The live technician row linked to this user. */
export async function findTechnicianByUser(
  tx: Tx,
  userId: string,
): Promise<{ id: string; name: string } | undefined> {
  const [row] = await tx
    .select({ id: technicians.id, name: technicians.name })
    .from(technicians)
    .where(and(eq(technicians.userId, userId), isNull(technicians.deletedAt)))
    .limit(1)
  return row
}

/* ──────────────────────────────────────────────────────────── entries */

/** The technician's live (open or on-break) shift; `forUpdate` locks it. */
export async function findLiveEntry(
  tx: Tx,
  technicianId: string,
  options: { forUpdate?: boolean } = {},
): Promise<EntryRecord | undefined> {
  const base = tx
    .select()
    .from(timeClockEntries)
    .where(
      and(
        eq(timeClockEntries.technicianId, technicianId),
        inArray(timeClockEntries.status, [...LIVE_STATUSES]),
        isNull(timeClockEntries.deletedAt),
      ),
    )
    .limit(1)
  const [row] = options.forUpdate ? await base.for('update') : await base
  return row
}

/** Opens a shift at `now()`, its work date the clock-in's local date in `timeZone`. */
export async function insertOpenEntry(
  tx: Tx,
  values: Record<string, unknown>,
  timeZone: string,
): Promise<EntryRecord | undefined> {
  const [row] = await tx
    .insert(timeClockEntries)
    .values({
      ...values,
      clockInAt: sql`now()`,
      workDate: sql`(now() at time zone ${timeZone})::date`,
    } as never)
    .returning()
  return row
}

/** Columns stamped by the database rather than given a value. */
export interface EntryStamps {
  /** `clock_out_at = now()` */
  clockOut?: boolean
  /** `break_started_at = now()` */
  breakStarted?: boolean
  /** `break_minutes` grows by the whole minutes of the running break,
   *  accrued against the same `now()` the rest of the row is stamped with. */
  accrueBreak?: boolean
  /** `corrected_at = now()` */
  corrected?: boolean
  /** `approved_at = now()` */
  approved?: boolean
}

/** Writes `values` (and any `stamps`) to the entry only if it is still at
 *  `version`; `undefined` when it moved. */
export async function updateEntryAtVersion(
  tx: Tx,
  id: string,
  version: number,
  values: Record<string, unknown>,
  stamps: EntryStamps = {},
): Promise<EntryRecord | undefined> {
  const set: Record<string, unknown> = { ...values }
  if (stamps.clockOut) set.clockOutAt = sql`now()`
  if (stamps.breakStarted) set.breakStartedAt = sql`now()`
  if (stamps.accrueBreak) {
    set.breakMinutes = sql`${timeClockEntries.breakMinutes} + floor(extract(epoch from (now() - ${timeClockEntries.breakStartedAt})) / 60)::int`
  }
  if (stamps.corrected) set.correctedAt = sql`now()`
  if (stamps.approved) set.approvedAt = sql`now()`
  const [row] = await tx
    .update(timeClockEntries)
    .set(set as never)
    .where(and(eq(timeClockEntries.id, id), eq(timeClockEntries.version, version)))
    .returning()
  return row
}

/* ──────────────────────────────────────────────────────────── summary */

/** Per technician per local day (of the clock-in, in `tz`), over the
 *  non-voided entries between `from` and `to`. A running shift's time is in
 *  no total; `open_shift` says one exists and `stale` counts those older than
 *  `maxShiftMinutes`. */
export async function summaryRows(
  tx: Tx,
  args: {
    tz: string
    from: string
    to: string
    technicianId?: string | null
    maxShiftMinutes: number
  },
): Promise<Array<Record<string, unknown>>> {
  const { tz, from, to } = args
  const technicianFilter = args.technicianId ? sql`and technician_id = ${args.technicianId}` : sql``
  return (await tx.execute(sql`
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
               and now() - clock_in_at > make_interval(mins => ${args.maxShiftMinutes}::int)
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
}

/* ───────────────────────────────────────────────────────────── policy */

/** Updates the org's policy only if it is still at `version`. The write
 *  names the org too, so even a platform scope cannot reach another tenant's
 *  policy. */
export async function updatePolicyAtVersion(
  tx: Tx,
  id: string,
  orgId: string,
  version: number,
  values: Record<string, unknown>,
): Promise<boolean> {
  const [row] = await tx
    .update(timeClockPolicies)
    .set(values as never)
    .where(
      and(
        eq(timeClockPolicies.id, id),
        eq(timeClockPolicies.orgId, orgId),
        eq(timeClockPolicies.version, version),
      ),
    )
    .returning()
  return Boolean(row)
}

export async function insertPolicy(tx: Tx, values: Record<string, unknown>): Promise<void> {
  await tx.insert(timeClockPolicies).values(values as never)
}
