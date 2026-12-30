import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'

/** The job-card register (`/job-cards`) across the states and layouts the
 *  other Job Cards suites do not reach: a read that failed, a garage with no
 *  cards yet, a search that matches nothing (and the way back out of it), a
 *  read still in flight, the phone card list, and the Arabic session.
 *
 *  The screen reads the whole register through `useWholeCollection('jobs')`.
 *  Only that read is overridden, and only in a case that names a state; every
 *  other read, and every case without an override, reaches the real fixture.
 */

type Override = { data?: unknown[]; isLoading?: boolean; isError?: boolean }

const overrides = vi.hoisted(() => new Map<string, Override>())
const refetch = vi.hoisted(() => vi.fn(async () => undefined))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useWholeCollection: (key: string, query?: unknown, opts?: unknown) => {
      const o = overrides.get(key)
      if (!o) return (actual.useWholeCollection as (...a: unknown[]) => unknown)(key, query, opts)
      const failed = Boolean(o.isError)
      const loading = Boolean(o.isLoading)
      return {
        data: failed || loading ? undefined : (o.data ?? []),
        isLoading: loading,
        isPending: loading,
        isError: failed,
        error: failed ? { message: 'The job cards read failed.', code: 'internal' } : null,
        refetch,
      }
    },
  }
})

const { JobCards } = await import('@/screens/workshop/JobCards')

afterEach(() => {
  /* Unmount before the overrides go, or a last re-render would switch this
   *  screen from the fake read to the real hook mid-life. */
  cleanup()
  overrides.clear()
  refetch.mockClear()
  setViewportWidth(1280)
})

describe('Job Cards — load states on desktop', () => {
  it('says the read failed, in an alert whose Retry reads again, and draws no table', async () => {
    overrides.set('jobs', { isError: true })
    renderWithProviders(<JobCards />, { role: 'owner' })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The job cards read failed.')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    fireEvent.click(within(alert).getByRole('button', { name: /Retry/ }))
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
  })

  it('tells a garage with no cards how the first one is opened', async () => {
    overrides.set('jobs', { data: [] })
    renderWithProviders(<JobCards />, { role: 'owner' })
    expect(await screen.findByText('No job cards yet')).toBeInTheDocument()
    expect(screen.getByText('Check a vehicle in to open the first job card.')).toBeInTheDocument()
    /* Nothing to clear when nothing is filtered, and an empty register is not a failure. */
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says a search matched nothing, and Clear filters brings the cards back', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JobCards />, { role: 'owner' })
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    await user.type(screen.getByRole('searchbox', { name: /Search job cards/ }), 'zz-no-such-card')
    expect(await screen.findByText('No matching job cards')).toBeInTheDocument()
    expect(screen.queryByText('Ahmed Al-Rashid')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
  })

  it('SAL-22-filtered-empty-copy-remains-filter-specific', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JobCards />, { role: 'owner' })
    await screen.findByText('Ahmed Al-Rashid')
    await user.type(screen.getByRole('searchbox', { name: /Search job cards/ }), 'zz-no-such-card')
    expect(await screen.findByText('Try a different customer, vehicle or job number.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument()
    /* A search with no match is not an empty workshop. */
    expect(screen.queryByText('No job cards yet')).not.toBeInTheDocument()
  })

  it('marks the table busy while the read is in flight, without an empty state or rows', async () => {
    overrides.set('jobs', { isLoading: true })
    const { container } = renderWithProviders(<JobCards />, { role: 'owner' })
    await waitFor(() => expect(container.querySelector('tbody[aria-busy="true"]')).not.toBeNull())
    expect(screen.queryByText('No job cards yet')).not.toBeInTheDocument()
    expect(screen.queryByText('Ahmed Al-Rashid')).not.toBeInTheDocument()
  })
})

describe('Job Cards — phone', () => {
  it('draws each card with its number, customer and vehicle, and no table', async () => {
    setViewportWidth(390)
    renderWithProviders(<JobCards />, { role: 'owner' })
    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows the same empty state on the phone', async () => {
    setViewportWidth(390)
    overrides.set('jobs', { data: [] })
    renderWithProviders(<JobCards />, { role: 'owner' })
    expect(await screen.findByText('No job cards yet')).toBeInTheDocument()
  })

  it('shows the same failure, with Retry, on the phone', async () => {
    setViewportWidth(390)
    overrides.set('jobs', { isError: true })
    renderWithProviders(<JobCards />, { role: 'owner' })
    const alert = await screen.findByRole('alert')
    fireEvent.click(within(alert).getByRole('button', { name: /Retry/ }))
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
  })
})

describe('Job Cards — Arabic, right to left', () => {
  it('turns the document right to left and titles the register in Arabic', async () => {
    renderWithProviders(<JobCards />, { role: 'owner', language: 'ar' })
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(arabic('Job Cards'))
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')
  })

  it('writes both empty states in Arabic', async () => {
    overrides.set('jobs', { data: [] })
    renderWithProviders(<JobCards />, { role: 'owner', language: 'ar' })
    expect(await screen.findByText(arabic('No job cards yet'))).toBeInTheDocument()
    expect(screen.getByText(arabic('Check a vehicle in to open the first job card.'))).toBeInTheDocument()
    expect(arabic('No job cards yet')).not.toBe('No job cards yet')
  })

  it('writes the no-match state and its way out in Arabic', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JobCards />, { role: 'owner', language: 'ar' })
    await screen.findByText('A3F8B2C1')
    await user.type(screen.getByRole('searchbox'), 'zz-no-such-card')
    expect(await screen.findByText(arabic('No matching job cards'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: arabic('Clear filters') })).toBeInTheDocument()
    expect(arabic('No matching job cards')).not.toBe('No matching job cards')
  })
})
