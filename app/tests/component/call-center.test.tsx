import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository, type CallLogFollowUps, type CallLogRow } from '@/data/repository'
import { Route, Routes, useLocation } from 'react-router'
import { renderWithProviders } from '../helpers/render'
import { expectNoDeveloperText } from '../helpers/server-gap'

/** The Agent Console (BLK-013 pack R).
 *
 *  It was an honest gap state naming a `callLogs` collection that did not
 *  exist; the collection is real now, and the console writes it. These cases
 *  pin both halves of honesty:
 *
 *   - demo build (no API): the form is disabled with a plain note, the queue
 *     says it is read from the live API, and no call — real or invented — is
 *     shown or recorded;
 *   - live build: the queue is the server's, the form sends the facts of the
 *     call as ISO timestamps and nothing server-owned, and a role without
 *     `callcenter:c` is told so rather than failing on submit.
 *
 *  `isLive` and `callCenterApi` are module constants decided by VITE_API_URL,
 *  so they are swapped through getters on the mocked module, the way the
 *  support dashboard's test swaps `supportReports`. */

const live = vi.hoisted(() => ({
  isLive: false,
  api: null as { followUps: ReturnType<typeof vi.fn> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive
    },
    get callCenterApi() {
      return live.api
    },
  }
})

function followUpRow(patch: Partial<CallLogRow>): CallLogRow {
  return {
    _id: '01JCALLROW0000000000000001',
    _version: 3,
    id: 'CALL-2026-0007',
    code: 'CALL-2026-0007',
    direction: 'inbound',
    phone: '+966 55 210 4471',
    disposition: 'answered',
    status: 'follow_up_required',
    customerId: null,
    customerName: 'Faisal Al-Harbi',
    vehicleId: null,
    vehicleLabel: '',
    appointmentId: null,
    appointmentLabel: '',
    jobCardId: null,
    jobCode: '',
    agentId: '01JAGENT000000000000000001',
    agentName: 'Noura',
    startedAt: '2026-09-20T08:00:00.000Z',
    endedAt: null,
    durationSeconds: null,
    notes: 'Call back with the brake quote',
    followUpDue: '2020-01-01',
    resolvedAt: null,
    ...patch,
  }
}

function queue(rows: CallLogRow[], counts: Partial<CallLogFollowUps> = {}): CallLogFollowUps {
  return { on: '2026-09-26', overdue: 1, dueToday: 0, total: 1, truncated: false, rows, ...counts }
}

beforeEach(() => {
  live.isLive = false
  live.api = null
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('CallCenter — demo build', () => {
  it('renders the console with the form disabled and nothing invented', async () => {
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    const { container } = renderWithProviders(<CallCenter />, { role: 'callcenter' })

    expect(screen.getByRole('heading', { name: 'Call Center' })).toBeInTheDocument()
    expect(screen.getByText('Log a call')).toBeInTheDocument()
    expect(
      screen.getByText("Calls are recorded on the workshop's server, which this build is not connected to. This demo build records nothing."),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log call' })).toBeDisabled()
    expect(
      screen.getByText("The follow-up queue is read from the workshop's server, which this build is not connected to. This demo build has none to show."),
    ).toBeInTheDocument()
    expectNoDeveloperText()

    /* The old gap marker is gone, and so is every invented caller. */
    expect(container.textContent).not.toMatch(/no data source yet/i)
    expect(container.textContent).not.toContain('Ahmed Al-Rashid')
    expect(screen.queryByRole('button', { name: /^Answer call from / })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Mark resolved/ })).not.toBeInTheDocument()
  })

  it('keeps the quick actions as real navigation', async () => {
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })
    for (const name of ['New customer', 'Book Appointment', 'View call logs']) {
      expect(screen.getByRole('button', { name })).toBeEnabled()
    }
    /* The desk may read job cards, not open one. */
    expect(screen.queryByRole('button', { name: 'New Job Card' })).toBeNull()
  })

  it('offers a new job card only to a role that may create one', async () => {
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'frontdesk' })
    expect(screen.getByRole('button', { name: 'New Job Card' })).toBeEnabled()
  })
})

describe('CallCenter — live build', () => {
  it("renders the server's follow-up queue with its overdue badge and counts", async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([followUpRow({})], { overdue: 4, dueToday: 2 })) }
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    expect(await screen.findByText('Faisal Al-Harbi')).toBeInTheDocument()
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(screen.getByText('Call back with the brake quote')).toBeInTheDocument()
    /* The KPI is the endpoint's count over every follow-up, not the one row. */
    expect(screen.getByText('2 / 4')).toBeInTheDocument()
    /* Asked for the agent's own calendar date. */
    expect(live.api.followUps).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/))
  })

  it('submits the facts of the call as ISO timestamps and nothing server-owned', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    /* The fixture repository refuses every write (D1), so the spy answers for
     * the server. What is pinned is what the form sends, not what is stored. */
    const create = vi.spyOn(repository.callLogs, 'create').mockResolvedValue(followUpRow({}))
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.click(screen.getByRole('button', { name: 'Outbound' }))
    await user.type(screen.getByLabelText('Phone'), '0551234567')
    await user.selectOptions(screen.getByLabelText('Disposition'), 'voicemail')
    await user.selectOptions(screen.getByLabelText('Outcome'), 'follow_up_required')
    await user.type(screen.getByLabelText('Follow-up due'), '2031-02-03')
    await user.type(screen.getByLabelText('Notes'), 'Left a message')
    await user.click(screen.getByRole('button', { name: 'Log call' }))

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    const [input] = create.mock.calls[0]!
    expect(input).toMatchObject({
      direction: 'outbound',
      phone: '0551234567',
      disposition: 'voicemail',
      status: 'follow_up_required',
      followUpDue: '2031-02-03',
      notes: 'Left a message',
    })
    expect((input as { startedAt: string }).startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    for (const serverOwned of ['agentId', 'agentName', 'code', 'durationSeconds', 'resolvedAt', 'customerName']) {
      expect(input, serverOwned).not.toHaveProperty(serverOwned)
    }
    expect(await screen.findByText('Call logged')).toBeInTheDocument()
  })

  it('lists overdue call follow-ups with the CRM tasks, for a role that reads the call log', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([followUpRow({})])) }
    const { CRMTasks } = await import('@/screens/crm/tasks-agents')
    renderWithProviders(<CRMTasks />, { role: 'callcenter' })
    expect(await screen.findByText('Faisal Al-Harbi')).toBeInTheDocument()
    expect(screen.getByText('Overdue')).toBeInTheDocument()
  })

  it('names the call the way round the agent picked', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    expect(screen.getByRole('region', { name: 'Incoming call' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Outbound' }))
    expect(screen.getByRole('region', { name: 'Outgoing call' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Incoming call' })).not.toBeInTheDocument()
  })

  it("never shows or offers another customer's booking or job card because the names match", async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    const day = new Date()
    const today = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
    const name = 'Mohammed Al-Otaibi'
    const caller = '01JCALLER00000000000000001'
    const namesake = '01JNAMESAKE000000000000001'
    /* Rows as the server searches them: by name, so the namesake's come first. */
    const rows = (list: object[]) =>
      ({ rows: list, page: { page: 1, pageSize: 20, total: list.length, totalPages: 1 } }) as never
    vi.spyOn(repository.customers, 'list').mockResolvedValue(rows([{ _id: caller, name }]))
    vi.spyOn(repository.vehicles, 'list').mockResolvedValue(rows([]))
    vi.spyOn(repository.appointments, 'list').mockResolvedValue(
      rows([
        { _id: '01JAPPT0000000000000000001', customerId: namesake, cust: name, scheduledDate: today, time: '09:00', veh: 'Kia Rio', svc: '' },
        { _id: '01JAPPT0000000000000000002', customerId: caller, cust: name, scheduledDate: today, time: '14:30', veh: 'Toyota Camry', svc: '' },
      ]),
    )
    vi.spyOn(repository.jobs, 'list').mockResolvedValue(
      rows([
        { _id: '01JJOB00000000000000000001', id: 'JC-NAMESAKE', customerId: namesake, cust: name, veh: 'Kia Rio', st: 'in_progress' },
        { _id: '01JJOB00000000000000000002', id: 'JC-UNLINKED', customerId: null, cust: name, veh: 'Hyundai Accent', st: 'in_progress' },
        { _id: '01JJOB00000000000000000003', id: 'JC-CALLER', customerId: caller, cust: name, veh: 'Toyota Camry', st: 'completed' },
      ]),
    )
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })
    await user.type(screen.getByLabelText('Phone'), '0551234567')
    await user.click(await screen.findByRole('button', { name: `Link customer: ${name}` }))

    /* The caller card states only what the caller's own record says. */
    const card = screen.getByRole('region', { name: 'Incoming call' })
    expect(await within(card).findByText('JC-CALLER')).toBeInTheDocument()
    expect(within(card).getByText('14:30')).toBeInTheDocument()
    expect(card.textContent).not.toMatch(/NAMESAKE|UNLINKED|09:00|Kia/)
    /* A card naming no customer is still the agent's to link; the namesake's
     * is not offered, since the server would refuse it. */
    const jobs = within(screen.getByLabelText('Job card')).getAllByRole('option').map((o) => o.textContent)
    expect(jobs.join('|')).toMatch(/JC-UNLINKED.*JC-CALLER/)
    expect(jobs.join('|')).not.toContain('NAMESAKE')
    expect(within(screen.getByLabelText('Appointment')).queryByText(/Kia/)).not.toBeInTheDocument()
  })

  it('finds today’s booking behind a page of later ones', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    const day = new Date()
    const today = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
    const name = 'Mohammed Al-Otaibi'
    const caller = '01JCALLER00000000000000001'
    const rows = (list: object[]) =>
      ({ rows: list, page: { page: 1, pageSize: 20, total: list.length, totalPages: 1 } }) as never
    const booking = (n: number, scheduledDate: string, time: string) => ({
      _id: `01JAPPT00000000000000001${n}`, customerId: caller, cust: name, scheduledDate, time, veh: 'Toyota Camry', svc: '',
    })
    vi.spyOn(repository.customers, 'list').mockResolvedValue(rows([{ _id: caller, name }]))
    vi.spyOn(repository.vehicles, 'list').mockResolvedValue(rows([]))
    vi.spyOn(repository.jobs, 'list').mockResolvedValue(rows([]))
    /* Filters and cuts the page as the server does, latest date first. */
    const all = [...Array.from({ length: 25 }, (_, i) => booking(i + 10, '2099-01-01', '10:00')), booking(99, today, '08:15')]
    vi.spyOn(repository.appointments, 'list').mockImplementation(async (query) => {
      const on = (query?.filter as { scheduledDate?: string } | undefined)?.scheduledDate
      return rows(all.filter((row) => !on || row.scheduledDate === on).slice(0, query?.pageSize ?? 25))
    })
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })
    await user.type(screen.getByLabelText('Phone'), '0551234567')
    await user.click(await screen.findByRole('button', { name: `Link customer: ${name}` }))

    expect(await within(screen.getByRole('region', { name: 'Incoming call' })).findByText('08:15')).toBeInTheDocument()
    /* And it can be linked, once, ahead of the later ones. */
    const options = within(screen.getByLabelText('Appointment')).getAllByRole('option').map((o) => o.textContent ?? '')
    expect(options.filter((o) => o.includes(today))).toHaveLength(1)
    expect(options.findIndex((o) => o.includes(today))).toBeLessThan(options.findIndex((o) => o.includes('2099-01-01')))
  })

  it('shows a server field refusal inline, next to the field', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    const { RepositoryError } = await import('@/data/repository')
    vi.spyOn(repository.callLogs, 'create').mockRejectedValue(
      new RepositoryError('rule_violated', 'A call cannot end before it started.', { field: 'endedAt', status: 422 }),
    )
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.type(screen.getByLabelText('Phone'), '0551234567')
    await user.click(screen.getByRole('button', { name: 'Log call' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('A call cannot end before it started.')
  })

  it('resolves a follow-up through the collection update, claiming its version', async () => {
    live.isLive = true
    const row = followUpRow({})
    live.api = { followUps: vi.fn().mockResolvedValue(queue([row])) }
    const update = vi.spyOn(repository.callLogs, 'update').mockResolvedValue({ ...row, status: 'resolved' })
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.click(await screen.findByRole('button', { name: `Mark resolved: ${row.code}` }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(row._id, { status: 'resolved' }, expect.objectContaining({ version: 3 })),
    )
    /* The queue is re-read, not patched in place. */
    await waitFor(() => expect(live.api!.followUps.mock.calls.length).toBeGreaterThan(1))
  })

  it('an owner views the console read-only, and is told why', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([followUpRow({})])) }
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'owner' })

    expect(await screen.findByText('Faisal Al-Harbi')).toBeInTheDocument()
    expect(screen.getByText('Your role can view call logs but cannot record calls.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log call' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /^Mark resolved/ })).not.toBeInTheDocument()
  })

  it('a failed queue read is an error state with a retry, never an invented queue', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockRejectedValue(new Error('boom')) }
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    expect(await screen.findByText('Could not load the follow-up queue')).toBeInTheDocument()
    live.api.followUps.mockResolvedValue(queue([], { overdue: 0, total: 0 }))
    const card = screen.getByText('Could not load the follow-up queue').closest('div')!.parentElement!
    await user.click(within(card).getByRole('button', { name: /retry|try again/i }))
    expect(await screen.findByText('No follow-ups due today')).toBeInTheDocument()
  })

  it('takes the caller, their number and their car to the booking, and keeps the call when it comes back', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    const caller = '01JCALLER00000000000000001'
    const rows = (list: object[]) =>
      ({ rows: list, page: { page: 1, pageSize: 20, total: list.length, totalPages: 1 } }) as never
    vi.spyOn(repository.customers, 'list').mockResolvedValue(rows([{ _id: caller, name: 'Huda Salem' }]))
    vi.spyOn(repository.vehicles, 'list').mockResolvedValue(rows([{ _id: '01JVEH', customerId: caller, make: 'Kia Rio', plate: 'RUH 7788' }]))
    vi.spyOn(repository.appointments, 'list').mockResolvedValue(rows([]))
    vi.spyOn(repository.jobs, 'list').mockResolvedValue(rows([]))
    const create = vi.spyOn(repository.callLogs, 'create').mockResolvedValue(followUpRow({}))
    const seen: { search: string; state: { call: Record<string, unknown> } }[] = []
    function Booking() {
      const at = useLocation()
      seen.push(at as never)
      return null
    }
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    const pages = (
      <Routes>
        <Route path="/call-center" element={<CallCenter />} />
        <Route path="/book-appointment" element={<Booking />} />
      </Routes>
    )
    const user = userEvent.setup()
    const { unmount } = renderWithProviders(pages, { role: 'callcenter', route: '/call-center' })
    await user.type(screen.getByLabelText('Phone'), '0551234567')
    await user.type(screen.getByLabelText('Notes'), 'Wants a service')
    await user.click(await screen.findByRole('button', { name: 'Link customer: Huda Salem' }))
    await screen.findByText('RUH 7788')
    await user.click(screen.getByRole('button', { name: 'Book Appointment' }))

    const query = new URLSearchParams(seen[0]!.search)
    expect(Object.fromEntries(query)).toEqual({ customerId: caller, customerName: 'Huda Salem', plate: 'RUH 7788' })
    /* The number travels with the page, never in its address. */
    expect(seen[0]!.search).not.toContain('0551234567')
    expect(seen[0]!.state.call).toMatchObject({ phone: '0551234567', notes: 'Wants a service', appointment: null })
    unmount()

    renderWithProviders(pages, {
      role: 'callcenter',
      route: '/call-center',
      routerState: { call: { ...seen[0]!.state.call, appointment: { id: '01JAPPTNEW', label: '2031-02-03 10:00 AM' } } },
    })
    expect(screen.getByLabelText('Phone')).toHaveValue('0551234567')
    expect(screen.getByLabelText('Appointment')).toHaveValue('01JAPPTNEW')
    await user.click(screen.getByRole('button', { name: 'Log call' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0]![0]).toMatchObject({
      phone: '0551234567',
      customerId: caller,
      appointmentId: '01JAPPTNEW',
      notes: 'Wants a service',
    })
  })
})
