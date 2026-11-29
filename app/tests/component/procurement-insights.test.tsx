import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { AutomatedReordering } from '@/screens/parts/AutomatedReordering'
import { PartsAvailability } from '@/screens/parts/PartsAvailability'
import { PurchaseAgentDelivery } from '@/screens/portals/purchase/PurchaseAgentDelivery'
import { PurchaseAgentPriceCompare } from '@/screens/portals/purchase/PurchaseAgentPriceCompare'
import { PurchaseAgentReports } from '@/screens/portals/purchase/PurchaseAgentReports'
import { PurchaseAgentTasks } from '@/screens/portals/purchase/PurchaseAgentTasks'
import { PurchaseAgentTracking } from '@/screens/portals/purchase/PurchaseAgentTracking'

/** Pack AB (BLK-013 wave 2): the nine procurement/parts screens that were gap
 *  states. Each reads a server aggregate through `procurementInsights`, which
 *  is null on a fixture build — so every screen is pinned twice: with no API it
 *  names the endpoint instead of inventing figures, and with one it renders
 *  exactly what the server returned (tiles included, so a screen that starts
 *  counting its own rows fails). */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>
const live = vi.hoisted(() => ({ api: null as Api | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get procurementInsights() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

describe('fixture build: every screen names its endpoint instead of inventing figures', () => {
  it.each([
    ['PurchaseAgentTasks', '@/screens/portals/purchase/PurchaseAgentTasks', 'procurement/tasks'],
    ['PurchaseAgentDelivery', '@/screens/portals/purchase/PurchaseAgentDelivery', 'procurement/deliveries'],
    ['PurchaseAgentTracking', '@/screens/portals/purchase/PurchaseAgentTracking', 'procurement/deliveries'],
    ['PurchaseAgentPriceCompare', '@/screens/portals/purchase/PurchaseAgentPriceCompare', 'procurement/reports/price-compare'],
    ['PurchaseAgentReports', '@/screens/portals/purchase/PurchaseAgentReports', 'procurement/reports/summary'],
    ['PartsAvailability', '@/screens/parts/PartsAvailability', 'inventory/reports/availability'],
    ['AutomatedReordering', '@/screens/parts/AutomatedReordering', 'procurement/reorder/status'],
  ])('%s', async (name, path, endpoint) => {
    const mod = (await import(path)) as Record<string, () => JSX.Element>
    const Screen = mod[name]!
    renderWithProviders(<Screen />, { role: 'owner' })
    expect(await screen.findByText(endpoint)).toBeInTheDocument()
  })
})

describe('PurchaseAgentTasks', () => {
  it('shows the server counts per group and says tasks are derived', async () => {
    live.api = {
      tasks: async () => ({
        asOf: '2026-09-26T00:00:00.000Z',
        networkIncluded: false,
        total: 57,
        groups: [
          {
            kind: 'submit_requisition',
            count: 52,
            truncated: true,
            items: [
              { refId: 'r1', ref: 'REQ-0009', title: 'Auto-reorder (Owner)', qty: null, amountHalalas: 340000, raisedAt: '2026-09-20T08:00:00.000Z', dueAt: '2026-09-01', overdue: true, canAct: true, pendingQuotations: null },
            ],
          },
          { kind: 'approve_purchase_order', count: 5, truncated: false, items: [] },
        ],
      }),
    }
    const { PurchaseAgentTasks } = await import('@/screens/portals/purchase/PurchaseAgentTasks')
    renderWithProviders(<PurchaseAgentTasks />, { role: 'procurement' })

    expect(await screen.findByText('REQ-0009')).toBeInTheDocument()
    /* 57 and 52 come from the server; one row is all the screen holds. */
    expect(screen.getByText('57')).toBeInTheDocument()
    expect(screen.getAllByText('52').length).toBeGreaterThan(0)
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(screen.getByText(/there is no separate task list/)).toBeInTheDocument()
    expect(screen.getByText(/your role has no access to the parts network/)).toBeInTheDocument()
  })
})

describe('PurchaseAgentDelivery and Tracking', () => {
  const deliveries = {
    asOf: '2026-09-26T00:00:00.000Z',
    view: 'open',
    counts: { awaitingApproval: 1, awaitingDelivery: 3, partiallyReceived: 7, received: 2, closed: 0, overdue: 4, noExpectedDate: 0 },
    orders: [
      { _id: 'p1', code: 'PO-0001', supplierName: 'Al Jazira Auto Parts', status: 'receiving', orderedAt: '2026-08-12T10:00:00.000Z', approvedAt: '2026-08-12T11:00:00.000Z', expectedAt: '2026-08-20T00:00:00.000Z', receivedAt: null, createdAt: '2026-08-12T09:00:00.000Z', totalHalalas: 681_000, orderedQty: 100, receivedQty: 40, lineCount: 2, overdue: true },
    ],
    truncated: false,
    networkIncluded: true,
    networkOrders: [
      { _id: 'n1', code: 'NOR-0001', memberName: 'Al Jazira Auto Parts', partName: 'Spark Plug Set', qty: 20, lineCount: 1, status: 'shipped', trackingRef: 'AJ-SHP-40218', expectedAt: '2026-07-30', shippedAt: '2026-07-27T06:00:00.000Z', receivedAt: null, createdAt: '2026-07-26T09:15:00.000Z', overdue: true },
      { _id: 'n2', code: 'NOR-0002', memberName: 'Al Jazira Auto Parts', partName: 'Rear brake pads', qty: 7, lineCount: 3, status: 'placed', trackingRef: null, expectedAt: null, shippedAt: null, receivedAt: null, createdAt: '2026-07-28T09:15:00.000Z', overdue: false },
    ],
  }

  it('Delivery: receipt progress from the lines and the recorded tracking reference', async () => {
    live.api = { deliveries: async () => deliveries }
    const { PurchaseAgentDelivery } = await import('@/screens/portals/purchase/PurchaseAgentDelivery')
    renderWithProviders(<PurchaseAgentDelivery />, { role: 'procurement' })

    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
    expect(screen.getByText('40 / 100')).toBeInTheDocument()
    expect(screen.getByText('AJ-SHP-40218')).toBeInTheDocument()
    /* A network order of three lines names line 1's part and says there are more. */
    expect(screen.getByText('Rear brake pads +2 more')).toBeInTheDocument()
    expect(screen.getByText('Spark Plug Set')).toBeInTheDocument()
    /* The tile is the server's count (4), not the one overdue row held. */
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText(/Purchase orders record no carrier or tracking number/)).toBeInTheDocument()
  })

  it('Tracking: asks for every order and shows a dash for a milestone not yet reached', async () => {
    const calls: unknown[] = []
    live.api = {
      deliveries: async (view) => {
        calls.push(view)
        return { ...deliveries, view: 'all' }
      },
    }
    const { PurchaseAgentTracking } = await import('@/screens/portals/purchase/PurchaseAgentTracking')
    renderWithProviders(<PurchaseAgentTracking />, { role: 'procurement' })

    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
    expect(calls).toEqual(['all'])
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })
})

describe('PurchaseAgentPriceCompare', () => {
  it('lays quotations side by side and never claims a saving', async () => {
    live.api = {
      priceCompare: async () => ({
        lastPurchasePriceIncluded: true,
        totals: { requests: 12, quotations: 31, pending: 9 },
        truncated: false,
        requests: [
          {
            _id: 'r1', code: 'NRQ-0001', partName: 'Brake Pads (Front)', partSku: 'BP-FR-220', partNumber: 'BP-FR-220', qty: 40, status: 'quoted', urgency: 'high', neededBy: null,
            lastPurchasePriceHalalas: 8500, lowestPendingHalalas: 8500, highestPendingHalalas: 9100, spreadHalalas: 600,
            quotations: [
              { _id: 'q1', code: 'NQT-0001', memberName: 'Al Jazira Auto Parts', unitPriceHalalas: 8500, qtyAvailable: 40, leadTimeDays: 2, condition: 'new', warrantyMonths: 12, status: 'pending', coversQty: true, lowest: true },
              { _id: 'q2', code: 'NQT-0002', memberName: 'Gulf Spare Co.', unitPriceHalalas: 9100, qtyAvailable: 60, leadTimeDays: 1, condition: 'oem', warrantyMonths: 24, status: 'pending', coversQty: true, lowest: false },
            ],
          },
        ],
      }),
    }
    const { PurchaseAgentPriceCompare } = await import('@/screens/portals/purchase/PurchaseAgentPriceCompare')
    const { container } = renderWithProviders(<PurchaseAgentPriceCompare />, { role: 'procurement' })

    expect(await screen.findByText('Brake Pads (Front)')).toBeInTheDocument()
    expect(screen.getByText('NQT-0001')).toBeInTheDocument()
    expect(screen.getByText('Lowest')).toBeInTheDocument()
    expect(screen.getByText('6.00 SAR')).toBeInTheDocument()
    /* Tiles are the server totals, not a count of the one request shown. */
    expect(screen.getByText('31')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/saved|savings of/i)
  })
})

describe('PurchaseAgentReports', () => {
  it('renders the server totals and states that savings are not tracked', async () => {
    const ranges: unknown[] = []
    live.api = {
      summary: async (range) => {
        ranges.push(range)
        return {
          range: { from: null, to: null },
          timeZone: 'UTC',
          committed: { orders: 3, subtotalHalalas: 1_000_000, taxHalalas: 150_000, totalHalalas: 1_150_000 },
          draftsExcluded: { orders: 2, totalHalalas: 50_000 },
          bySupplier: [{ supplierId: 's1', supplierName: 'Al Jazira Auto Parts', orders: 3, totalHalalas: 1_150_000 }],
          byMonth: [{ month: '2026-08', orders: 3, totalHalalas: 1_150_000 }],
          leadTime: {
            samples: 1,
            avgMinutes: 12_960,
            receivedWithoutOrderDate: 1,
            bySupplier: [{ supplierId: 's1', supplierName: 'Al Jazira Auto Parts', samples: 1, avgMinutes: 12_960, minMinutes: 12_960, maxMinutes: 12_960 }],
          },
          networkIncluded: false,
          network: null,
          savingsTracked: false,
        }
      },
    }
    const { PurchaseAgentReports } = await import('@/screens/portals/purchase/PurchaseAgentReports')
    renderWithProviders(<PurchaseAgentReports />, { role: 'procurement' })

    expect(await screen.findByText('2026-08')).toBeInTheDocument()
    expect(screen.getAllByText('11,500.00 SAR').length).toBeGreaterThan(0)
    /* 12,960 minutes is 9.0 days — one division, at the boundary. */
    expect(screen.getAllByText('9.0').length).toBeGreaterThan(0)
    expect(screen.getByText(/No savings figure is shown/)).toBeInTheDocument()
    expect(screen.getByText(/left out of the lead time/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Report from date'), { target: { value: '2026-08-01' } })
    await waitFor(() => expect(ranges).toContainEqual({ from: '2026-08-01', to: undefined }))
  })
})

describe('PartsAvailability', () => {
  it('shows stock per part and withholds what the role may not see', async () => {
    live.api = {
      availability: async () => ({
        onOrderTracked: false,
        networkIncluded: false,
        summary: { tracked: 240, outOfStock: 3, low: 11, inStock: 226, onOrder: null },
        page: { page: 1, pageSize: 50, total: 240, totalPages: 5 },
        rows: [
          { _id: 'p1', sku: 'BP-FR-220', name: 'Brake Pads (Front)', branchId: null, branchName: 'Riyadh Main', zoneCode: 'A1', onHand: 18, reserved: 0, available: 18, reorderLevel: 25, stockStatus: 'low', onOrderQty: null, networkOfferCount: null, networkOffers: null },
        ],
      }),
    }
    const { PartsAvailability } = await import('@/screens/parts/PartsAvailability')
    renderWithProviders(<PartsAvailability />, { role: 'technician' })

    expect(await screen.findByText('Brake Pads (Front)')).toBeInTheDocument()
    expect(screen.getByText('240')).toBeInTheDocument()
    expect(screen.getAllByText('Low stock').length).toBeGreaterThan(0)
    expect(screen.getByText(/On-order quantities are not shown/)).toBeInTheDocument()
    expect(screen.queryByText('Network offers')).not.toBeInTheDocument()
  })
})

describe('AutomatedReordering', () => {
  const status = (configured: boolean) => ({
    leadTime: { key: 'procurement.reorderLeadTimeDays', decision: 'D-030', configured, days: configured ? 7 : null },
    counts: { rules: 2, active: 2, paused: 0, due: 1, covered: 1, notDue: 0 },
    truncated: false,
    rows: [
      { _id: '01JRULE0000000000000000001', _version: 1, partId: 'p1', partSku: 'BP-FR-220', partName: 'Brake Pads (Front)', onHand: 18, reserved: 0, available: 18, partReorderLevel: 25, reorderPoint: 25, reorderQty: 40, preferredSupplierId: null, preferredSupplierName: null, preferredSupplierCode: null, status: 'active', pausedAt: null, standing: 'due', coveredBy: null, lastTriggeredAt: null, lastRequisitionId: null, lastRequisitionCode: null, lastRequisitionStatus: null, notes: null },
      { _id: '01JRULE0000000000000000002', _version: 3, partId: 'p2', partSku: 'OF-TY-118', partName: 'Oil Filter (Toyota)', onHand: 142, reserved: 0, available: 142, partReorderLevel: 40, reorderPoint: 200, reorderQty: 30, preferredSupplierId: null, preferredSupplierName: null, preferredSupplierCode: null, status: 'active', pausedAt: null, standing: 'covered', coveredBy: 'PO-0001', lastTriggeredAt: null, lastRequisitionId: null, lastRequisitionCode: null, lastRequisitionStatus: null, notes: null },
    ],
  })

  it('says the lead time is not configured and names the decision, rather than assuming one', async () => {
    live.api = { reorderStatus: async () => status(false), evaluateReorder: async () => ({}) }
    const { AutomatedReordering } = await import('@/screens/parts/AutomatedReordering')
    renderWithProviders(<AutomatedReordering />, { role: 'procurement' })

    expect(await screen.findByText('Brake Pads (Front)')).toBeInTheDocument()
    expect(screen.getByText(/Lead time not configured/)).toBeInTheDocument()
    expect(screen.getByText('(D-030)')).toBeInTheDocument()
    expect(screen.getByText('PO-0001')).toBeInTheDocument()
    expect(screen.getByText(/drafts are never submitted, approved or ordered automatically/)).toBeInTheDocument()
  })

  it('runs the evaluation and reports the drafts it created', async () => {
    const evaluate = vi.fn(async () => ({
      evaluatedAt: '2026-09-26T08:00:00.000Z',
      rulesEvaluated: 2,
      created: [{ ruleId: 'r1', partSku: 'BP-FR-220', requisitionId: 'q', requisitionCode: 'REQ-0007', qty: 40, priceSource: 'last_purchase_order' }],
      covered: [{ ruleId: 'r2', partSku: 'OF-TY-118', coveredBy: 'PO-0001' }],
      notDue: 0,
      paused: 0,
      leadTimeDays: 7,
    }))
    live.api = { reorderStatus: async () => status(true), evaluateReorder: evaluate }
    const { AutomatedReordering } = await import('@/screens/parts/AutomatedReordering')
    renderWithProviders(<AutomatedReordering />, { role: 'procurement' })

    await screen.findByText('Brake Pads (Front)')
    fireEvent.click(screen.getByRole('button', { name: /Draft requisitions for due parts/ }))
    await waitFor(() => expect(evaluate).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/REQ-0007/)).toBeInTheDocument()
  })
})

describe('PartsMarketplace', () => {
  it('fixture build: shows the recorded network (empty here) and no invented listings', async () => {
    const { PartsMarketplace } = await import('@/screens/parts/PartsMarketplace')
    const { container } = renderWithProviders(<PartsMarketplace />, { role: 'procurement' })

    expect(await screen.findByText('No pending offers')).toBeInTheDocument()
    expect(screen.getByText(/Nothing here is a listing someone typed in/)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/\d SAR/)
  })
})

describe('on a phone (390 × 844)', () => {
  it.each([
    ['PurchaseAgentTasks', '@/screens/portals/purchase/PurchaseAgentTasks', 'Tasks'],
    ['PurchaseAgentDelivery', '@/screens/portals/purchase/PurchaseAgentDelivery', 'Delivery'],
    ['PurchaseAgentTracking', '@/screens/portals/purchase/PurchaseAgentTracking', 'Tracking'],
    ['PurchaseAgentPriceCompare', '@/screens/portals/purchase/PurchaseAgentPriceCompare', 'Price Compare'],
    ['PurchaseAgentReports', '@/screens/portals/purchase/PurchaseAgentReports', 'Procurement Reports'],
  ])('%s uses the compact phone title', async (name, path, title) => {
    const mod = (await import(path)) as Record<string, () => JSX.Element>
    const Screen = mod[name]!
    setViewportWidth(390)
    renderWithProviders(<Screen />, { role: 'procurement' })
    const heading = await screen.findByRole('heading', { level: 1, name: title })
    expect(heading).toHaveClass('text-2xl', 'truncate')
  })

  it('shows one supplier per card with the cheapest and the fastest marked', async () => {
    live.api = {
      priceCompare: async () => ({
        lastPurchasePriceIncluded: false,
        totals: { requests: 1, quotations: 3, pending: 3 },
        truncated: false,
        requests: [
          {
            _id: 'r1', code: 'NRQ-0001', partName: 'Brake Pads (Front)', partSku: null, partNumber: null, qty: 4, status: 'quoted', urgency: 'normal', neededBy: null,
            lastPurchasePriceHalalas: null, lowestPendingHalalas: 8500, highestPendingHalalas: 9900, spreadHalalas: 1400,
            quotations: [
              { _id: 'q1', code: 'NQT-0001', memberName: 'Al Jazira Auto Parts', unitPriceHalalas: 8500, qtyAvailable: 4, leadTimeDays: 3, condition: 'new', warrantyMonths: null, status: 'pending', coversQty: true, lowest: true },
              { _id: 'q2', code: 'NQT-0002', memberName: 'Gulf Spare Co.', unitPriceHalalas: 9100, qtyAvailable: 2, leadTimeDays: 1, condition: 'oem', warrantyMonths: null, status: 'pending', coversQty: false, lowest: false },
              { _id: 'q3', code: 'NQT-0003', memberName: 'Riyadh Motors', unitPriceHalalas: 9900, qtyAvailable: 9, leadTimeDays: null, condition: 'used', warrantyMonths: null, status: 'pending', coversQty: true, lowest: false },
            ],
          },
        ],
      }),
    }
    setViewportWidth(390)
    renderWithProviders(<PurchaseAgentPriceCompare />, { role: 'procurement' })

    const cheapest = await screen.findByText('Al Jazira Auto Parts')
    // No table on a phone: each supplier's offer is its own card.
    expect(screen.queryByRole('table')).toBeNull()
    const card = (el: HTMLElement) => el.closest('.rounded-lg.border') as HTMLElement
    expect(within(card(cheapest)).getByText('Lowest')).toBeInTheDocument()
    expect(within(card(cheapest)).queryByText('Fastest')).toBeNull()
    const fastest = card(screen.getByText('Gulf Spare Co.'))
    expect(within(fastest).getByText('Fastest')).toBeInTheDocument()
    expect(within(fastest).getByText('Short')).toBeInTheDocument()
    const neither = card(screen.getByText('Riyadh Motors'))
    expect(within(neither).queryByText('Lowest')).toBeNull()
    expect(within(neither).queryByText('Fastest')).toBeNull()
  })
})
