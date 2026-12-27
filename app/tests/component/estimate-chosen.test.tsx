import { useState, type ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { arabic, renderWithProviders } from '../helpers/render'

/** Approve and decline act on the estimate on the screen, and a printed page is
 *  handed to whoever is standing there. With a server behind them, these pages
 *  used to load the first record on file when opened with none.
 *
 *  Only the repository is a stand-in: the reads go through the app's own hooks,
 *  so a page that asked for "the first one" is caught asking. */
const { estimates, jobs } = vi.hoisted(() => ({
  estimates: { list: vi.fn(), get: vi.fn() },
  jobs: { list: vi.fn(), get: vi.fn() },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      estimates: { ...actual.repository.estimates, ...estimates },
      jobs: { ...actual.repository.jobs, ...jobs },
    },
  }
})

const { EstimateDetail } = await import('@/screens/workshop/EstimateDetail')
const { EstimatePrint } = await import('@/screens/workshop/EstimatePrint')
const { JobCardPrint } = await import('@/screens/workshop/JobCardPrint')
const { useCollection } = await import('@/data/useCollection')
const { RepositoryError } = await import('@/data/repository')

const estimate = { _id: '01EST1', id: 'EST-7001', cust: 'Somebody Else', veh: 'Toyota Camry', amount: 'SAR 500.00', status: 'sent' }
const job = { _id: '01JOB1', id: 'JC-7001', cust: 'Somebody Else', veh: 'Toyota Camry', svc: 'repair', st: 'in_progress', pr: 'medium', stage: 'repair' }
const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } })

beforeEach(() => {
  estimates.list.mockReset().mockResolvedValue(page([estimate]))
  jobs.list.mockReset().mockResolvedValue(page([job]))
  for (const get of [estimates.get, jobs.get]) {
    get.mockReset().mockRejectedValue(new RepositoryError('not_found', 'None such'))
  }
})

/** A list read by the page before this one, and left in the cache. */
function AfterTheLists({ children }: { children: ReactElement }) {
  const first = useCollection('estimates')
  const second = useCollection('jobs')
  const [moved, setMoved] = useState(false)
  if (moved) return children
  return <button disabled={!first.data || !second.data} onClick={() => setMoved(true)}>Leave the lists</button>
}

const PAGES: [string, ReactElement, string, string, string][] = [
  ['estimate', <EstimateDetail />, '/estimate-detail', 'No estimate chosen', 'Estimate not found'],
  ['printed estimate', <EstimatePrint />, '/estimate-print', 'No estimate chosen', 'Estimate not found'],
  ['printed job card', <JobCardPrint />, '/job-card-print', 'No job card chosen', 'Job card not found'],
]

describe.each(PAGES)('%s page', (_name, element, route, none, missing) => {
  it('opened with none chosen, says so and never reads the first on file', async () => {
    renderWithProviders(element, { route, role: 'owner' })
    expect(await screen.findByText(none)).toBeInTheDocument()
    expect(estimates.list).not.toHaveBeenCalled()
    expect(jobs.list).not.toHaveBeenCalled()
    expect(screen.queryByText(/Somebody Else/)).toBeNull()
    for (const action of ['Approve', 'Decline', /Print/, /Preview/]) {
      expect(screen.queryByRole('button', { name: action })).toBeNull()
    }
  })

  it('does not show one that a list left behind', async () => {
    renderWithProviders(<AfterTheLists>{element}</AfterTheLists>, { route, role: 'owner' })
    const leave = await screen.findByRole('button', { name: 'Leave the lists' })
    await waitFor(() => expect(leave).toBeEnabled())
    fireEvent.click(leave)
    expect(await screen.findByText(none)).toBeInTheDocument()
    expect(screen.queryByText(/Somebody Else/)).toBeNull()
  })

  it('still says a link to a missing record is out of date', async () => {
    renderWithProviders(element, { route: `${route}?id=GONE-1`, role: 'owner' })
    expect(await screen.findByText(missing)).toBeInTheDocument()
    expect(screen.queryByText(none)).toBeNull()
  })

  it('reads in Arabic', async () => {
    expect(arabic(none)).not.toBe(none)
    renderWithProviders(element, { route, role: 'owner', language: 'ar' })
    expect(await screen.findByText(arabic(none))).toBeInTheDocument()
  })
})

it('offers the list of estimates instead', async () => {
  renderWithProviders(<EstimateDetail />, { route: '/estimate-detail', role: 'owner' })
  await screen.findByText('No estimate chosen')
  for (const link of screen.getAllByRole('link', { name: 'Back to Estimates' })) {
    expect(link).toHaveAttribute('href', '/estimates')
  }
})
