/** Compliance reports: every query behind the compliance, quality, safety and
 *  contract summaries and the calibration status list.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched. All reads are aggregates over
 *  every live record; dates arrive as `YYYY-MM-DD` strings.
 */
import { sql, type SQL } from 'drizzle-orm'
import { RECYCLING_METHODS } from '@salis/contract'
import type { Tx } from '../../db/tenant'

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ───────────────────────────────────────────────────────────── compliance */

export async function obligationTotals(
  tx: Tx,
  today: string,
): Promise<Record<string, number | string> | undefined> {
  const [row] = await rows<Record<string, number | string>>(
    tx,
    sql`
      select count(*)::int as total,
             count(*) filter (where status = 'open')::int as open,
             count(*) filter (where status = 'in_progress')::int as in_progress,
             count(*) filter (where status = 'met')::int as met,
             count(*) filter (where status = 'waived')::int as waived,
             count(*) filter (where status in ('open','in_progress')
                                and due_date is not null and due_date < ${today}::date)::int as overdue
        from compliance_obligations
       where deleted_at is null
    `,
  )
  return row
}

export async function wasteTotals(
  tx: Tx,
  from: string,
  to: string,
): Promise<Record<string, number | string> | undefined> {
  const [row] = await rows<Record<string, number | string>>(
    tx,
    sql`
      select count(*) filter (where status = 'pending_collection')::int as pending_collection,
             count(*) filter (where status = 'collected')::int as awaiting_manifest,
             count(*) filter (where status = 'confirmed')::int as confirmed,
             count(*) filter (where status in ('collected','confirmed')
                                and collected_on >= ${from}::date and collected_on < ${to}::date)::int as collected_this_month,
             coalesce(sum(cost_halalas) filter (where status in ('collected','confirmed')
                                and collected_on >= ${from}::date and collected_on < ${to}::date), 0)::bigint as cost_this_month
        from waste_disposals
       where deleted_at is null
    `,
  )
  return row
}

export interface WasteByTypeRow {
  waste_type: string
  unit: string
  quantity: number | string
  recycled: number | string
}

/** Collected and confirmed quantities in `[from, to)`, per (type, unit). */
export function wasteByType(tx: Tx, from: string, to: string): Promise<WasteByTypeRow[]> {
  /* Quantities are only ever added within one (type, unit) pair: a litre
   * and a kilogram do not sum. */
  const recycling = sql.join(
    RECYCLING_METHODS.map((method) => sql`${method}`),
    sql`, `,
  )
  return rows<WasteByTypeRow>(
    tx,
    sql`
      select waste_type, unit,
             sum(quantity)::bigint as quantity,
             coalesce(sum(quantity) filter (where method in (${recycling})), 0)::bigint as recycled
        from waste_disposals
       where deleted_at is null
         and status in ('collected','confirmed')
         and collected_on >= ${from}::date and collected_on < ${to}::date
       group by waste_type, unit
       order by waste_type, unit
    `,
  )
}

/* ──────────────────────────────────────────────────────────────── quality */

export async function nonconformityTotals(
  tx: Tx,
  today: string,
  from: string,
  to: string,
): Promise<Record<string, number | string> | undefined> {
  const [row] = await rows<Record<string, number | string>>(
    tx,
    sql`
      select count(*)::int as total,
             count(*) filter (where status in ('raised','investigating','action'))::int as open,
             count(*) filter (where status = 'verified')::int as awaiting_closure,
             count(*) filter (where status in ('raised','investigating','action')
                                and action_due_date is not null and action_due_date < ${today}::date)::int as overdue,
             count(*) filter (where status = 'closed'
                                and closed_at >= ${from}::date and closed_at < ${to}::date)::int as closed_this_month,
             count(*) filter (where status in ('raised','investigating','action') and severity = 'critical')::int as open_critical
        from quality_nonconformities
       where deleted_at is null
    `,
  )
  return row
}

export interface CalibrationEquipmentRow {
  id: string
  code: string
  name: string
  category: string
  location: string | null
  status: string
  interval_days: number | null
  last_on: string | null
  last_result: string | null
  last_cert: string | null
}

/** Every live tool with its latest live calibration record, by code. */
export function calibrationEquipment(tx: Tx): Promise<CalibrationEquipmentRow[]> {
  return rows<CalibrationEquipmentRow>(
    tx,
    sql`
      select e.id, e.code, e.name, e.category, e.location, e.status, e.interval_days,
             r.calibrated_on::text as last_on, r.result as last_result, r.certificate_ref as last_cert
        from calibration_equipment e
        left join lateral (
          select calibrated_on, result, certificate_ref
            from calibration_records r
           where r.equipment_id = e.id and r.org_id = e.org_id and r.deleted_at is null
           order by r.calibrated_on desc, r.created_at desc
           limit 1
        ) r on true
       where e.deleted_at is null
       order by e.code asc
    `,
  )
}

/* ───────────────────────────────────────────────────────────────── safety */

export async function incidentTotals(
  tx: Tx,
  yearStart: string,
  nextYear: string,
): Promise<Record<string, number | string | null> | undefined> {
  const [row] = await rows<Record<string, number | string | null>>(
    tx,
    sql`
      select count(*)::int as total,
             count(*) filter (where occurred_at >= ${yearStart}::timestamptz
                                and occurred_at < ${nextYear}::timestamptz)::int as this_year,
             count(*) filter (where injury and occurred_at >= ${yearStart}::timestamptz
                                and occurred_at < ${nextYear}::timestamptz)::int as injuries_this_year,
             count(*) filter (where status <> 'closed')::int as open,
             count(*) filter (where status in ('investigating','actions'))::int as under_investigation,
             max(occurred_at) as last_occurred_at
        from safety_incidents
       where deleted_at is null
    `,
  )
  return row
}

/* ────────────────────────────────────────────────────────────── contracts */

export async function contractTotals(
  tx: Tx,
  today: string,
): Promise<Record<string, number | string> | undefined> {
  const [row] = await rows<Record<string, number | string>>(
    tx,
    sql`
      select count(*)::int as total,
             count(*) filter (where status = 'draft')::int as draft,
             count(*) filter (where status = 'active')::int as active,
             count(*) filter (where status in ('expired','terminated'))::int as ended,
             count(*) filter (where status = 'active' and end_date is not null
                                and end_date < ${today}::date)::int as lapsed,
             count(*) filter (where status = 'active' and end_date is not null
                                and end_date >= ${today}::date and notice_days is not null
                                and end_date - notice_days <= ${today}::date)::int as expiring,
             count(*) filter (where status = 'active' and end_date is not null
                                and end_date >= ${today}::date and notice_days is null)::int as no_notice_recorded,
             coalesce(sum(value_halalas) filter (where status = 'active'), 0)::bigint as active_value
        from contracts
       where deleted_at is null
    `,
  )
  return row
}
