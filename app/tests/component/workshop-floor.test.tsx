import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { RepositoryError } from '@/data/repository'
import { ageLabel } from '@/screens/workshop-ops/floor-time'
import { arabic, renderWithProviders } from '../helpers/render'
import { arrange } from '../helpers/fixture-arrange'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { BlockedWork } from '@/screens/workshop-ops/BlockedWork'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { ReceptionQueue } from '@/screens/workshop-ops/ReceptionQueue'

/** CC-10 — blocked work, the reception queue and the waiting-room board.
 *
 *  The server is where the two promises live (revocation, no personal data on
 *  the board) and `server/tests/workshop-floor.test.ts` proves both against a
 *  real database. What the screens add, and these tests pin:
 *
 *  - the board renders only a job's code and stage and a ticket's number —
 *    even handed a payload that carries a name and a plate, it prints neither;
 *  - a revoked or unknown link reads "not active", not an error to retry;
 *  - revoking from the Reception Queue sends the reason the counter typed,
 *    and a new link is shown once;
 *  - a derived "estimate with the customer" row has no release button, because
 *    releasing it is not the supervisor's to do;
 *  - without an API each screen says so rather than inventing a queue. */

const live = vi.hoisted(() => ({
  floor: null as Record<string, unknown> | null,
  board: null as Record<string, unknown> | null,
  /** `undefined` keeps the build's own data mode. */
  isLive: undefined as boolean | undefined,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get workshopFloorApi() {
      return live.floor
    },
    get waitingRoomBoardApi() {
      return live.board
    },
    get isLive() {
      return live.isLive ?? mod.isLive
    },
  }
})

beforeEach(() => {
  live.floor = null
  live.board = null
  live.isLive = undefined
})

const BOARD = {
  label: 'Main lobby',
  generatedAt: '2026-10-23T09:00:00.000Z',
  jobs: [
    { code: 'A3F8B2C1', stage: 'repair' },
    { code: 'D8C1B6F4', stage: 'qc' },
  ],
  tickets: [
    { ticketNumber: 7, status: 'called' },
    { ticketNumber: 8, status: 'waiting' },
  ],
}

describe('WaitingRoomBoard', () => {
  async function mount(token = 'tok-0123456789abcdef') {
    const { WaitingRoomBoard } = await import('@/screens/public/WaitingRoomBoard')
    return renderWithProviders(<WaitingRoomBoard />, { route: `/waiting-room?token=${token}` })
  }

  it('shows job codes by stage and ticket numbers, and nothing personal even when handed it', async () => {
    const leaky = {
      ...BOARD,
      jobs: [{ code: 'A3F8B2C1', stage: 'repair', customerName: 'Ahmed Al-Rashid', plate: 'RUH 4821' }],
      tickets: [{ ticketNumber: 7, status: 'called', customerName: 'Fatima Al-Zahrani' }],
    }
    const board = vi.fn().mockResolvedValue(leaky)
    live.board = { board }
    const { container } = await mount()

    expect(await screen.findByText('A3F8B2C1')).toBeTruthy()
    expect(screen.getByText('7')).toBeTruthy()
    expect(board).toHaveBeenCalledWith('tok-0123456789abcdef')
    expect(container.textContent).not.toContain('Ahmed')
    expect(container.textContent).not.toContain('RUH 4821')
    expect(container.textContent).not.toContain('Fatima')
  })

  it('separates the ticket being served from the ones still waiting', async () => {
    live.board = { board: vi.fn().mockResolvedValue(BOARD) }
    await mount()
    const serving = await screen.findByRole('region', { name: 'Now serving' })
    const waiting = screen.getByRole('region', { name: 'Waiting' })
    expect(within(serving).getByText('7')).toBeTruthy()
    expect(within(serving).queryByText('8')).toBeNull()
    expect(within(waiting).getByText('8')).toBeTruthy()
    const vehicles = screen.getByRole('region', { name: 'Vehicles in the workshop' })
    expect(within(vehicles).getByText('D8C1B6F4')).toBeTruthy()
  })

  it('reads a revoked or unknown link as not active, without retrying it', async () => {
    const board = vi.fn().mockRejectedValue(new RepositoryError('not_found', 'No such waiting-room display.', { status: 404 }))
    live.board = { board }
    await mount()
    expect(await screen.findByText('This display link is not active')).toBeTruthy()
    expect(board).toHaveBeenCalledTimes(1)
  })

  it('asks for a link when the URL carries none', async () => {
    live.board = { board: vi.fn() }
    const { WaitingRoomBoard } = await import('@/screens/public/WaitingRoomBoard')
    renderWithProviders(<WaitingRoomBoard />, { route: '/waiting-room' })
    expect(await screen.findByText('No display link')).toBeTruthy()
  })

  it('renders in Arabic', async () => {
    live.board = { board: vi.fn().mockResolvedValue(BOARD) }
    const { WaitingRoomBoard } = await import('@/screens/public/WaitingRoomBoard')
    renderWithProviders(<WaitingRoomBoard />, { route: '/waiting-room?token=tok-0123456789abcdef', language: 'ar' })
    expect(await screen.findByText(arabic('Now serving'))).toBeTruthy()
    expect(arabic('Now serving')).not.toBe('Now serving')
  })
})

describe('BlockedWork', () => {
  const ROWS = [
    {
      source: 'hold',
      holdId: '01JHOLD0000000000000000001',
      jobCardId: '01JJOB00000000000000000001',
      jobCode: 'A3F8B2C1',
      stage: 'repair',
      reason: 'parts',
      note: 'Brake pads on PO-0042',
      since: '2026-10-22T07:00:00.000Z',
      ageMinutes: 1560,
      ownerUserId: '01JUSER0000000000000000001',
      ownerName: 'Khalid Parts',
      estimateId: null,
      estimateCode: null,
      customerName: 'Ahmed Al-Rashid',
      vehicleLabel: 'Toyota Camry 2022',
    },
    {
      source: 'estimate',
      holdId: null,
      jobCardId: '01JJOB00000000000000000002',
      jobCode: 'D8C1B6F4',
      stage: 'estimate',
      reason: 'approval',
      note: null,
      since: '2026-10-23T08:00:00.000Z',
      ageMinutes: 45,
      ownerUserId: null,
      ownerName: null,
      estimateId: '01JEST00000000000000000002',
      estimateCode: 'EST-0230',
      customerName: 'Mohammed Hassan',
      vehicleLabel: 'Lexus ES 350 2020',
    },
  ]

  it('lists both kinds of block with age and owner, and offers release only on a recorded hold', async () => {
    const releaseHold = vi.fn().mockResolvedValue({ id: ROWS[0]!.holdId, releasedAt: '2026-10-23T09:00:00.000Z' })
    live.floor = {
      blockedWork: vi.fn().mockResolvedValue({ generatedAt: '2026-10-23T09:00:00.000Z', rows: ROWS }),
      stuckJobs: vi.fn().mockResolvedValue({ generatedAt: '2026-10-23T09:00:00.000Z', rows: [] }),
      releaseHold,
    }
    const { BlockedWork } = await import('@/screens/workshop-ops/BlockedWork')
    renderWithProviders(<BlockedWork />, { role: 'manager' })

    expect(await screen.findByText('Brake pads on PO-0042')).toBeTruthy()
    expect(screen.getByText(/Khalid Parts/)).toBeTruthy()
    expect(screen.getAllByText('1 day 2 hr').length).toBeGreaterThan(0)
    expect(screen.getByText('EST-0230')).toBeTruthy()

    const release = screen.getAllByRole('button', { name: /Release hold/ })
    expect(release).toHaveLength(1)
    fireEvent.click(release[0]!)
    await waitFor(() => expect(releaseHold).toHaveBeenCalledWith(ROWS[0]!.holdId))
  })

  it.each([
    ['against the server, read stage by stage', true],
    ['in the demo build, filtered from the whole fixture list', false],
  ])('offers every job card on the floor for a hold, not only the first page of job cards — %s (API-003)', async (_mode, isLive) => {
    live.isLive = isLive
    /* Thirty delivered cards ahead of one still in repair: the repair card is
     * past the first page (25) of the plain job list, which is where a busy
     * workshop's older floor jobs sit. A delivered card is off the floor and
     * must not be offered. `arrange` puts the collection back afterwards. */
    const { repository } = await import('@/data/repository')
    const delivered = Array.from({ length: 30 }, (_, i) => ({
      id: `API3-DLV-${String(i).padStart(2, '0')}`,
      cust: 'Delivered Customer',
      veh: `Delivered Vehicle ${i}`,
      svc: 'maintenance',
      st: 'delivered',
      stage: 'delivered',
      pr: 'medium',
    }))
    const onFloor = { id: 'API3-FLOOR', cust: 'Floor Customer', veh: 'Floor Vehicle', svc: 'repair', st: 'in_progress', stage: 'repair', pr: 'medium' }
    arrange('jobs', [...delivered, onFloor])
    /* The server pages a list it is given no page size for at 25 (the
     * contract's `listQuery` default); the fixture repository returns every
     * row instead. Page it as the server does, or this test cannot see the
     * bug it guards. */
    const list = repository.jobs.list.bind(repository.jobs)
    const paged = vi.spyOn(repository.jobs, 'list').mockImplementation((query) => list({ ...query, pageSize: query?.pageSize ?? 25 }))
    try {
      live.floor = {
        blockedWork: vi.fn().mockResolvedValue({ generatedAt: '2026-10-23T09:00:00.000Z', rows: [] }),
        stuckJobs: vi.fn().mockResolvedValue({ generatedAt: '2026-10-23T09:00:00.000Z', rows: [] }),
      }
      const { BlockedWork } = await import('@/screens/workshop-ops/BlockedWork')
      renderWithProviders(<BlockedWork />, { role: 'manager' })

      const select = await screen.findByRole('combobox', { name: 'Job Card' })
      await waitFor(() => expect(within(select).getByRole('option', { name: 'API3-FLOOR · Floor Vehicle' })).toBeTruthy())
      expect(within(select).queryByRole('option', { name: /Delivered Vehicle/ })).toBeNull()
      // Against the server the read is by floor stage, never the whole history.
      const stageReads = paged.mock.calls.filter(([query]) => query?.filter && 'stage' in query.filter)
      expect(stageReads.length > 0).toBe(isLive)
    } finally {
      paged.mockRestore()
    }
  })

  it('lists the jobs stuck at a stage with the time allowed and whether managers were told', async () => {
    live.floor = {
      blockedWork: vi.fn().mockResolvedValue({ generatedAt: '2026-10-23T09:00:00.000Z', rows: [] }),
      stuckJobs: vi.fn().mockResolvedValue({
        generatedAt: '2026-10-23T09:00:00.000Z',
        rows: [
          {
            jobCardId: '01JJOB00000000000000000003',
            jobCode: 'F1E2D3C4',
            stage: 'qc',
            stageEnteredAt: '2026-10-23T03:00:00.000Z',
            ageMinutes: 360,
            thresholdMinutes: 240,
            overdueMinutes: 120,
            escalatedAt: '2026-10-23T07:00:00.000Z',
            assignedTechId: null,
            customerName: 'Sara Al-Otaibi',
            vehicleLabel: 'Hyundai Sonata 2021',
          },
        ],
      }),
    }
    const { BlockedWork } = await import('@/screens/workshop-ops/BlockedWork')
    renderWithProviders(<BlockedWork />, { role: 'manager' })

    expect(await screen.findByText('F1E2D3C4')).toBeTruthy()
    expect(screen.getByText('6 hr')).toBeTruthy()
    expect(screen.getByText(/Time allowed: 4 hr/)).toBeTruthy()
    expect(screen.getByText(/Managers told/)).toBeTruthy()
  })

  it('says no job is stuck when every job is within its time', async () => {
    live.floor = {
      blockedWork: vi.fn().mockResolvedValue({ generatedAt: '2026-10-23T09:00:00.000Z', rows: [] }),
      stuckJobs: vi.fn().mockResolvedValue({ generatedAt: '2026-10-23T09:00:00.000Z', rows: [] }),
    }
    const { BlockedWork } = await import('@/screens/workshop-ops/BlockedWork')
    renderWithProviders(<BlockedWork />, { role: 'manager' })
    expect(await screen.findByText('No job is stuck')).toBeTruthy()
  })

  it('says the live API is needed rather than inventing holds', async () => {
    const { BlockedWork } = await import('@/screens/workshop-ops/BlockedWork')
    renderWithProviders(<BlockedWork />, { role: 'manager' })
    expect(await screen.findByText('Blocked work needs the live API')).toBeTruthy()
  })
})

describe('ReceptionQueue', () => {
  const QUEUE = {
    serviceDate: '2026-10-23',
    generatedAt: '2026-10-23T09:00:00.000Z',
    entries: [
      {
        id: '01JQ00000000000000000000001',
        ticketNumber: 12,
        serviceDate: '2026-10-23',
        source: 'walk_in',
        appointmentId: null,
        appointmentTime: null,
        customerId: null,
        customerName: 'Walk-in Visitor',
        phone: null,
        vehicleId: null,
        vehicleLabel: null,
        plate: 'ABC 1234',
        reason: 'Noise from the front axle',
        status: 'waiting',
        arrivedAt: '2026-10-23T08:40:00.000Z',
        calledAt: null,
        servedAt: null,
        leftAt: null,
        jobCardId: null,
        position: 1,
        waitedMinutes: 20,
      },
    ],
    expected: [
      {
        appointmentId: '01JAPPT0000000000000000001',
        timeLabel: '10:30',
        customerName: 'Booked Customer',
        vehicleLabel: 'Hyundai Tucson 2023',
        plate: 'KSA 4321',
        serviceLabel: 'Oil change',
        status: 'confirmed',
        customerId: null,
        phone: null,
        state: 'expected',
        lateMinutes: null,
        jobCardId: null,
      },
    ],
    settled: [],
    requests: [],
    figures: { booked: 1, arrived: 0, expected: 1, late: 0, noShow: 0, requests: 0 },
  }
  const DISPLAY = {
    id: '01JDISP000000000000000001',
    label: 'Lobby TV',
    branchId: '01JAAAAAAAAAAAAAAAAAAABR01',
    createdAt: '2026-10-20T08:00:00.000Z',
    revokedAt: null,
    revokeReason: null,
  }

  function api(overrides: Record<string, unknown> = {}) {
    return {
      queue: vi.fn().mockResolvedValue(QUEUE),
      displays: vi.fn().mockResolvedValue({ rows: [DISPLAY] }),
      moveTicket: vi.fn().mockResolvedValue({}),
      arrive: vi.fn().mockResolvedValue({}),
      revokeDisplay: vi.fn().mockResolvedValue({ ...DISPLAY, revokedAt: '2026-10-23T09:00:00.000Z', revokeReason: 'moved' }),
      createDisplay: vi.fn().mockResolvedValue({ display: DISPLAY, token: 'tok-NEW-0123456789' }),
      ...overrides,
    }
  }

  async function mount() {
    const { ReceptionQueue } = await import('@/screens/workshop-ops/ReceptionQueue')
    renderWithProviders(<ReceptionQueue />, { role: 'manager' })
    await screen.findByText('Walk-in Visitor')
  }

  it('calls a ticket and takes a booked arrival from its appointment', async () => {
    const floor = api()
    live.floor = floor
    await mount()
    fireEvent.click(screen.getByRole('button', { name: /Call to counter/ }))
    await waitFor(() => expect(floor.moveTicket).toHaveBeenCalledWith(QUEUE.entries[0]!.id, 'called'))
    fireEvent.click(screen.getByRole('button', { name: /Mark arrived/ }))
    await waitFor(() => expect(floor.arrive).toHaveBeenCalledWith('01JAPPT0000000000000000001'))
  })

  it('revokes a display link with the reason the counter typed', async () => {
    const floor = api()
    live.floor = floor
    await mount()
    await screen.findByText('Lobby TV')
    const revoke = screen.getByRole('button', { name: /Revoke/ }) as HTMLButtonElement
    expect(revoke.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Why revoke it?'), { target: { value: 'screen moved' } })
    fireEvent.click(revoke)
    await waitFor(() => expect(floor.revokeDisplay).toHaveBeenCalledWith(DISPLAY.id, 'screen moved'))
  })

  it('shows a new display link once, carrying its token', async () => {
    const floor = api()
    live.floor = floor
    await mount()
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Second lobby' } })
    fireEvent.click(screen.getByRole('button', { name: /Create display link/ }))
    await waitFor(() => expect(floor.createDisplay).toHaveBeenCalledWith('Second lobby'))
    expect(await screen.findByText(/\/waiting-room\?token=tok-NEW-0123456789/)).toBeTruthy()
  })
})

describe('ageLabel', () => {
  const t = (key: string) => key
  it.each([
    [0, '0 min'],
    [59, '59 min'],
    [60, '1 hr'],
    [61, '1 hr 1 min'],
    [1439, '23 hr 59 min'],
    [1440, '1 day'],
    [1500, '1 day 1 hr'],
    [2880, '2 days'],
  ])('%i minutes reads %s', (minutes, expected) => {
    expect(ageLabel(minutes, t)).toBe(expected)
  })
})
