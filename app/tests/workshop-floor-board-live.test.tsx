import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** `FloorBoard` against a live API (`useFloorJobs`).
 *
 *  `useCollection('jobs')` is page 1 of 25, so the first board lost every car
 *  past row 25. Each column is now its own `stage=<stage>` request at the
 *  page-size ceiling, and the count is the server's total, which can be larger
 *  than the rows one request returns.
 */
const { list, technicians } = vi.hoisted(() => ({ list: vi.fn(), technicians: vi.fn() }))

function job(code: string, stage: string, st = 'in_progress') {
  return { id: code, _id: `01${code}`, cust: `Customer ${code}`, veh: `Vehicle ${code}`, svc: 'repair', st, pr: 'medium', stage }
}

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    workshopFloorApi: null,
    repository: {
      ...actual.repository,
      jobs: { ...actual.repository.jobs, list },
      technicians: { ...actual.repository.technicians, list: technicians },
    },
  }
})

const { FloorBoard } = await import('@/screens/workshop-ops/FloorBoard')

beforeEach(() => {
  list.mockReset()
  list.mockImplementation(async (query: { filter?: { stage?: string } }) => {
    const stage = query.filter?.stage
    if (stage === 'repair') {
      // A busy repair column: two rows returned, 230 on the server.
      return { rows: [job('JC-R1', 'repair'), job('JC-R2', 'repair')], page: { page: 1, pageSize: 200, total: 230, totalPages: 2 } }
    }
    if (stage === 'checkin') {
      return { rows: [job('JC-C1', 'checkin')], page: { page: 1, pageSize: 200, total: 1, totalPages: 1 } }
    }
    return { rows: [], page: { page: 1, pageSize: 200, total: 0, totalPages: 1 } }
  })
})

describe('FloorBoard (live API)', () => {
  it('says the floor is empty instead of drawing six blank columns', async () => {
    list.mockImplementation(async () => ({ rows: [], page: { page: 1, pageSize: 200, total: 0, totalPages: 1 } }))
    renderScreen(FloorBoard, { role: 'manager' })

    expect(await screen.findByText('No cars on the floor')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Repair' })).toBeNull()
  })

  it('asks the server for each stage at the page-size ceiling, not page 1 of everything', async () => {
    renderScreen(FloorBoard, { role: 'manager' })
    await screen.findByText('Vehicle JC-R1')

    const stages = list.mock.calls.map(([query]) => query.filter?.stage).sort()
    expect(stages).toEqual(['checkin', 'delivery', 'estimate', 'inspection', 'qc', 'repair'])
    for (const [query] of list.mock.calls) expect(query.pageSize).toBe(200)
  })

  it('counts each column from the server total and says when it holds more than it shows', async () => {
    renderScreen(FloorBoard, { role: 'manager' })
    const repair = await screen.findByRole('region', { name: 'Repair' })

    expect(within(repair).getByText('230')).toBeInTheDocument()
    expect(within(repair).getByText(/More cards than fit here/)).toBeInTheDocument()
    // The floor total is every column's total, not the rows drawn.
    const onFloor = screen.getByRole('group', { name: 'On the floor' })
    expect(within(onFloor).getByText('231')).toBeInTheDocument()
  })

  it('opens the job card from a board card', async () => {
    renderScreen(FloorBoard, { role: 'manager' })
    const card = (await screen.findByText('Vehicle JC-C1')).closest('a')!
    expect(card).toHaveAttribute('href', '/job-card-detail?id=JC-C1')
  })

  it('names the technician from the card, for a role that may not read the technician list', async () => {
    list.mockImplementation(async (query: { filter?: { stage?: string } }) => {
      const rows =
        query.filter?.stage === 'repair'
          ? [
              { ...job('JC-R1', 'repair'), assignedTechId: '01TECH', assignedTechName: 'Saeed Al-Zahrani' },
              { ...job('JC-R2', 'repair'), assignedTechId: null, assignedTechName: null },
            ]
          : []
      return { rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } }
    })
    renderScreen(FloorBoard, { role: 'accountant' })

    const card = (await screen.findByText('Vehicle JC-R1')).closest('a')!
    expect(within(card).getByText('Saeed Al-Zahrani')).toBeInTheDocument()
    const open = screen.getByText('Vehicle JC-R2').closest('a')!
    expect(within(open).getByText('Unassigned')).toBeInTheDocument()
    expect(technicians).not.toHaveBeenCalled()
  })
})
