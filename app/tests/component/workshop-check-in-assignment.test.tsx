import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** FIX-004 · Workshop Check-In assigns the technician and the service bay.
 *
 *  Both writes already existed on the job card and the bay board
 *  (`POST /jobs/:id/assign`, `PUT /jobs/:id/bay`); the counter receiving the
 *  car had no way to reach them. The panel reuses those writers, so the rules
 *  stay the server's: a refusal is shown in its words, and a role the server
 *  would refuse (`jobcards:e`) never sees the controls. Which bay the card
 *  holds is read back from the bay board, so a reload shows what was saved. */
const { record, entity, collection, bayBoard, assignBay, fetchExpectedDuration, assignJob } = vi.hoisted(() => ({
  record: vi.fn(),
  entity: vi.fn(),
  collection: vi.fn(),
  bayBoard: vi.fn(),
  assignBay: vi.fn(),
  fetchExpectedDuration: vi.fn(),
  assignJob: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, checkInPolicyApi: null }
})
vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return { ...actual, useRecord: record, useEntity: entity, useCollection: collection }
})
vi.mock('@/data/useServerSearch', () => ({
  useServerSearch: () => ({
    rows: [{ _id: '01TECH000000000000000000A', id: 'T-1', name: 'Faisal Al-Harbi', specialty: null }],
    searching: false,
    isError: false,
  }),
}))
vi.mock('@/screens/workshop-ops/ops-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop-ops/ops-api')>()
  return { ...actual, opsApi: { bayBoard, assignBay } }
})
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, fetchExpectedDuration, assignJob }
})

const { WorkshopCheckIn } = await import('@/screens/workshop/WorkshopCheckIn')

const JOB_ID = '01JOBCARD000000000000000A'
const BAY_FREE = '01BAY0000000000000000000A'
const BAY_HELD = '01BAY0000000000000000000B'
const BAY_BLOCKED = '01BAY0000000000000000000C'

const JOB = {
  id: 'JC-26-02041',
  _id: JOB_ID,
  cust: 'Nasser Al-Qahtani',
  veh: 'Toyota Camry 2022',
  customerId: null,
  vehicleId: null,
  stage: 'checkin',
  assignedTechId: null,
  assignedTechName: null,
  expectedMinutes: null,
  belongings: [],
  addOnsAccepted: [],
}

const idle = { isLoading: false, isError: false, error: null, refetch: vi.fn() }

function bay(id: string, code: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    code,
    name: `Lift ${code}`,
    nameAr: null,
    kind: 'lift',
    status: 'active',
    occupancy: 'free',
    blockedReason: null,
    blockedSince: null,
    job: null,
    technician: null,
    ...extra,
  }
}

function board(bays: ReturnType<typeof bay>[]) {
  return {
    bays,
    totals: { bays: bays.length, free: 0, occupied: 0, blocked: 0, unknown: 0 },
    occupancyComplete: true,
    bayTimeTracked: false,
  }
}

function render(role: 'owner' | 'advisor' | 'frontdesk' | 'technician' = 'advisor', language: 'en' | 'ar' = 'en') {
  record.mockReturnValue({ ...idle, data: JOB })
  entity.mockReturnValue({ ...idle, data: undefined })
  collection.mockReturnValue({ ...idle, data: [] })
  return renderWithProviders(<WorkshopCheckIn />, {
    role,
    route: `/workshop-check-in?id=${encodeURIComponent(JOB.id)}`,
    language,
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  fetchExpectedDuration.mockResolvedValue({ mayAssign: true, prefill: null, prefillSource: null })
  bayBoard.mockResolvedValue(
    board([
      bay(BAY_FREE, 'B1'),
      bay(BAY_HELD, 'B2', {
        occupancy: 'occupied',
        job: { id: '01JOBCARD000000000000000Z', code: 'JC-26-09999', vehicle: null, customer: null, stage: 'repair', since: null },
      }),
      bay(BAY_BLOCKED, 'B3', { status: 'blocked', occupancy: 'blocked', blockedReason: 'Lift service' }),
    ]),
  )
  assignBay.mockResolvedValue({ id: JOB.id, bayId: BAY_FREE })
  assignJob.mockResolvedValue({ ...JOB, assignedTechId: '01TECH000000000000000000A' })
})

describe('the bay, chosen at check-in', () => {
  it('offers only free, in-service bays and moves the card into the one chosen', async () => {
    render()
    const panel = await screen.findByRole('heading', { name: 'Service bay' })
    const control = panel.closest('div')!.parentElement as HTMLElement
    const select = await within(control).findByLabelText('Choose a bay')
    const options = within(select).getAllByRole('option').map((option) => option.textContent)
    expect(options).toEqual(['Choose a bay', 'B1 · Lift B1'])

    await userEvent.selectOptions(select, BAY_FREE)
    await userEvent.click(within(control).getByRole('button', { name: /Move Car Into Bay/ }))

    /* The card's ULID, not its display code: the server locks the card by ref. */
    await waitFor(() => expect(assignBay).toHaveBeenCalledWith(JOB_ID, BAY_FREE))
    expect(await within(control).findByRole('status')).toHaveTextContent('Car moved into the bay')
    /* Nothing about the bay rides on the stage move: it is already on the card. */
    expect(bayBoard.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('shows the bay the card already holds, read back from the bay board', async () => {
    bayBoard.mockResolvedValue(
      board([bay(BAY_FREE, 'B1', { occupancy: 'occupied', job: { id: JOB_ID, code: JOB.id, vehicle: null, customer: null, stage: 'checkin', since: null } })]),
    )
    render()
    expect(await screen.findByText('In bay now: B1 · Lift B1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Take out of the bay/ }))
    await waitFor(() => expect(assignBay).toHaveBeenCalledWith(JOB_ID, null))
  })

  it('shows the server refusal in its own words and claims no move', async () => {
    assignBay.mockRejectedValue(new RepositoryError('conflict', 'Bay B1 already holds job card JC-26-09998.'))
    render()
    const select = await screen.findByLabelText('Choose a bay')
    await userEvent.selectOptions(select, BAY_FREE)
    await userEvent.click(screen.getByRole('button', { name: /Move Car Into Bay/ }))

    expect(await screen.findByText('Bay B1 already holds job card JC-26-09998.')).toBeInTheDocument()
    expect(screen.queryByText('Car moved into the bay')).not.toBeInTheDocument()
  })

  it('says when no bay is free, and check-in stays available', async () => {
    bayBoard.mockResolvedValue(board([bay(BAY_BLOCKED, 'B3', { status: 'blocked', occupancy: 'blocked' })]))
    render()
    expect(await screen.findByText(/No free bay right now/)).toBeInTheDocument()
    expect(screen.getByLabelText('Choose a bay')).toBeDisabled()
    expect(screen.getByRole('button', { name: /Complete Check-In/ })).toBeEnabled()
  })
})

describe('the technician, chosen at check-in', () => {
  it('assigns through the job card writer', async () => {
    render()
    const select = await screen.findByLabelText('Technician')
    await userEvent.selectOptions(select, '01TECH000000000000000000A')
    await userEvent.click(screen.getByRole('button', { name: /^Assign$/ }))
    await waitFor(() => expect(assignJob).toHaveBeenCalledWith(JOB_ID, '01TECH000000000000000000A', undefined))
  })
})

describe('who sees the panel', () => {
  it('is hidden from the front desk, which holds no jobcards:e and would be refused', () => {
    render('frontdesk')
    expect(screen.queryByText('Technician and bay')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Choose a bay')).not.toBeInTheDocument()
    expect(assignBay).not.toHaveBeenCalled()
  })

  it('gives a technician no bay to choose', () => {
    render('technician')
    expect(screen.queryByLabelText('Choose a bay')).not.toBeInTheDocument()
  })

  it('is hidden on a bare check-in, where nobody chose a card', async () => {
    record.mockReturnValue({ ...idle, data: undefined })
    entity.mockReturnValue({ ...idle, data: undefined })
    collection.mockReturnValue({ ...idle, data: [] })
    renderWithProviders(<WorkshopCheckIn />, { role: 'owner', route: '/workshop-check-in' })
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Vehicle Check-In' })).toBeInTheDocument())
    expect(screen.queryByText('Technician and bay')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Choose a bay')).not.toBeInTheDocument()
    expect(bayBoard).not.toHaveBeenCalled()
  })

  it('reads in Arabic', async () => {
    render('advisor', 'ar')
    expect(await screen.findByText('الفني ومسار الخدمة')).toBeInTheDocument()
  })
})
