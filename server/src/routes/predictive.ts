/** Pricing read models (BLK-013 wave 2, pack AJ). The forecasting and
 *  recommendation screens are batch 8's (`routes/ai.ts`, `server/src/ai/`).
 *
 *  `GET /predictive/pricing`                       Dynamic-Pricing, Intelligent-Price-Optimizer
 *  `GET /predictive/pricing/:partId/history`       Dynamic-Pricing (price history)
 *
 *  **No model, no guess.** There is no trained ML model in this system. Each
 *  endpoint aggregates recorded rows here, in SQL, and hands the series to a
 *  named deterministic method in `@salis/contract/rules` (`rules/predictive.ts`):
 *  a moving average or simple exponential smoothing of recorded stock issues,
 *  co-occurrence counts on past invoices, the average of a vehicle's recorded
 *  service intervals, a frequency count of recorded trouble codes and
 *  inspection findings, a sort with stated keys, a margin against a target
 *  band. Each response names its method and echoes every parameter it ran on
 *  with the `[D]` decision that governs it; a parameter the organization has
 *  not set is reported as not configured and the figure that needs it is
 *  absent, never defaulted.
 *
 *  **Read-only.** Nothing here writes. Assigning a technician is the ordinary
 *  job-card update (`PATCH /jobs/:id`, `jobcards:e`); changing a price is the
 *  ordinary part update (`PATCH /inventory/:id`, `inventory:e`); a reorder rule
 *  or requisition is only ever created by a person (pack AB's routes).
 *
 *  **Aggregated here, not in the browser (§A10).** Every count, series and
 *  summary is computed over the caller's whole RLS-visible set; the screens
 *  page what this returns. Money is integer halalas, shares are integer basis
 *  points. Dates are UTC.
 *
 *  **Isolation.** RLS scopes every read; an id from another tenant resolves to
 *  nothing and is a 404. Portal principals (`self`, `external`) are refused
 *  outright: these are the workshop's own planning views.
 *
 *  The rules live in `modules/predictive/predictive.service.ts` and the
 *  queries in `predictive.repository.ts`; this file is HTTP only. */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { fieldHidden } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden, notFound } from '../http/errors'
import { STAFF_VIEW_ONLY } from '../http/refusals'
import { principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'
import * as predictive from '../modules/predictive/predictive.service'
import type { RouteDeps } from './collections'

function requireStaff(principal: Principal): void {
  if (principal.scope === 'external' || principal.scope === 'self') {
    throw forbidden(STAFF_VIEW_ONLY)
  }
}

function paging(request: FastifyRequest, fallback = 50): { page: number; pageSize: number; q: string } {
  const query = (request.query ?? {}) as Record<string, unknown>
  const page = query.page === undefined ? 1 : Number(query.page)
  const pageSize = query.pageSize === undefined ? fallback : Number(query.pageSize)
  if (!Number.isInteger(page) || page < 1) throw badRequest('"page" must be a positive whole number.', 'page')
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) {
    throw badRequest('"pageSize" must be between 1 and 200.', 'pageSize')
  }
  const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : ''
  return { page, pageSize, q }
}

const ULID_OR_CODE = /^[0-9A-Za-z-]{1,32}$/

/** These two pages are nothing but sell prices, so a role the prices are
 *  hidden from is refused rather than given a table of blanks. */
function requirePrices(principal: Principal): void {
  if (!fieldHidden('Estimate prices', principal.role)) return
  throw forbidden({ en: 'Your role is not given part prices.', ar: 'لا يتيح دورك الاطلاع على أسعار القطع.' })
}

export function registerPredictiveRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ═════════════════════════════════════════════════ pricing & margins */
  app.get('/predictive/pricing', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    requirePrices(principal)
    const costVisible = !fieldHidden('Part cost / margin', principal.role)
    const { page, pageSize, q } = paging(request)
    const query = (request.query ?? {}) as Record<string, unknown>
    const position = typeof query.position === 'string' ? query.position : ''
    if (position && !['below', 'within', 'above'].includes(position)) {
      throw badRequest('"position" must be below, within or above.', 'position')
    }
    const mayChangePrice = hasPermission(principal, 'inventory', 'e')

    return withTenant(deps.db, principal, (tx) =>
      predictive.pricing(tx, principal, { costVisible, mayChangePrice, q, position, page, pageSize }),
    )
  })

  app.get('/predictive/pricing/:partId/history', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    requirePrices(principal)
    const invoicesVisible = hasPermission(principal, 'invoices', 'v')
    const { partId } = request.params as { partId: string }
    if (!ULID_OR_CODE.test(partId)) throw notFound('Part')

    return withTenant(deps.db, principal, (tx) => predictive.priceHistory(tx, partId, invoicesVisible))
  })
}
