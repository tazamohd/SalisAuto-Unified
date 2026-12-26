/** PR K: technician KPIs. Minutes and ratios only, never pay.
 *
 *    GET /reports/technician-kpis/:technicianId/series   hr:v
 *    GET /reports/technician-kpis/:technicianId/board    hr:v
 *    GET /reports/technician-kpis/day-lengths            technicians:v
 *    GET /technician-profile/me/kpis                     portaltech:v
 *
 *  The last has no id in its path: the technician is the caller's own. */
import type { FastifyInstance } from 'fastify'
import type { z } from 'zod'
import { technicianDayLengthsQuery, technicianKpiSeriesQuery } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { technicianOverview } from '../modules/technician-overview/technician-overview.service'
import * as kpis from '../modules/technician-kpis/technician-kpis.service'
import type { RouteDeps } from './collections'

function parse<S extends z.ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const parsed = schema.safeParse(value ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid query.', issue?.path.join('.') || undefined)
  }
  return parsed.data
}

export function registerTechnicianKpiRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/reports/technician-kpis/:technicianId/series', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'hr', 'v')
    const query = parse(technicianKpiSeriesQuery, request.query)
    const { technicianId } = request.params as { technicianId: string }
    return withTenant(deps.db, principal, (tx) => kpis.technicianSeries(tx, principal, technicianId, query))
  })

  app.get('/reports/technician-kpis/:technicianId/board', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'hr', 'v')
    const { technicianId } = request.params as { technicianId: string }
    return withTenant(deps.db, principal, (tx) => technicianOverview(tx, principal, technicianId))
  })

  app.get('/reports/technician-kpis/day-lengths', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'technicians', 'v')
    const query = parse(technicianDayLengthsQuery, request.query)
    return withTenant(deps.db, principal, (tx) => kpis.dayLengths(tx, principal, query.date))
  })

  app.get('/technician-profile/me/kpis', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portaltech', 'v')
    const query = parse(technicianKpiSeriesQuery, request.query)
    return withTenant(deps.db, principal, (tx) => kpis.ownSeries(tx, principal, query))
  })
}
