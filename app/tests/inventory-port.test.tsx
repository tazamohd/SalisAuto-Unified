import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Inventory } from '@/screens/feature/Inventory'
import type { AvailabilityRow, PartsAvailability } from '@/data/repository'
import { PARTS } from '@/data/generated/tables'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from './helpers/render'

/** What the Inventory board port added to the screen
 *  (`project/workshop-flow/Inventory{,.Mobile}.dc.html`): the «On order»
 *  chip and filter from the availability report, the location filter over
 *  the parts' warehouse zones, the honest stock-value figure, and the phone's
 *  sub-header. The movement flow and the working views are proved in
 *  `inventory-screen.test.tsx`. */

const LOW = PARTS.filter((part) => part.stock <= part.reorder)

function availabilityRow(sku: string, name: string, onOrderQty: number | null): AvailabilityRow {
  return {
    _id: sku,
    sku,
    name,
    branchId: null,
    branchName: null,
    zoneCode: null,
    onHand: 0,
    reserved: 0,
    available: 0,
    reorderLevel: 0,
    stockStatus: 'ok',
    onOrderQty,
    networkOfferCount: null,
    networkOffers: null,
  }
}

/** A stand-in for `GET /inventory/reports/availability`, one page at a time. */
function reader(onOrder: Record<string, number>, { tracked = true, pageSize = 2 } = {}) {
  const pages: number[] = []
  return {
    pages,
    async availability(query: { page?: number; pageSize?: number } = {}): Promise<PartsAvailability> {
      const page = query.page ?? 1
      pages.push(page)
      const all = PARTS.map((part) => availabilityRow(part.sku, part.name, tracked ? (onOrder[part.sku] ?? 0) : null))
      return {
        onOrderTracked: tracked,
        networkIncluded: false,
        summary: { tracked: all.length, outOfStock: 0, low: 0, inStock: 0, onOrder: null },
        page: { page, pageSize, total: all.length, totalPages: Math.ceil(all.length / pageSize) },
        rows: all.slice((page - 1) * pageSize, page * pageSize),
      }
    },
  }
}

async function loaded() {
  await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())
}

describe('on order, from the availability report', () => {
  it('draws no «On order» at all when nothing can say what is on order', async () => {
    renderWithProviders(<Inventory api={null} insights={null} />)
    await loaded()
    expect(screen.queryByRole('radio', { name: /on order/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/^on order$/i)).not.toBeInTheDocument()
  })

  it('draws none either when the server says the role cannot see orders', async () => {
    renderWithProviders(<Inventory api={null} insights={reader({}, { tracked: false })} />)
    await loaded()
    expect(screen.queryByRole('radio', { name: /on order/i })).not.toBeInTheDocument()
  })

  it('reads every page, chips the parts on order, filters to them, and stops offering Reorder', async () => {
    const user = userEvent.setup()
    const ordered = LOW[0]!
    const fake = reader({ [ordered.sku]: 6 })
    renderWithProviders(<Inventory api={null} insights={fake} />)
    await loaded()

    const chip = await screen.findByRole('radio', { name: /on order \(1\)/i })
    expect(fake.pages).toEqual(Array.from({ length: Math.ceil(PARTS.length / 2) }, (_, index) => index + 1))

    const row = screen.getByText(ordered.name).closest('tr') as HTMLElement
    expect(within(row).getByText(/on order/i)).toHaveTextContent('6')
    // Already on order, so the board offers no second request for it.
    expect(within(row).queryByRole('link', { name: /reorder/i })).not.toBeInTheDocument()

    await user.click(chip)
    expect(screen.getByText(ordered.name)).toBeInTheDocument()
    for (const part of PARTS.filter((part) => part.sku !== ordered.sku)) {
      expect(screen.queryByText(part.name)).not.toBeInTheDocument()
    }
  })
})

describe('the board’s toolbar and figures', () => {
  it('narrows the list to one warehouse zone', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Inventory api={null} />)
    await loaded()

    const location = screen.getByRole('combobox', { name: /location/i })
    const zone = within(location).getAllByRole('option')[1] as HTMLOptionElement
    await user.selectOptions(location, zone.value)

    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1)
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(within(row).getByText(zone.value)).toBeInTheDocument()
  })

  it('says the fixture stock is valued at cost, and names the parts nobody priced', async () => {
    renderWithProviders(<Inventory api={null} />)
    await loaded()
    const figures = screen.getByRole('region', { name: /key figures/i })
    const value = within(figures).getByRole('group', { name: /stock value/i })
    /* The books' figure, not the sell price. A part with no cost on record
     * counts as zero, so the tile names how many of them there are instead
     * of letting the number stand for the whole stock. */
    expect(within(value).getByText(/at cost/i)).toBeInTheDocument()
    expect(within(value).getByText(/parts have no cost on record/i)).toBeInTheDocument()
    expect(within(value).queryByText(/on hand at sell price/i)).not.toBeInTheDocument()
  })

  it('shows units on hand instead of a value to a role that may see neither price nor cost', async () => {
    renderWithProviders(<Inventory api={null} />, { role: 'technician' })
    await loaded()
    const figures = screen.getByRole('region', { name: /key figures/i })
    expect(within(figures).queryByRole('group', { name: /stock value/i })).not.toBeInTheDocument()
    const units = PARTS.reduce((sum, part) => sum + part.stock, 0)
    expect(within(figures).getByRole('group', { name: /units on hand/i })).toHaveTextContent(String(units))
  })

  it('draws the breadcrumb and the board’s title', async () => {
    renderWithProviders(<Inventory api={null} />)
    await loaded()
    const crumbs = screen.getByRole('navigation', { name: /breadcrumb/i })
    expect(within(crumbs).getByRole('link', { name: /dashboard/i })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('heading', { level: 1, name: /inventory & parts/i })).toBeInTheDocument()
    expect(screen.getByText(/skus/i)).toHaveTextContent(String(PARTS.length))
  })
})

describe('at 390px', () => {
  it('heads the screen with the low and out counts, and keeps the cards tappable', async () => {
    setViewportWidth(390)
    renderWithProviders(<Inventory api={null} />)
    await loaded()

    const heading = screen.getByRole('heading', { level: 1 })
    const header = heading.closest('header') as HTMLElement
    expect(within(header).getByText(String(LOW.length))).toBeInTheDocument()
    // The way back is the shell app bar's menu, so the title block is the
    // page's one h1 and draws no back link or second navy header of its own.
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(within(header).queryByRole('link', { name: /back/i })).toBeNull()
    expect(screen.queryByRole('region', { name: /key figures/i })).not.toBeInTheDocument()
  })
})
