import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { TechnicianPortalMyJobs } from '@/screens/portals/technician/TechnicianPortalMyJobs'

/** Section 2 — My Jobs on a phone (390x844).
 *
 *  The board is the same board: the same jobs, the same stages, the same
 *  destinations. What changes is what a technician sees first. The job in
 *  hand and its «Open the job» control stay at the top of the page; the
 *  counts become a three-up row of tiles rather than a line that wraps; and
 *  the note about pausing with a reason — which offers nothing to press —
 *  drops to the end of the content instead of heading the queue.
 *
 *  The jobs are mocked here rather than read from the fixture build, because
 *  this board's composition depends on a card being in the repair stage:
 *  that is what puts a job "in hand" and draws the primary action at all. */
const h = vi.hoisted(() => ({
  state: { jobs: [] as Record<string, unknown>[], error: null as unknown },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const { state } = h
  const collection = (key: string) => ({
    async list() {
      if (state.error) throw state.error
      const rows = key === 'jobs' ? state.jobs : []
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = state.jobs.find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update() {
      return {}
    },
    async delete() {},
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })
  return {
    ...actual,
    isLive: true,
    jobTimerApi: null,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const IN_HAND = {
  _id: 'A3F8B2C1',
  id: 'A3F8B2C1',
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  svc: 'maintenance',
  st: 'in_progress',
  stage: 'repair',
}
const QUEUED = {
  _id: 'B7E4D9A2',
  id: 'B7E4D9A2',
  cust: 'Fatima Al-Zahrani',
  veh: 'Nissan Patrol 2021',
  svc: 'repair',
  st: 'pending',
  stage: 'checkin',
}
const WITH_QC = {
  _id: 'C2A9F4E3',
  id: 'C2A9F4E3',
  cust: 'Mohammed Hassan',
  veh: 'Lexus ES 350 2020',
  svc: 'inspection',
  st: 'in_progress',
  stage: 'qc',
}

beforeEach(() => {
  h.state.jobs = [{ ...IN_HAND }, { ...QUEUED }, { ...WITH_QC }]
  h.state.error = null
})
afterEach(() => setViewportWidth(1280))

/** True when `first` comes before `second` in document order. */
const precedes = (first: Element, second: Element) =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

describe('TechnicianPortalMyJobs — the phone composition', () => {
  it('keeps the job in hand and its action above the queue', async () => {
    setViewportWidth(390)
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    await screen.findByText('A3F8B2C1')

    const open = screen.getByText('Open the job')
    const next = screen.getByText('Next')
    expect(precedes(open, next)).toBe(true)
    /* A 56px target, not a row the glove has to hit precisely. */
    expect(open.className).toMatch(/min-h-14/)
    /* The same job, the same destination as on the wide board. */
    expect(screen.getByRole('link', { name: /Fatima Al-Zahrani/ })).toHaveAttribute(
      'href',
      '/technician-portal/job-detail?id=B7E4D9A2',
    )
  })

  it('stacks the counts as tiles and sends the «not offered» note to the end', async () => {
    setViewportWidth(390)
    const { container } = renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    await screen.findByText('A3F8B2C1')

    const figures = container.querySelector('dl[aria-label]')!
    expect(figures.className).toMatch(/grid-cols-3/)

    const note = screen.getByText('Pause with a reason')
    const waiting = screen.getByText('Waiting')
    expect(precedes(waiting, note)).toBe(true)
  })

  it('keeps the wide board on a desktop: a wrapping figure line, the note first', async () => {
    const { container } = renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    await screen.findByText('A3F8B2C1')

    const figures = container.querySelector('dl[aria-label]')!
    expect(figures.className).not.toMatch(/grid-cols-3/)

    const note = screen.getByText('Pause with a reason')
    const waiting = screen.getByText('Waiting')
    expect(precedes(note, waiting)).toBe(true)
  })

  it('keeps the empty and error states on a phone', async () => {
    h.state.jobs = []
    setViewportWidth(390)
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    expect(await screen.findByText('No jobs assigned')).toBeInTheDocument()

    h.state.error = new Error('The workshop server is unreachable.')
    renderWithProviders(<TechnicianPortalMyJobs />, { role: 'technician' })
    expect((await screen.findAllByText(/The workshop server is unreachable/)).length).toBeGreaterThan(0)
  })
})
