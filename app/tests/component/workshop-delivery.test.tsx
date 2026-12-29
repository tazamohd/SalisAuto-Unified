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
 *  `deliverySignoffs` genuinely has no rows — so the pad is empty and waiting,
 *  never an invented signature. What the desk does with a server behind it is
 *  in `workshop-delivery-board.test.tsx`. */
describe('WorkshopDelivery (fixture build)', () => {
  it('renders the real seeded job and every checklist item', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    // The board port dual-labels the heading, so the accessible name now
    // carries both languages — match on the English half.
    expect(await screen.findByRole('heading', { name: /Vehicle Delivery/ })).toBeInTheDocument()
    expect((await screen.findAllByText(/A3F8B2C1/)).length).toBeGreaterThan(0)
    for (const label of [
      'Customer notified',
      'Work explained to customer',
      'Old parts handed over',
      'Belongings returned',
      'Final walk-around',
      'Keys handed over',
    ]) {
      expect(screen.getByRole('checkbox', { name: new RegExp(label) })).toBeInTheDocument()
    }
    expect(screen.getAllByRole('checkbox')).toHaveLength(6)
  })

  it.each([['advisor', true], ['technician', false]] as const)('offers the %s the gate pass: %s', async (role, offered) => {
    renderWithProviders(<WorkshopDelivery />, { role })
    expect(await screen.findByText('Issue a pass the customer shows at the gate to collect the vehicle.')).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /Issue Gate Pass/ }).length > 0).toBe(offered)
  })

  it('carries both languages on the heading and on every checklist row', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    const heading = await screen.findByRole('heading', { level: 1, name: /Vehicle Delivery/ })
    expect(heading).toHaveTextContent('Vehicle Delivery')
    expect(heading).toHaveTextContent('تسليم المركبة')
    // The board draws each row's other language under it; the box is named once.
    expect(screen.getByRole('checkbox', { name: 'Customer notified' })).toBeInTheDocument()
    expect(screen.getByText('إبلاغ العميل بالجاهزية')).toBeInTheDocument()
  })

  it('has the customer sign on the desk itself, under the sentence they confirm', async () => {
    renderWithProviders(<WorkshopDelivery />, { role: 'advisor' })
    await screen.findByRole('heading', { name: /Vehicle Delivery/ })
    expect(await screen.findByRole('application', { name: /Sign here/ })).toBeInTheDocument()
    expect(screen.getByText('I confirm I received the vehicle in good condition')).toBeInTheDocument()
    expect(screen.getByText(/أقر باستلام المركبة بحالة سليمة/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm Signature' })).toBeDisabled()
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
