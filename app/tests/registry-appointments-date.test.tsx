import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { formatDate } from '@/lib/formatDate'
import { renderWithProviders } from './helpers/render'

/** The appointment list's day column (FD2).
 *
 *  A booking is a day and an hour, and the list showed only the hour: the
 *  technician, the bay and the service were all on screen, but the day the
 *  car was coming in was nowhere, so a fortnight of bookings read as one
 *  undifferentiated queue.
 *
 *  The rows are faked at the repository seam, because the design fixtures
 *  carry a time label and no day at all - and the column's own subject is
 *  the day the live API sends, so the test serves one. */
const h = vi.hoisted(() => ({ apptList: vi.fn() }))

const APPOINTMENT = {
  _id: '01APPTAAAAAAAAAAAAAAAAAAAA',
  time: '9:00 AM',
  cust: 'Customer One',
  veh: 'Camry',
  plate: 'RUH 4821',
  svc: 'Maintenance',
  status: 'confirmed',
  bay: 'Bay 1',
  tech: 'Omar Tech',
  mins: 90,
  scheduledDate: '2026-10-24',
}

/** A booking the server has no day for - the shape the design fixtures have. */
const DAYLESS = { ...APPOINTMENT, _id: '01APPTBBBBBBBBBBBBBBBBBBBB', time: '10:30 AM', scheduledDate: null }

const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } })

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      appointments: { ...actual.repository.appointments, list: h.apptList },
    },
  }
})

const { Appointments } = await import('@/screens/registry/Appointments')

beforeEach(() => {
  h.apptList.mockReset()
  h.apptList.mockResolvedValue(page([APPOINTMENT, DAYLESS]))
})

describe('The appointment list - the day column', () => {
  it('shows the booking day in its own column, formatted for the session language', async () => {
    renderWithProviders(<Appointments />, { role: 'owner' })

    expect(await screen.findByRole('columnheader', { name: /Date/ })).toBeInTheDocument()
    /* Through the shared formatter, so an Arabic session reads an Arabic day
     *  and an English one reads the same day the workshop writes down. */
    expect(await screen.findByText(formatDate(new Date(2026, 9, 24), 'en'))).toBeInTheDocument()
  })

  it('pins the day as a Latin run, so an Arabic page does not reorder it', async () => {
    /* The bare YYYY-MM-DD the API sends is UTC midnight, which is the day
     *  before west of Greenwich, so the column parses the parts into a local
     *  date instead of handing the whole string to Date. The day is a Latin
     *  run either way, and it says so. */
    renderWithProviders(<Appointments />, { role: 'owner' })

    const shown = await screen.findByText(formatDate(new Date(2026, 9, 24), 'en'))
    expect(shown).toHaveAttribute('dir', 'ltr')
  })

  it('says nothing rather than inventing a day for a booking that carries none', async () => {
    renderWithProviders(<Appointments />, { role: 'owner' })

    await screen.findByText('9:00 AM')
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })

  it('shows the day in Arabic when the session is in Arabic', async () => {
    renderWithProviders(<Appointments />, { role: 'owner', language: 'ar' })

    expect(await screen.findByText(formatDate(new Date(2026, 9, 24), 'ar'))).toBeInTheDocument()
    expect(screen.queryByText(formatDate(new Date(2026, 9, 24), 'en'))).not.toBeInTheDocument()
  })
})
