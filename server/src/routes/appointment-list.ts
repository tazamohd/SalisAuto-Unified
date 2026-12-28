/** `GET /appointments/counts`: the bookings list's status chips.
 *
 *  The list itself is the generic collection (`routes/collections.ts`); only
 *  the grouped count is its own. It takes the list's own `q` and `filter[]`
 *  parameters and reads under the same row-level security, so it counts the
 *  rows the list would show and no others. */
import type { FastifyInstance } from 'fastify'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { parseListQuery, principalOf } from '../http/context'
import { appointmentCounts } from '../modules/appointment-list/appointment-list.service'
import { requirePermission } from '../security/permissions'

export function registerAppointmentListRoutes(app: FastifyInstance, deps: { db: Database }): void {
  app.get('/appointments/counts', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'v')
    const query = parseListQuery(request.query)
    /* As the list: soft-deleted rows are for whoever may delete. */
    if (query.includeDeleted) requirePermission(principal, 'appointments', 'd')

    return withTenant(deps.db, principal, (tx) => appointmentCounts(tx, query))
  })
}
