/** Diagnostics & OBD Hub: the grouped device and reading totals behind
 *  `GET /diagnostics/hub-summary`.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched. Soft-deleted rows are never
 *  counted.
 */
import { sql, type SQL } from 'drizzle-orm'
import { obdDevices, obdDtcReadings } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export async function deviceTotals(tx: Tx): Promise<{ devices: number; with_codes: number } | undefined> {
  const [row] = await rows<{ devices: number; with_codes: number }>(
    tx,
    sql`
      select count(*)::int as devices,
             count(*) filter (where ${obdDevices.dtcCount} > 0)::int as with_codes
        from ${obdDevices}
       where ${obdDevices.deletedAt} is null
    `,
  )
  return row
}

export function devicesByStatus(tx: Tx): Promise<{ status: string; devices: number }[]> {
  return rows<{ status: string; devices: number }>(
    tx,
    sql`
      select ${obdDevices.status} as status, count(*)::int as devices
        from ${obdDevices}
       where ${obdDevices.deletedAt} is null
       group by 1 order by 1
    `,
  )
}

export interface ReadingTotals {
  readings: number
  open_codes: number
  live: number
  mock: number
  today: number
  last_read_at: string | Date | null
}

/** "Today" is the Riyadh calendar day. */
export async function readingTotals(tx: Tx): Promise<ReadingTotals | undefined> {
  const [row] = await rows<ReadingTotals>(
    tx,
    sql`
      select count(*)::int as readings,
             count(*) filter (where not ${obdDtcReadings.cleared})::int as open_codes,
             count(*) filter (where not ${obdDtcReadings.mock})::int as live,
             count(*) filter (where ${obdDtcReadings.mock})::int as mock,
             count(*) filter (where (${obdDtcReadings.readAt} at time zone 'Asia/Riyadh')::date
                                  = (now() at time zone 'Asia/Riyadh')::date)::int as today,
             max(${obdDtcReadings.readAt}) as last_read_at
        from ${obdDtcReadings}
       where ${obdDtcReadings.deletedAt} is null
    `,
  )
  return row
}

export function openCodesBySeverity(tx: Tx): Promise<{ severity: string | null; readings: number }[]> {
  return rows<{ severity: string | null; readings: number }>(
    tx,
    sql`
      select ${obdDtcReadings.severity} as severity, count(*)::int as readings
        from ${obdDtcReadings}
       where ${obdDtcReadings.deletedAt} is null and not ${obdDtcReadings.cleared}
       group by 1 order by 1
    `,
  )
}
