import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { renderWithProviders } from '../helpers/render'
import { arrange } from '../helpers/fixture-arrange'
/* Static named import so the registry's component-test detector credits this
 * suite; the vi.mocks below are hoisted above it. */
import { AppointmentCalendar } from '@/screens/workshop/AppointmentCalendar'
import { isoDay } from '@/screens/workshop/BookingSlots'
import { weekDays } from '@/screens/workshop/CalendarGrid'
import { RepositoryError, repository } from '@/data/repository'

/** BOARD-004 — the calendar against AppointmentsCalendar.dc.html, on the
 *  differences the design review found that existing data can close: the
 *  blocked bay, the bay's Arabic name, the week's count, and the board's
 *  empty, filtered and error states. */

const phone = vi.hoisted(() => ({ on: false }))

vi.mock('@/lib/useMediaQuery', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/useMediaQuery')>()),
  useIsMobile: () => phone.on,
}))

afterEach(() => {
  phone.on = false
  vi.restoreAllMocks()
})

const today = isoDay(new Date())

function booking(id: string, cust: string, bay: string, scheduledDate = today, startMinute = 10 * 60) {
  return {
    id,
    cust,
    veh: 'Toyota Camry 2022',
    plate: 'RUH 1234',
    svc: 'Oil change',
    status: 'confirmed',
    bay,
    tech: '',
    mins: 60,
    time: '',
    scheduledDate,
    startMinute,
  }
}

function bay(id: string, code: string, name: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    code,
    name,
    nameAr: null,
    kind: 'general',
    status: 'active',
    blockedReason: null,
    blockedSince: null,
    notes: null,
    ...extra,
  }
}

describe('Appointment calendar — the board (BOARD-004)', () => {
  it('keeps a blocked bay on the grid, dashed with its reason, instead of dropping it', async () => {
    arrange('serviceBays', [
      bay('BAY-1', 'B1', 'Bay 1'),
      bay('BAY-2', 'B2', 'Bay 2', { status: 'blocked', blockedReason: 'Lift under repair', blockedSince: '2026-12-20T08:00:00Z' }),
    ])
    arrange('appointments', [booking('BK-1', 'Open Bay Customer', 'Bay 1'), booking('BK-2', 'Blocked Bay Customer', 'Bay 2')])
    renderWithProviders(<AppointmentCalendar />, { role: 'advisor' })

    expect(await screen.findByText('Lift under repair')).toBeInTheDocument()
    const grid = screen.getByRole('region', { name: 'Day schedule' })
    /* Its column head is the bay's own, not the "typed bay" fallback. */
    expect(within(grid).getByText('Bay 2')).toBeInTheDocument()
    expect(within(grid).getByText('B2')).toBeInTheDocument()
    expect(grid.querySelectorAll('[data-blocked-bay]')).toHaveLength(1)
    /* A booking still in the bay is drawn over the blocked column. */
    expect(within(grid).getByText(/Blocked Bay Customer/)).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Legend' })).getByText('Bay blocked')).toBeInTheDocument()
  })

  it("heads a bay's column with its Arabic name in an Arabic session, the English name and code under it", async () => {
    arrange('serviceBays', [bay('BAY-1', 'B1', 'Bay 1', { nameAr: 'منصة 1' })])
    arrange('appointments', [booking('BK-1', 'Ahmed', 'Bay 1')])
    renderWithProviders(<AppointmentCalendar />, { role: 'advisor', language: 'ar' })

    const grid = await screen.findByRole('region', { name: 'جدول اليوم' }, { timeout: 3000 })
    await waitFor(() => expect(within(grid).getByText('منصة 1')).toBeInTheDocument())
    expect(within(grid).getByText('Bay 1 · B1')).toBeInTheDocument()
  })

  it("counts the week's bookings in the week view, not the cursor's day alone", async () => {
    const days = weekDays(new Date()).map(isoDay)
    const other = days.find((day) => day !== today) as string
    arrange('appointments', [booking('BK-1', 'Today One', 'Bay 1'), booking('BK-2', 'Other Day', 'Bay 1', other)])
    const user = userEvent.setup()
    renderWithProviders(<AppointmentCalendar />, { role: 'advisor' })

    expect(await screen.findByText(/Bookings · 1$/)).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /^Week/ }))
    expect(await screen.findByText(/Bookings · 2$/)).toBeInTheDocument()
  })

  it('names the subject when the schedule cannot load, with the reassurance line, not the server text', async () => {
    vi.spyOn(repository.appointments, 'list').mockRejectedValue(
      new RepositoryError('internal', 'relation "appointments" timed out after 30000ms'),
    )
    renderWithProviders(<AppointmentCalendar />, { role: 'advisor' })

    const alert = await screen.findByRole('alert', {}, { timeout: 5000 })
    expect(within(alert).getByText("Couldn't load appointments")).toBeInTheDocument()
    expect(within(alert).getByText(/Your data is safe/)).toBeInTheDocument()
    expect(within(alert).queryByText(/timed out/)).toBeNull()
  })

  it('offers the booking link inside the empty book on the desktop', async () => {
    arrange('appointments', [])
    renderWithProviders(<AppointmentCalendar />, { role: 'advisor' })

    const empty = await screen.findByTestId('state-empty')
    expect(within(empty).getByRole('link', { name: /^Book appointment/ })).toHaveAttribute('href', '/book-appointment')
    // The States board keeps one orange action: the header's copy steps aside.
    expect(screen.getAllByRole('link', { name: /^Book appointment/ })).toHaveLength(1)
  })

  it('says the bay is empty, not the day, when a bay filter leaves no booking on the phone', async () => {
    phone.on = true
    arrange('serviceBays', [bay('BAY-1', 'B1', 'Bay 1'), bay('BAY-2', 'B2', 'Bay 2')])
    arrange('appointments', [booking('BK-1', 'Bay One Customer', 'Bay 1')])
    const user = userEvent.setup()
    renderWithProviders(<AppointmentCalendar />, { role: 'advisor' })

    expect(await screen.findByText('Bay One Customer')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /^Bay 2/ }))
    expect(await screen.findByText('No bookings on this bay')).toBeInTheDocument()
    expect(screen.queryByText('No bookings on this day')).toBeNull()
  })
})

/** The panel's main action follows the booking's stage (product owner,
 *  2026-12-22): confirm it, check it in, then open the job card it became. */
describe('Appointment calendar — the panel follows the booking (BOARD-004)', () => {
  function Where() {
    const location = useLocation()
    return <p data-testid="where">{location.pathname + location.search}</p>
  }

  function renderCalendar() {
    renderWithProviders(
      <Routes>
        <Route path="/" element={<AppointmentCalendar />} />
        <Route path="*" element={<Where />} />
      </Routes>,
      { role: 'advisor' },
    )
  }

  async function pick(user: ReturnType<typeof userEvent.setup>, name: string) {
    await user.click((await screen.findAllByText(name))[0] as HTMLElement)
    return screen.getByRole('complementary', { name: 'Selected booking' })
  }

  it('offers Check in for a confirmed booking due today, and takes it to the arrivals board', async () => {
    arrange('appointments', [booking('BK-1', 'Due Today', 'Bay 1')])
    const user = userEvent.setup()
    renderCalendar()
    const panel = await pick(user, 'Due Today')
    expect(within(panel).queryByRole('button', { name: /^Open booking/ })).toBeNull()
    await user.click(within(panel).getByRole('button', { name: /^Check in/ }))
    expect(await screen.findByTestId('where')).toHaveTextContent('/reception-queue')
  })

  it('keeps Open booking for a confirmed booking on another day', async () => {
    const other = weekDays(new Date()).map(isoDay).find((day) => day !== today) as string
    arrange('appointments', [booking('BK-1', 'Another Day', 'Bay 1', other)])
    const user = userEvent.setup()
    renderCalendar()
    await user.click(screen.getByRole('tab', { name: /^Week/ }))
    const panel = await pick(user, 'Another Day')
    expect(within(panel).queryByRole('button', { name: /^Check in/ })).toBeNull()
    expect(within(panel).getByRole('button', { name: /^Open booking/ })).toBeInTheDocument()
  })

  it('opens the job card a completed booking became', async () => {
    arrange('appointments', [{ ...booking('BK-1', 'Kept Booking', 'Bay 1'), status: 'completed' }])
    /* The server id fixture mode gives the booking, as the server's own
     * `job_cards.appointment_id` would hold it. */
    const [kept] = (await repository.appointments.list({})).rows as { _id: string }[]
    arrange('jobs', [
      { id: 'JC-0900', cust: 'Kept Booking', veh: 'Toyota Camry 2022', appointmentId: kept!._id },
      { id: 'JC-0901', cust: 'Someone Else', veh: 'Nissan Patrol 2021', appointmentId: 'apt_other' },
    ] as never)
    const user = userEvent.setup()
    renderCalendar()
    const panel = await pick(user, 'Kept Booking')
    await user.click(await within(panel).findByRole('button', { name: /^Open job card/ }))
    expect(await screen.findByTestId('where')).toHaveTextContent('/job-card-detail?id=JC-0900')
  })

  it('falls back to Open booking when a completed booking has no job card to read', async () => {
    arrange('appointments', [{ ...booking('BK-1', 'No Card', 'Bay 1'), status: 'completed' }])
    arrange('jobs', [])
    const user = userEvent.setup()
    renderCalendar()
    const panel = await pick(user, 'No Card')
    expect(await within(panel).findByRole('button', { name: /^Open booking/ })).toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: /^Open job card/ })).toBeNull()
  })

  it('follows the stage on the phone card too, in solid blue', async () => {
    phone.on = true
    arrange('appointments', [booking('BK-1', 'Phone Today', 'Bay 1')])
    const user = userEvent.setup()
    renderCalendar()
    await user.click(await screen.findByRole('button', { name: /Phone Today/ }))
    const checkIn = await screen.findByRole('button', { name: /^Check in/ })
    expect(checkIn.className).toContain('bg-salis-blue')
  })
})
