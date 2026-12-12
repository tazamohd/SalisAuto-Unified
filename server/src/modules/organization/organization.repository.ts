/** Organization: every query on the caller's own `organizations` row.
 *
 *  `organizations` is not itself a `tenant`-shaped table — it *is* the tenant —
 *  so each read is scoped to the caller's `orgId` explicitly, inside the
 *  caller's `tx` (opened by `withTenant()`). Each function returns the row, or
 *  `undefined` when nothing matched. A soft-deleted organization never matches.
 */
import { and, eq, isNull } from 'drizzle-orm'
import { organizations } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export async function findIdentity(tx: Tx, orgId: string) {
  const [row] = await tx
    .select({
      name: organizations.name,
      nameAr: organizations.nameAr,
      kind: organizations.kind,
      vatNumber: organizations.vatNumber,
      crNumber: organizations.crNumber,
    })
    .from(organizations)
    .where(and(eq(organizations.id, orgId), isNull(organizations.deletedAt)))
    .limit(1)
  return row
}
