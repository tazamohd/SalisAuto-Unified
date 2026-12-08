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
 *  outright: these are the workshop's own planning views. */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ORG_DECISIONS, fieldHidden, type OrgDecisionKey, type OrgDecisionValue } from '@salis/contract'
import {
  marginBps,
  marginSuggestion,
} from '@salis/contract/rules'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, forbidden, notFound } from '../http/errors'
import { principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'
import { readOrgDecision } from '../services/org-decisions'
import type { RouteDeps } from './collections'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}



function requireStaff(principal: Principal): void {
  if (principal.scope === 'external' || principal.scope === 'self') {
    throw forbidden('This view is for workshop staff.')
  }
}

interface SettingEcho<K extends OrgDecisionKey> {
  key: K
  decision: string
  configured: boolean
  value: OrgDecisionValue<K> | null
}

async function setting<K extends OrgDecisionKey>(tx: Tx, orgId: string, key: K): Promise<SettingEcho<K>> {
  const value = await readOrgDecision(tx, orgId, key)
  return { key, decision: ORG_DECISIONS[key].decision, configured: value !== null, value }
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

function pageOf<T>(all: readonly T[], page: number, pageSize: number) {
  const total = all.length
  return {
    page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    rows: all.slice((page - 1) * pageSize, page * pageSize),
  }
}

const ULID_OR_CODE = /^[0-9A-Za-z-]{1,32}$/


/* ─────────────────────────────────────────────── shared: invoice baskets */





export function registerPredictiveRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ═════════════════════════════════════════════════ pricing & margins */
  app.get('/predictive/pricing', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    const costVisible = !fieldHidden('Part cost / margin', principal.role)
    const { page, pageSize, q } = paging(request)
    const query = (request.query ?? {}) as Record<string, unknown>
    const position = typeof query.position === 'string' ? query.position : ''
    if (position && !['below', 'within', 'above'].includes(position)) {
      throw badRequest('"position" must be below, within or above.', 'position')
    }

    return withTenant(deps.db, principal, async (tx) => {
      const min = await setting(tx, principal.orgId, 'pricing.targetMarginMinBps')
      const max = await setting(tx, principal.orgId, 'pricing.targetMarginMaxBps')
      const invertedBand = min.value !== null && max.value !== null && min.value > max.value
      const bandConfigured = min.configured && max.configured && !invertedBand

      const parts = await rows<{
        id: string
        sku: string
        name: string
        price_halalas: string | number
        cost_halalas: string | number | null
        version: number
        lines: string | number
        qty: string | number | null
        min_price: string | number | null
        max_price: string | number | null
        last_price: string | number | null
        last_at: Date | string | null
      }>(
        tx,
        sql`select p.id, p.sku, p.name, p.price_halalas, p.cost_halalas, p.version,
                   coalesce(h.lines, 0) as lines, h.qty, h.min_price, h.max_price, h.last_price, h.last_at
              from parts p
              left join lateral (
                select count(*) as lines, sum(l.qty) as qty,
                       min(l.unit_price_halalas) as min_price, max(l.unit_price_halalas) as max_price,
                       (array_agg(l.unit_price_halalas order by coalesce(i.issued_at, i.created_at) desc, l.id desc))[1] as last_price,
                       max(coalesce(i.issued_at, i.created_at)) as last_at
                  from invoice_lines l
                  join invoices i on i.id = l.invoice_id and i.deleted_at is null
                                 and i.status not in ('draft','cancelled')
                 where l.deleted_at is null and l.kind = 'part' and l.part_sku = p.sku
              ) h on true
             where p.deleted_at is null
             order by p.name, p.sku`,
      )
      const all = parts.map((p) => {
        const price = num(p.price_halalas)
        const cost = costVisible && p.cost_halalas !== null ? num(p.cost_halalas) : null
        const suggestion =
          bandConfigured && cost !== null
            ? marginSuggestion({ priceHalalas: price, costHalalas: cost, minBps: min.value as number, maxBps: max.value as number })
            : null
        return {
          _id: p.id,
          sku: p.sku,
          name: p.name,
          version: num(p.version),
          priceHalalas: price,
          costHalalas: cost,
          marginBps: cost === null ? null : marginBps(price, cost),
          invoiced: {
            lines: num(p.lines),
            qty: p.qty === null ? 0 : Math.round(num(p.qty) * 100) / 100,
            minUnitPriceHalalas: p.min_price === null ? null : num(p.min_price),
            maxUnitPriceHalalas: p.max_price === null ? null : num(p.max_price),
            lastUnitPriceHalalas: p.last_price === null ? null : num(p.last_price),
            lastInvoicedAt: iso(p.last_at),
          },
          position: suggestion?.position ?? null,
          suggestedPriceHalalas: suggestion?.suggestedPriceHalalas ?? null,
        }
      })
      let filtered = q ? all.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)) : all
      if (position) filtered = filtered.filter((p) => p.position === position)
      return {
        method: 'Gross margin on the sell price, (price − cost) / price, against the configured target band. Suggestions are never applied automatically.',
        costVisible,
        bandConfigured,
        invertedBand,
        settings: { min, max },
        summary: {
          parts: all.length,
          costRecorded: costVisible ? all.filter((p) => p.costHalalas !== null).length : null,
          invoicedParts: all.filter((p) => p.invoiced.lines > 0).length,
          below: bandConfigured && costVisible ? all.filter((p) => p.position === 'below').length : null,
          within: bandConfigured && costVisible ? all.filter((p) => p.position === 'within').length : null,
          above: bandConfigured && costVisible ? all.filter((p) => p.position === 'above').length : null,
        },
        mayChangePrice: hasPermission(principal, 'inventory', 'e'),
        ...pageOf(filtered, page, pageSize),
      }
    })
  })

  app.get('/predictive/pricing/:partId/history', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    const invoicesVisible = hasPermission(principal, 'invoices', 'v')
    const { partId } = request.params as { partId: string }
    if (!ULID_OR_CODE.test(partId)) throw notFound('Part')

    return withTenant(deps.db, principal, async (tx) => {
      const [part] = await rows<{ id: string; sku: string; name: string; price_halalas: string | number }>(
        tx,
        sql`select id, sku, name, price_halalas from parts where deleted_at is null and id = ${partId} limit 1`,
      )
      if (!part) throw notFound('Part')
      const lines = await rows<{
        code: string
        status: string
        at: Date | string
        qty: number
        unit_price_halalas: string | number
        total: string | number
      }>(
        tx,
        sql`select i.code, i.status, coalesce(i.issued_at, i.created_at) as at, l.qty, l.unit_price_halalas,
                   count(*) over () as total
              from invoice_lines l
              join invoices i on i.id = l.invoice_id and i.deleted_at is null
                             and i.status not in ('draft','cancelled')
             where l.deleted_at is null and l.kind = 'part' and l.part_sku = ${part.sku}
             order by coalesce(i.issued_at, i.created_at) desc, l.id desc
             limit 200`,
      )
      return {
        part: { _id: part.id, sku: part.sku, name: part.name, priceHalalas: num(part.price_halalas) },
        invoicesVisible,
        total: num(lines[0]?.total),
        history: lines.map((l) => ({
          invoiceCode: invoicesVisible ? l.code : null,
          status: l.status,
          at: iso(l.at),
          qty: num(l.qty),
          unitPriceHalalas: num(l.unit_price_halalas),
        })),
      }
    })
  })
}
