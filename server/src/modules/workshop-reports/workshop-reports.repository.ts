/** Workshop reports: every aggregate query behind GET /reports/workshop.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and sums
 *  in SQL over the whole tenant scope, under RLS — never over a page of rows.
 *  The row types are what the SQL names; the driver returns bigint/numeric
 *  sums as strings and counts as numbers, so the service normalises every
 *  figure with `num` regardless.
 */
import { sql, type SQL } from 'drizzle-orm'
import { appointments, auditLog, diagLabour, diagParts, estimates, jobCards } from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export async function countLiveJobs(tx: Tx): Promise<{ total: number } | undefined> {
  const [jobTotals] = await rows<{ total: number }>(
    tx,
    sql`select count(*)::int as total from ${jobCards} where ${jobCards.deletedAt} is null`,
  )
  return jobTotals
}

export function jobsByStatus(tx: Tx) {
  return rows<{ key: string; count: number }>(
    tx,
    sql`select ${jobCards.status} as key, count(*)::int as count from ${jobCards}
        where ${jobCards.deletedAt} is null group by ${jobCards.status} order by ${jobCards.status}`,
  )
}

export function jobsByStage(tx: Tx) {
  return rows<{ key: string; count: number }>(
    tx,
    sql`select ${jobCards.stage} as key, count(*)::int as count from ${jobCards}
        where ${jobCards.deletedAt} is null and ${jobCards.status} <> 'cancelled' group by ${jobCards.stage} order by ${jobCards.stage}`,
  )
}

/** Who the cards at the estimate stage are waiting for (W4).
 *
 *  Each card is read from one estimate, the one its estimate screen works on
 *  (`WorkshopEstimate`): the newest that was not rejected, else the newest.
 *  Every card lands in exactly one group, so the three add up to the cards
 *  `jobsByStage` counts at `estimate`:
 *
 *   - `not_sent`      — no estimate yet, or a draft the customer has not signed;
 *   - `with_customer` — sent, or approved by the shop, and still unsigned: the
 *                       signature is what is missing;
 *   - `with_shop`     — everything else: signed and waiting for the shop's
 *                       approval, approved and signed but not moved on, or
 *                       rejected or expired and needing a new quote. */
export async function jobsAtEstimate(
  tx: Tx,
): Promise<{ not_sent: number; with_customer: number; with_shop: number } | undefined> {
  const [split] = await rows<{ not_sent: number; with_customer: number; with_shop: number }>(
    tx,
    sql`
      with waiting as (
        select id from ${jobCards}
        where deleted_at is null and status <> 'cancelled' and stage = 'estimate'
      ),
      working as (
        select distinct on (job_card_id) job_card_id, status, customer_signed_at is not null as signed
        from ${estimates}
        where deleted_at is null and job_card_id in (select id from waiting)
        order by job_card_id, (status = 'rejected'), created_at desc, id desc
      ),
      placed as (
        select case
          when working.job_card_id is null or (working.status = 'draft' and not working.signed) then 'not_sent'
          when working.status in ('sent', 'approved') and not working.signed then 'with_customer'
          else 'with_shop'
        end as place
        from waiting left join working on working.job_card_id = waiting.id
      )
      select
        count(*) filter (where place = 'not_sent')::int as not_sent,
        count(*) filter (where place = 'with_customer')::int as with_customer,
        count(*) filter (where place = 'with_shop')::int as with_shop
      from placed
    `,
  )
  return split
}

export function jobServiceMix(tx: Tx) {
  return rows<{ key: string; count: number }>(
    tx,
    sql`select ${jobCards.service} as key, count(*)::int as count from ${jobCards}
        where ${jobCards.deletedAt} is null group by ${jobCards.service} order by count(*) desc`,
  )
}

/** QC decisions from the audit trail. A move out of the qc stage is a
 *  decision; landing in delivery is a pass, anything else (back to repair)
 *  is a rework. Read over the append-only log, so it is a real rate and not
 *  a snapshot the current stages happen to imply. */
export async function qcDecisions(
  tx: Tx,
): Promise<{ decisions: number; passes: number; reworks: number } | undefined> {
  const [qc] = await rows<{ decisions: number; passes: number; reworks: number }>(
    tx,
    sql`
      select
        count(*) filter (where ${auditLog.before}->>'stage' = 'qc')::int as decisions,
        count(*) filter (where ${auditLog.before}->>'stage' = 'qc' and ${auditLog.after}->>'stage' = 'delivery')::int as passes,
        count(*) filter (where ${auditLog.before}->>'stage' = 'qc' and ${auditLog.after}->>'stage' <> 'delivery')::int as reworks
      from ${auditLog}
      where ${auditLog.entity} = 'job_card' and ${auditLog.action} = 'transition'
    `,
  )
  return qc
}

/** Bay time from the booked appointment durations. */
export async function bayTotals(
  tx: Tx,
): Promise<{ appointments: number; total_mins: number; avg_mins: number } | undefined> {
  const [bay] = await rows<{ appointments: number; total_mins: number; avg_mins: number }>(
    tx,
    sql`
      select
        count(*)::int as appointments,
        coalesce(sum(${appointments.durationMins}), 0)::bigint as total_mins,
        coalesce(round(avg(${appointments.durationMins})), 0)::bigint as avg_mins
      from ${appointments}
      where ${appointments.deletedAt} is null
    `,
  )
  return bay
}

/** Booked appointments and bay minutes per assigned technician, busiest first. */
export function technicianBayTime(tx: Tx) {
  return rows<{ technician_id: string; name: string; appts: number; mins: number }>(
    tx,
    sql`
      select
        ${appointments.technicianId} as technician_id,
        max(${appointments.technicianName}) as name,
        count(*)::int as appts,
        coalesce(sum(${appointments.durationMins}), 0)::bigint as mins
      from ${appointments}
      where ${appointments.deletedAt} is null and ${appointments.technicianId} is not null
      group by ${appointments.technicianId}
      order by mins desc
    `,
  )
}

export async function diagPartsSubtotal(tx: Tx): Promise<{ subtotal: number } | undefined> {
  const [parts] = await rows<{ subtotal: number }>(
    tx,
    sql`select coalesce(round(sum(${diagParts.qty} * ${diagParts.priceHalalas})), 0)::bigint as subtotal
        from ${diagParts} where ${diagParts.deletedAt} is null`,
  )
  return parts
}

export async function diagLabourSubtotal(tx: Tx): Promise<{ subtotal: number } | undefined> {
  const [labour] = await rows<{ subtotal: number }>(
    tx,
    sql`select coalesce(round(sum(${diagLabour.hours} * ${diagLabour.rateHalalas})), 0)::bigint as subtotal
        from ${diagLabour} where ${diagLabour.deletedAt} is null`,
  )
  return labour
}
