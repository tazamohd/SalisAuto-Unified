/** Small reads the supplier routes share. */
import { inArray } from 'drizzle-orm'
import { organizations } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** Workshop id -> name. A partner reads active garages through the narrow
 *  `p_partner_directory` policy (0152); a workshop it cannot read keeps an
 *  empty name rather than an error, and the screens show the id-less label. */
export async function workshopNames(tx: Tx, ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await tx
    .select({ id: organizations.id, name: organizations.name })
    .from(organizations)
    .where(inArray(organizations.id, unique))
  return new Map(rows.map((r) => [r.id, r.name]))
}
