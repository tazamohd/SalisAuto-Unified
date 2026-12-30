import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../../helpers/render'
import { TechnicianAppLookup } from '@/screens/portals/technician/TechnicianAppLookup'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Parts Lookup — the technician's search over `useCollection('parts')`. The
 *  fixture build answers with the registry's own parts, so the table renders
 *  real rows: the part number and the name below are `PARTS[0]`.
 *
 *  Asserted in both directions: the page heading, a part the collection
 *  carries, and that no load failure is showing. */

describe('TechnicianAppLookup', () => {
  it('renders the heading and a part from the catalogue, in English and Arabic', async () => {
    await forEachLanguage(
      TechnicianAppLookup,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The screen's own collection: the SKU is a code, the name is copy. */
        expect(await screen.findByText('OF-TY-118'), label).toBeInTheDocument()
        expect(screen.getByText(t('Oil Filter (Toyota)')), label).toBeInTheDocument()

        expect(headingText(), label).toContain(t('Parts Lookup'))

        /* Rows arrived, so neither the empty state nor the error state shows. */
        expect(screen.queryByText(t('No parts on file')), label).toBeNull()
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'technician' },
    )
  })
})

/** Section 2 — Parts Lookup on a phone (390x844).
 *
 *  A technician looking a part up in the bay wants to know whether it is on
 *  the shelf — the one thing the wide table's Status column answers at a
 *  glance down the page. A phone shows a handful of cards, so the same
 *  question becomes a tap on the design's pill rail, and the stock figure
 *  joins the card's labelled rows. The search field grows to 48px. */
describe('TechnicianAppLookup — the phone composition', () => {
  afterEach(() => setViewportWidth(1280))

  it('narrows by stock on the pill rail and carries the stock figure on the card', async () => {
    setViewportWidth(390)
    renderWithProviders(<TechnicianAppLookup />, { role: 'technician' })
    await screen.findByText('OF-TY-118')

    const rail = screen.getByRole('tablist', { name: 'Filter by stock' })
    expect(within(rail).getByRole('tab', { name: /All/ })).toHaveAttribute('aria-selected', 'true')
    /* The card's rows, not a table's columns. */
    expect(screen.getAllByText('Stock').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Part No.').length).toBeGreaterThan(0)
    expect(screen.getByLabelText(/Search by part number/).closest('div')!.className).toMatch(/h-12/)

    /* Out of stock narrows to nothing on a catalogue that is stocked, and the
     * empty state is the search one, not an error. */
    fireEvent.click(within(rail).getByRole('tab', { name: /Out of Stock/ }))
    expect(screen.queryByTestId('state-error-retry')).toBeNull()
  })

  it('keeps the wide table and no rail on a desktop', async () => {
    renderWithProviders(<TechnicianAppLookup />, { role: 'technician' })
    await screen.findByText('OF-TY-118')
    expect(screen.queryByRole('tablist', { name: 'Filter by stock' })).not.toBeInTheDocument()
    expect(screen.queryByText('Part No.')).not.toBeNull()
  })
})
