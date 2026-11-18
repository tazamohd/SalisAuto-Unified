import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Inventory } from '@/screens/feature/Inventory'
import { PARTS } from '@/data/generated/tables'
import { renderWithProviders } from './helpers/render'

/** The Inventory header: scanner-friendly search, the quick filters and the
 *  page's one primary action.
 *
 *  A barcode scanner types a SKU and sends Enter, so Enter on a search that
 *  lands on one part must open that part's ledger without a second tap. The
 *  "Below reorder point" figure narrows the table, never the KPIs. A movement
 *  is only ever checked against a part's own figures, which live on its
 *  ledger, so the ledger opens from the part's row. */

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

    /* The board's orange "Below reorder point · Show list" figure is the
     * filter: pressed, it lists only the parts at or under their reorder
     * point (an empty shelf included); pressed again, every part. */
    const tile = screen.getByRole('button', { name: /below reorder point/i })
    expect(tile).toHaveAttribute('aria-pressed', 'false')
    expect(within(tile).getByText(String(LOW_STOCK.length))).toBeInTheDocument()
    await user.click(tile)
    expect(tile).toHaveAttribute('aria-pressed', 'true')
    const table = screen.getByRole('table')
    for (const part of LOW_STOCK) expect(within(table).getByText(part.name)).toBeInTheDocument()
    for (const part of HEALTHY) expect(within(table).queryByText(part.name)).not.toBeInTheDocument()

    await user.click(tile)
    expect(tile).toHaveAttribute('aria-pressed', 'false')
    for (const part of HEALTHY) expect(within(table).getByText(part.name)).toBeInTheDocument()
  })

  it('offers no reservation chip when the dataset records no reservations', async () => {
    renderWithProviders(<Inventory api={null} />)
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())

    expect(screen.queryByRole('checkbox', { name: /^reserved$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /backorderable/i })).not.toBeInTheDocument()
  })
})

describe('the part ledger', () => {
  /* The board has no "Record movement" button: its header actions are
   * Receive goods, Add part and Reorder low stock, and a movement is recorded
   * from the part's own ledger, which its row opens. */
  it('opens a part’s ledger from its row', async () => {
    const user = userEvent.setup()
    const part = PARTS[2]!
    renderWithProviders(<Inventory api={null} />, { role: 'parts' })
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /record movement/i })).not.toBeInTheDocument()

    const row = within(screen.getByRole('table')).getByText(part.name).closest('tr') as HTMLElement
    await user.click(row)

    const ledger = await screen.findByRole('dialog')
    expect(within(ledger).getByText(part.sku)).toBeInTheDocument()
    expect(within(ledger).getByText(/the stock ledger is unavailable/i)).toBeInTheDocument()
  })

  it('offers Add Part only to a role that may create parts', async () => {
    const { unmount } = renderWithProviders(<Inventory api={null} />, { role: 'parts' })
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /add part/i })).toBeInTheDocument()
    unmount()

    renderWithProviders(<Inventory api={null} />, { role: 'technician' })
    await waitFor(() => expect(screen.getByText(PARTS[0]!.name)).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /add part/i })).not.toBeInTheDocument()
    expect(screen.getByText('Read-only — your role can view stock but not record movements.')).toBeInTheDocument()
  })
})
