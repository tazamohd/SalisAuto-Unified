/** How many bookings each status has, for the bookings list's filter chips. */
import { count as countRows, getTableColumns, type SQL } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import type { Tx } from '../../db/tenant'
import type { CollectionDef } from '../../registry'

export function countsByColumn(tx: Tx, def: CollectionDef, name: string, where: SQL | undefined) {
  const col = (getTableColumns(def.table) as unknown as Record<string, PgColumn>)[name]!
  return tx
    .select({ value: col, count: countRows() })
    .from(def.table)
    .where(where)
    .groupBy(col)
}
