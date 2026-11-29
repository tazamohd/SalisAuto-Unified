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

  it('carries both languages on the heading and on every checklist row', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    const heading = await screen.findByRole('heading', { level: 1, name: /Vehicle Delivery/ })
    expect(heading).toHaveTextContent('Vehicle Delivery')
    expect(heading).toHaveTextContent('تسليم المركبة')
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

  it('draws the board’s odometer strip: the reading it arrived at beside the one it leaves at', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    expect(screen.getByText('At Check-In')).toBeInTheDocument()
    expect(screen.getByText('At Delivery')).toBeInTheDocument()
    // The delivery reading is the field the advisor fills in, not a printed
    // number — the board's own 42,195 km is a drawing.
    expect(screen.getByLabelText(/At Delivery/)).toBeInTheDocument()
    expect(screen.queryByText(/42,195/)).not.toBeInTheDocument()
    // The fixture job card records no check-in reading, so the left half says
    // so rather than claiming a reading of zero — or the board's 42,180 km.
    expect(screen.queryByText(/42,180/)).not.toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })

  it('takes a real odometer reading', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    const input = screen.getByLabelText(/At Delivery/)
    await user.type(input, '42195')
    expect(input).toHaveValue('42195')
  })

  it('will not claim a delivery it cannot persist', async () => {
    /* Callcenter, not advisor: the advisor holds `jobcards:e` and may deliver,
     *  so the refusal this test pins belongs to a role the matrix actually
     *  withholds the action from — callcenter reads job cards, never edits.
     *  (frontdesk was this case until the role-handoff audit of 23 Nov 2026
     *  granted it `e` so reception can complete check-in.) */
    renderWithProviders(<WorkshopDelivery />, { role: 'callcenter', route: '/x?id=A3F8B2C1' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    expect(
      await screen.findByText(/does not hold edit on job cards, or no API is configured/)
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Complete Delivery/ })).toBeDisabled()
  })
})
