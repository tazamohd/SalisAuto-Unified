/** Staff productivity from recorded time: every query behind
 *  `GET /hr/reports/timesheet-summary`.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and runs
 *  in SQL over the whole tenant scope, so RLS narrows it and no page is ever
 *  summed on the client. Sums come back as the driver gives them (bigint as a
 *  string, count as a number); the service turns them into numbers.
 */
import { sql, type SQL } from 'drizzle-orm'
import { employees, timesheets } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** A numeric aggregate as the driver returns it. */
export type DriverNumber = number | string | null

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** Every active employee, by name. */
export function activeRoster(tx: Tx) {
  return rows<{ id: string; name: string; title: string | null }>(
    tx,
    sql`select ${employees.id} as id, ${employees.name} as name, ${employees.title} as title
        from ${employees}
        where ${employees.deletedAt} is null and ${employees.status} = 'active'
        order by ${employees.name}`,
  )
}

/** Days, minutes and approved days recorded per employee id.
 *
 *  Grouped by employee id, not name: the name is denormalised onto the
 *  timesheet row and two employees may share one. */
export function recordedTimeByEmployee(tx: Tx, approvedStatus: string) {
  return rows<{
    employee_id: string
    days: DriverNumber
    minutes: DriverNumber
    approved_days: DriverNumber
  }>(
    tx,
    sql`
      select
        ${timesheets.employeeId}                                  as employee_id,
        count(*)::int                                             as days,
        coalesce(sum(${timesheets.minutes}), 0)::bigint           as minutes,
        count(*) filter (where ${timesheets.status} = ${approvedStatus})::int as approved_days
      from ${timesheets}
      where ${timesheets.deletedAt} is null
      group by ${timesheets.employeeId}
    `,
  )
}

/** Every recorded day and minute in scope, whoever the employee. */
export async function recordedTimeTotals(tx: Tx) {
  const [totals] = await rows<{ days: DriverNumber; minutes: DriverNumber; employees_recorded: DriverNumber }>(
    tx,
    sql`
      select
        count(*)::int                                   as days,
        coalesce(sum(${timesheets.minutes}), 0)::bigint as minutes,
        count(distinct ${timesheets.employeeId})::int    as employees_recorded
      from ${timesheets}
      where ${timesheets.deletedAt} is null
    `,
  )
  return totals
}
