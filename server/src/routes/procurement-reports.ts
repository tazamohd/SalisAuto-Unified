/** Procurement read models (BLK-013 wave 2, pack AB): HTTP.
 *
 *  `GET /procurement/tasks`                  Purchase-Agent-Tasks
 *  `GET /procurement/deliveries`             Purchase-Agent-Delivery / -Tracking
 *  `GET /procurement/reports/summary`        Purchase-Agent-Reports
 *  `GET /procurement/reports/price-compare`  Purchase-Agent-Price-Compare
 *  `GET /inventory/reports/availability`     Parts-Availability
 *  `GET /procurement/reports/open-payables`  open purchase orders and what was paid on them
 *
 *  This file checks who may call and parses the query. What each report
 *  contains, and how it is derived, is
 *  `modules/procurement/procurement-reports.service.ts`; the queries are
 *  `modules/procurement/procurement-reports.repository.ts`.
 *
 *  RBAC — no cell moved:
 *   - tasks, deliveries, summary, open payables: `procurement:v`. Network
 *     sections are added only when the caller also holds `network:v`.
 *   - price-compare: `network:v` — quotations belong to the network module.
 *     The last purchase-order price beside each request needs `procurement:v`
 *     too, and is null (with `lastPurchasePriceIncluded: false`) without it.
 *   - availability: `inventory:v`. On-order quantities need `procurement:v`
 *     and network offers need `network:v`; both are flagged when withheld. */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { withTenant } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { STAFF_VIEW_ONLY } from '../http/refusals'
import { principalOf } from '../http/context'
import * as reports from '../modules/procurement/procurement-reports.service'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function queryOf(request: FastifyRequest): Record<string, unknown> {
  return (request.query ?? {}) as Record<string, unknown>
}

function parseRange(request: FastifyRequest): reports.DateRange {
  const query = queryOf(request)
  const read = (key: 'from' | 'to'): string | null => {
    const value = query[key]
    if (value === undefined || value === '') return null
    if (typeof value !== 'string' || !ISO_DATE.test(value)) {
      throw badRequest(`"${key}" must be a YYYY-MM-DD date.`, key)
    }
    return value
  }
  const range = { from: read('from'), to: read('to') }
  if (range.from && range.to && range.from > range.to) {
    throw badRequest('"from" must not be after "to".', 'from')
  }
  return range
}

/** `page` and `pageSize` from the query, with the endpoint's default size. */
function parsePage(request: FastifyRequest, defaultSize: number): { page: number; pageSize: number } {
  const query = queryOf(request)
  const page = query.page === undefined ? 1 : Number(query.page)
  const pageSize = query.pageSize === undefined ? defaultSize : Number(query.pageSize)
  if (!Number.isInteger(page) || page < 1) throw badRequest('"page" must be a positive whole number.', 'page')
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) {
    throw badRequest('"pageSize" must be between 1 and 200.', 'pageSize')
  }
  return { page, pageSize }
}

/** These are the workshop's own purchasing views. A portal principal — a
 *  supplier (`external`) or a customer (`self`) — may hold `procurement:v` or
 *  `inventory:v` for its portal's own reads, but a cross-supplier task list,
 *  spend report or reorder position is not its business, whatever its row
 *  scope. Refused outright rather than left to row narrowing. */
function requireStaff(principal: { scope: string }): void {
  if (principal.scope === 'external' || principal.scope === 'self') {
    throw forbidden(STAFF_VIEW_ONLY)
  }
}

export function registerProcurementReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/procurement/tasks', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    return withTenant(deps.db, principal, (tx) => reports.procurementTasks(tx, principal))
  })

  /* `view=open` (the default) is what is still inbound; `view=all` adds what
   * has arrived, for the tracking timeline. */
  app.get('/procurement/deliveries', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    const view = queryOf(request).view
    if (view !== undefined && view !== 'open' && view !== 'all') {
      throw badRequest('"view" must be "open" or "all".', 'view')
    }
    return withTenant(deps.db, principal, (tx) => reports.deliveries(tx, principal, view === 'all' ? 'all' : 'open'))
  })

  app.get('/procurement/reports/summary', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    const range = parseRange(request)
    return withTenant(deps.db, principal, (tx) => reports.spendSummary(tx, principal, range))
  })

  app.get('/procurement/reports/price-compare', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'network', 'v')
    return withTenant(deps.db, principal, (tx) => reports.priceCompare(tx, principal))
  })

  app.get('/inventory/reports/availability', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    const paging = parsePage(request, 50)
    const q = typeof queryOf(request).q === 'string' ? (queryOf(request).q as string).trim() : ''
    return withTenant(deps.db, principal, (tx) => reports.partsAvailability(tx, principal, { q, ...paging }))
  })

  app.get('/procurement/reports/open-payables', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'procurement', 'v')
    const paging = parsePage(request, 25)
    return withTenant(deps.db, principal, (tx) => reports.openPayables(tx, principal, paging))
  })
}
