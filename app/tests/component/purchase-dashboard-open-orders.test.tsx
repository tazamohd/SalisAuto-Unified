import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { PurchaseAgentDashboard } from '@/screens/portals/purchase/PurchaseAgentDashboard'
import type { Query } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The purchase dashboard's two open-order figures are the server's (D-11).
 *
 *  "Open Orders" and "Open Order Value" used to be arithmetic over the
 *  register's first page: the API's default 25 rows, filtered to the open
 *  statuses and summed in the browser. A workshop with 40 open orders was
 *  shown 25 orders' worth of commitment as the whole — a total made from one
 *  page, looking like a total.
 *
 *  On a live build both figures now come from the server's open-payables
 *  report, which aggregates every open order in scope. This file stands a
 *  paged API in front of the screen — 25 rows to a default page — and a
 *  report that knows all 40, and pins four things: the report's figures are
 *  the ones shown; a failed report leaves them absent rather than falling
 *  back to the page sum; a build with no server still reads the whole
 *  collection, the one case where a browser sum is the whole figure; and a
 *  fallback read the API capped is shown as the lower bound it is. */

type Row = Record<string, unknown> & { _id: string; id: string; status: string; createdAt: string }

const h = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  seen: [] as Query[],
  /** `null` is a build with no server; anything else stands a live one. */
  insights: null as unknown,
  report: null as unknown,
  reportFails: false,
  /** The API reporting a page's total as a lower bound, as it does past its
   *  counting ceiling. */
  lowerBound: false,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  /* The register as the API serves it: a default page of 25, with `pageSize`
   * and equality filters honoured. A screen that sums "what it was given"
   * sees 25 rows; only the server's own report knows the other 15. */
  const pagedServer = async (query: Query = {}) => {
    h.seen.push(query)
    let rows = h.rows.slice()
    for (const [field, value] of Object.entries(query.filter ?? {})) {
      rows = rows.filter((row) => String(row[field]) === String(value))
    }
    const pageSize = query.pageSize ?? 25
    const page = query.page ?? 1
    return {
      rows: rows.slice((page - 1) * pageSize, page * pageSize) as never[],
      page: {
        page,
        pageSize,
        total: rows.length,
        totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
        totalIsLowerBound: h.lowerBound,
      },
    }
  }

  return {
    ...actual,
    isLive: true,
    repository: new Proxy(actual.repository, {
      get(target, key) {
        const collection = Reflect.get(target, key)
        if (key !== 'purchaseOrders' || collection === null || typeof collection !== 'object') return collection
        return { ...collection, list: pagedServer }
      },
    }),
    get procurementInsights() {
      if (h.insights === null) return null
      return {
        async openPayables() {
          if (h.reportFails) throw new actual.RepositoryError('network', 'Network error')
          return h.report
        },
      }
    },
  } as unknown as typeof import('@/data/repository')
})

/** The figure a KPI tile shows. The tile is a named group (`KpiCard` gives
 *  it `role="group"` and its label as the access name, so a screen reader
 *  announces the figure with the label it belongs to), so it is found by
 *  that name — not by how deep the label sits in the markup — and its value
 *  is the tile's own figure line. */
function tileValue(label: string): string {
  const tile = screen.getByRole('group', { name: label })
  return (tile.querySelector('p')?.textContent ?? '').replace(/\s+/g, ' ').trim()
}

const SAR_1_000 = 100_000
/** The open purchase orders — the ones whose goods have not all arrived.
 *
 *  One list, in the contract, and the server's report and the no-server
 *  fallback hook (`useCollectionOpenOrders`) now count the same orders: the
 *  server's report used to count `received` as well, so the same tile showed
 *  two different numbers depending on whether the build had a server. */
const OPEN_STATUSES = ['approved', 'sent', 'receiving'] as const
/** How many of each open status the register holds: 12 + 20 + 8 = 40. */
const OPEN_COUNTS = [12, 20, 8]

const at = (n: number) => new Date(Date.UTC(2026, 11, 1) + n * 60_000).toISOString()

describe("the purchase dashboard's open-order figures", () => {
  beforeEach(() => {
    h.seen = []
    h.reportFails = false
    h.lowerBound = false
    /* 40 open orders at SAR 1,000 each, plus orders that are not a
     * commitment yet or are no longer one — draft and closed. */
    const open = OPEN_STATUSES.flatMap((status, s) =>
      Array.from({ length: OPEN_COUNTS[s] ?? 0 }, (_, i) => ({
        _id: `PO_${status.toUpperCase()}_${i + 1}`,
        id: `PO-${status.toUpperCase()}-${i + 1}`,
        code: `PO-${status.toUpperCase()}-${i + 1}`,
        supplierName: `Supplier ${status} ${i + 1}`,
        status,
        totalHalalas: SAR_1_000,
        orderedAt: at(i),
        createdAt: at(s * 20 + i),
      })),
    )
    const settled = (['draft', 'closed'] as const).flatMap((status, s) =>
      Array.from({ length: 5 }, (_, i) => ({
        _id: `PO_${status.toUpperCase()}_${i + 1}`,
        id: `PO-${status.toUpperCase()}-${i + 1}`,
        code: `PO-${status.toUpperCase()}-${i + 1}`,
        supplierName: `Supplier ${status} ${i + 1}`,
        status,
        totalHalalas: SAR_1_000,
        orderedAt: at(i),
        createdAt: at(60 + s * 10 + i),
      })),
    )
    h.rows = [...open, ...settled] as Row[]
    /* The whole register's first page is what the screen is given. */
    h.rows.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
  })

  it("takes both figures from the server's report, not from the register's first page", async () => {
    h.insights = 'live'
    /* 40 open orders: the page holds 25, so the report's list is truncated
     * while its aggregates are the whole. */
    h.report = {
      asOf: '2026-12-09T00:00:00.000Z',
      openOrders: {
        count: 40,
        subtotalHalalas: 40 * SAR_1_000,
        taxHalalas: 0,
        totalHalalas: 40 * SAR_1_000,
        truncated: true,
      },
      /* The open purchase orders — the same 40, and the same value: the
       * report's two blocks answer two different questions, and on this
       * register the settled orders are not among the open ones. */
      openPurchaseOrders: { count: 40, totalHalalas: 40 * SAR_1_000 },
      capturedPayments: { count: 0, totalHalalas: 0 },
      capture: { available: false, blockedBy: 'no_permission', ceilingHalalas: null },
      orders: { page: { page: 1, pageSize: 25, total: 40, totalPages: 2 } },
    }

    renderWithProviders(<PurchaseAgentDashboard />, { route: '/purchase-agent-dashboard', role: 'procurement' })

    await waitFor(() => expect(tileValue('Open purchase orders')).toBe('40'))
    expect(tileValue('Open Order Value')).toBe('40,000.00 SAR')

    /* The server's count is exact even though its list is truncated: no
     * lower-bound marker. */
    expect(tileValue('Open purchase orders')).not.toContain('+')

    /* Page 1's own arithmetic — 25 orders, 25,000.00 SAR — is nowhere on screen,
     * and neither is the count of the page's open rows. */
    expect(screen.queryByText('25,000.00 SAR')).toBeNull()
    expect(tileValue('Open purchase orders')).not.toBe('25')

    /* A live build never makes the fallback read: no status-filtered page of
     * the register was asked for. Only the recent list's page was. */
    expect(h.seen.some((query) => query.filter?.status !== undefined)).toBe(false)
  })

  it('leaves both figures absent when the report read fails, rather than showing the page sum', async () => {
    h.insights = 'live'
    h.reportFails = true

    renderWithProviders(<PurchaseAgentDashboard />, { route: '/purchase-agent-dashboard', role: 'procurement' })

    /* Each tile settles on "absent" — not still pending, and not a number.
     * Asked of the two tiles under test only: the tiles beside them read
     * other collections and settle on their own clock. A number nobody
     * counted is worse than no number. */
    await waitFor(() => expect(tileValue('Open purchase orders')).toBe('—'))
    expect(tileValue('Open Order Value')).toBe('—')
    expect(screen.queryByText('25,000.00 SAR')).toBeNull()
  })

  it('reads the whole collection on a build with no server, where that is the whole figure', async () => {
    h.insights = null

    renderWithProviders(<PurchaseAgentDashboard />, { route: '/purchase-agent-dashboard', role: 'procurement' })

    /* Every open order the fallback counts — 12 approved, 20 sent, 8
     * receiving — not the 25 a default page would have held, and none of the
     * draft or closed orders. */
    await waitFor(() => expect(tileValue('Open purchase orders')).toBe('40'))
    expect(tileValue('Open Order Value')).toBe('40,000.00 SAR')

    /* Each open status was asked for on its own, at the page-size ceiling. */
    const fallbackReads = h.seen.filter((query) => query.filter?.status !== undefined)
    expect(fallbackReads.map((query) => query.filter?.status).sort()).toEqual([...OPEN_STATUSES].sort())
    for (const query of fallbackReads) expect(query.pageSize).toBe(200)
  })

  it('shows a fallback count the API capped as the lower bound it is, and no value for it', async () => {
    h.insights = null
    h.lowerBound = true

    renderWithProviders(<PurchaseAgentDashboard />, { route: '/purchase-agent-dashboard', role: 'procurement' })

    /* The count is what the API could count, marked as a floor; a sum over
     * an incomplete register is not the commitment, so there is no value. */
    await waitFor(() => expect(tileValue('Open purchase orders')).toBe('40+'))
    expect(tileValue('Open Order Value')).toBe('—')
  })
})
