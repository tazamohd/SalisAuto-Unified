import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Appointments } from '@/screens/registry/Appointments'
import { arabic, renderWithProviders } from '../helpers/render'

/** The bookings list (`/appointments`) — the table form of the calendar. It
 *  had no suite importing it directly. The chips must count the fixture's own
 *  statuses (one confirmed, one awaiting), the status filter must narrow the
 *  table to the rows it names, and the create action must follow the
 *  appointment permission, not the page it happens to sit on. */
describe('Appointments board', () => {
  it('renders the seeded bookings with plate tags and statuses', async () => {
    renderWithProviders(<Appointments />, { role: 'advisor' })
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('Layla Al-Sulaiman')).toBeInTheDocument()
    expect(screen.getByText('RUH 4821')).toBeInTheDocument()
    expect(screen.getByText('9:00 AM')).toBeInTheDocument()
  })

  it('counts each status out of the fixture, not out of a round number', async () => {
    renderWithProviders(<Appointments />, { role: 'advisor' })
    await screen.findByText('Ahmed Al-Rashid')
    expect(screen.getByText('All 7')).toBeInTheDocument()
    expect(screen.getByText('Confirmed 4')).toBeInTheDocument()
    expect(screen.getByText('Awaiting 2')).toBeInTheDocument()
    expect(screen.getByText('No Show 1')).toBeInTheDocument()
  })

  it('narrows the table to the status the chip names', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Appointments />, { role: 'advisor' })
    await screen.findByText('Ahmed Al-Rashid')
    await user.click(screen.getByText('Awaiting 2'))
    expect(screen.getByText('Layla Al-Sulaiman')).toBeInTheDocument()
    expect(screen.queryByText('Ahmed Al-Rashid')).not.toBeInTheDocument()
  })

  it('opens the booking form only for a role that may create appointments', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Appointments />, { role: 'advisor' })
    const book = await screen.findByRole('button', { name: /New Appointment/ })
    await user.click(book)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('hides New Appointment from a technician', async () => {
    renderWithProviders(<Appointments />, { role: 'technician' })
    await screen.findByText('9:00 AM')
    expect(screen.queryByRole('button', { name: /New Appointment/ })).not.toBeInTheDocument()
  })

  it('titles the board bilingually', async () => {
    renderWithProviders(<Appointments />, { role: 'advisor', language: 'ar' })
    const h1 = await screen.findByRole('heading', { level: 1 })
    expect(h1).toHaveTextContent('المواعيد')
    // Bilingual inline pairs both scripts on one line: «عرض التقويم · Calendar View».
    expect(screen.getByRole('button', { name: /عرض التقويم/ })).toBeInTheDocument()
  })
})
