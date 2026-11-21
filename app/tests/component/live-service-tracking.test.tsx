import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, RepositoryError } from '@/data/repository'
import { JOBS } from '@/data/generated/tables'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { LiveServiceTracking } from '@/screens/workshop-ops/LiveServiceTracking'

/** Live Service Tracking (BLK-013 wave 2 · pack AC). "Live" is the job card's
 *  own stage, read from `jobs`; the whole-workshop counts come from the
 *  existing `GET /reports/workshop`. No GPS, completion estimate or viewer
 *  count exists, and none may appear. */

const live = vi.hoisted(() => ({ reports: null as { workshop: () => Promise<unknown> } | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get workshopReports() {
      return live.reports
    },
  }
})

beforeEach(() => {
  live.reports = null
})

const REPORT = {
  jobs: {
    total: 90,
    byStatus: [],
    byStage: [
      { stage: 'checkin', count: 5 },
      { stage: 'repair', count: 11 },
      { stage: 'qc', count: 4 },
      { stage: 'delivery', count: 6 },
    ],
    serviceMix: [],
  },
  qc: { decisions: 0, passes: 0, reworks: 0, passRatePct: null },
  bay: { appointments: 0, totalBayMinutes: 0, averageBayMinutes: 0 },
  technicians: [],
  diagnostics: { rateBps: 1500, subtotalHalalas: 0, taxHalalas: 0, totalHalalas: 0 },
}

describe('LiveServiceTracking', () => {
  it('fixture build: lays the real jobs out by stage and names what is not tracked', async () => {
    const { LiveServiceTracking } = await import('@/screens/workshop-ops/LiveServiceTracking')
    const { container } = renderWithProviders(<LiveServiceTracking />, { role: 'advisor' })
    const first = JOBS.find((job) => job.st !== 'completed' && job.st !== 'delivered')
    expect(first).toBeTruthy()
    expect((await screen.findAllByText(first!.veh)).length).toBeGreaterThan(0)
    expect(screen.getByText(/There is no GPS or telematics source/)).toBeInTheDocument()
    expect(document.querySelector('[data-endpoint="reports/workshop"]')).not.toBeNull()
    expect(screen.queryByText('reports/workshop')).toBeNull()
    for (const fabricated of ['Customers Watching', 'ETA', 'km away']) expect(container.textContent).not.toContain(fabricated)
  })

  it('live build: the tiles are the server’s stage counts', async () => {
    live.reports = { workshop: async () => REPORT }
    const { LiveServiceTracking } = await import('@/screens/workshop-ops/LiveServiceTracking')
    renderWithProviders(<LiveServiceTracking />, { role: 'advisor' })
    /* checkin + repair + qc = 20 on the floor across the tenant. */
    expect(await screen.findByText('20')).toBeInTheDocument()
    expect(screen.getByText('11')).toBeInTheDocument()
    expect(document.querySelector('[data-endpoint="reports/workshop"]')).toBeNull()
  })

  it('shows the error state when jobs cannot be read', async () => {
    const spy = vi.spyOn(repository.jobs, 'list').mockRejectedValue(new RepositoryError('internal', 'Jobs unavailable'))
    const { LiveServiceTracking } = await import('@/screens/workshop-ops/LiveServiceTracking')
    renderWithProviders(<LiveServiceTracking />, { role: 'advisor' })
    expect(await screen.findByText('Jobs unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
