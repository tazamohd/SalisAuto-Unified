import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppointmentCalendar } from '@/screens/workshop/AppointmentCalendar'
import { BookAppointment } from '@/screens/workshop/BookAppointment'
import { TechnicianSchedule } from '@/screens/workshop/TechnicianSchedule'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { todayIso } from '@/screens/portals/portal-data'
import { renderWithProviders } from '../helpers/render'

/* The day length behind the utilisation bar is the server's (PR K); the
 * fixture build has no server, so it is stubbed with four hours for one
 * seeded technician. */
const dayLength = vi.hoisted(() => ({ technicianId: '' }))
vi.mock('@/data/repository/apis-technician-kpis', () => ({
  technicianKpiApi: {
    dayLengths: async (date: string) => ({
      date,
      technicians: [{ technicianId: dayLength.technicianId, minutes: 240 }],
    }),
  },
}))

/** The schedule over the real `appointments` collection
 *  (AppointmentsCalendar.dc.html). */
describe('AppointmentCalendar', () => {
  it('renders the schedule with its day/week and bay/technician toggles', async () => {
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    expect(await screen.findByRole('heading', { name: 'Appointment Schedule' })).toBeInTheDocument()
    /* The board pairs its chrome labels in both languages: an English
     * session reads the English first and the Arabic after it. */
    expect(screen.getByRole('tab', { name: 'Day · يوم' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Week · الأسبوع' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Bays · مسارات الخدمة' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Technicians · الفنيون' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Today's arrivals · وصول اليوم" })).toHaveAttribute('href', '/reception-queue')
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
    await user.click(screen.getByRole('tab', { name: /^Technicians/ }))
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
describe('BookAppointment', () => {
  /** Fills the board's three sections the way a receptionist would: who and
   *  which car, the service, then the second day in the strip at 9:00. */
  async function fillBooking(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText(/^Customer/), 'Test Customer')
    await user.type(screen.getByLabelText(/^Plate/), 'ruh 1234')
    await user.selectOptions(screen.getByLabelText(/^Brand/), 'toyota')
    await user.type(screen.getByLabelText(/^Series/), 'Corolla')
    await user.selectOptions(screen.getByLabelText(/^Model Year/), '2020')
    await user.click(within(screen.getByRole('group', { name: 'Services' })).getByRole('checkbox', { name: /^Maintenance/ }))
    await user.type(screen.getByLabelText(/^Bay/), 'Bay 1')
    const days = screen.getByRole('radiogroup', { name: 'Day' })
    const day = within(days).getAllByRole('radio')[1]!
    await user.click(day)
    expect(day).toHaveAttribute('aria-checked', 'true')
    const times = screen.getByRole('radiogroup', { name: 'Time' })
    await user.click(within(times).getByRole('radio', { name: /^9:00 AM/ }))
    expect(within(times).getByRole('radio', { name: /^9:00 AM/ })).toHaveAttribute('aria-checked', 'true')
  }

  it('books an appointment from the day strip and the time grid, and confirms it', async () => {
    /* The fixture repository refuses every write by design (D1), so the
     * server's acceptance is stubbed at the repository seam: what is asserted
     * is what the page sends and that the confirmation follows the answer. */
    const create = vi
      .spyOn(repository.appointments, 'create')
      .mockImplementation(async (input) => ({ ...(input as object), _id: 'apt_test_1', _version: 1 }) as never)
    const user = userEvent.setup()
    renderWithProviders(<BookAppointment />, { role: 'owner' })
    expect(await screen.findByRole('heading', { name: 'Book appointment' })).toBeInTheDocument()
    await fillBooking(user)
    expect(screen.queryByText('Booking made')).toBeNull()
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))

    const done = await screen.findByRole('status')
    expect(within(done).getByText('Booking made')).toBeInTheDocument()
    expect(within(done).getByText(/Test Customer · Bay 1/)).toBeInTheDocument()
    expect(within(done).getByText(/9:00 AM/)).toBeInTheDocument()
    expect(within(done).getByRole('link', { name: /View in calendar/ })).toHaveAttribute(
      'href',
      `/appointment-calendar?date=${(create.mock.calls[0]![0] as { scheduledDate: string }).scheduledDate}`,
    )
    expect(within(done).getByRole('button', { name: /Book another/ })).toBeInTheDocument()

    expect(create).toHaveBeenCalledTimes(1)
    const sent = create.mock.calls[0]![0] as Record<string, unknown>
    expect(sent).toMatchObject({
      customerName: 'Test Customer',
      plate: 'RUH 1234',
      serviceLabel: 'Maintenance',
      bay: 'Bay 1',
      timeLabel: '9:00 AM',
      startMinute: 9 * 60,
      vehicleBrand: 'Toyota',
      vehicleSeries: 'Corolla',
      vehicleYear: 2020,
    })
    expect(sent.scheduledDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(sent.scheduledDate).not.toBe(todayIso())
  })

  it('on the demo build, says the booking was refused and shows no confirmation', async () => {
    const user = userEvent.setup()
    renderWithProviders(<BookAppointment />, { role: 'owner' })
    await fillBooking(user)
    await user.click(screen.getByRole('button', { name: /Confirm booking/ }))
    const refusal = "This build shows demo data. Saving needs the workshop's server, which this build is not connected to."
    expect((await screen.findAllByText(refusal)).length).toBeGreaterThan(0)
    expect(screen.queryByText('Booking made')).toBeNull()
    expect(screen.getByRole('button', { name: /Confirm booking/ })).toBeInTheDocument()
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
  it('draws utilisation over the technician’s own day, and none where the day length is unknown', async () => {
    const collections = repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>
    seedFixtureRows(collections.technicians, [{ name: 'Rota Bar Tech', specialty: 'Electrical' }])
    seedFixtureRows(collections.appointments, [
      { cust: 'Booked For Bar', tech: 'Rota Bar Tech', time: '9:00 AM', svc: 'Maintenance', veh: 'Toyota', mins: 60, scheduledDate: todayIso() },
    ])
    const listed = await collections.technicians.list({ pageSize: 100 })
    dayLength.technicianId = String(listed.rows.find((row) => row.name === 'Rota Bar Tech')?._id)
    try {
      renderWithProviders(<TechnicianSchedule />, { role: 'owner' })
      /* 60 booked minutes of 240. Only that technician has a bar. */
      expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')
      expect(screen.getAllByText('Not available').length).toBeGreaterThan(0)
    } finally {
      removeFixtureRows(collections.appointments, (row) => row.cust === 'Booked For Bar')
      removeFixtureRows(collections.technicians, (row) => row.name === 'Rota Bar Tech')
    }
  })

  it("groups today's appointments under their technician, and leaves other days out", async () => {
    const appointments = (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).appointments
    const base = { time: '9:00 AM', veh: 'Toyota Camry 2022', plate: 'RUH 4821', svc: 'Maintenance', status: 'confirmed', bay: 'Bay 1', tech: 'Saeed Al-Zahrani', mins: 60 }
    seedFixtureRows(appointments, [
      { ...base, cust: 'Booked For Today', scheduledDate: todayIso() },
      { ...base, cust: 'Booked For Another Day', scheduledDate: '2000-01-03' },
    ])
    try {
      renderWithProviders(<TechnicianSchedule />, { role: 'owner' })
      await screen.findByRole('heading', { name: 'Technician Schedule' })
      expect(await screen.findByText('Booked For Today')).toBeInTheDocument()
      // Saeed Al-Zahrani appears via the appointment union (seed has no id link).
      expect(screen.getAllByText('Saeed Al-Zahrani').length).toBeGreaterThan(0)
      expect(screen.queryByText('Booked For Another Day')).not.toBeInTheDocument()
    } finally {
      removeFixtureRows(appointments, (row) => String(row.cust).startsWith('Booked For '))
    }
  })
})
