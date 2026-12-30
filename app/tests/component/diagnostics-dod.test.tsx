import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named imports so the registry's component-test detector credits this
 * suite with both screens; vi.mock is hoisted above them. */
import { DiagnosticsObdHub } from '@/screens/workshop/DiagnosticsObdHub'
import { DiagnosticReport } from '@/screens/workshop/DiagnosticReport'

/** Definition of Done for Diagnostics: the Diagnostics & OBD Hub
 *  (`/diagnostics-obd-hub`) and the Diagnostic Report (`/diagnostic-report`).
 *
 *  `diagnostics-obd-hub.test.tsx` and `workshop-diagnostic-report.test.tsx`
 *  already pin what each screen says (the unconfigured bridge, mock readings,
 *  the job-card scope). This suite pins the states around that: a read that
 *  failed, a read still in flight, a read that answered with nothing, the
 *  phone layout, and Arabic (RTL) — on both screens.
 *
 *  Only the collection a case names is overridden; every other read goes
 *  through to the real fixture repository. */

type Override = { data?: unknown[]; isLoading?: boolean; isError?: boolean }

const overrides = vi.hoisted(() => new Map<string, Override>())
const refetch = vi.hoisted(() => vi.fn(async () => undefined))

function fake(o: Override) {
  const failed = Boolean(o.isError)
  const loading = Boolean(o.isLoading)
  return {
    data: failed || loading ? undefined : (o.data ?? []),
    isLoading: loading,
    isPending: loading,
    isFetching: loading,
    isError: failed,
    error: failed ? { message: 'The diagnostics read failed.', code: 'internal' } : null,
    refetch,
  }
}

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string, ...rest: unknown[]) => {
      const o = overrides.get(key)
      return o ? fake(o) : (actual.useCollection as (...a: unknown[]) => unknown)(key, ...rest)
    },
    useWholeCollection: (key: string, ...rest: unknown[]) => {
      const o = overrides.get(key)
      return o ? fake(o) : (actual.useWholeCollection as (...a: unknown[]) => unknown)(key, ...rest)
    },
  }
})

const DIAG_KEYS = ['diagStages', 'diagFindings', 'diagParts', 'diagLabour', 'diagCopies'] as const

/** Arabic for a source string, failing loudly if the dictionary lacks it. */
function ar(source: string): string {
  const text = arabic(source)
  expect(text, `no Arabic for "${source}"`).not.toBe(source)
  return text
}

const hub = (language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<DiagnosticsObdHub />, { role: 'advisor', route: '/diagnostics-obd-hub', language })

const report = (route = '/diagnostic-report', language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<DiagnosticReport />, { role: 'advisor', route, language })

afterEach(() => {
  /* Unmount before the overrides go, or a last re-render would switch a
   *  screen from the fake read to the real hook mid-life. */
  cleanup()
  overrides.clear()
  refetch.mockClear()
  setViewportWidth(1280)
})

describe('Diagnostics & OBD Hub — load states', () => {
  it('shows the device list error in an alert whose Retry reads again', async () => {
    overrides.set('obdDevices', { isError: true })
    hub()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The diagnostics read failed.')
    fireEvent.click(within(alert).getByRole('button', { name: /Retry/ }))
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
    /* The readings section still renders on its own. */
    expect(screen.getByRole('heading', { name: 'Recorded readings' })).toBeInTheDocument()
  })

  it('shows a loading state for each list while its read is in flight', async () => {
    overrides.set('obdDevices', { isLoading: true })
    overrides.set('obdReadings', { isLoading: true })
    hub()
    expect(await screen.findAllByText('Loading...')).toHaveLength(2)
    expect(screen.queryByText('No diagnostic devices registered')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows both empty states, and no alert, when nothing is registered or recorded', async () => {
    overrides.set('obdDevices', { data: [] })
    overrides.set('obdReadings', { data: [] })
    hub()
    expect(await screen.findByText('No diagnostic devices registered')).toBeInTheDocument()
    expect(screen.getByText('Devices appear here once they are registered.')).toBeInTheDocument()
    expect(screen.getByText('No readings recorded yet')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    /* The desktop layout heads the page with the shared page header. */
    expect(screen.getByTestId('page-header')).toBeInTheDocument()
  })
})

describe('Diagnostics & OBD Hub — phone', () => {
  it('shows the devices as cards, not a table, under the phone header', async () => {
    setViewportWidth(390)
    hub()
    expect(await screen.findByRole('heading', { name: 'Diagnostics & OBD Hub' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Registered devices' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByText('Last recorded status').length).toBeGreaterThan(0))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    /* The phone layout uses the compact mobile header, not the desktop one. */
    expect(screen.queryByTestId('page-header')).not.toBeInTheDocument()
  })

  it('shows the error and empty states on a phone too', async () => {
    setViewportWidth(390)
    overrides.set('obdDevices', { isError: true })
    overrides.set('obdReadings', { data: [] })
    hub()
    expect(await screen.findByRole('alert')).toHaveTextContent('The diagnostics read failed.')
    expect(screen.getByText('No readings recorded yet')).toBeInTheDocument()
  })
})

describe('Diagnostics & OBD Hub — Arabic (RTL)', () => {
  it('renders right-to-left with the title and sections in Arabic', async () => {
    hub('ar')
    expect(await screen.findByRole('heading', { name: ar('Diagnostics & OBD Hub') })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(screen.getByRole('heading', { name: ar('Registered devices') })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: ar('Recorded readings') })).toBeInTheDocument()
  })

  it('shows the empty states and the error in Arabic', async () => {
    overrides.set('obdDevices', { data: [] })
    overrides.set('obdReadings', { isError: true })
    hub('ar')
    expect(await screen.findByText(ar('No diagnostic devices registered'))).toBeInTheDocument()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('button', { name: new RegExp(ar('Retry')) })).toBeInTheDocument()
  })
})

describe('Diagnostic Report — load states', () => {
  it('shows one error, with a Retry that reads all five again, when any read fails', async () => {
    overrides.set('diagFindings', { isError: true })
    report()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("Couldn't load this")
    expect(screen.queryByRole('heading', { name: 'Diagnostic Report' })).not.toBeInTheDocument()
    fireEvent.click(within(alert).getByRole('button', { name: /Retry/ }))
    /* Four real reads plus the failing fake: the fake's refetch is called once. */
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
  })

  it('shows a loading state, and no report, while a read is in flight', async () => {
    overrides.set('diagStages', { isLoading: true })
    report()
    expect(await screen.findByText('Loading diagnostic report...')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Diagnostic Report' })).not.toBeInTheDocument()
  })

  it.each([
    ['en', 1280],
    ['en', 390],
    ['ar', 1280],
    ['ar', 390],
  ] as const)('SAL-22-unfiltered-diagnostic-report-empty-copy-names-the-resource (%s, %i px)', async (language, width) => {
    setViewportWidth(width)
    for (const key of DIAG_KEYS) overrides.set(key, { data: [] })
    report('/diagnostic-report?jobCardId=JOB-EMPTY', language)
    const say = (source: string) => (language === 'ar' ? ar(source) : source)
    /* Nothing on this page filters, so nothing may blame a filter. */
    expect(await screen.findByText(say('Findings appear here once they are recorded.'))).toBeInTheDocument()
    expect(screen.getByText(say('Labour appears here once it is added.'))).toBeInTheDocument()
    expect(screen.getByText(say('Parts appear here once they are added.'))).toBeInTheDocument()
    expect(screen.queryByText(say('Nothing matches the current filters.'))).not.toBeInTheDocument()
  })

  it('shows every section empty for a job card with nothing recorded', async () => {
    for (const key of DIAG_KEYS) overrides.set(key, { data: [] })
    report('/diagnostic-report?jobCardId=JOB-EMPTY')
    expect(await screen.findByRole('heading', { name: 'Diagnostic Report' })).toBeInTheDocument()
    expect(screen.getByText('No routing recorded.')).toBeInTheDocument()
    expect(screen.getByText('No findings recorded')).toBeInTheDocument()
    expect(screen.getByText('No parts listed')).toBeInTheDocument()
    expect(screen.getByText('No labour lines yet')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    /* The desktop report draws its own title block, not the phone board's header. */
    expect(screen.queryByTestId('page-header')).not.toBeInTheDocument()
  })
})

describe('Diagnostic Report — phone', () => {
  it('renders the phone board with the empty sections', async () => {
    setViewportWidth(390)
    for (const key of DIAG_KEYS) overrides.set(key, { data: [] })
    report('/diagnostic-report?jobCardId=JOB-EMPTY')
    expect(await screen.findByRole('heading', { name: 'Diagnostic Report' })).toBeInTheDocument()
    expect(screen.getByText('No routing recorded.')).toBeInTheDocument()
    expect(screen.getByText('No findings recorded')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    /* The phone board heads the page with the shared compact page header. */
    expect(screen.getByTestId('page-header')).toBeInTheDocument()
  })

  it('shows the error on a phone too', async () => {
    setViewportWidth(390)
    overrides.set('diagParts', { isError: true })
    report()
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load this")
  })
})

describe('Diagnostic Report — Arabic (RTL)', () => {
  it('renders right-to-left, with the job card number kept left-to-right', async () => {
    for (const key of DIAG_KEYS) overrides.set(key, { data: [] })
    report('/diagnostic-report?jobCardId=JOB-EMPTY', 'ar')
    expect(await screen.findByRole('heading', { name: ar('Diagnostic Report') })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(screen.getByText('JOB-EMPTY')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText(ar('No findings recorded'))).toBeInTheDocument()
    expect(screen.getByText(ar('No routing recorded.'))).toBeInTheDocument()
  })

  it('shows the loading and error states in Arabic', async () => {
    overrides.set('diagLabour', { isLoading: true })
    report('/diagnostic-report', 'ar')
    expect(await screen.findByText(ar('Loading diagnostic report...'))).toBeInTheDocument()
    cleanup()
    overrides.clear()

    overrides.set('diagCopies', { isError: true })
    report('/diagnostic-report', 'ar')
    expect(await screen.findByRole('alert')).toHaveTextContent(ar("Couldn't load this"))
  })
})
