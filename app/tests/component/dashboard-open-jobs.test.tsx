import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** SAL-08 — the cards a dashboard lists are the cards its figures count.
 *
 *  The API answers a list with its 25 oldest rows. A workshop with 25 finished
 *  cards saw "No active job cards" under a figure that said otherwise. The
 *  repository here pages, sorts and filters as the server does. */
const h = vi.hoisted(() => ({ jobs: [] as Record<string, unknown>[], fail: false }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const list = async (query: { filter?: Record<string, unknown>; pageSize?: number; page?: number } = {}) => {
    if (h.fail) throw new actual.RepositoryError('forbidden', 'Not allowed')
    const unknown = Object.keys(query.filter ?? {}).filter((field) => field !== 'status')
    if (unknown.length) throw new Error(`not filterable: ${unknown}`)
    const rows = h.jobs.filter((job) => !query.filter?.status || job.st === query.filter.status)
    const size = query.pageSize ?? 25
    const start = ((query.page ?? 1) - 1) * size
    return { rows: rows.slice(start, start + size), page: { page: 1, pageSize: size, total: rows.length, totalPages: 1 } }
  }
  const count = (field: 'st' | 'stage') => {
    const tally = new Map<string, number>()
    for (const job of h.jobs) tally.set(String(job[field]), (tally.get(String(job[field])) ?? 0) + 1)
    return [...tally]
  }
  return {
    ...actual,
    isLive: true,
    repository: { ...actual.repository, jobs: { ...actual.repository.jobs, list } },
    workshopReports: {
      workshop: async () => ({
        jobs: {
          total: h.jobs.length,
          byStatus: count('st').map(([status, n]) => ({ status, count: n })),
          byStage: count('stage').map(([stage, n]) => ({ stage, count: n })),
        },
      }),
    },
  }
})

const { Dashboard } = await import('@/screens/Dashboard')
const { WelcomePage } = await import('@/screens/dashboard/WelcomePage')

const card = (n: number, st: string, stage: string) => ({
  _id: `ULID${n}`, id: `JC-${String(n).padStart(3, '0')}`, cust: `Customer ${n}`, veh: 'Toyota Camry', svc: 'maintenance',
  pr: 'medium', st, stage, _createdAt: new Date(Date.UTC(2026, 0, n)).toISOString(),
})

beforeEach(() => {
  h.fail = false
  h.jobs = [
    ...Array.from({ length: 30 }, (_, i) => card(i + 1, 'delivered', 'closed')),
    card(31, 'in_progress', 'repair'),
    card(32, 'pending', 'checkin'),
  ]
})

describe('SAL-08 — a dashboard past its first page of job cards', () => {
  it.each(['owner', 'manager', 'technician'] as const)('lists the open cards to the %s, and no finished one', async (role) => {
    renderWithProviders(<Dashboard />, { role, route: '/dashboard' })
    expect((await screen.findAllByText('JC-031')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('JC-032').length).toBeGreaterThan(0)
    expect(screen.queryByText('JC-001')).toBeNull()
  })

  it('lists only work in progress to quality control', async () => {
    renderWithProviders(<Dashboard />, { role: 'qc', route: '/dashboard' })
    expect(await screen.findByText('JC-031')).toBeInTheDocument()
    expect(screen.queryByText('JC-032')).toBeNull()
  })

  it('says a list could not be read rather than that there is no work', async () => {
    h.fail = true
    renderWithProviders(<Dashboard />, { role: 'owner', route: '/dashboard' })
    expect(await screen.findByText('Not allowed')).toBeInTheDocument()
    expect(screen.queryByText('No active job cards')).toBeNull()
  })

  it('counts the open cards on the welcome page', async () => {
    renderWithProviders(<WelcomePage />, { role: 'owner', route: '/welcome-page' })
    await waitFor(() => expect(screen.getByText('Active Jobs').parentElement?.nextElementSibling).toHaveTextContent('2'))
  })
})
