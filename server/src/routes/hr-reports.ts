/** Staff productivity from recorded time (§A10).
 *
 *  `Productivity-Tracker` showed an honest GAP state under BLK-013 while
 *  nothing served it. `timesheets` is real and records exactly what a
 *  productivity view of recorded time needs: an employee, a work date, a clock
 *  in and out, the minutes, and whether the entry was approved.
 *
 *  Why this is an endpoint rather than a client sum: hours per employee across
 *  every entry is a cross-record aggregate, and the list endpoint caps
 *  `pageSize` at 200. One row per employee per working day reaches that in a
 *  fortnight, so a screen adding up the page it holds would report a fortnight
 *  as the year — the §A10 failure the report endpoints exist to prevent.
 *
 *  Minutes are the stored figure and the only one returned; hours are derived
 *  at the boundary, the same rule `seed.ts` and `timesheets`' own `present()`
 *  follow. Nothing here returns a float.
 *
 *  Built roster-first, like `technician-leaderboard`: every active employee
 *  appears, and one with no recorded time reads zero days rather than being
 *  absent. An employee missing from a productivity list reads as "not staff",
 *  which is a different claim from "recorded no time".
 *
 *  **What this deliberately does not report.** Productivity in the sense of
 *  billable-vs-paid time, efficiency against estimates, or utilisation needs
 *  labour lines booked against jobs with an expected duration. `diagLabour`
 *  carries no expected figure and no timesheet row references a job, so there
 *  is no join that would make an efficiency percentage anything but invented.
 *  `utilisationTracked: false` says so rather than leaving a reader to assume
 *  the hours below are billable.
 *
 *  Distinct from `GET /reports/technician-leaderboard`, which ranks
 *  *technicians* by jobs completed and invoiced value. This counts recorded
 *  time for *all* staff, technicians or not, and never money.
 *
 *  Gated on `hr:v` — the module `timesheets` and `employees` already belong to,
 *  so no cell in the RBAC matrix moves.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { employees, timeClockEntries, timesheets } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { loadTimeClockPolicy } from '../writers'
import type { RouteDeps } from './collections'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** The status a timesheet carries once it has been signed off. The default on
 *  insert is `submitted`, so this is a recorded property and not an assumption:
 *  approved days are counted, never inferred from the entry existing. */
const APPROVED = 'approved'

/** How far back the technician-clock view reaches, in days. A month of punches
 *  is what the Timesheets screen shows beside the typed sheets; beyond that is
 *  the attendance summary's job (`GET /time-clock/summary`). */
const CLOCK_WINDOW_DAYS = 31

export function registerHrReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* Technician time-clock punches, joined to the staff directory (live audit,
   * HR row: "technician clock-in never reaches timesheets"). A punch is keyed
   * by `technician_id`/`user_id` while a timesheet is keyed by `employee_id`;
   * the bridge both records already carry is the login —
   * `employees.user_id = time_clock_entries.user_id` — so HR sees recorded
   * clock time beside the typed sheets without a schema change.
   *
   * Entries whose puncher is not linked to an employee are *counted*, not
   * dropped silently: `unlinkedEntries` tells HR that time was punched by
   * someone the directory cannot attribute, which is the prompt to link the
   * account (the `userId` field on the employee).
   *
   * Gated on `hr:v`, like the rest of this file — the timesheets this sits
   * beside are already an `hr` collection, so no RBAC cell moves. Clock times
   * are rendered `HH:MM` in the org's attendance time zone, the same zone the
   * punch's `work_date` was computed in. */
  app.get('/hr/reports/technician-clock', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'hr', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const policy = await loadTimeClockPolicy(tx, principal.orgId)
      const tz = policy.timeZone

      const entries = await rows<{
        id: string
        employee_id: string
        employee_name: string
        technician_name: string
        work_date: string
        clock_in: string
        clock_out: string | null
        minutes: number
        status: string
      }>(
        tx,
        sql`
          select
            t.id                                               as id,
            e.id                                               as employee_id,
            e.name                                             as employee_name,
            t.technician_name                                  as technician_name,
            t.work_date::text                                  as work_date,
            to_char(t.clock_in_at at time zone ${tz}, 'HH24:MI')  as clock_in,
            to_char(t.clock_out_at at time zone ${tz}, 'HH24:MI') as clock_out,
            coalesce(t.worked_minutes, 0)::int                 as minutes,
            t.status                                           as status
          from ${timeClockEntries} t
          join ${employees} e
            on e.user_id = t.user_id and e.deleted_at is null
          where t.deleted_at is null
            and t.status <> 'voided'
            and t.work_date >= current_date - ${CLOCK_WINDOW_DAYS}::int
          order by t.work_date desc, t.clock_in_at desc
        `,
      )

      const [unlinked] = await rows<{ entries: number }>(
        tx,
        sql`
          select count(*)::int as entries
          from ${timeClockEntries} t
          where t.deleted_at is null
            and t.status <> 'voided'
            and t.work_date >= current_date - ${CLOCK_WINDOW_DAYS}::int
            and not exists (
              select 1 from ${employees} e
              where e.user_id = t.user_id and e.deleted_at is null
            )
        `,
      )

      return {
        windowDays: CLOCK_WINDOW_DAYS,
        timeZone: tz,
        rows: entries.map((entry) => ({
          entryId: entry.id,
          employeeId: entry.employee_id,
          employeeName: entry.employee_name,
          technicianName: entry.technician_name,
          workDate: entry.work_date,
          clockIn: entry.clock_in,
          clockOut: entry.clock_out,
          /* Zero while the shift is open — `worked_minutes` is computed at
           * clock-out, and a running shift's time belongs to no total yet. */
          minutes: num(entry.minutes),
          status: entry.status as 'open' | 'on_break' | 'closed',
        })),
        unlinkedEntries: num(unlinked?.entries),
      }
    })
  })

  app.get('/hr/reports/timesheet-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'hr', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const roster = await rows<{ id: string; name: string; title: string | null }>(
        tx,
        sql`select ${employees.id} as id, ${employees.name} as name, ${employees.title} as title
            from ${employees}
            where ${employees.deletedAt} is null and ${employees.status} = 'active'
            order by ${employees.name}`,
      )

      /* Grouped by employee id, not name: the name is denormalised onto the
       * timesheet row and two employees may share one. */
      const recorded = await rows<{
        employee_id: string
        days: number
        minutes: number
        approved_days: number
      }>(
        tx,
        sql`
          select
            ${timesheets.employeeId}                                  as employee_id,
            count(*)::int                                             as days,
            coalesce(sum(${timesheets.minutes}), 0)::bigint           as minutes,
            count(*) filter (where ${timesheets.status} = ${APPROVED})::int as approved_days
          from ${timesheets}
          where ${timesheets.deletedAt} is null
          group by ${timesheets.employeeId}
        `,
      )
      const recordedBy = new Map(recorded.map((r) => [r.employee_id, r]))

      const staff = roster.map((person) => {
        const own = recordedBy.get(person.id)
        return {
          employeeId: person.id,
          name: person.name,
          title: person.title,
          daysRecorded: num(own?.days),
          minutes: num(own?.minutes),
          approvedDays: num(own?.approved_days),
        }
      })

      /* Ordered by the one figure this view is about, then by name so the order
       * is total and stable. The rank is not in the payload — it *is* this
       * ordering, and the reader derives it. */
      staff.sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name))

      /* Totals from the same rows, so the tiles and the table cannot disagree.
       * `timesheetsWithoutEmployee` is counted rather than dropped silently: a
       * timesheet whose employee is inactive or deleted still holds minutes
       * that the per-employee rows above do not show. */
      const [totals] = await rows<{ days: number; minutes: number; employees_recorded: number }>(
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

      const shownMinutes = staff.reduce((sum, person) => sum + person.minutes, 0)

      return {
        rankedBy: 'minutes',
        approvedStatus: APPROVED,
        staff,
        counted: {
          activeEmployees: roster.length,
          employeesWithRecordedTime: num(totals?.employees_recorded),
          daysRecorded: num(totals?.days),
          minutes: num(totals?.minutes),
          /* The gap between every recorded minute and the minutes attributed to
           * an active employee above. Zero in a tidy tenant; non-zero says time
           * is recorded against staff who are no longer active, and the reader
           * is told rather than left to wonder why the column does not add up. */
          minutesNotShown: num(totals?.minutes) - shownMinutes,
        },
        /* Billable-vs-paid time, efficiency against an estimate and utilisation
         * need labour booked against a job with an expected duration. No
         * timesheet row references a job and no labour line carries an expected
         * figure, so none of it is computable here. */
        utilisationTracked: false,
      }
    })
  })
}
