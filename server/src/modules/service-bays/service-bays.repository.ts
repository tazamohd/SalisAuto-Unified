/** Service bays: every query behind the bay board and moving a car into or
 *  out of a bay — the board read, the locked job and bay, the job already
 *  holding a bay, and the version-checked write of `job_cards.bay_id`.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched. A job "holds" a bay only while
 *  it is in one of the contract's `BAY_OCCUPYING_STAGES`.
 */
import { and, eq, isNull, ne, sql, type SQL } from 'drizzle-orm'
import { BAY_OCCUPYING_STAGES } from '@salis/contract'
import { appointments, jobCards, jobHolds, jobTimeEntries, serviceBays, technicians } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { netMinutesSoFar } from '../job-timer/job-timer.repository'

export type BayJobRow = typeof jobCards.$inferSelect
export type ServiceBayRow = typeof serviceBays.$inferSelect

const LIVE = sql.raw(BAY_OCCUPYING_STAGES.map((stage) => `'${stage}'`).join(','))

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export interface BayBoardRow {
  id: string
  code: string
  name: string
  name_ar: string | null
  kind: string
  status: string
  blocked_reason: string | null
  blocked_since: string | Date | null
  job_id: string | null
  job_code: string | null
  vehicle_label: string | null
  customer_name: string | null
  stage: string | null
  job_updated_at: string | Date | null
  service: string | null
  expected_minutes: number | string | null
  technician_id: string | null
  technician_name: string | null
}

/** Every live bay, with the visible job (if any) in a stage that holds it and
 *  that job's assigned technician, ordered by bay code. */
export function bayBoardRows(tx: Tx): Promise<BayBoardRow[]> {
  return rows<BayBoardRow>(
    tx,
    sql`
          select b.id, b.code, b.name, b.name_ar, b.kind, b.status, b.blocked_reason, b.blocked_since,
                 j.id as job_id, j.code as job_code, j.vehicle_label, j.customer_name, j.stage,
                 j.updated_at as job_updated_at,
                 j.service, j.expected_minutes,
                 t.id as technician_id, t.name as technician_name
            from ${serviceBays} b
            left join ${jobCards} j
              on j.bay_id = b.id and j.deleted_at is null and j.stage in (${LIVE})
            left join ${technicians} t
              on t.id = j.assigned_tech_id and t.deleted_at is null
           where b.deleted_at is null
           order by b.code
        `,
  )
}

const idList = (ids: readonly string[]) => sql.join(ids.map((id) => sql`${id}`), sql`, `)

/** Net timer minutes so far per job. A live timer older than the longest
 *  allowed shift was forgotten, so it is left out rather than counted as days
 *  of work. A job with no timer has no row. */
export function jobTimes(tx: Tx, orgId: string, jobIds: readonly string[], maxShiftMinutes: number) {
  return rows<{ job_id: string; minutes: number | string; running: boolean }>(
    tx,
    sql`
      select j.job_card_id as job_id, sum(${netMinutesSoFar(sql`now()`)})::int as minutes,
             bool_or(j.status = 'running') as running
        from ${jobTimeEntries} j
       where j.org_id = ${orgId} and j.deleted_at is null and j.job_card_id in (${idList(jobIds)})
         and (j.status = 'stopped' or now() - j.started_at <= make_interval(mins => ${maxShiftMinutes}::int))
       group by j.job_card_id
    `,
  )
}

/** The open holds of these jobs: `parts` or `approval`. */
export function openHolds(tx: Tx, orgId: string, jobIds: readonly string[]) {
  return rows<{ job_id: string; reason: string }>(
    tx,
    sql`
      select job_card_id as job_id, reason
        from ${jobHolds}
       where org_id = ${orgId} and deleted_at is null and released_at is null
         and job_card_id in (${idList(jobIds)})
       order by reason desc
    `,
  )
}

/** Each bay's next open booking still to start today, in the garage's zone. */
export function nextBookings(tx: Tx, orgId: string, tz: string) {
  return rows<{ bay_id: string; start_minute: number | string; vehicle: string; customer: string }>(
    tx,
    sql`
      select distinct on (bay_id) bay_id, start_minute, vehicle_label as vehicle, customer_name as customer
        from ${appointments}
       where org_id = ${orgId} and deleted_at is null and bay_id is not null
         and status in ('confirmed','awaiting')
         and scheduled_date = (now() at time zone ${tz})::date
         and start_minute >= extract(hour from now() at time zone ${tz}) * 60 + extract(minute from now() at time zone ${tz})
       order by bay_id, start_minute, id
    `,
  )
}

/** A live job card by id or code, locked FOR UPDATE. */
export async function lockJobByRef(tx: Tx, ref: string): Promise<BayJobRow | undefined> {
  const [job] = await tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${ref} or ${jobCards.code} = ${ref})`))
    .limit(1)
    .for('update')
  return job
}

/** A live bay, locked FOR UPDATE. */
export async function lockBay(tx: Tx, id: string): Promise<ServiceBayRow | undefined> {
  const [bay] = await tx
    .select()
    .from(serviceBays)
    .where(and(eq(serviceBays.id, id), isNull(serviceBays.deletedAt)))
    .limit(1)
    .for('update')
  return bay
}

/** A live job other than `jobId` that holds `bayId`. */
export async function findOtherBayHolder(
  tx: Tx,
  bayId: string,
  jobId: string,
): Promise<{ code: string } | undefined> {
  const [holder] = await tx
    .select({ code: jobCards.code })
    .from(jobCards)
    .where(
      and(
        eq(jobCards.bayId, bayId),
        ne(jobCards.id, jobId),
        isNull(jobCards.deletedAt),
        sql`${jobCards.stage} in (${LIVE})`,
      ),
    )
    .limit(1)
  return holder
}

/** Set the job's bay only while it is still at `expectedVersion`. */
export async function updateJobBay(
  tx: Tx,
  jobId: string,
  expectedVersion: number,
  values: { bayId: string | null; updatedBy: string },
): Promise<BayJobRow | undefined> {
  const [after] = await tx
    .update(jobCards)
    .set(values)
    .where(and(eq(jobCards.id, jobId), eq(jobCards.version, expectedVersion)))
    .returning()
  return after
}
