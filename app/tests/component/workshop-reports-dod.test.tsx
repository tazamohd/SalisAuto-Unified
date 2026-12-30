import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named import so the registry's component-test detector credits this
 * suite with the screen; vi.mock is hoisted above it. */
import { WorkshopReports } from '@/screens/workshop/WorkshopReports'

/** Definition of Done for Reports: the Workshop Reports screen
 *  (`/workshop-reports`).
 *
 *  `workshop-approval-gaps.test.tsx` pins the demo build's "analytics endpoint
 *  not connected" panel, `workshop-live-wiring.test.tsx` the server figures, and
 *  `ux-states.test.tsx` one failed and one empty technicians read. This suite
 *  pins the rest of the states: the page-level read failing, in flight and
 *  empty; the counts the screen derives; the analytics panel failing, in flight
 *  and not yet measured; the phone layout and Arabic (RTL).
 *
 *  The repository is mocked so `workshopReports` exists (the live build), with
 *  the report read set per case; `jobs` and `technicians` are faked through
 *  `useCollection`. */

type Override = { data?: unknown[]; isLoading?: boolean; isError?: boolean }

const overrides = vi.hoisted(() => new Map<string, Override>())
const refetch = vi.hoisted(() => vi.fn(async () => undefined))
const h = vi.hoisted(() => ({ report: vi.fn<() => Promise<unknown>>() }))

function fake(key: string, o: Override) {
  const failed = Boolean(o.isError)
  const loading = Boolean(o.isLoading)
  return {
    data: failed || loading ? undefined : (o.data ?? []),
    isLoading: loading,
    isPending: loading,
    isFetching: loading,
    isError: failed,
    error: failed ? { message: `The ${key} read failed.`, code: 'internal' } : null,
    refetch,
  }
}

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string, ...rest: unknown[]) => {
      const o = overrides.get(key)
      return o ? fake(key, o) : (actual.useCollection as (...a: unknown[]) => unknown)(key, ...rest)
    },
  }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return { ...mod, workshopReports: { workshop: () => h.report() } }
})

/** Arabic for a source string, failing loudly if the dictionary lacks it. */
function ar(source: string): string {
  const text = arabic(source)
  expect(text, `no Arabic for "${source}"`).not.toBe(source)
  return text
}

const JOBS = [
  { _id: 'j1', id: 'JC-1', st: 'in_progress', svc: 'oil_change' },
  { _id: 'j2', id: 'JC-2', st: 'completed', svc: 'oil_change' },
  { _id: 'j3', id: 'JC-3', st: 'delivered', svc: 'brakes' },
  { _id: 'j4', id: 'JC-4', st: 'waiting_parts', svc: 'oil_change' },
]
const TECHS = [
  { _id: 't1', name: 'Khalid Test', specialty: 'Engine', jobs: 3, rating: 4.5 },
  { _id: 't2', name: 'Nora Test', specialty: 'Electrical', jobs: 1, rating: 3.5 },
]
const REPORT = {
  jobs: { total: 4, byStatus: [], byStage: [], serviceMix: [] },
  qc: { decisions: 10, passes: 9, reworks: 1, passRatePct: 90 },
  bay: { appointments: 8, totalBayMinutes: 960, averageBayMinutes: 120 },
  technicians: [{ technicianId: 't1', name: 'Khalid Test', appointments: 4, bayMinutes: 480, hours: 8 }],
  diagnostics: { rateBps: 1500, subtotalHalalas: 0, taxHalalas: 0, totalHalalas: 0 },
}

const render = (language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<WorkshopReports />, { role: 'manager', route: '/workshop-reports', language })

/** The KPI card with this label, so its figure is read from that card alone. */
async function kpi(label: string): Promise<string | null> {
  const caption = await screen.findByText(label, { selector: 'span' })
  return caption.closest('.rounded-2xl')?.querySelector('p')?.textContent ?? null
}

beforeEach(() => {
  overrides.set('jobs', { data: JOBS })
  overrides.set('technicians', { data: TECHS })
  h.report.mockImplementation(() => Promise.resolve(REPORT))
})

afterEach(() => {
  /* Unmount before the overrides go, or a last re-render would switch the
   *  screen from the fake read to the real hook mid-life. */
  cleanup()
  overrides.clear()
  refetch.mockClear()
  h.report.mockReset()
  setViewportWidth(1280)
})

describe('Workshop Reports — figures from the records', () => {
  it('counts job cards, active jobs (not completed or delivered), technicians and the average rating', async () => {
    render()
    expect(await kpi('Job Cards')).toBe('4')
    expect(await kpi('Active')).toBe('2')
    expect(await kpi('Technicians')).toBe('2')
    expect(await kpi('Avg Rating')).toBe('4.0')
  })

  it('breaks the jobs down by service, the largest first', async () => {
    render()
    const panel = (await screen.findByRole('heading', { name: 'Jobs by service' })).closest('div')!
    const labels = within(panel).getAllByText(/^(oil change|brakes)$/i).map((n) => n.textContent)
    expect(labels).toEqual(['oil change', 'brakes'])
    expect(within(panel).getByText(/^3\s/)).toBeInTheDocument()
    expect(within(panel).getByText(/^1\s/)).toBeInTheDocument()
  })

  it('lists each technician in the performance table', async () => {
    render()
    const table = await screen.findByRole('table')
    expect(within(table).getByRole('columnheader', { name: 'Technician' })).toBeInTheDocument()
    expect(within(table).getByText('Khalid Test')).toBeInTheDocument()
    expect(within(table).getByText('Nora Test')).toBeInTheDocument()
  })
})

describe('Workshop Reports — the page-level read', () => {
  it('a failed jobs read is an error with a retry, not empty figures', async () => {
    overrides.set('jobs', { isError: true })
    render()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText("Couldn't load this")).toBeInTheDocument()
    expect(within(alert).getByText('The jobs read failed.')).toBeInTheDocument()
    expect(screen.queryByText('Job Cards')).toBeNull()
    expect(screen.queryByText('No job cards to summarize yet.')).toBeNull()
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    /* Retry asks both reads again, not only the one that failed. */
    expect(refetch).toHaveBeenCalledTimes(2)
  })

  it('a read in flight shows the loading state and no figures', async () => {
    overrides.set('technicians', { isLoading: true })
    render()
    expect(await screen.findByText('Loading reports...')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Workshop Reports' })).toBeInTheDocument()
    expect(screen.queryByText('Job Cards')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Jobs by service' })).toBeNull()
  })

  it('no job cards: zero counts and the empty service breakdown', async () => {
    overrides.set('jobs', { data: [] })
    render()
    expect(await screen.findByText('No job cards to summarize yet.')).toBeInTheDocument()
    expect(screen.getByText('Service counts appear here once job cards are opened.')).toBeInTheDocument()
    expect(await kpi('Job Cards')).toBe('0')
    expect(await kpi('Active')).toBe('0')
  })

  it('no technicians: the empty roster and no average rating', async () => {
    overrides.set('technicians', { data: [] })
    render()
    expect(await screen.findByText('No technicians on the roster')).toBeInTheDocument()
    expect(await kpi('Technicians')).toBe('0')
    expect(await kpi('Avg Rating')).toBe('—')
  })
})

describe('Workshop Reports — the analytics panel (live)', () => {
  it('in flight: its own loading line while the rest of the page is shown', async () => {
    h.report.mockImplementation(() => new Promise(() => {}))
    render()
    expect(await screen.findByText('Loading analytics...')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Jobs by service' })).toBeInTheDocument()
  })

  it('failed: an error inside the panel with a retry, the counts still shown', async () => {
    h.report.mockImplementation(() => Promise.reject(Object.assign(new Error('The analytics read failed.'), { code: 'internal' })))
    render()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('The analytics could not be loaded')).toBeInTheDocument()
    expect(await kpi('Job Cards')).toBe('4')
    expect(screen.queryByText('QC pass rate')).toBeNull()
    h.report.mockImplementation(() => Promise.resolve(REPORT))
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('90.0%')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('no QC decisions yet: "Not yet measured", not 0%', async () => {
    h.report.mockImplementation(() =>
      Promise.resolve({ ...REPORT, qc: { decisions: 0, passes: 0, reworks: 0, passRatePct: null } })
    )
    render()
    expect(await screen.findByText('Not yet measured')).toBeInTheDocument()
    expect(screen.queryByText(/^0(\.0)?%$/)).toBeNull()
  })
})

describe('Workshop Reports — phone', () => {
  it('shows technicians as cards, not a table', async () => {
    setViewportWidth(390)
    render()
    expect(await screen.findByText('Khalid Test')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getAllByText('Specialty').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('Engine')).toBeInTheDocument()
  })

  it('error, loading and empty hold on a phone', async () => {
    setViewportWidth(390)
    overrides.set('jobs', { isError: true })
    const { unmount } = render()
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    unmount()

    overrides.set('jobs', { isLoading: true })
    const second = render()
    expect(await screen.findByText('Loading reports...')).toBeInTheDocument()
    second.unmount()

    overrides.set('jobs', { data: [] })
    overrides.set('technicians', { data: [] })
    render()
    expect(await screen.findByText('No job cards to summarize yet.')).toBeInTheDocument()
    expect(screen.getByText('No technicians on the roster')).toBeInTheDocument()
  })
})

describe('Workshop Reports — Arabic', () => {
  it('lays out right to left with the Arabic title and figures', async () => {
    render('ar')
    expect(await screen.findByRole('heading', { level: 1, name: ar('Workshop Reports') })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(screen.getByRole('heading', { name: ar('Jobs by service') })).toBeInTheDocument()
    expect(await screen.findByText(ar('QC pass rate'))).toBeInTheDocument()
    for (const label of ['Job Cards', 'Active', 'Technicians', 'Avg Rating']) {
      expect(screen.getByText(ar(label))).toBeInTheDocument()
    }
  })

  it('error, loading and empty are in Arabic', async () => {
    overrides.set('jobs', { isError: true })
    const first = render('ar')
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText(ar("Couldn't load this"))).toBeInTheDocument()
    first.unmount()

    overrides.set('jobs', { isLoading: true })
    const second = render('ar')
    expect(await screen.findByText(ar('Loading reports...'))).toBeInTheDocument()
    second.unmount()

    overrides.set('jobs', { data: [] })
    overrides.set('technicians', { data: [] })
    render('ar')
    expect(await screen.findByText(ar('No job cards to summarize yet.'))).toBeInTheDocument()
    expect(screen.getByText(ar('No technicians on the roster'))).toBeInTheDocument()
  })

  it('the analytics panel states are in Arabic', async () => {
    h.report.mockImplementation(() => Promise.reject(new Error('x')))
    const first = render('ar')
    expect(await screen.findByText(ar('The analytics could not be loaded'))).toBeInTheDocument()
    first.unmount()

    h.report.mockImplementation(() => new Promise(() => {}))
    render('ar')
    await waitFor(() => expect(screen.getByText(ar('Loading analytics...'))).toBeInTheDocument())
  })
})
