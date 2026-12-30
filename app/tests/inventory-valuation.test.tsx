import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Inventory } from '@/screens/feature/Inventory'
import { InventoryManagement } from '@/screens/inventory/InventoryManagement'
import type {
  InventoryValuation,
  LowStockReport,
  OpenPayablesReport,
  PartsAvailability,
} from '@/data/repository'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from './helpers/render'

/** The figures the server states (§A10).
 *
 *  The gap these close: the Inventory board and the Inventory Management
 *  dashboard read the parts collection and added the rows they held up in the
 *  browser, so a shop with more than 25 parts saw a page's worth of stock —
 *  and of money — as the whole.
 *
 *  What is pinned here:
 *
 *  - the board prints the **server's** valuation, not a sum over the rows it
 *    happens to hold (the numbers below are the server's, and the fixture's
 *    are not);
 *  - the server's basis decides what the screen prints, and a role that may
 *    see neither cost nor the sell price gets the units on hand;
 *  - the low-stock KPI and the low-stock list are the server's, and the list
 *    is the server's page;
 *  - the open purchase-order figure is the server's too;
 *  - the screens render on a phone and in Arabic, and their controls carry
 *    the accessible names the keyboard and the screen reader need. */

/** A valuation the server could not have produced from the fixture: 137
 *  tracked parts and a low count of 9, where the fixture holds a handful. */
const VALUATION: InventoryValuation = {
  asOf: '2026-11-18T09:00:00.000Z',
  trackedSkus: 137,
  unitsOnHand: 4210,
  unitsReserved: 55,
  unitsAvailable: 4155,
  lowCount: 9,
  outCount: 3,
  inStockCount: 125,
  costValueHalalas: 1_234_567,
  retailValueHalalas: 2_345_678,
  basis: 'cost',
  partsWithoutCost: 0,
}

const OPEN_PAYABLES: OpenPayablesReport = {
  asOf: '2026-11-18T09:00:00.000Z',
  openOrders: {
    count: 31,
    subtotalHalalas: 100_000,
    taxHalalas: 15_000,
    totalHalalas: 115_000,
    truncated: true,
  },
  /* The open purchase orders — the ones whose goods have not all arrived.
   * The board's tile counts these, not the money still owed. */
  openPurchaseOrders: { count: 26, totalHalalas: 95_000 },
  capturedPayments: { count: 4, totalHalalas: 40_000 },
  capture: { available: true, blockedBy: 'none', ceilingHalalas: null },
  orders: {
    page: { page: 1, pageSize: 25, total: 31, totalPages: 2 },
    rows: [],
  },
}

const LOW_STOCK: LowStockReport = {
  rows: [
    {
      _id: 'L1',
      sku: 'SRV-LOW-1',
      name: 'Server Low Stock Part',
      onHand: 2,
      reserved: 0,
      available: 2,
      reorderLevel: 9,
      shortfall: 7,
      priceHalalas: 4500,
      costHalalas: 3000,
    },
    {
      _id: 'L2',
      sku: 'SRV-LOW-2',
      name: 'Server Second Low Part',
      onHand: 0,
      reserved: 0,
      available: 0,
      reorderLevel: 4,
      shortfall: 4,
      priceHalalas: 1200,
      costHalalas: 900,
    },
  ],
  page: { page: 1, pageSize: 25, total: 61, totalPages: 3 },
}

/** A reader that answers all three of the server's reads. */
function reader(over: { valuation?: InventoryValuation; lowStock?: LowStockReport } = {}) {
  const pages: number[] = []
  return {
    pages,
    async availability(): Promise<PartsAvailability> {
      return {
        onOrderTracked: false,
        networkIncluded: false,
        summary: { tracked: 0, outOfStock: 0, low: 0, inStock: 0, onOrder: null },
        page: { page: 1, pageSize: 50, total: 0, totalPages: 1 },
        rows: [],
      }
    },
    async valuation(): Promise<InventoryValuation> {
      return over.valuation ?? VALUATION
    },
    async lowStock(query: { page?: number } = {}): Promise<LowStockReport> {
      pages.push(query.page ?? 1)
      return over.lowStock ?? LOW_STOCK
    },
    async openPayables(): Promise<OpenPayablesReport> {
      return OPEN_PAYABLES
    },
  }
}

async function figuresRegion() {
  return screen.findByRole('region', { name: /key figures/i })
}

/** The figures arrive from the server after the region is on screen, so a
 *  test that wants them waits for a value, not for the frame. */
async function loaded() {
  return screen.findByText('12,345.67')
}

describe('the board prints the server\'s valuation', () => {
  it('shows the stock value the server stated, in halalas, not a sum over the rows it holds', async () => {
    renderWithProviders(<Inventory api={null} insights={reader()} />)

    await loaded()
    const figures = await figuresRegion()
    const value = within(figures).getByRole('group', { name: /stock value/i })
    /* 1 234 567 halalas is 12 345.67 SAR — the server's figure, exact. */
    expect(within(value).getByText('12,345.67')).toBeInTheDocument()
    expect(within(value).getByText(/at cost/i)).toBeInTheDocument()
  })

  it('shows the low and out counts the server counted', async () => {
    renderWithProviders(<Inventory api={null} insights={reader()} />)

    await loaded()
    const figures = await figuresRegion()
    const low = within(figures).getByRole('button', { name: /below reorder point/i })
    expect(within(low).getByText('9')).toBeInTheDocument()
    const out = within(figures).getByRole('button', { name: /out of stock/i })
    expect(within(out).getByText('3')).toBeInTheDocument()
  })

  it('shows the server\'s open purchase-order count and committed value', async () => {
    renderWithProviders(<Inventory api={null} insights={reader()} />, { role: 'procurement' })

    await loaded()
    const figures = await figuresRegion()
    const orders = within(figures).getByRole('group', { name: /open purchase orders/i })
    /* The open purchase orders — the ones whose goods have not all arrived.
     * The committed total (31 orders, 1,150 SAR) is the money still owed, so
     * it includes orders whose goods have already arrived; the tile counts
     * the open ones, and the two are reported apart. */
    expect(within(orders).getByText('26')).toBeInTheDocument()
    /* 95 000 halalas is 950 SAR. */
    expect(within(orders).getByText(/950\.00/)).toBeInTheDocument()
  })

  it('gives a role that may see neither cost nor price the units on hand the server counted', async () => {
    renderWithProviders(
      <Inventory api={null} insights={reader({ valuation: { ...VALUATION, basis: 'units', costValueHalalas: null, retailValueHalalas: null } })} />,
    )

    const units = await screen.findByText('4,210')
    expect(units).toBeInTheDocument()
    const figures = await figuresRegion()
    expect(within(figures).queryByRole('group', { name: /stock value/i })).not.toBeInTheDocument()
    expect(within(figures).getByRole('group', { name: /units on hand/i })).toHaveTextContent('4,210')
  })

  it('keeps the tile and the filter chip on the same count', async () => {
    renderWithProviders(<Inventory api={null} insights={reader()} />)

    await loaded()
    const figures = await figuresRegion()
    const low = within(figures).getByRole('button', { name: /below reorder point/i })
    const chip = screen.getByRole('radio', { name: /low \(/i })
    expect(within(low).getByText('9')).toBeInTheDocument()
    expect(chip).toHaveTextContent('9')
  })
})

describe('the management dashboard reads the server', () => {
  it('takes its KPIs from the server', async () => {
    renderWithProviders(<InventoryManagement reader={reader()} />, { role: 'owner' })

    /* The server's 137 tracked parts, not the fixture's handful. */
    expect(await screen.findByText('137')).toBeInTheDocument()
    expect(screen.getByText('Total Parts')).toBeInTheDocument()
    const alerts = screen.getByRole('group', { name: /low stock alerts/i })
    expect(alerts).toHaveTextContent('9')
    /* 1 234 567 halalas is 12 345.67 SAR. */
    expect(screen.getByText('12,345.67')).toBeInTheDocument()
  })

  it('lists the server\'s low-stock parts, not the fixture\'s', async () => {
    renderWithProviders(<InventoryManagement reader={reader()} />, { role: 'owner' })

    expect(await screen.findByText('Server Low Stock Part')).toBeInTheDocument()
    expect(screen.getByText('Server Second Low Part')).toBeInTheDocument()
    expect(screen.queryByText('Brake Pads (Front)')).not.toBeInTheDocument()
  })

  it('pages the list through the server', async () => {
    const user = userEvent.setup()
    const fake = reader()
    renderWithProviders(<InventoryManagement reader={fake} />, { role: 'owner' })
    await screen.findByText('Server Low Stock Part')

    const next = screen.getByRole('button', { name: /next page/i })
    await user.click(next)
    await waitFor(() => expect(fake.pages).toContain(2))
  })

  it('says the server\'s units on hand when the role may see no money', async () => {
    renderWithProviders(
      <InventoryManagement
        reader={reader({ valuation: { ...VALUATION, basis: 'units', costValueHalalas: null, retailValueHalalas: null } })}
      />,
      { role: 'technician' },
    )

    expect(await screen.findByText('4210')).toBeInTheDocument()
    expect(screen.getByText('Units On Hand')).toBeInTheDocument()
    expect(screen.queryByText('Stock Value')).not.toBeInTheDocument()
  })
})

describe('the screens on a phone and in Arabic', () => {
  it('renders the board at 390px', async () => {
    setViewportWidth(390)
    renderWithProviders(<Inventory api={null} insights={reader()} />)

    /* The phone board carries the low and out counts in its subtitle, and
     * they are the server's. The subtitle appears once the stock has loaded,
     * so the assertion waits for it rather than for the frame. */
    let subtitle: HTMLElement | undefined
    await waitFor(() => {
      const nodes = screen.getAllByText(/out of stock/i)
      subtitle = nodes.find((node) => node.textContent?.includes('Low'))
      expect(subtitle).toBeDefined()
    })
    expect(subtitle?.textContent).toContain('9')
    expect(subtitle?.textContent).toContain('3')
  })

  it('renders the management dashboard at 390px', async () => {
    setViewportWidth(390)
    renderWithProviders(<InventoryManagement reader={reader()} />, { role: 'owner' })

    expect(await screen.findByText('Server Low Stock Part')).toBeInTheDocument()
  })

  it('renders the board in Arabic, right to left', async () => {
    renderWithProviders(<Inventory api={null} insights={reader()} />, { language: 'ar' })

    await loaded()
    expect(document.documentElement.dir).toBe('rtl')
    const figures = await screen.findByRole('region', { name: arabic('Key figures') })
    expect(within(figures).getByText('12,345.67')).toBeInTheDocument()
  })

  it('renders the management dashboard in Arabic', async () => {
    renderWithProviders(<InventoryManagement reader={reader()} />, { role: 'owner', language: 'ar' })

    expect(await screen.findByText(arabic('Total Parts'))).toBeInTheDocument()
  })
})

describe('accessibility', () => {
  it('names the figures region and the filter tiles, and marks the pressed one', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Inventory api={null} insights={reader()} />)

    await loaded()
    const figures = await figuresRegion()
    expect(figures).toHaveAccessibleName(/key figures/i)
    const low = within(figures).getByRole('button', { name: /below reorder point/i })
    expect(low).toHaveAttribute('aria-pressed', 'false')
    await user.click(low)
    expect(low).toHaveAttribute('aria-pressed', 'true')
  })

  it('gives the low-stock table an accessible caption', async () => {
    renderWithProviders(<InventoryManagement reader={reader()} />, { role: 'owner' })

    const table = await screen.findByRole('table')
    expect(table).toHaveAccessibleName(/parts at or below their reorder point/i)
  })
})
