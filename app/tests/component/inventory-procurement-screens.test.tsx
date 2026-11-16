import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { SparePartsList } from '@/screens/parts/SparePartsList'
import { PurchaseOrdersList } from '@/screens/parts/PurchaseOrdersList'
import { PurchaseAgentOrders } from '@/screens/portals/purchase/PurchaseAgentOrders'
import { PurchaseAgentInventory } from '@/screens/portals/purchase/PurchaseAgentInventory'
import { SmartInventoryForecasting } from '@/screens/ai/Recommenders'
import { removeFixtureRows, repository, seedFixtureRows } from '@/data/repository'
import type { PurchaseOrderRow } from '@/data/repository/rows'
import { renderWithProviders } from '../helpers/render'

/** The five inventory & procurement MVP screens the registry could not yet
 *  see as tested: Spare Parts, Purchase Orders, the purchase agent's Orders
 *  and Inventory Overview, and Smart Inventory Forecasting.
 *
 *  Each is mounted on the fixture repository and asserted against the rows it
 *  really reads. Two seams are overridden, and only per case: `useCollection`
 *  for a named collection (to reach a real failed or empty read), and the
 *  `aiApi` door, so the forecast can be shown both without an API — where it
 *  must say so — and with the server's own forecast rows.
 *
 *  Money is pinned to the exact halala: the fixture's "45 SAR" oil filter
 *  must render 45.00, not the 4,500.00 a halalas-as-riyals slip produces. */

type Override = { data?: unknown; isError?: boolean }
const overrides = vi.hoisted(() => new Map<string, Override>())
const refetch = vi.hoisted(() => vi.fn(async () => undefined))
const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))
const mobile = vi.hoisted(() => ({ on: false }))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string, query?: unknown, opts?: unknown) => {
      const o = overrides.get(key)
      if (!o) return (actual.useCollection as (...a: unknown[]) => unknown)(key, query, opts)
      return {
        data: o.isError ? undefined : (o.data ?? []),
        isLoading: false,
        isPending: false,
        isError: Boolean(o.isError),
        error: o.isError ? { message: `The ${key} read failed.`, code: 'internal' } : null,
        refetch,
      }
    },
  }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get aiApi() {
      return live.api as never
    },
  }
})

vi.mock('@/lib/useMediaQuery', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/useMediaQuery')>()),
  useIsMobile: () => mobile.on,
}))

const SEEDED_PO_CODE = 'PO-TEST-7701'

afterEach(() => {
  overrides.clear()
  refetch.mockClear()
  live.api = null
  mobile.on = false
  removeFixtureRows(repository.purchaseOrders, (row) => row.code === SEEDED_PO_CODE)
})

function seedOrder(): void {
  const order: PurchaseOrderRow = {
    id: 'po-test-7701',
    code: SEEDED_PO_CODE,
    supplierId: null,
    supplierName: 'Gulf Brake Supply',
    requisitionId: null,
    status: 'receiving',
    amount: '1,546.75 SAR',
    subtotalHalalas: 134_500,
    taxHalalas: 20_175,
    totalHalalas: 154_675,
    orderedAt: '2026-11-02',
    expectedAt: '2026-11-09',
    submittedBy: null,
    approvedBy: null,
  } as PurchaseOrderRow
  seedFixtureRows(repository.purchaseOrders, [order])
}

async function expectRetry(message: string) {
  const alert = (await screen.findAllByRole('alert')).find((el) => el.textContent?.includes(message))
  expect(alert, `an alert carrying ${message}`).toBeDefined()
  fireEvent.click(within(alert!).getByRole('button', { name: /Retry/ }))
  await waitFor(() => expect(refetch).toHaveBeenCalled())
}

describe('SparePartsList', () => {
  it('lists the real parts with the sell price to the halala and the stock status derived from reorder', async () => {
    renderWithProviders(<SparePartsList />, { role: 'parts' })

    const row = (await screen.findByText('Oil Filter (Toyota)')).closest('tr')!
    expect(within(row).getByText(/45\.00/)).toBeInTheDocument()
    expect(within(row).queryByText(/4,500/)).toBeNull()
    expect(within(row).getByText('Available')).toBeInTheDocument()
    const low = screen.getByText('Brake Pads (Front)').closest('tr')!
    expect(within(low).getByText('Low Stock')).toBeInTheDocument()
  })

  it('filters by name or SKU and says when nothing matches', async () => {
    renderWithProviders(<SparePartsList />, { role: 'parts' })
    await screen.findByText('Oil Filter (Toyota)')

    fireEvent.change(screen.getByPlaceholderText('Search parts...'), { target: { value: 'BP-FR' } })
    expect(screen.getByText('Brake Pads (Front)')).toBeInTheDocument()
    expect(screen.queryByText('Oil Filter (Toyota)')).toBeNull()

    fireEvent.change(screen.getByPlaceholderText('Search parts...'), { target: { value: 'zzzz' } })
    expect(screen.getByText('No parts found')).toBeInTheDocument()
  })

  it('renders the mobile card layout from the same rows', async () => {
    mobile.on = true
    renderWithProviders(<SparePartsList />, { role: 'parts' })
    expect((await screen.findAllByText('Oil Filter (Toyota)')).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/45\.00/).length).toBeGreaterThan(0)
  })

  it('shows a retryable error when the parts read fails', async () => {
    overrides.set('parts', { isError: true })
    renderWithProviders(<SparePartsList />, { role: 'parts' })
    await expectRetry('The parts read failed.')
  })

  it('speaks Arabic', async () => {
    renderWithProviders(<SparePartsList />, { role: 'parts', language: 'ar' })
    expect(await screen.findByText('قطع الغيار')).toBeInTheDocument()
  })
})

describe('PurchaseOrdersList', () => {
  it('shows the server total in halalas exactly and links a receivable order to its goods receipt', async () => {
    seedOrder()
    renderWithProviders(<PurchaseOrdersList />, { role: 'procurement' })

    const link = await screen.findByRole('link', { name: new RegExp(SEEDED_PO_CODE) })
    expect(link).toHaveAttribute('href', `/goods-receipt/${SEEDED_PO_CODE}`)
    const row = link.closest('tr')!
    expect(within(row).getByText('Gulf Brake Supply')).toBeInTheDocument()
    expect(within(row).getByText(/1,546\.75/)).toBeInTheDocument()
    expect(within(row).getByText('Receiving')).toBeInTheDocument()
  })

  it('says when there are no purchase orders', async () => {
    overrides.set('purchaseOrders', { data: [] })
    renderWithProviders(<PurchaseOrdersList />, { role: 'procurement' })
    expect(await screen.findByText('No purchase orders found')).toBeInTheDocument()
  })

  it('shows a retryable error when the read fails', async () => {
    overrides.set('purchaseOrders', { isError: true })
    renderWithProviders(<PurchaseOrdersList />, { role: 'procurement' })
    await expectRetry('The purchaseOrders read failed.')
  })

  it('renders the mobile card layout and speaks Arabic', async () => {
    seedOrder()
    mobile.on = true
    renderWithProviders(<PurchaseOrdersList />, { role: 'procurement', language: 'ar' })
    expect(await screen.findByText('أوامر الشراء')).toBeInTheDocument()
    expect(screen.getAllByText(SEEDED_PO_CODE).length).toBeGreaterThan(0)
  })
})

describe('PurchaseAgentOrders', () => {
  it('lists the real orders with the total to the halala and counts receiving orders', async () => {
    seedOrder()
    renderWithProviders(<PurchaseAgentOrders />, { role: 'procurement' })

    const row = (await screen.findByText(SEEDED_PO_CODE)).closest('tr')!
    expect(within(row).getByText(/1,546\.75/)).toBeInTheDocument()
    expect(within(row).getByText('Receiving')).toBeInTheDocument()
    expect(screen.getByText('Total Orders')).toBeInTheDocument()
  })

  it('says when there are no orders, and offers retry on a failed read', async () => {
    overrides.set('purchaseOrders', { data: [] })
    const { unmount } = renderWithProviders(<PurchaseAgentOrders />, { role: 'procurement' })
    expect(await screen.findByText('No purchase orders found')).toBeInTheDocument()
    unmount()

    overrides.set('purchaseOrders', { isError: true })
    renderWithProviders(<PurchaseAgentOrders />, { role: 'procurement' })
    await expectRetry('The purchaseOrders read failed.')
  })

  it('speaks Arabic', async () => {
    renderWithProviders(<PurchaseAgentOrders />, { role: 'procurement', language: 'ar' })
    expect(await screen.findByText('إدارة طلبات وكيل الشراء')).toBeInTheDocument()
  })
})

describe('PurchaseAgentInventory', () => {
  it('labels the sell price honestly and shows it to the halala', async () => {
    renderWithProviders(<PurchaseAgentInventory />, { role: 'procurement' })

    const row = (await screen.findByText('Oil Filter (Toyota)')).closest('tr')!
    expect(within(row).getByText(/45\.00/)).toBeInTheDocument()
    expect(screen.getByText('Unit Price')).toBeInTheDocument()
    expect(screen.queryByText('Unit Cost')).toBeNull()
    expect(screen.queryByText(/K SAR/)).toBeNull()
  })

  it('values stock as the integer sum of quantity × price', async () => {
    overrides.set('parts', {
      data: [
        { _id: 'p1', name: 'Wiper Blade', sku: 'WB-01', stock: 3, reorder: 1, price: '18.40 SAR', priceHalalas: 1_840 },
        { _id: 'p2', name: 'Coolant 1L', sku: 'CL-01', stock: 0, reorder: 2, price: '25 SAR', priceHalalas: 2_500 },
      ],
    })
    renderWithProviders(<PurchaseAgentInventory />, { role: 'procurement' })

    /* 3 × 1,840 + 0 × 2,500 = 5,520 halalas */
    expect(await screen.findByText(/^55\.20/)).toBeInTheDocument()
    expect(screen.getByText('Out of Stock')).toBeInTheDocument()
  })

  it('offers retry on a failed read', async () => {
    overrides.set('parts', { isError: true })
    renderWithProviders(<PurchaseAgentInventory />, { role: 'procurement' })
    await expectRetry('The parts read failed.')
  })

  it('speaks Arabic', async () => {
    renderWithProviders(<PurchaseAgentInventory />, { role: 'procurement', language: 'ar' })
    expect(await screen.findByText('سعر الوحدة')).toBeInTheDocument()
  })
})

describe('SmartInventoryForecasting', () => {
  it('says it needs the live API on a build without one, and invents no forecast', async () => {
    renderWithProviders(<SmartInventoryForecasting />, { role: 'parts' })
    expect(await screen.findByText('This screen needs the live API')).toBeInTheDocument()
    expect(screen.queryByText('Suggested order')).toBeNull()
  })

  it('renders exactly the forecast rows the server returned', async () => {
    live.api = {
      forecastInventory: vi.fn(async () => ({
        windowDays: 90,
        leadTimeDays: 7,
        horizonDays: 30,
        serviceLevel: 0.95,
        rows: [
          {
            partId: 'p-bp', sku: 'BP-FR-220', name: 'Brake Pads (Front)', available: 18,
            meanDailyUsage: 1.5, stddevDailyUsage: 0.4, daysOfCover: 12, safetyStock: 3,
            reorderPoint: 14, suggestedOrderQty: 27, belowReorderPoint: false, confidence: 'medium',
          },
          {
            partId: 'p-idle', sku: 'IDLE-01', name: 'Idle Part', available: 5,
            meanDailyUsage: 0, stddevDailyUsage: 0, daysOfCover: null, safetyStock: 0,
            reorderPoint: 0, suggestedOrderQty: 0, belowReorderPoint: false, confidence: 'low',
          },
        ],
      })),
    }
    renderWithProviders(<SmartInventoryForecasting />, { role: 'parts' })

    const row = (await screen.findByText('Brake Pads (Front)')).closest('tr')!
    expect(within(row).getByText('27')).toBeInTheDocument()
    expect(within(row).getByText('12')).toBeInTheDocument()
    /* a part with no usage and above its reorder point is not shown */
    expect(screen.queryByText('Idle Part')).toBeNull()
  })
})
