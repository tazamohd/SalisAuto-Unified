/** Predictive pricing: the margin of each part's sell price against the
 *  organization's target band, the suggestion that follows, and one part's
 *  invoiced price history.
 *
 *  The margin and the suggestion come from `marginBps` and `marginSuggestion`
 *  in `@salis/contract/rules`; a band the organization has not set (or set
 *  upside down) is reported as such and no suggestion is made. Read-only:
 *  nothing here writes, so nothing here audits. Queries live in
 *  `predictive.repository.ts`; the grants (`inventory:v`, and the staff-only
 *  refusal) are checked by the route, which also decides what the caller may
 *  see (cost, invoice codes) and passes that in.
 */
import { ORG_DECISIONS, type OrgDecisionKey, type OrgDecisionValue } from '@salis/contract'
import { marginBps, marginSuggestion } from '@salis/contract/rules'
import type { Principal, Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import { readOrgDecision } from '../../services/org-decisions'
import * as repo from './predictive.repository'

function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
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

function pageOf<T>(all: readonly T[], page: number, pageSize: number) {
  const total = all.length
  return {
    page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    rows: all.slice((page - 1) * pageSize, page * pageSize),
  }
}

export interface PricingOptions {
  /** Whether the caller may see part cost and margin (`fieldHidden`). */
  costVisible: boolean
  /** Whether the caller holds `inventory:e`; echoed for the screen. */
  mayChangePrice: boolean
  /** Lower-cased search over name and SKU; empty for none. */
  q: string
  /** `below`, `within` or `above`; empty for any. */
  position: string
  page: number
  pageSize: number
}

/** Every part's sell price against the target margin band, with what it has
 *  actually been invoiced at. The summary counts the whole set; the search and
 *  the position filter narrow only the page. */
export async function pricing(tx: Tx, principal: Principal, options: PricingOptions) {
  const { costVisible, mayChangePrice, q, position, page, pageSize } = options
  const min = await setting(tx, principal.orgId, 'pricing.targetMarginMinBps')
  const max = await setting(tx, principal.orgId, 'pricing.targetMarginMaxBps')
  const invertedBand = min.value !== null && max.value !== null && min.value > max.value
  const bandConfigured = min.configured && max.configured && !invertedBand

  const parts = await repo.listPartPricing(tx)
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
    mayChangePrice,
    ...pageOf(filtered, page, pageSize),
  }
}

/** One part's latest invoiced prices. The invoice code is withheld from a
 *  caller who may not read invoices. */
export async function priceHistory(tx: Tx, partId: string, invoicesVisible: boolean) {
  const part = await repo.findPart(tx, partId)
  if (!part) throw notFound('Part')
  const lines = await repo.listPartInvoiceLines(tx, part.sku)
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
}
