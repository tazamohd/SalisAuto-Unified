import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { PurchaseOrdersList } from '@/screens/parts/PurchaseOrdersList'
import { formatDate, todayIso } from '@/lib/formatDate'
import type { Query } from '@/data/repository'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from './helpers/render'

/** The purchase-order list's dates, and the orders that are late.
 *
 *  The list printed the API's raw instants — `2026-08-20T12:00:00.000Z` —
 *  under columns headed "Ordered" and "Expected", so the reader had to read
 *  an ISO string to learn when the goods were due. The app's own date
 *  formatter draws them now, in the session's language.
 *
 *  An order whose expected date has passed and whose goods have not arrived
 *  is late, and says so. An order whose goods have arrived is done, not
 *  late, whatever its expected date says.
 */

const h = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  const list = async (query: Query = {}) => {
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
        return { ...collection, list }
      },
    }),
  } as unknown as typeof import('@/data/repository')
})

/** A day counted from today, as an instant.
 *
 *  Counted from today rather than written down, because a date written
 *  down expires: the day the suite runs passes it, and the order that was
 *  late stops being late — so the test would fail on the day it was
 *  still true and pass on the day it is not. The day itself is the
 *  workshop's own (Riyadh), read through the app's own helper, so the
 *  fixture and the screen agree about which day it is. */
const daysFromToday = (days: number): string => {
  const day = new Date(`${todayIso()}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString()
}

/** Yesterday, and tomorrow. */
const PAST = daysFromToday(-1)
const AHEAD = daysFromToday(1)

function order(over: Record<string, unknown>): Record<string, unknown> {
  return {
    _id: 'po-ulid-1',
    id: 'PO-2026-0001',
    code: 'PO-2026-0001',
    supplierId: 'sup-ulid-1',
    supplierName: 'United Auto Parts Co.',
    requisitionId: null,
    status: 'sent',
    amount: '1,150.00 SAR',
    subtotalHalalas: 100_000,
    taxHalalas: 15_000,
    totalHalalas: 115_000,
    orderedAt: '2026-08-01T09:00:00.000Z',
    expectedAt: AHEAD,
    submittedBy: 'user-someone',
    approvedBy: null,
    approvedAt: null,
    receivedAt: null,
    ...over,
  }
}

describe('the purchase-order list', () => {
  beforeEach(() => {
    h.rows = [
      order({ _id: 'po-late', id: 'PO-LATE', code: 'PO-LATE', status: 'sent', expectedAt: PAST }),
      order({ _id: 'po-arrived', id: 'PO-ARRIVED', code: 'PO-ARRIVED', status: 'received', expectedAt: PAST }),
      order({ _id: 'po-ahead', id: 'PO-AHEAD', code: 'PO-AHEAD', status: 'sent', expectedAt: AHEAD }),
      order({ _id: 'po-draft', id: 'PO-DRAFT', code: 'PO-DRAFT', status: 'draft', expectedAt: PAST }),
    ]
  })

  it('writes the dates with the app\'s date formatter, not as API instants', async () => {
    renderWithProviders(<PurchaseOrdersList />, { route: '/purchase-orders', role: 'procurement' })

    const table = await screen.findByRole('table')
    /* The dates, drawn by the app's own formatter — the same call the screen
     * makes, so the expectation follows the fixture rather than a calendar
     * date written into the test. */
    expect(within(table).getAllByText(formatDate(PAST.slice(0, 19), 'en')).length).toBeGreaterThan(0)
    expect(within(table).getAllByText(formatDate(AHEAD.slice(0, 19), 'en')).length).toBeGreaterThan(0)
    /* The raw instants are not what the reader is shown. */
    expect(screen.queryByText(PAST)).toBeNull()
    expect(screen.queryByText(AHEAD)).toBeNull()
  })

  it('writes the expected date as the day it names, for a reader west of Greenwich', async () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    try {
      renderWithProviders(<PurchaseOrdersList />, { route: '/purchase-orders', role: 'procurement' })

      const table = await screen.findByRole('table')
      const named = new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(AHEAD))
      const row = within(table).getByText('PO-AHEAD').closest('tr')!
      expect(within(row).getByText(named)).toBeInTheDocument()
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('offers a role that may raise an order the button to raise one', async () => {
    renderWithProviders(<PurchaseOrdersList />, { route: '/purchase-orders', role: 'procurement' })

    const button = await screen.findByRole('button', { name: 'New PO' })
    expect(button).toBeInTheDocument()
  })

  it('offers no button to a role that may not raise an order', async () => {
    /* The accountant may read purchase orders and approve them, but not
     * create one — so the button is not offered. */
    renderWithProviders(<PurchaseOrdersList />, { route: '/purchase-orders', role: 'accountant' })

    await screen.findByRole('table')
    expect(screen.queryByRole('button', { name: 'New PO' })).toBeNull()
  })

  it('offers Receive on a phone for an order goods can come in against, to a role that may', async () => {
    setViewportWidth(390)
    try {
      const { unmount } = renderWithProviders(<PurchaseOrdersList />, { route: '/purchase-orders', role: 'procurement' })
      expect(await screen.findByRole('button', { name: 'Receive goods PO-AHEAD' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Receive goods PO-DRAFT' })).toBeNull()
      unmount()

      renderWithProviders(<PurchaseOrdersList />, { route: '/purchase-orders', role: 'accountant' })
      expect(await screen.findByText('PO-AHEAD')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Receive goods/ })).toBeNull()
    } finally {
      setViewportWidth(1280)
    }
  })

  it('flags an order that is late, and only an order that is late', async () => {
    renderWithProviders(<PurchaseOrdersList />, { route: '/purchase-orders', role: 'procurement' })

    const table = await screen.findByRole('table')
    const rows = within(table).getAllByRole('row')
    const rowFor = (code: string) => rows.find((row) => within(row).queryByText(code) !== null)!

    /* Late: the expected date has passed and the goods have not arrived. */
    expect(within(rowFor('PO-LATE')).getByText('Overdue')).toBeInTheDocument()
    /* Done: the goods arrived, so the order is not late. */
    expect(within(rowFor('PO-ARRIVED')).queryByText('Overdue')).toBeNull()
    /* Not yet due. */
    expect(within(rowFor('PO-AHEAD')).queryByText('Overdue')).toBeNull()
    /* A draft is not an order yet, so nobody is waiting on its goods. */
    expect(within(rowFor('PO-DRAFT')).queryByText('Overdue')).toBeNull()
  })
})
