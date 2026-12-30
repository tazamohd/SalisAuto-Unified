import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'

/** The bookings list (`/appointments`) across the states and layouts the
 *  other Appointments suites do not reach: a read that failed, a read that
 *  answered with nothing, a read still in flight, the phone board, and the
 *  Arabic (right-to-left) session.
 *
 *  Only the `appointments` collection is overridden, and only in the case that
 *  names a state; every other read, and every case without an override, goes
 *  through to the real fixture repository.
 */

type Override = { data?: unknown[]; isLoading?: boolean; isError?: boolean }

const overrides = vi.hoisted(() => new Map<string, Override>())
const refetch = vi.hoisted(() => vi.fn(async () => undefined))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string, query?: unknown, opts?: unknown) => {
      const o = overrides.get(key)
      if (!o) return (actual.useCollection as (...a: unknown[]) => unknown)(key, query, opts)
      const failed = Boolean(o.isError)
      const loading = Boolean(o.isLoading)
      return {
        data: failed || loading ? undefined : (o.data ?? []),
        isLoading: loading,
        isPending: loading,
        isError: failed,
        error: failed ? { message: 'The appointments read failed.', code: 'internal' } : null,
        refetch,
      }
    },
    /* The list itself is one page of the collection, with its envelope. */
    usePagedCollection: (key: string, query?: unknown, opts?: unknown) => {
      const o = overrides.get(key)
      if (!o) return (actual.usePagedCollection as (...a: unknown[]) => unknown)(key, query, opts)
      const failed = Boolean(o.isError)
      const loading = Boolean(o.isLoading)
      const rows = o.data ?? []
      return {
        data: failed || loading ? undefined : { rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } },
        isLoading: loading,
        isPending: loading,
        isPlaceholderData: false,
        isError: failed,
        error: failed ? { message: 'The appointments read failed.', code: 'internal' } : null,
        refetch,
      }
    },
  }
})

const { Appointments } = await import('@/screens/registry/Appointments')

afterEach(() => {
  /* Unmount before the overrides go, or a last re-render would switch this
   *  screen from the fake read to the real hook mid-life. */
  cleanup()
  overrides.clear()
  refetch.mockClear()
  setViewportWidth(1280)
})

describe('Appointments — load states on desktop', () => {
  it('says the read failed, in an alert whose Retry reads again, and draws no table', async () => {
    overrides.set('appointments', { isError: true })
    renderWithProviders(<Appointments />, { role: 'advisor' })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The appointments read failed.')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    fireEvent.click(within(alert).getByRole('button', { name: /Retry/ }))
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
  })

  it('shows the empty state, and zero counts, when there are no bookings', async () => {
    overrides.set('appointments', { data: [] })
    renderWithProviders(<Appointments />, { role: 'advisor' })
    expect(await screen.findByText('No appointments in this view')).toBeInTheDocument()
    expect(screen.getByText('Try another status filter, or add a booking.')).toBeInTheDocument()
    expect(screen.getByText('All 0')).toBeInTheDocument()
    /* An empty list is not a failure: no alert. */
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('marks the table busy while the read is in flight, without an empty state or rows', async () => {
    overrides.set('appointments', { isLoading: true })
    const { container } = renderWithProviders(<Appointments />, { role: 'advisor' })
    await waitFor(() => expect(container.querySelector('tbody[aria-busy="true"]')).not.toBeNull())
    expect(screen.queryByText('No appointments in this view')).not.toBeInTheDocument()
    expect(screen.queryByText('Ahmed Al-Rashid')).not.toBeInTheDocument()
  })
})

describe('Appointments — phone board', () => {
  it('draws the bookings as cards, with no table, and keeps the calendar link off the phone', async () => {
    setViewportWidth(390)
    renderWithProviders(<Appointments />, { role: 'advisor' })
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Appointments')
    expect(screen.getByRole('button', { name: /New Appointment/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Calendar View/ })).not.toBeInTheDocument()
  })

  it('gives a technician the cards but no create action', async () => {
    setViewportWidth(390)
    renderWithProviders(<Appointments />, { role: 'technician' })
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New Appointment/ })).not.toBeInTheDocument()
  })

  it('shows the same empty state on the phone', async () => {
    setViewportWidth(390)
    overrides.set('appointments', { data: [] })
    renderWithProviders(<Appointments />, { role: 'advisor' })
    expect(await screen.findByText('No appointments in this view')).toBeInTheDocument()
  })

  it('shows the same failure, with Retry, on the phone', async () => {
    setViewportWidth(390)
    overrides.set('appointments', { isError: true })
    renderWithProviders(<Appointments />, { role: 'advisor' })
    const alert = await screen.findByRole('alert')
    fireEvent.click(within(alert).getByRole('button', { name: /Retry/ }))
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
  })
})

describe('Appointments — Arabic, right to left', () => {
  it('turns the document right to left and translates the filters', async () => {
    renderWithProviders(<Appointments />, { role: 'advisor', language: 'ar' })
    await screen.findByText(`${arabic('All')} 7`)
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')
    expect(screen.getByText(`${arabic('Confirmed')} 4`)).toBeInTheDocument()
  })

  it('writes the empty state in Arabic', async () => {
    overrides.set('appointments', { data: [] })
    renderWithProviders(<Appointments />, { role: 'advisor', language: 'ar' })
    expect(await screen.findByText(arabic('No appointments in this view'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Try another status filter, or add a booking.'))).toBeInTheDocument()
  })

  it('titles the phone board in Arabic', async () => {
    setViewportWidth(390)
    renderWithProviders(<Appointments />, { role: 'advisor', language: 'ar' })
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(arabic('Appointments'))
  })
})
