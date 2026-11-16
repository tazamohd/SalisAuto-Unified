import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { removeFixtureRows, repository, seedFixtureRows, type Collection, type CollectionKey } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The technician and unassigned halves of the TechBoard port
 *  (`TechBoardPanels.tsx`). The floor is mocked so the rows can carry what an
 *  API row carries — `assignedTechId`, null when nobody holds the card — and
 *  the cases that matter are the honest ones: nobody is called free, and no
 *  queue is called empty, unless the whole floor is in view. */

const floor = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }))

vi.mock('@/screens/workshop-ops/floor-jobs', () => ({
  useFloorJobs: () => ({
    columns: [{ rows: floor.rows, total: floor.rows.length, totalIsLowerBound: false }],
    isLoading: false,
    error: null,
    refetch: () => {},
  }),
}))

const TECH_ID = '01JTECH0000000000000000001'
const TECH_NAME = 'Saeed Al-Zahrani (test)'
const technicians = () =>
  (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).technicians

/** The fixture store stamps its own `_id`, so the seeded row's id is returned. */
function seedTech(): string {
  const [row] = seedFixtureRows(technicians(), [{ name: TECH_NAME, specialty: 'Brakes', jobs: 1, rating: '4.8' }])
  return String((row as { _id: string })._id)
}

afterEach(() => removeFixtureRows(technicians(), (row) => row.name === TECH_NAME))

const job = (id: string, assignedTechId: string | null) => ({
  _id: `01J${id}`,
  id,
  cust: `Customer ${id}`,
  veh: 'Toyota Camry 2022',
  svc: 'maintenance',
  st: 'in_progress',
  pr: 'medium',
  stage: 'repair',
  assignedTechId,
})

beforeEach(() => {
  floor.rows = []
})

describe('TechniciansPanel', () => {
  it('shows the job a technician holds, read from the floor', async () => {
    floor.rows = [job('A3F8B2C1', seedTech())]
    const { TechniciansPanel } = await import('@/screens/workshop-ops/TechBoardPanels')
    renderWithProviders(<TechniciansPanel complete />, { role: 'manager' })
    expect(await screen.findByText(TECH_NAME)).toBeInTheDocument()
    expect(screen.getAllByText('On a job').length).toBeGreaterThan(0)
    expect(screen.getAllByText('A3F8B2C1').length).toBeGreaterThan(0)
  })

  it('does not call anyone free while the floor is only partly visible', async () => {
    seedTech()
    const { TechniciansPanel } = await import('@/screens/workshop-ops/TechBoardPanels')
    renderWithProviders(<TechniciansPanel complete={false} />, { role: 'technician' })
    expect(await screen.findByText(TECH_NAME)).toBeInTheDocument()
    expect(screen.queryByText('Free')).not.toBeInTheDocument()
    expect(screen.getAllByText(/Not visible to you/).length).toBeGreaterThan(0)
    expect(screen.getByText(/Shift presence, utilisation/)).toBeInTheDocument()
  })
})

describe('UnassignedQueue', () => {
  it('lists only the cards the server says nobody holds, with Assign for an editor', async () => {
    floor.rows = [job('WAIT0001', null), job('HELD0002', TECH_ID)]
    const { UnassignedQueue } = await import('@/screens/workshop-ops/TechBoardPanels')
    renderWithProviders(<UnassignedQueue complete />, { role: 'manager' })
    expect(await screen.findByText('Customer WAIT0001')).toBeInTheDocument()
    expect(screen.queryByText('Customer HELD0002')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Assign/ })).toBeInTheDocument()
  })

  it('hides Assign from a role without jobcards:e', async () => {
    floor.rows = [job('WAIT0001', null)]
    const { UnassignedQueue } = await import('@/screens/workshop-ops/TechBoardPanels')
    renderWithProviders(<UnassignedQueue complete />, { role: 'callcenter' })
    expect(await screen.findByText('Customer WAIT0001')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Assign/ })).not.toBeInTheDocument()
  })

  it('names a partial floor instead of calling the queue empty', async () => {
    floor.rows = [job('HELD0002', TECH_ID)]
    const { UnassignedQueue } = await import('@/screens/workshop-ops/TechBoardPanels')
    renderWithProviders(<UnassignedQueue complete={false} />, { role: 'technician' })
    expect(await screen.findByText(/can be listed only with the whole floor in view/)).toBeInTheDocument()
    expect(screen.queryByText('Every job on the floor has a technician')).not.toBeInTheDocument()
  })

  it('does not treat a fixture row with no assignedTechId field as unassigned', async () => {
    const { assignedTechId: _drop, ...fixtureRow } = job('FIXT0003', null)
    floor.rows = [fixtureRow]
    const { UnassignedQueue } = await import('@/screens/workshop-ops/TechBoardPanels')
    renderWithProviders(<UnassignedQueue complete />, { role: 'manager' })
    expect(await screen.findByText(/can be listed only with the whole floor in view/)).toBeInTheDocument()
    expect(screen.queryByText('Customer FIXT0003')).not.toBeInTheDocument()
  })
})
