import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { arabic, renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
import { JOBS } from '@/data/generated/tables'

/** The job card detail (`/job-detail?id=`) across the states and layouts the
 *  other Job Detail suite does not reach: the card still loading, a read that
 *  failed, a link to a card that does not exist, the phone layout, and the
 *  Arabic session.
 *
 *  The screen reads its card through `useRecord('jobs', id)`. Only that read
 *  is overridden, and only in a case that names a state; the not-found case
 *  that follows a real stale link, and every case without an override, go
 *  through to the real fixture repository.
 */

const FIRST = JOBS[0]

type Override = { isLoading?: boolean; isError?: boolean; missing?: boolean }

const overrides = vi.hoisted(() => new Map<string, Override>())
const refetch = vi.hoisted(() => vi.fn())

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useRecord: (key: string, ref: unknown, opts?: unknown) => {
      const o = overrides.get(key)
      if (!o) return (actual.useRecord as (...a: unknown[]) => unknown)(key, ref, opts)
      return {
        data: undefined,
        isLoading: Boolean(o.isLoading),
        isError: Boolean(o.isError),
        error: o.isError ? { message: 'The job card read failed.', code: 'internal' } : null,
        refetch,
      }
    },
  }
})

const { JobDetail } = await import('@/screens/workshop/JobDetail')

afterEach(() => {
  /* Unmount before the overrides go, or a last re-render would switch this
   *  screen from the fake read to the real hook mid-life. */
  cleanup()
  overrides.clear()
  refetch.mockClear()
  setViewportWidth(1280)
})

const route = `/job-detail?id=${FIRST.id}`

describe('Job Detail — load states', () => {
  it('says it is loading the job card, and draws none of it yet', async () => {
    overrides.set('jobs', { isLoading: true })
    renderWithProviders(<JobDetail />, { route })
    expect(await screen.findByText('Loading job card...')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
  })

  it('says the read failed, in an alert whose Retry reads again', async () => {
    overrides.set('jobs', { isError: true })
    renderWithProviders(<JobDetail />, { route })
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("Couldn't load this")
    expect(alert).toHaveTextContent('The job card read failed.')
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }))
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
  })

  it('says a stale link names no job card, and leads back to the list', async () => {
    renderWithProviders(<JobDetail />, { route: '/job-detail?id=ZZ-NO-SUCH-CARD' })
    expect(await screen.findByText('Job card not found')).toBeInTheDocument()
    expect(screen.getByText('It may have been deleted, or the link is out of date.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Job Cards' })).toHaveAttribute('href', '/job-cards')
    /* Not found is not a failure. */
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('Job Detail — desktop and phone', () => {
  it('shows the breadcrumb trail back to the list on desktop', async () => {
    renderWithProviders(<JobDetail />, { route })
    expect(await screen.findByRole('heading', { level: 1, name: FIRST.id })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Job Cards' })).toBeInTheDocument()
  })

  it('drops the breadcrumb on a phone and keeps Print in reach', async () => {
    setViewportWidth(390)
    renderWithProviders(<JobDetail />, { route })
    expect(await screen.findByRole('heading', { level: 1, name: FIRST.id })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Print Job Card/ })).toBeInTheDocument()
    expect(screen.getByText(`${FIRST.cust} · ${FIRST.veh}`)).toBeInTheDocument()
  })

  it('shows the same not-found state on a phone', async () => {
    setViewportWidth(390)
    renderWithProviders(<JobDetail />, { route: '/job-detail?id=ZZ-NO-SUCH-CARD' })
    expect(await screen.findByText('Job card not found')).toBeInTheDocument()
  })
})

describe('Job Detail — empty sections', () => {
  it.each(['en', 'ar'] as const)('SAL-22-unfiltered-job-detail-empty-copy-names-the-resource (%s)', async (language) => {
    renderWithProviders(<JobDetail />, { route, language })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })
    const say = (source: string) => (language === 'ar' ? arabic(source) : source)
    expect(screen.getByText(say('No photos or videos were recorded at check-in or inspection.'))).toBeInTheDocument()
    expect(screen.getAllByTestId('state-empty').length).toBeGreaterThan(0)
    /* The page has no filter, so no section may say one hid its records. */
    expect(screen.queryByText(say('Nothing matches the current filters.'))).not.toBeInTheDocument()
    expect(screen.queryByText(say('No results'))).not.toBeInTheDocument()
  })
})

describe('Job Detail — Arabic, right to left', () => {
  it('turns the document right to left and keeps the card number left to right', async () => {
    renderWithProviders(<JobDetail />, { route, language: 'ar' })
    const h1 = await screen.findByRole('heading', { level: 1, name: FIRST.id })
    expect(document.documentElement.dir).toBe('rtl')
    /* A job number is a code: it reads left to right inside the mirrored page. */
    expect(h1).toHaveAttribute('dir', 'ltr')
    expect(screen.getByRole('button', { name: new RegExp(arabic('Print Job Card')) })).toBeInTheDocument()
  })

  it('writes the not-found state and its way back in Arabic', async () => {
    renderWithProviders(<JobDetail />, { route: '/job-detail?id=ZZ-NO-SUCH-CARD', language: 'ar' })
    expect(await screen.findByText(arabic('Job card not found'))).toBeInTheDocument()
    expect(screen.getByRole('link', { name: arabic('Back to Job Cards') })).toBeInTheDocument()
    expect(arabic('Job card not found')).not.toBe('Job card not found')
  })

  it('writes the failure in Arabic', async () => {
    overrides.set('jobs', { isError: true })
    renderWithProviders(<JobDetail />, { route, language: 'ar' })
    expect(await screen.findByRole('alert')).toHaveTextContent(arabic("Couldn't load this"))
    expect(arabic("Couldn't load this")).not.toBe("Couldn't load this")
  })
})
