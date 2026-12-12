/** Workshop tools: every query behind the register's summary, the late-return
 *  and maintenance-due lists, checkout and return, tool requests and a
 *  recorded service.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched. The guarded updates carry the
 *  status they expect in their WHERE clause, so a concurrent change shows up
 *  here as `undefined` and the service decides what that means.
 */
import { and, eq, isNotNull, isNull, sql, type SQL } from 'drizzle-orm'
import { technicians, workshopToolCheckouts, workshopToolRequests, workshopTools } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type ToolRow = typeof workshopTools.$inferSelect
export type ToolRequestRow = typeof workshopToolRequests.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ───────────────────────────────────────────────────────────── calendar */

/** The organization's calendar day in `timezone`, as `YYYY-MM-DD`. */
export async function currentDate(tx: Tx, timezone: string): Promise<{ today: string } | undefined> {
  const [row] = await rows<{ today: string }>(tx, sql`select (now() at time zone ${timezone})::date::text as today`)
  return row
}

/* ────────────────────────────────────────────────────────────── summary */

export interface ToolTotals {
  tools: number
  available: number
  checked_out: number
  maintenance: number
  retired: number
  calibration_overdue: number
  calibration_due_soon: number
  no_calibration_date: number
  late_returns: number
  due_back_today: number
  open_ended_loans: number
  maintenance_overdue: number
  maintenance_due_soon: number
  never_serviced: number
  maintenance_not_tracked: number
  today: string
}

/** Counts over every live tool in scope, with "today" taken from the
 *  database's `current_date` in `timezone`. */
export async function toolTotals(
  tx: Tx,
  timezone: string,
  windows: { calibrationDays: number; maintenanceDays: number },
): Promise<ToolTotals | undefined> {
  const today = sql`(now() at time zone ${timezone})::date`
  const [totals] = await rows<ToolTotals>(
    tx,
    sql`
      select
        count(*)::int                                                         as tools,
        count(*) filter (where ${workshopTools.status} = 'available')::int      as available,
        count(*) filter (where ${workshopTools.status} = 'checked_out')::int    as checked_out,
        count(*) filter (where ${workshopTools.status} = 'maintenance')::int    as maintenance,
        count(*) filter (where ${workshopTools.status} = 'retired')::int        as retired,
        count(*) filter (where ${workshopTools.status} <> 'retired'
                           and ${workshopTools.calibrationDue} < ${today})::int as calibration_overdue,
        count(*) filter (where ${workshopTools.status} <> 'retired'
                           and ${workshopTools.calibrationDue} >= ${today}
                           and ${workshopTools.calibrationDue} <= ${today} + ${windows.calibrationDays}::int)::int
                                                                               as calibration_due_soon,
        count(*) filter (where ${workshopTools.calibrationDue} is null)::int    as no_calibration_date,
        count(*) filter (where ${workshopTools.status} = 'checked_out'
                           and ${workshopTools.expectedReturnOn} < ${today})::int as late_returns,
        count(*) filter (where ${workshopTools.status} = 'checked_out'
                           and ${workshopTools.expectedReturnOn} = ${today})::int as due_back_today,
        count(*) filter (where ${workshopTools.status} = 'checked_out'
                           and ${workshopTools.expectedReturnOn} is null)::int    as open_ended_loans,
        count(*) filter (where ${workshopTools.status} <> 'retired'
                           and ${workshopTools.maintenanceIntervalDays} is not null
                           and ${workshopTools.maintenanceDue} < ${today})::int   as maintenance_overdue,
        count(*) filter (where ${workshopTools.status} <> 'retired'
                           and ${workshopTools.maintenanceIntervalDays} is not null
                           and ${workshopTools.maintenanceDue} >= ${today}
                           and ${workshopTools.maintenanceDue} <= ${today} + ${windows.maintenanceDays}::int)::int
                                                                                  as maintenance_due_soon,
        count(*) filter (where ${workshopTools.status} <> 'retired'
                           and ${workshopTools.maintenanceIntervalDays} is not null
                           and ${workshopTools.maintenanceDue} is null)::int      as never_serviced,
        count(*) filter (where ${workshopTools.maintenanceIntervalDays} is null)::int
                                                                                  as maintenance_not_tracked,
        ${today}::text                                                         as today
      from ${workshopTools}
      where ${workshopTools.deletedAt} is null
    `,
  )
  return totals
}

/** How many live requests are waiting for a decision, and how many are
 *  approved and waiting for a checkout. */
export async function requestQueue(tx: Tx): Promise<{ pending: number; approved: number } | undefined> {
  const [queue] = await rows<{ pending: number; approved: number }>(
    tx,
    sql`
      select
        count(*) filter (where ${workshopToolRequests.status} = 'pending')::int  as pending,
        count(*) filter (where ${workshopToolRequests.status} = 'approved')::int as approved
      from ${workshopToolRequests}
      where ${workshopToolRequests.deletedAt} is null
    `,
  )
  return queue
}

/* ──────────────────────────────────────────────────────────────── lists */

/** Every live checked-out tool that was promised back on a date. */
export function datedLoans(tx: Tx) {
  return tx
    .select({
      id: workshopTools.id,
      code: workshopTools.code,
      name: workshopTools.name,
      status: workshopTools.status,
      holderTechnicianId: workshopTools.holderTechnicianId,
      holderTechnicianName: workshopTools.holderTechnicianName,
      expectedReturnOn: workshopTools.expectedReturnOn,
      location: workshopTools.location,
    })
    .from(workshopTools)
    .where(
      and(
        isNull(workshopTools.deletedAt),
        eq(workshopTools.status, 'checked_out'),
        isNotNull(workshopTools.expectedReturnOn),
      ),
    )
}

/** Every live tool that has a service interval. */
export function scheduledTools(tx: Tx) {
  return tx
    .select({
      id: workshopTools.id,
      code: workshopTools.code,
      name: workshopTools.name,
      status: workshopTools.status,
      maintenanceIntervalDays: workshopTools.maintenanceIntervalDays,
      lastServicedOn: workshopTools.lastServicedOn,
      maintenanceDue: workshopTools.maintenanceDue,
    })
    .from(workshopTools)
    .where(and(isNull(workshopTools.deletedAt), isNotNull(workshopTools.maintenanceIntervalDays)))
}

/* ─────────────────────────────────────────────────────────── technicians */

export async function findTechnician(tx: Tx, id: string): Promise<{ id: string; name: string } | undefined> {
  const [tech] = await tx
    .select({ id: technicians.id, name: technicians.name })
    .from(technicians)
    .where(and(eq(technicians.id, id), isNull(technicians.deletedAt)))
    .limit(1)
  return tech
}

/* ────────────────────────────────────────────────────────────────── tools */

/** Update a tool only while it is still in `expectedStatus`. */
export async function updateToolInStatus(
  tx: Tx,
  id: string,
  expectedStatus: ToolRow['status'],
  values: Partial<typeof workshopTools.$inferInsert>,
): Promise<ToolRow | undefined> {
  const [row] = await tx
    .update(workshopTools)
    .set(values)
    .where(and(eq(workshopTools.id, id), eq(workshopTools.status, expectedStatus)))
    .returning()
  return row
}

export async function updateTool(
  tx: Tx,
  id: string,
  values: Partial<typeof workshopTools.$inferInsert>,
): Promise<ToolRow | undefined> {
  const [row] = await tx.update(workshopTools).set(values).where(eq(workshopTools.id, id)).returning()
  return row
}

/** Append a row to the checkout log. The table is append-only at the
 *  database (`drizzle/0046`). */
export async function insertCheckout(tx: Tx, values: typeof workshopToolCheckouts.$inferInsert): Promise<void> {
  await tx.insert(workshopToolCheckouts).values(values)
}

/* ─────────────────────────────────────────────────────────────── requests */

export async function findRequest(tx: Tx, id: string): Promise<ToolRequestRow | undefined> {
  const [found] = await tx
    .select()
    .from(workshopToolRequests)
    .where(and(eq(workshopToolRequests.id, id), isNull(workshopToolRequests.deletedAt)))
    .limit(1)
  return found
}

/** A live request by this technician for this tool that nobody has decided. */
export async function findPendingRequest(
  tx: Tx,
  toolId: string,
  technicianId: string,
): Promise<{ id: string } | undefined> {
  const [pending] = await tx
    .select({ id: workshopToolRequests.id })
    .from(workshopToolRequests)
    .where(
      and(
        eq(workshopToolRequests.toolId, toolId),
        eq(workshopToolRequests.technicianId, technicianId),
        eq(workshopToolRequests.status, 'pending'),
        isNull(workshopToolRequests.deletedAt),
      ),
    )
    .limit(1)
  return pending
}

export async function insertRequest(
  tx: Tx,
  values: typeof workshopToolRequests.$inferInsert,
): Promise<ToolRequestRow | undefined> {
  const [row] = await tx.insert(workshopToolRequests).values(values).returning()
  return row
}

/** Update a request only while it is still in `expectedStatus`. */
export async function updateRequestInStatus(
  tx: Tx,
  id: string,
  expectedStatus: ToolRequestRow['status'],
  values: Partial<typeof workshopToolRequests.$inferInsert>,
): Promise<ToolRequestRow | undefined> {
  const [row] = await tx
    .update(workshopToolRequests)
    .set(values)
    .where(and(eq(workshopToolRequests.id, id), eq(workshopToolRequests.status, expectedStatus)))
    .returning()
  return row
}

/** Mark an approved request fulfilled by the checkout that just moved the
 *  tool, while it is still approved. */
export async function markRequestFulfilled(tx: Tx, id: string, checkoutId: string, updatedBy: string): Promise<void> {
  await tx
    .update(workshopToolRequests)
    .set({ status: 'fulfilled', checkoutId, updatedBy })
    .where(and(eq(workshopToolRequests.id, id), eq(workshopToolRequests.status, 'approved')))
}
