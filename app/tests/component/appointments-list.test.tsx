import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { workshopToday } from '@/lib/workshopTimeZone'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** The bookings list against a server (RD6): it opens on today and what comes
 *  next, asks the server for the order, the search, the status and the page,
 *  and shows the server's counts rather than counting the page it holds. */
const h = vi.hoisted(() => ({ list: vi.fn(), counts: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    appointmentsApi: { counts: h.counts },
    repository: {
      ...actual.repository,
      appointments: { ...actual.repository.appointments, list: h.list },
    },
  }
})

const { Appointments } = await import('@/screens/registry/Appointments')

const today = workshopToday()

const booking = (n: number) => ({
  _id: `01APPT${String(n).padStart(20, '0')}`,
  time: '9:00 AM',
  cust: `Customer ${n}`,
  veh: 'Camry',
  plate: `RUH ${1000 + n}`,
  svc: 'Maintenance',
  status: 'confirmed',
  bay: 'Bay 1',
  tech: '',
  mins: 60,
  scheduledDate: today,
})

type Query = { page?: number; pageSize?: number; sort?: string; q?: string; filter?: Record<string, string> }

/** The last thing the list asked for. */
const asked = () => h.list.mock.calls.at(-1)![0] as Query

beforeEach(() => {
  setViewportWidth(1280)
  h.list.mockReset().mockImplementation(async (query: Query) => {
    const page = query.page ?? 1
    return {
      rows: page === 1 ? Array.from({ length: 25 }, (_, i) => booking(i + 1)) : [booking(26)],
      page: { page, pageSize: 25, total: 26, totalPages: 2 },
    }
  })
  h.counts.mockReset().mockResolvedValue({ total: 26, byStatus: { confirmed: 23, awaiting: 3 } })
})

describe('the bookings list from the server', () => {
  it('opens on today and what comes next, by day, with past bookings one choice away', async () => {
    renderWithProviders(<Appointments />, { role: 'frontdesk' })
    await screen.findByText('Customer 1')
    expect(asked()).toMatchObject({ sort: 'scheduledDate:asc', page: 1, pageSize: 25, filter: { from: today } })
    expect(asked().filter).not.toHaveProperty('before')

    fireEvent.click(screen.getByRole('radio', { name: 'Past bookings' }))
    await waitFor(() => expect(asked()).toMatchObject({ sort: 'scheduledDate:desc', filter: { before: today } }))
    expect(asked().filter).not.toHaveProperty('from')
    await waitFor(() => expect(h.counts.mock.calls.at(-1)![0]).toEqual({ filter: { before: today } }))
  })

  it('pages the list and shows the counts of every page', async () => {
    renderWithProviders(<Appointments />, { role: 'frontdesk' })
    await screen.findByText('Customer 25')
    expect(await screen.findByRole('radio', { name: 'All 26' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Awaiting 3' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'No Show 0' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(await screen.findByText('Customer 26')).toBeInTheDocument()
    expect(asked().page).toBe(2)
    expect(screen.getByRole('radio', { name: 'All 26' })).toBeInTheDocument()

    /* A new filter starts again at the first page. */
    fireEvent.click(screen.getByRole('radio', { name: 'Awaiting 3' }))
    await waitFor(() => expect(asked()).toMatchObject({ page: 1, filter: { from: today, status: 'awaiting' } }))
    /* The chips are counted without the status filter. */
    expect(h.counts.mock.calls.at(-1)![0]).toEqual({ filter: { from: today } })
  })

  it('sends the search to the server, from the first page, for the rows and the counts', async () => {
    renderWithProviders(<Appointments />, { role: 'frontdesk' })
    await screen.findByText('Customer 1')
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await screen.findByText('Customer 26')

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search bookings' }), { target: { value: 'RUH 1001' } })
    await waitFor(() => expect(asked()).toMatchObject({ q: 'RUH 1001', page: 1 }))
    await waitFor(() => expect(h.counts.mock.calls.at(-1)![0]).toEqual({ q: 'RUH 1001', filter: { from: today } }))
  })

  it('works on a phone in Arabic', async () => {
    setViewportWidth(390)
    renderWithProviders(<Appointments />, { role: 'frontdesk', language: 'ar' })
    await screen.findByText('Customer 1')
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: arabic('Search bookings') })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: arabic('Today and upcoming') })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: `${arabic('All')} 26` })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: arabic('Next page') }))
    expect(await screen.findByText('Customer 26')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: arabic('Past bookings') }))
    await waitFor(() => expect(asked()).toMatchObject({ page: 1, filter: { before: today } }))
  })
})
