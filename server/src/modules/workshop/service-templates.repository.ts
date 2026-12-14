/** Service templates: the counts over the canned-job catalogue behind
 *  GET /workshop/service-templates/summary.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so every
 *  count is over the caller's RLS scope) and returns the driver's rows, which
 *  `num()` in the service turns into figures. Only canned jobs not deleted
 *  are counted.
 */
import { sql, type SQL } from 'drizzle-orm'
import { cannedJobs } from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** Every template, the active ones, and the ones with no lines. */
export async function templateTotals(tx: Tx): Promise<{ total: number; active: number; empty: number } | undefined> {
  const [row] = await rows<{ total: number; active: number; empty: number }>(
    tx,
    sql`select count(*)::int as total,
               count(*) filter (where active)::int as active,
               count(*) filter (where line_count = 0)::int as empty
          from ${cannedJobs} where deleted_at is null`,
  )
  return row
}

/** Templates per free-text category, largest first; null last. */
export function templatesByCategory(tx: Tx) {
  return rows<{ category: string | null; templates: number }>(
    tx,
    sql`select category, count(*)::int as templates
          from ${cannedJobs} where deleted_at is null
         group by category order by count(*) desc, category nulls last`,
  )
}
