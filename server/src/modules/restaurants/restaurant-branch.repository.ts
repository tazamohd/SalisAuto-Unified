/** The restaurant branch queries.
 *
 *  **The tables are not part of this change.** The branch vertical has no
 *  Postgres tables yet, so this file is the seam the route reaches through
 *  rather than the SQL that will fill it: the shape of the row, and the
 *  queries the route needs, named the way the other repositories name them.
 *
 *  When the tables land they are read and written through `withTenant()` and
 *  carry the tenant's own RLS policy, exactly like every other tenant table
 *  in this server. A branch of another tenant is a 404, never a 403.
 */
import type { Tx } from '../../db/tenant'
import type { RestaurantCapability } from '@salis/contract'

/** A branch as the queries return it. */
export interface RestaurantBranchRow {
  id: string
  restaurantId: string
  name: string
  province: string
  templateId: string | null
  source: 'template' | 'scratch'
  capabilities: RestaurantCapability[]
  sections: string[]
  tables: number
  tipValue: number | null
}

/** What a branch is created with. */
export interface RestaurantBranchInsert {
  restaurantId: string
  name: string
  province: string
  templateId: string | null
  source: 'template' | 'scratch'
  capabilities: RestaurantCapability[]
  sections: string[]
  tables: number
  tipValue: number | null
}

/** The queries the route needs. */
export interface RestaurantBranchQueries {
  findBranch(tx: Tx, branchId: string): Promise<RestaurantBranchRow | undefined>
  createBranch(tx: Tx, branch: RestaurantBranchInsert): Promise<{ id: string }>
  saveBranch(
    tx: Tx,
    branchId: string,
    patch: { capabilities: RestaurantCapability[]; tables: number },
  ): Promise<void>
}
