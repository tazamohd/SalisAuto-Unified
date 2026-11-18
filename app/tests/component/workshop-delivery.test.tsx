import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WorkshopDelivery } from '@/screens/workshop/WorkshopDelivery'
import { renderWithProviders } from '../helpers/render'

/** Customer sign-off at delivery (Sprint 2, P0 backlog item 4).
 *
 *  The checklist and the odometer reading used to be pure local state with a
 *  fabricated "Check-In 42,180 km / Delivery 42,195 km" pair; both are now
 *  meant to persist onto the `deliverySignoffs` row `WorkshopSignature.tsx`
 *  creates (`server/tests/delivery-signoff.test.ts` covers the write path
 *  end to end). This runs against the fixture repository (`isLive` is
 *  false, same as every other stage screen's component test), where
 *  `deliverySignoffs` genuinely has no rows — the honest state is "no
 *  signature captured yet" with a real link back to go capture one, not an
 *  invented signature. */
describe('WorkshopDelivery (fixture build)', () => {
  it('renders the real seeded job and every checklist item', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    // The board port dual-labels the heading, so the accessible name now
    // carries both languages — match on the English half.
    expect(await screen.findByRole('heading', { name: /Vehicle Delivery/ })).toBeInTheDocument()
    expect((await screen.findAllByText(/A3F8B2C1/)).length).toBeGreaterThan(0)
    for (const label of ['Customer Notified', 'Keys Returned', 'Documents Ready', 'Invoice Attached', 'Cleaned', 'Quality Check']) {
      expect(screen.getByRole('checkbox', { name: new RegExp(label) })).toBeInTheDocument()
    }
  })

  /* Delivery.dc.html's h1 holds one language — «تسليم المركبة» — and the
   * English «Vehicle delivery» sits on the line under it. `PageHeader` draws
   * exactly that: in an Arabic session the h1 is Arabic and the English line
   * follows it (not inside it); in an English session the h1 is English and
   * the line is not repeated. The old expectation of both languages inside one
   * h1 predates the board port and contradicts the board. */
  it('titles the page as the board does: one language in the h1, the English line under it in Arabic', async () => {
    const { unmount } = renderWithProviders(<WorkshopDelivery />, { role: 'advisor', language: 'ar' })
    const arabic = await screen.findByRole('heading', { level: 1 })
    expect(arabic).toHaveTextContent(/^تسليم المركبة$/)
    expect(arabic).not.toHaveTextContent('Vehicle Delivery')
    expect(arabic.parentElement).toHaveTextContent('Vehicle Delivery')
    unmount()

    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    const english = await screen.findByRole('heading', { level: 1 })
    expect(english).toHaveTextContent(/^Vehicle Delivery$/)
  })

  it('carries both languages on every checklist row', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    await screen.findByRole('heading', { level: 1, name: /Vehicle Delivery/ })
    // The canvas draws a checklist row with both languages on one line.
    expect(screen.getByRole('checkbox', { name: /Customer Notified/ })).toHaveAccessibleName(
      /تم إبلاغ العميل/,
    )
  })

  it('states honestly that no signature has been captured yet, with a real link to go capture one', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    expect(await screen.findByText('No signature captured yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Capture Signature' })).toBeInTheDocument()
  })

  /* Delivery.dc.html (lines 92-103) draws no odometer strip — its aside holds
   * Next service and Customer signature. The «At Check-In / At Delivery» strip
   * this used to assert came from the pre-port screen. The screen keeps one
   * odometer panel because `deliverySignoffs.odometerOut` is persisted (and a
   * rollback needs a supervisor's reason), so that panel is what is asserted:
   * one empty, labelled field the advisor fills in, and none of the board's
   * drawn readings printed as if they were this car's. */
  it('takes the leaving reading in its own labelled field, and prints no drawn reading', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    expect(screen.getByRole('heading', { name: /Odometer at Delivery/ })).toBeInTheDocument()
    const field = screen.getByLabelText('Reading (km)')
    expect(field).toHaveValue('')
    expect(field).toHaveAttribute('inputmode', 'numeric')
    expect(screen.queryByText('At Check-In')).not.toBeInTheDocument()
    expect(screen.queryByText(/42,195/)).not.toBeInTheDocument()
    expect(screen.queryByText(/42,180/)).not.toBeInTheDocument()
    expect(screen.queryByText(/58,210/)).not.toBeInTheDocument()
  })

  it('takes a real odometer reading', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    const input = screen.getByLabelText('Reading (km)')
    await user.type(input, '42195')
    expect(input).toHaveValue('42195')
  })

  it('will not claim a delivery it cannot persist', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor', route: '/x?id=A3F8B2C1' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    expect(
      await screen.findByText(/does not hold edit on job cards, or this build is not connected to the workshop's server\.$/)
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Complete Delivery/ })).toBeDisabled()
  })
})
