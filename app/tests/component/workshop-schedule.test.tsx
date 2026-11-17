import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppointmentCalendar } from '@/screens/workshop/AppointmentCalendar'
import { BookAppointment } from '@/screens/workshop/BookAppointment'
import { TechnicianSchedule } from '@/screens/workshop/TechnicianSchedule'
import { renderWithProviders } from '../helpers/render'
import { acceptFixtureWrites } from '../helpers/fixture-writes'

/** The schedule over the real `appointments` collection
 *  (AppointmentsCalendar.dc.html). */
describe('AppointmentCalendar', () => {
  it('renders the schedule with its day/week and bay/technician toggles', async () => {
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    expect(await screen.findByRole('heading', { name: 'Appointment Schedule' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Day' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Week' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Bays' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Technicians' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Today's arrivals" })).toHaveAttribute('href', '/reception-queue')
  })

  it('places real appointments on the grid', async () => {
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Appointment Schedule' })
    // A seeded customer name appears as an appointment block once loaded.
    expect((await screen.findAllByText(/Ahmed Al-Rashid/)).length).toBeGreaterThan(0)
  })

  it('groups the day by technician when asked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await screen.findAllByText(/Ahmed Al-Rashid/)
    await user.click(screen.getByRole('tab', { name: 'Technicians' }))
    /* The fixture booking's technician heads a column of its own. */
    expect((await screen.findAllByText('Saeed Al-Zahrani')).length).toBeGreaterThan(0)
  })

  it('gates the booking link on the create grant', async () => {
    renderWithProviders(<AppointmentCalendar />, { role: 'technician' })
    await screen.findByRole('heading', { name: 'Appointment Schedule' })
    expect(screen.queryByRole('link', { name: /Book appointment/ })).toBeNull()
  })

  it('links Book to the booking page', async () => {
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    expect(await screen.findByRole('link', { name: /Book appointment/ })).toHaveAttribute('href', '/book-appointment')
  })

  it('shows a picked booking in the panel, and opens it for editing with Open Job Card held back off-line', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Appointment Schedule' })
    const [block] = await screen.findAllByText(/Ahmed Al-Rashid/)
    await user.click(block)
    const panel = screen.getByRole('complementary', { name: 'Selected booking' })
    expect(within(panel).getByRole('heading', { name: 'Ahmed Al-Rashid' })).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: /Open booking/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: /Edit Appointment/ })).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^Customer/)).toHaveValue('Ahmed Al-Rashid')
    /* The fixture build has no API, so the hand-off that posts to
     * `/appointments/:id/job-card` is not offered rather than offered and
     * broken. */
    expect(within(dialog).queryByRole('button', { name: /Open Job Card/ })).toBeNull()
  })

  it('keeps a booking’s own time when it is not on the half-hour grid', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Appointment Schedule' })
    /* The 11:45 AM booking predates the slot list; its edit form must still
     * show 11:45 rather than an empty select that refuses every other edit
     * until the booking is rescheduled. (Saving a fixture row is not tested:
     * the design bundle's rows carry no id, so the mock cannot address one.) */
    const [block] = await screen.findAllByText(/Fatima Al-Zahrani/)
    await user.click(block)
    await user.click(screen.getByRole('button', { name: /Open booking/ }))
    const dialog = await screen.findByRole('dialog')
    const time = within(dialog).getByLabelText(/^Time/) as HTMLSelectElement
    expect(time.value).toBe('11:45 AM')
    const values = Array.from(time.options).map((option) => option.value)
    expect(values).toContain('11:45 AM')
    /* In its place among the slots, not bolted on at the end. */
    expect(values.indexOf('11:45 AM')).toBe(values.indexOf('11:30 AM') + 1)
    expect(values.indexOf('12:00 PM')).toBe(values.indexOf('11:45 AM') + 1)
  })
})

/** The booking page (BookAppointment.dc.html) — the same form, as a page. */
describe('BookAppointment — fixture refusal (D1)', () => {
  /* The cases above stand in for the server; these pin what the fixture
   * build itself does with a write — refuse it, and show nothing as saved. */
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps a valid fixture booking open and reports that no appointment was saved', async () => {
    const user = userEvent.setup()
    renderWithProviders(<BookAppointment />, { role: 'owner' })
    expect(await screen.findByRole('heading', { name: 'Book an appointment' })).toBeInTheDocument()
    /* The form appears once the garage's services and bays have answered. */
    await user.type(await screen.findByLabelText(/^Customer/), 'Test Customer')
    await user.type(screen.getByLabelText(/^Plate/), 'RUH 1234')
    await user.selectOptions(screen.getByLabelText(/^Brand/), 'toyota')
    await user.type(screen.getByLabelText(/^Series/), 'Corolla')
    await user.selectOptions(screen.getByLabelText(/^Model Year/), '2020')
    await user.selectOptions(screen.getByLabelText(/^Service/), 'Maintenance')
    await user.type(screen.getByLabelText(/^Bay/), 'Bay 1')
    const days = screen.getByRole('radiogroup', { name: 'Day' })
    await user.click(within(days).getAllByRole('radio')[1])
    const times = screen.getByRole('radiogroup', { name: 'Time' })
    await user.click(within(times).getByRole('radio', { name: /^9:00 AM/ }))
    expect(within(times).getByRole('radio', { name: /^9:00 AM/ })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))

    expect(await screen.findByText(/This build reads demo data/)).toBeInTheDocument()
    expect(screen.queryByText('Booking made')).toBeNull()
    expect(screen.getByLabelText(/^Customer/)).toHaveValue('Test Customer')
  })
})

describe('BookAppointment', () => {
  it('books an appointment from the day strip and the time grid, and confirms it', async () => {
    /* The fixture repository refuses writes (D1); the server's part is stood in for. */
    acceptFixtureWrites('appointments')
    const user = userEvent.setup()
    renderWithProviders(<BookAppointment />, { role: 'owner' })
    expect(await screen.findByRole('heading', { name: 'Book an appointment' })).toBeInTheDocument()
    /* The form appears once the garage's services and bays have answered. */
    await user.type(await screen.findByLabelText(/^Customer/), 'Test Customer')
    await user.type(screen.getByLabelText(/^Plate/), 'RUH 1234')
    await user.selectOptions(screen.getByLabelText(/^Brand/), 'toyota')
    await user.type(screen.getByLabelText(/^Series/), 'Corolla')
    await user.selectOptions(screen.getByLabelText(/^Model Year/), '2020')
    await user.selectOptions(screen.getByLabelText(/^Service/), 'Maintenance')
    await user.type(screen.getByLabelText(/^Bay/), 'Bay 1')
    const days = screen.getByRole('radiogroup', { name: 'Day' })
    await user.click(within(days).getAllByRole('radio')[1])
    const times = screen.getByRole('radiogroup', { name: 'Time' })
    await user.click(within(times).getByRole('radio', { name: /^9:00 AM/ }))
    expect(within(times).getByRole('radio', { name: /^9:00 AM/ })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))
    const done = await screen.findByRole('status')
    expect(within(done).getByText('Booking made')).toBeInTheDocument()
    expect(within(done).getByRole('link', { name: /View in calendar/ })).toHaveAttribute('href', '/appointment-calendar')
  })

  it('refuses to book without a time, a service or a vehicle, and says what is missing', async () => {
    const user = userEvent.setup()
    renderWithProviders(<BookAppointment />, { role: 'owner' })
    await user.type(await screen.findByLabelText(/^Customer/), 'Test Customer')
    const confirm = screen.getByRole('button', { name: /Confirm booking/ })
    expect(confirm).toHaveAccessibleDescription('Pick a service')
    await user.click(confirm)
    expect((await screen.findAllByText(/Pick a time\./)).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Select the service\./).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Select the brand\./).length).toBeGreaterThan(0)
    expect(screen.queryByText('Booking made')).toBeNull()
  })

  it('tells a role without the create grant that it cannot book', async () => {
    renderWithProviders(<BookAppointment />, { role: 'technician' })
    expect(await screen.findByText('Your role can view appointments but cannot book them.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Confirm booking/ })).toBeNull()
  })
})

describe('TechnicianSchedule', () => {
  it('lists technicians with a utilization bar', async () => {
    renderWithProviders(<TechnicianSchedule />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Technician Schedule' })
    // Every technician is listed, with a utilization progressbar each.
    expect((await screen.findAllByRole('progressbar')).length).toBeGreaterThan(0)
  })

  it("groups a technician's appointments under them", async () => {
    renderWithProviders(<TechnicianSchedule />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Technician Schedule' })
    // Saeed Al-Zahrani appears via the appointment union (seed has no id link).
    expect(await screen.findByText('Saeed Al-Zahrani')).toBeInTheDocument()
  })
})
