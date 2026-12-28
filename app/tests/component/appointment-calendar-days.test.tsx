import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
import { arrange } from '../helpers/fixture-arrange'
/* Static named import so the registry's component-test detector credits this
 * suite; the vi.mock below is hoisted above it. */
import { AppointmentCalendar } from '@/screens/workshop/AppointmentCalendar'
import { isoDay } from '@/screens/workshop/BookingSlots'
import { weekDays } from '@/screens/workshop/CalendarGrid'

/** BOARD-004 — the calendar reads every booking of the days on screen.
 *
 *  It used to read one list page (200 rows, sorted by start minute) across all
 *  dates, so once a garage had more than 200 bookings on its books, whole days
 *  fell off the grid without a word. Against the server it now reads each day
 *  on screen by `filter[scheduledDate]`, paged to its end; in fixture mode it
 *  reads the whole collection. Both variants fail against the old read. */

const phone = vi.hoisted(() => ({ on: false }))
vi.mock('@/lib/useMediaQuery', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/useMediaQuery')>()),
  useIsMobile: () => phone.on,
}))

const live = vi.hoisted(() => ({ isLive: undefined as boolean | undefined }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive ?? mod.isLive
    },
  }
})

function booking(id: string, cust: string, scheduledDate: string, startMinute: number) {
  return {
    id,
    cust,
    veh: 'Toyota Camry 2022',
    plate: 'RUH 1234',
    svc: 'Oil change',
    status: 'confirmed',
    bay: 'Bay 1',
    tech: '',
    mins: 30,
    time: '',
    scheduledDate,
    startMinute,
  }
}

describe('Appointment calendar — the days on screen (BOARD-004)', () => {
  it.each([
    ['against the API', true],
    ['on fixtures', false],
  ])('shows a booking of the day even with more than a page of bookings on other days — %s', async (_mode, isLive) => {
    live.isLive = isLive
    try {
      /* 210 bookings on another day, all starting at 07:00, ahead of today's
       * one at 15:00: sorted by start minute, today's falls past the 200-row
       * page the calendar used to read. */
      const others = Array.from({ length: 210 }, (_, i) =>
        booking(`B4-OLD-${String(i).padStart(3, '0')}`, `Past Customer ${i}`, '2020-01-05', 7 * 60),
      )
      const today = booking('B4-TODAY', 'Today Customer', isoDay(new Date()), 15 * 60)
      arrange('appointments', [...others, today])

      const { repository } = await import('@/data/repository')
      const list = vi.spyOn(repository.appointments, 'list')
      try {
        renderWithProviders(<AppointmentCalendar />, { role: 'advisor' })
        // On the grid itself: the panel may name the day's next booking too.
        const grid = await screen.findByRole('region', { name: 'Day schedule' })
        expect(await within(grid).findByText('Today Customer')).toBeInTheDocument()
        expect(screen.queryByText('Past Customer 0')).toBeNull()
        // Against the server only the day on screen is read, never the whole book.
        await waitFor(() => {
          const dayReads = list.mock.calls.filter(([query]) => query?.filter && 'scheduledDate' in query.filter)
          expect(dayReads.length > 0).toBe(isLive)
        })
      } finally {
        list.mockRestore()
      }
    } finally {
      live.isLive = undefined
    }
  })

  it('reads every day of the week in week view — against the API', async () => {
    live.isLive = true
    try {
      const now = new Date()
      /* Another day of the week the grid draws: absent from the day view's
       * read, present once the week is on screen. */
      const other = weekDays(now).find((day) => isoDay(day) !== isoDay(now)) as Date
      arrange('appointments', [booking('B4-WEEK', 'Week Customer', isoDay(other), 10 * 60)])
      const { repository } = await import('@/data/repository')
      const list = vi.spyOn(repository.appointments, 'list')
      try {
        renderWithProviders(<AppointmentCalendar />, { role: 'advisor' })
        /* The day's read has answered (its count is in the header) and the
         * other day's booking is not in it. */
        expect(await screen.findByText(/Bookings · 0/)).toBeInTheDocument()
        expect(screen.queryByText('Week Customer')).toBeNull()
        await userEvent.setup().click(screen.getByRole('tab', { name: /Week/ }))
        expect(await screen.findByText(/Week Customer/)).toBeInTheDocument()
        const dates = new Set(
          list.mock.calls.flatMap(([query]) => (query?.filter && 'scheduledDate' in query.filter ? [String(query.filter.scheduledDate)] : [])),
        )
        for (const day of weekDays(now)) expect(dates.has(isoDay(day))).toBe(true)
      } finally {
        list.mockRestore()
      }
    } finally {
      live.isLive = undefined
    }
  })

  it('confirms a booking from the calendar with its version, so a stale edit meets a conflict', async () => {
    const today = { ...booking('B4-AWAIT', 'Awaiting Customer', isoDay(new Date()), 11 * 60), status: 'awaiting' }
    /* An earlier booking on another day comes first in every other cached list
     * (the one-row "anything booked?" read holds it), so the version can only
     * come from the schedule's own cache. */
    arrange('appointments', [booking('B4-EARLY', 'Early Customer', '2020-01-05', 7 * 60), today])
    const { repository } = await import('@/data/repository')
    const update = vi.spyOn(repository.appointments, 'update')
    try {
      const user = userEvent.setup()
      renderWithProviders(<AppointmentCalendar />, { role: 'advisor' })
      await user.click(await screen.findByRole('button', { name: /Awaiting Customer/ }))
      await user.click(await screen.findByRole('button', { name: /Confirm booking/ }))
      await waitFor(() => expect(update).toHaveBeenCalled())
      const [, patch, options] = update.mock.calls[0]
      expect(patch).toEqual({ status: 'confirmed' })
      expect(typeof (options as { version?: number } | undefined)?.version).toBe('number')
    } finally {
      update.mockRestore()
    }
  })

  it('moves the phone strip by a week either way, leaving out no day', async () => {
    phone.on = true
    try {
      const now = new Date()
      const later = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7)
      const sixth = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6)
      arrange('appointments', [booking('B4-NEXT', 'Next Week Customer', isoDay(later), 10 * 60), booking('B4-SIX', 'Sixth Day Customer', isoDay(sixth), 10 * 60)])
      const user = userEvent.setup()
      renderWithProviders(<AppointmentCalendar />, { role: 'advisor' })
      const strip = await screen.findByRole('tablist', { name: 'Day' })
      expect(within(strip).getAllByRole('tab')).toHaveLength(7)
      await user.click(within(strip).getAllByRole('tab')[6]!)
      expect(await screen.findByText('Sixth Day Customer')).toBeInTheDocument()
      await user.click(within(strip).getByRole('tab', { name: /Today/ }))
      await user.click(screen.getByRole('button', { name: 'Next week' }))
      expect(await screen.findByText('Next Week Customer')).toBeInTheDocument()
      expect(within(strip).queryByRole('tab', { name: /Today/ })).toBeNull()
      await user.click(screen.getByRole('button', { name: 'Previous week' }))
      expect(within(strip).getByRole('tab', { name: /Today/ })).toHaveAttribute('aria-selected', 'true')
    } finally {
      phone.on = false
    }
  })

  it('opens on the day the link names, and on today for a day that does not exist', async () => {
    phone.on = true
    try {
      arrange('appointments', [booking('B4-LINK', 'Linked Customer', '2027-03-09', 10 * 60)])
      const { unmount } = renderWithProviders(<AppointmentCalendar />, { role: 'advisor', route: '/appointment-calendar?date=2027-03-09' })
      expect(await screen.findByText('Linked Customer')).toBeInTheDocument()
      unmount()
      renderWithProviders(<AppointmentCalendar />, { role: 'advisor', route: '/appointment-calendar?date=2027-02-31' })
      expect(await screen.findByRole('tab', { name: /Today/ })).toHaveAttribute('aria-selected', 'true')
    } finally {
      phone.on = false
    }
  })
})
