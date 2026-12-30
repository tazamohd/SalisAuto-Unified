/** The bookings list's status counts (RD6).
 *
 *  The list is paged, so the screen cannot count its chips from the rows it
 *  holds. These are counted by the server for the same search and filters as
 *  the list, except the status filter itself: each chip says how many it
 *  would show. */
import type { ListQuery } from '@salis/contract'
import type { Tx } from '../../db/tenant'
import { listConditions } from '../../query'
import { collectionByKey } from '../../registry'
import * as repo from './appointment-list.repository'

export interface AppointmentCounts {
  total: number
  byStatus: Record<string, number>
}

export async function appointmentCounts(tx: Tx, query: ListQuery): Promise<AppointmentCounts> {
  const def = collectionByKey('appointments')!
  const column = def.countBy!
  const filter = { ...query.filter }
  delete filter[column]
  const rows = await repo.countsByColumn(tx, def, column, listConditions(tx, def, { ...query, filter }))

  const byStatus: Record<string, number> = {}
  let total = 0
  for (const row of rows) {
    byStatus[String(row.value)] = row.count
    total += row.count
  }
  return { total, byStatus }
}
