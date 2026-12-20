import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { ProcurementPortal } from '@/screens/network/Procurement'
import { Dashboard } from '@/screens/Dashboard'
import type { Query } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The open purchase orders — one list, in the contract (PP7).
 *
 *  The figure was written out by hand in four places — the procurement
 *  reports, the procurement portal and the two role dashboards — and the
 *  hand-written copies did not agree. The portal counted only the orders
 *  that had been sent and the ones being received, so an approved order that
 *  had not been issued to its supplier yet was missing from its figure, while
 *  the server's own report counted that order. Two screens, the same label,
 *  two different numbers.
 *
 *  The list lives in the contract now, and this pins what it says: approved,
 *  sent and receiving. A received order's goods are in, so it is not an open
 *  order; a draft commits nothing and a closed order is done.
 */

const h = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  seen: [] as Query[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  /* The register as the API serves it: an equality filter on one status, and
   * an envelope whose `total` is the count over the whole filtered set. */
  const pagedServer = async (query: Query = {}) => {
    h.seen.push(query)
    let rows = h.rows.slice()
    for (const [field, value] of Object.entries(query.filter ?? {})) {
      rows = rows.filter((row) => String(row[field]) === String(value))
    }
    return {
      rows: rows as never[],
      page: {
        page: 1,
        pageSize: query.pageSize ?? 25,
        total: rows.length,
        totalPages: 1,
        totalIsLowerBound: false,
      },
    }
  }

  return {
    ...actual,
    repository: new Proxy(actual.repository, {
      get(target, key) {
        const collection = Reflect.get(target, key)
        if (key !== 'purchaseOrders' || collection === null || typeof collection !== 'object') {
          return collection
        }
        return { ...collection, list: pagedServer }
      },
    }),
  } as unknown as typeof import('@/data/repository')
})

/** One order in each of the lifecycle's six states. */
const STATUSES = ['draft', 'approved', 'sent', 'receiving', 'received', 'closed'] as const

function order(status: string, index: number): Record<string, unknown> {
  return {
    _id: `po-${status}-${index}`,
    id: `PO-${status}-${index}`,
    code: `PO-${status}-${index}`,
    supplierId: 'sup-ulid-1',
    supplierName: 'Fixture Supplier',
    requisitionId: null,
    status,
    amount: '1,150.00 SAR',
    subtotalHalalas: 100_000,
    taxHalalas: 15_000,
    totalHalalas: 115_000,
    orderedAt: null,
    expectedAt: null,
    submittedBy: 'user-someone',
    approvedBy: null,
    approvedAt: null,
    receivedAt: null,
  }
}

/** The card with that name, found by its own accessible name. */
async function card(label: string): Promise<HTMLElement> {
  return screen.findByRole('group', { name: label })
}

describe('the open purchase orders', () => {
  beforeEach(() => {
    h.seen = []
    h.rows = STATUSES.map((status, index) => order(status, index + 1))
  })

  it('counts the three open statuses and nothing else, in the portal', async () => {
    renderWithProviders(<ProcurementPortal />, { route: '/procurement-portal', role: 'procurement' })

    /* approved, sent and receiving — the three open statuses. The draft is a
     * proposal, the received order's goods are in, and the closed order is
     * done: none of the three is an open order. */
    const tile = await card('Open purchase orders')
    await waitFor(() => expect(within(tile).getByText('3')).toBeInTheDocument())
  })

  it('counts the same orders on the parts dashboard', async () => {
    renderWithProviders(<Dashboard />, { route: '/dashboard', role: 'parts' })

    const tile = await card('Open purchase orders')
    await waitFor(() => expect(within(tile).getByText('3')).toBeInTheDocument())

    /* One server read per open status, and only for the open ones — the
     * figure is the server's own count over the whole set, not a page. */
    const reads = h.seen.filter((query) => query.filter?.status !== undefined)
    expect(reads.map((query) => query.filter?.status).sort()).toEqual([
      'approved',
      'receiving',
      'sent',
    ])
  })

  it('counts the same orders on the procurement dashboard', async () => {
    renderWithProviders(<Dashboard />, { route: '/dashboard', role: 'procurement' })

    /* The procurement agent's board counted sent and receiving only and
     * called them "in transit"; it shows the same open count now. */
    const tile = await card('Open purchase orders')
    await waitFor(() => expect(within(tile).getByText('3')).toBeInTheDocument())
  })
})
