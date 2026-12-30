/** Reads of `services` for the rules on editing the workshop's list. */
import { and, eq, isNull, ne, sql } from 'drizzle-orm'
import { services } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Whether another live service of the organization already has this name. */
export async function nameTaken(tx: Tx, orgId: string, label: string, exceptId?: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: services.id })
    .from(services)
    .where(
      and(
        eq(services.orgId, orgId),
        isNull(services.deletedAt),
        sql`lower(btrim(${services.label})) = lower(btrim(${label}))`,
        exceptId ? ne(services.id, exceptId) : undefined,
      ),
    )
    .limit(1)
  return row !== undefined
}
