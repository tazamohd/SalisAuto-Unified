/** Reads of `service_bays` for the link a booking carries (`appointments.bay_id`,
 *  0196). Every read runs in the caller's tenant transaction and names the
 *  organization. */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { serviceBays } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Whether a bay answers to `name`: its English or its Arabic name, trimmed and
 *  case-insensitive — the match migration 0196 makes for the older bookings. */
function answersTo(name: string) {
  return sql<boolean>`(
    lower(btrim(${serviceBays.name})) = lower(btrim(${name}))
    or lower(btrim(coalesce(${serviceBays.nameAr}, ''))) = lower(btrim(${name}))
  )`
}

/** One live bay of the organization, and whether it answers to `name`. */
export async function findBay(tx: Tx, orgId: string, bayId: string, name: string) {
  const [row] = await tx
    .select({ status: serviceBays.status, named: answersTo(name) })
    .from(serviceBays)
    .where(and(eq(serviceBays.orgId, orgId), eq(serviceBays.id, bayId), isNull(serviceBays.deletedAt)))
    .limit(1)
  return row
}

/** The live bay that answers to `name`, one in service before one that is not. */
export async function findBayByName(tx: Tx, orgId: string, name: string) {
  const [row] = await tx
    .select({ id: serviceBays.id })
    .from(serviceBays)
    .where(and(eq(serviceBays.orgId, orgId), isNull(serviceBays.deletedAt), answersTo(name)))
    .orderBy(sql`(${serviceBays.status} = 'active') desc`, serviceBays.code, serviceBays.id)
    .limit(1)
  return row
}
