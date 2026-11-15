/** Platform-scoped transactions for non-tenant integration records.
 *
 *  This is deliberately separate from both `withTenant` and `withAuthPlane`.
 *  Provider callbacks and delivery ledgers have no tenant of their own: their
 *  tables are reachable only after this transaction sets platform scope. It is
 *  not a general way to bypass tenant RLS, and tenant work still has to apply
 *  the verified principal with `applyTenantContext` before it touches a tenant
 *  table. The structural tests name every module allowed to import this helper.
 */
import { sql } from 'drizzle-orm'
import type { Database } from './client'
import type { Tx } from './tenant'

/** Runs `fn` after pinning platform scope for the whole transaction. */
export async function withControlPlane<T>(db: Database, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return fn(tx as Tx)
  })
}
