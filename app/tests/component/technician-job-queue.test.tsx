import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
import { TechnicianPortalJobTimer } from '@/screens/portals/technician/TechnicianPortalJobTimer'
import { TechnicianPortalParts } from '@/screens/portals/technician/TechnicianPortalParts'

/** 4.3.2 - the two technician screens that list the technician's own job
 *  cards.
 *
 *  Both used to work the technician's jobs out in the browser, each with its
 *  own rule: the timer tested a status word the API never uses ('done', where
 *  the API says 'completed'), so a finished card was still offered for a
 *  timer, while the parts request took only 'pending' and 'in_progress'. The
 *  timer also read one page of 25 rows, so a card past row 25 could not be
 *  timed at all.
 *
 *  One shared rule now decides it (isOpen: not finished, not cancelled - the
 *  server's assigned rule with the finished cards left out), both screens read
 *  the whole set, and the timer shows the server's assigned count beside the
 *  picker, so the number is the same one every other technician board shows.
 */

const live = vi.hoisted(() => ({
  jobs: [] as Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    isLive: true,
    portalApi: {
      technicianJobSummary: async () => ({
        technicianId: 'tech-1',
        assigned: 42,
        total: 45,
        byStatus: { pending: 10, in_progress: 12, completed: 8, delivered: 12, cancelled: 3 },
        excludedStatuses: ['completed', 'delivered', 'cancelled'],
      }),
      technicianParts: async () => ({ lines: [], networkRequests: [], partRequests: [] }),
    },
    jobTimerApi: {
      async current() {
        return { entry: null, serverNow: '2026-12-22T06:00:00.000Z', activePause: null }
      },
      async reasons() {
        return { reasons: [] }
      },
      async start() { return { entry: null, serverNow: '2026-12-22T06:00:00.000Z', activePause: null } },
      async pause() { return { entry: null, serverNow: '2026-12-22T06:00:00.000Z', activePause: null } },
      async resume() { return { entry: null, serverNow: '2026-12-22T06:00:00.000Z', activePause: null } },
      async stop() { return { entry: null, serverNow: '2026-12-22T06:00:00.000Z', activePause: null } },
    },
    repository: new Proxy(
      {},
      {
        get: (_target, key: string) => ({
          async list() {
            const rows = key === 'jobs' ? live.jobs : []
            return { rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } }
          },
          async get() {
            throw new mod.RepositoryError('not_found', 'No record.')
          },
        }),
      },
    ),
  }
})

/** One card per status the API knows, so the rule is visible in the data. */
function card(id: string, st: string, extra: Record<string, unknown> = {}) {
  return { _id: id, id, cust: 'Customer', veh: 'Vehicle', svc: 'maintenance', st, pr: 'medium', ...extra }
}

beforeEach(() => {
  live.jobs = [
    card('JOB-OPEN', 'in_progress'),
    card('JOB-PENDING', 'pending'),
    card('JOB-DONE', 'completed'),
    card('JOB-DELIVERED', 'delivered'),
    card('JOB-CANCELLED', 'cancelled'),
  ]
})

/** The job codes the picker offers. */
function offeredJobs(): string[] {
  const select = screen.getByLabelText('Job') as HTMLSelectElement
  return Array.from(select.options)
    .map((option) => option.value)
    .filter(Boolean)
}

describe("the technician's job queue", () => {
  it('offers the open cards only, on the job timer', async () => {
    renderWithProviders(<TechnicianPortalJobTimer />, {
      role: 'technician',
      route: '/technician-portal-job-timer',
    })

    await waitFor(() => expect(screen.getByLabelText('Job')).toBeInTheDocument())
    const offered = offeredJobs()
    expect(offered).toContain('JOB-OPEN')
    expect(offered).toContain('JOB-PENDING')
    /* A finished card and a cancelled one are not work to time - the old
       rule tested 'done', a word the API never uses, so a completed card was
       still on offer. */
    expect(offered).not.toContain('JOB-DONE')
    expect(offered).not.toContain('JOB-DELIVERED')
    expect(offered).not.toContain('JOB-CANCELLED')
  })

  it("shows the server's assigned count on the job timer", async () => {
    renderWithProviders(<TechnicianPortalJobTimer />, {
      role: 'technician',
      route: '/technician-portal-job-timer',
    })

    const line = await screen.findByText(/Assigned Jobs/)
    expect(within(line).getByText('42')).toBeInTheDocument()
  })

  it('lists the same open cards on the parts request', async () => {
    renderWithProviders(<TechnicianPortalParts />, {
      role: 'technician',
      route: '/technician-portal-parts',
    })

    await waitFor(() => expect(screen.getByLabelText('Job')).toBeInTheDocument())
    const offered = offeredJobs()
    expect(offered).toContain('JOB-OPEN')
    expect(offered).toContain('JOB-PENDING')
    expect(offered).not.toContain('JOB-DONE')
    expect(offered).not.toContain('JOB-DELIVERED')
    expect(offered).not.toContain('JOB-CANCELLED')
  })
})
