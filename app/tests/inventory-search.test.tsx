import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Inventory } from '@/screens/feature/Inventory'
import { PARTS } from '@/data/generated/tables'
import { AR } from '@/data/generated/ar'
import { renderWithProviders } from './helpers/render'

/** The Inventory header: the SKU search, the level filter and the page's one
 *  primary action, as the routed screen (`/inventory`, ported from the
 *  workshop-flow board in #266) draws them.
 *
 *  A native build scans into the search through the camera button beside it
 *  (absent in a browser, so not drawn here); typed
 *  text matches a part's name or SKU in any case, so a lower-case SKU still
 *  finds its part, and the row then opens that part's ledger. The level chips
 *  are a single-choice radio group that narrows the table. The one orange
 *  action is «Reorder low stock», offered only to a role that can reach Parts
 *  Auto-Reorder.
 *
 *  The board-port in #260 also carried an `Enter`-opens-the-part search and a
 *  «Record Movement» picker in `screens/inventory/InventoryScreen.tsx`; that
 *  component is not routed, so it is not what this suite asserts on. */

const LOW_STOCK = PARTS.filter((part) => part.stock <= part.reorder)
const HEALTHY = PARTS.filter((part) => part.stock > part.reorder)

describe('SKU search', () => {
  it('is a labelled search box for a part name or SKU', async () => {
    renderWithProviders(<Inventory api={null} />)
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    const box = screen.getByRole('searchbox', { name: 'Search parts' })
    expect(box).toHaveAttribute('placeholder', 'Part name or SKU')
    // The camera scanner beside it is native-only, so a browser build has none.
    expect(screen.queryByRole('button', { name: 'Scan part barcode' })).toBeNull()
  })

  it('finds a part by its SKU in any case, and its row opens that part\'s ledger', async () => {
    const user = userEvent.setup()
    const part = PARTS[1]!
    renderWithProviders(<Inventory api={null} />)
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    await user.type(screen.getByRole('searchbox'), part.sku.toLowerCase())
    expect(screen.getByText(part.name)).toBeInTheDocument()
    for (const other of PARTS.filter((entry) => !entry.sku.toLowerCase().includes(part.sku.toLowerCase()))) {
      expect(screen.queryByText(other.name)).not.toBeInTheDocument()
    }

    await user.click(screen.getByText(part.name))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(part.sku)).toBeInTheDocument()
    expect(within(dialog).getByText(part.name)).toBeInTheDocument()
  })

  it('finds a part in Arabic by the name the row shows', async () => {
    const user = userEvent.setup()
    const oil = PARTS.find((part) => part.name === 'Oil Filter (Toyota)')!
    const shown = AR[oil.name]!
    renderWithProviders(<Inventory api={null} />, { language: 'ar' })
    await waitFor(() => expect(screen.getByText(shown)).toBeInTheDocument())

    await user.type(screen.getByRole('searchbox'), 'فلتر زيت')
    expect(screen.getByText(shown)).toBeInTheDocument()
    for (const other of PARTS.filter((part) => part.sku !== oil.sku)) {
      expect(screen.queryByText(AR[other.name] ?? other.name)).not.toBeInTheDocument()
    }
  })

  it('does nothing on Enter while the search still matches several parts', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Inventory api={null} />)
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    // "Filter" matches the oil filter and the air filter.
    await user.type(screen.getByRole('searchbox'), 'filter{Enter}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('quick filters', () => {
  it('narrows the table to parts at or under their reorder point, and back', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Inventory api={null} />)
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())
    expect(LOW_STOCK.length).toBeGreaterThan(0)
    expect(HEALTHY.length).toBeGreaterThan(0)

    const levels = screen.getByRole('radiogroup', { name: 'Filter by stock level' })
    const low = within(levels).getByRole('radio', { name: /^Low \(/ })
    expect(low).toHaveAccessibleName(`Low (${LOW_STOCK.length})`)
    await user.click(low)
    expect(low).toHaveAttribute('aria-checked', 'true')
    for (const part of LOW_STOCK) expect(screen.getByText(part.name)).toBeInTheDocument()
    for (const part of HEALTHY) expect(screen.queryByText(part.name)).not.toBeInTheDocument()

    await user.click(within(levels).getByRole('radio', { name: /^All \(/ }))
    expect(low).toHaveAttribute('aria-checked', 'false')
    for (const part of HEALTHY) expect(screen.getByText(part.name)).toBeInTheDocument()
  })

  it('offers no reservation chip when the dataset records no reservations', async () => {
    renderWithProviders(<Inventory api={null} />)
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    expect(screen.queryByRole('checkbox', { name: /^reserved$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /backorderable/i })).not.toBeInTheDocument()
  })
})

describe('the primary action', () => {
  it('sends a parts role to Parts Auto-Reorder to restock the low parts', async () => {
    renderWithProviders(<Inventory api={null} />, { role: 'parts' })
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    expect(screen.getByRole('link', { name: 'Reorder low stock' })).toHaveAttribute('href', '/parts-auto-reorder')
  })

  it('is not offered to a role that cannot reorder', async () => {
    renderWithProviders(<Inventory api={null} />, { role: 'technician' })
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    expect(screen.queryByRole('link', { name: 'Reorder low stock' })).not.toBeInTheDocument()
  })
})
