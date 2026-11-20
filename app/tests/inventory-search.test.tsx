import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Inventory } from '@/screens/feature/Inventory'
import { PARTS } from '@/data/generated/tables'
import { AR } from '@/data/generated/ar'
import { renderWithProviders } from './helpers/render'

/** The Inventory header: scanner-friendly search, the level filter and the
 *  way a movement is started.
 *
 *  A barcode scanner types a SKU and sends Enter, so Enter on a search that
 *  lands on one part must open that part's ledger without a second tap. The
 *  board's level chips narrow the table, never the KPIs: «Low» is every part
 *  at or under its reorder point, out-of-stock included. A movement is only
 *  ever checked against a part's own figures, which live on its ledger, so the
 *  ported board starts one from the part's row rather than from a separate
 *  header action and part picker. */

const LOW_STOCK = PARTS.filter((part) => part.stock <= part.reorder)
const HEALTHY = PARTS.filter((part) => part.stock > part.reorder)

describe('scanner-friendly SKU search', () => {
  it('pins the search box LTR and asks the keyboard for capitals', async () => {
    renderWithProviders(<Inventory api={null} />)
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    const box = screen.getByRole('searchbox')
    expect(box).toHaveAttribute('dir', 'ltr')
    expect(box).toHaveAttribute('autocapitalize', 'characters')
    expect(box).toHaveAttribute('inputmode', 'text')
  })

  it('opens the one matching part on Enter, as a scanner would', async () => {
    const user = userEvent.setup()
    const part = PARTS[1]!
    renderWithProviders(<Inventory api={null} />)
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    await user.type(screen.getByRole('searchbox'), `${part.sku.toLowerCase()}{Enter}`)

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
  it('narrows the table to parts under their reorder point, and back', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Inventory api={null} />)
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())
    expect(LOW_STOCK.length).toBeGreaterThan(0)
    expect(HEALTHY.length).toBeGreaterThan(0)

    const levels = screen.getByRole('radiogroup', { name: /filter by stock level/i })
    const low = within(levels).getByRole('radio', { name: `Low (${LOW_STOCK.length})` })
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

    expect(screen.queryByRole('radio', { name: /^reserved\b/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /backorderable/i })).not.toBeInTheDocument()
  })
})

describe('starting a movement', () => {
  it("opens the part's ledger from its row, and says honestly when the ledger is unreachable", async () => {
    const user = userEvent.setup()
    const part = PARTS[2]!
    renderWithProviders(<Inventory api={null} />, { role: 'parts' })
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    await user.click(screen.getByText(part.name))

    const ledger = await screen.findByRole('dialog')
    expect(within(ledger).getByText(part.sku)).toBeInTheDocument()
    expect(within(ledger).getByText(/the stock ledger is unavailable/i)).toBeInTheDocument()
  })

  it('tells a role that cannot record movements that the stock is read-only', async () => {
    renderWithProviders(<Inventory api={null} />, { role: 'technician' })
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    expect(screen.getByText(/your role can view stock but not record movements/i)).toBeInTheDocument()
    // Nothing on the page offers to record one anyway.
    expect(screen.queryByRole('button', { name: /record movement/i })).not.toBeInTheDocument()
  })
})
