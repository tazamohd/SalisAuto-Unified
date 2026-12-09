import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'
import { Appointments } from '@/screens/registry/Appointments'

/** The Appointments list opens a booking (GP-MVP-02 CYC-01/02).
 *
 *  Only the calendar could open a kept booking, so only the calendar could
 *  open its job card: the list, which is the front desk's default view,
 *  showed every booking and offered nothing to do with one. A row now opens
 *  the editor the calendar opens, for a role that may edit bookings, and
 *  stays inert for a role that may only read them. The live walk
 *  (`e2e/live/gp-mvp-02-floor.spec.ts`) drives the same row through to the
 *  job card against the real API. */
describe('Appointments list · a row opens the booking', () => {
  it('opens the booking editor for a role that may edit bookings', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Appointments />, { role: 'frontdesk' })
    const table = await screen.findByRole('table', { name: 'Appointments' })
    const firstBooking = (await within(table).findAllByRole('cell', { name: 'Ahmed Al-Rashid' }))[0]!.closest('tr')!
    await user.click(firstBooking)
    expect(await screen.findByRole('dialog', { name: /Edit Appointment/ })).toBeInTheDocument()
  })

  it('leaves the rows inert for a role that may only read bookings', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Appointments />, { role: 'technician' })
    const table = await screen.findByRole('table', { name: 'Appointments' })
    const firstBooking = (await within(table).findAllByRole('cell', { name: 'Ahmed Al-Rashid' }))[0]!.closest('tr')!
    expect(firstBooking).not.toHaveAttribute('tabindex')
    await user.click(firstBooking)
    expect(screen.queryByRole('dialog', { name: /Edit Appointment/ })).toBeNull()
  })
})
