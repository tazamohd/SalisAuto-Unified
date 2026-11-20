import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WorkshopEstimate } from '@/screens/workshop/WorkshopEstimate'
import { arabic, renderWithProviders } from '../helpers/render'

/** The estimate screen's heading, as the Workshop Flow canvas draws it.
 *
 *  The board titles the screen with three things: the name, the estimate's own
 *  reference (`EST-26-01107`) and where it stands (`Draft`). Two of those come
 *  off the estimate row, and in this build no estimate is linked to the seeded
 *  job — the fixture estimates carry no `jobCardId` at all. So the proof here
 *  is the negative one: the screen draws the name and nothing it cannot read,
 *  rather than the board's reference and chip as decoration. */
describe('the estimate screen’s heading', () => {
  it('carries the name in both languages', async () => {
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    const heading = await screen.findByRole('heading', { level: 1, name: /Cost Estimate/ })
    expect(heading.textContent).toContain(arabic('Cost Estimate'))
  })

  it('invents neither a reference nor a status for an estimate that is not there', async () => {
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    await screen.findByRole('heading', { level: 1, name: /Cost Estimate/ })

    // The board's `EST-26-01107` and its Draft chip are the estimate's, not the
    // screen's — with no estimate linked there is nothing to show.
    expect(screen.queryByText(/^EST-/)).toBeNull()
    for (const status of ['draft', 'sent', 'approved']) {
      expect(screen.queryByText(arabic(status))).toBeNull()
    }
  })

  it('shows no parts or labour subtotal until there are lines to sum', async () => {
    renderWithProviders(<WorkshopEstimate />, { role: 'advisor' })
    await screen.findByRole('heading', { level: 1, name: /Cost Estimate/ })

    // The panel titles read "Parts · القطع" and "Labor · العمالة", so an exact
    // match reaches only a summary row — and there is none, because a 0.00
    // beside Parts would mean "no lines loaded", not "no parts".
    expect(screen.queryByText('Parts')).toBeNull()
    expect(screen.queryByText('Labor')).toBeNull()
    // The server's own figures are still shown, zeroed and labelled.
    expect(screen.getByText('Subtotal')).toBeInTheDocument()
  })
})
