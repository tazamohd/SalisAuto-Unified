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
    // PageHeader draws the English line under the title only in an Arabic
    // session (in English the title already is the English), so the dual
    // heading is checked in Arabic.
    const arabic = renderWithProviders(<WorkshopDelivery />, { role: 'advisor', language: 'ar' })
    const heading = await screen.findByRole('heading', { level: 1, name: 'تسليم المركبة' })
    expect(heading.nextElementSibling).toHaveTextContent('Vehicle Delivery')
    arabic.unmount()

    // The canvas draws a checklist row with both languages on one line.
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    await screen.findByRole('heading', { level: 1, name: 'Vehicle Delivery' })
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

  it('takes the odometer reading the car leaves at, without inventing one', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    // The board's "At Check-In / At Delivery" strip was replaced by an
    // "Odometer at Delivery" panel with a single reading field.
    expect(screen.getByText(/Odometer at Delivery/)).toBeInTheDocument()
    // The delivery reading is the field the advisor fills in, not a printed
    // number — the board's own 42,195 km / 42,180 km are a drawing.
    expect(screen.getByLabelText('Reading (km)')).toHaveValue('')
    expect(screen.queryByText(/42,195/)).not.toBeInTheDocument()
    expect(screen.queryByText(/42,180/)).not.toBeInTheDocument()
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
    /* Frontdesk, not advisor: the advisor holds `jobcards:e` and may deliver,
     *  so the refusal this test pins belongs to a role the matrix actually
     *  withholds the action from — frontdesk reads and creates, never edits. */
    renderWithProviders(<WorkshopDelivery />, { role: 'frontdesk', route: '/x?id=A3F8B2C1' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    expect(
      await screen.findByText(/does not hold edit on job cards, or no API is configured/)
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Complete Delivery/ })).toBeDisabled()
  })
})
