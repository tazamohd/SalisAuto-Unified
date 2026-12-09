import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { Appointments } from '@/screens/registry/Appointments'
import { renderWithProviders } from '../helpers/render'

/** The bookings list — the table form of the calendar.
 *
 *  It reads the real `appointments` collection (the design bundle's seven
 *  bookings in the fixture build) and offers the same booking form the
 *  calendar does. What is asserted here is that the list shows the bookings it
 *  actually holds, that the status filter narrows it, and that a role without
 *  the create grant does not get the create button.
 */

describe('Appointments', () => {
  it('renders the bookings the collection holds, with their vehicle, plate, bay and technician', async () => {
    renderWithProviders(<Appointments />, { role: 'advisor' })
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022')).toBeInTheDocument()
    expect(screen.getByText('RUH 4821')).toBeInTheDocument()
    /* Two of the seven bookings are in Bay 1, so the bay appears twice — the
     * screen does not hide the second car from the reader. */
    expect(screen.getAllByText('Bay 1').length).toBe(2)
    /* Saeed works three of the seven bookings, so the name appears three
     * times — once per card, not once per screen. */
    expect(screen.getAllByText('Saeed Al-Zahrani').length).toBe(3)
    expect(screen.getByText('9:00 AM')).toBeInTheDocument()
  })

  it('counts the bookings by status rather than making the reader count them', async () => {
    renderWithProviders(<Appointments />, { role: 'advisor' })
    await screen.findByText('Ahmed Al-Rashid')
    /* Seven bookings in the collection: four confirmed, two awaiting, one
     * no-show — the chips carry the numbers, so the filter says what it will
     * show before it is pressed. */
    expect(screen.getByText('All 7')).toBeInTheDocument()
    expect(screen.getByText('Confirmed 4')).toBeInTheDocument()
    expect(screen.getByText('Awaiting 2')).toBeInTheDocument()
    expect(screen.getByText('No Show 1')).toBeInTheDocument()
  })

  it('narrows the list to the status that was chosen', async () => {
    renderWithProviders(<Appointments />, { role: 'advisor' })
    await screen.findByText('Ahmed Al-Rashid')
    fireEvent.click(screen.getByText('Awaiting 2'))
    /* The two unconfirmed bookings remain; the confirmed ones do not. The
     * status is a server filter now, and the list keeps the previous page on
     * screen until the filtered page arrives — so wait for it to go. */
    await waitFor(() => expect(screen.queryByText('Ahmed Al-Rashid')).not.toBeInTheDocument())
    expect(screen.getByText('Layla Al-Sulaiman')).toBeInTheDocument()
    expect(screen.getByText('Nasser Al-Dosari')).toBeInTheDocument()
  })

  it('gives the create action to a role that may create, and to nobody else', async () => {
    const { unmount } = renderWithProviders(<Appointments />, { role: 'advisor' })
    await screen.findByText('Ahmed Al-Rashid')
    expect(screen.getByText('New Appointment')).toBeInTheDocument()
    unmount()

    renderWithProviders(<Appointments />, { role: 'technician' })
    await screen.findByText('Ahmed Al-Rashid')
    expect(screen.queryByText('New Appointment')).not.toBeInTheDocument()
  })

  it('offers the calendar view beside the list', async () => {
    renderWithProviders(<Appointments />, { role: 'advisor' })
    expect(await screen.findByText('Calendar View')).toBeInTheDocument()
  })
})
