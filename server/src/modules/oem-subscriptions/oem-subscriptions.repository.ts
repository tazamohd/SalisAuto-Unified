/** OEM software subscriptions: every query behind the subscription totals and
 *  the add/update of a tool's commercial terms in `oem_tools`.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched.
 */
import { eq, sql } from 'drizzle-orm'
import { oemTools } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type OemToolRow = typeof oemTools.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export interface OemSubscriptionTotals {
  tools: number
  with_terms: number
  active: number
  expiring: number
  expired: number
  seats: number | null
  seats_recorded: number
  seats_in_use: number | null
  seats_in_use_recorded: number
  annual_cost: number | string | null
  cost_recorded: number
}

/** Counts and sums over every live tool, with "today" taken in Asia/Riyadh
 *  and "expiring" meaning within `expiringWithinDays` of it. */
export async function subscriptionTotals(
  tx: Tx,
  expiringWithinDays: number,
): Promise<OemSubscriptionTotals | undefined> {
  const [totals] = await rows<OemSubscriptionTotals>(
    tx,
    sql`
          select
            count(*)::int as tools,
            count(*) filter (where ${oemTools.subscriptionStatus} is not null)::int as with_terms,
            count(*) filter (where ${oemTools.subscriptionStatus} in ('active','trial'))::int as active,
            count(*) filter (where ${oemTools.subscriptionStatus} in ('active','trial')
                               and ${oemTools.expiresOn} is not null
                               and ${oemTools.expiresOn} >= (now() at time zone 'Asia/Riyadh')::date
                               and ${oemTools.expiresOn} <= (now() at time zone 'Asia/Riyadh')::date + ${expiringWithinDays}::int)::int as expiring,
            count(*) filter (where ${oemTools.subscriptionStatus} = 'expired'
                               or (${oemTools.subscriptionStatus} in ('active','trial')
                                   and ${oemTools.expiresOn} < (now() at time zone 'Asia/Riyadh')::date))::int as expired,
            sum(${oemTools.seats})::int as seats,
            count(${oemTools.seats})::int as seats_recorded,
            sum(${oemTools.seatsInUse})::int as seats_in_use,
            count(${oemTools.seatsInUse})::int as seats_in_use_recorded,
            sum(${oemTools.annualCostHalalas}) filter (where ${oemTools.subscriptionStatus} in ('active','trial'))::bigint as annual_cost,
            count(${oemTools.annualCostHalalas}) filter (where ${oemTools.subscriptionStatus} in ('active','trial'))::int as cost_recorded
          from ${oemTools}
          where ${oemTools.deletedAt} is null
        `,
  )
  return totals
}

export async function insertOemTool(
  tx: Tx,
  values: typeof oemTools.$inferInsert,
): Promise<OemToolRow | undefined> {
  const [row] = await tx.insert(oemTools).values(values).returning()
  return row
}

export async function updateOemTool(
  tx: Tx,
  id: string,
  values: Record<string, unknown>,
): Promise<OemToolRow | undefined> {
  const [row] = await tx.update(oemTools).set(values).where(eq(oemTools.id, id)).returning()
  return row
}
